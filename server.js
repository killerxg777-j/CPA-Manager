import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "public");
const dataDir = path.join(__dirname, "data");
const usageLogPath = path.join(dataDir, "usage-events.jsonl");
const usageDbPath = path.join(dataDir, "cpa-pool-console.sqlite");
const authGroupsPath = path.join(dataDir, "auth-groups.json");
let usageDb = null;
let usageDbReady = false;
let usageDbFailed = false;

async function loadEnvFile(filePath) {
  try {
    const content = await fs.readFile(filePath, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
      const [name, ...valueParts] = trimmed.split("=");
      const value = valueParts.join("=").trim();
      if (name && !process.env[name]) process.env[name] = value;
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

await loadEnvFile(path.join(__dirname, ".env"));

const rootDir = process.env.CPA_ROOT ? path.resolve(process.env.CPA_ROOT) : path.dirname(__dirname);
const configPath = process.env.CPA_CONFIG_PATH
  ? path.resolve(process.env.CPA_CONFIG_PATH)
  : path.join(rootDir, "config.yaml");

const dashboardPort = Number(process.env.DASHBOARD_PORT || 8787);
const bindHost = process.env.DASHBOARD_HOST || "127.0.0.1";

function parseScalar(value) {
  const trimmed = value.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) return trimmed.slice(1, -1);
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) return trimmed.slice(1, -1);
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  return trimmed;
}

async function readConfig() {
  let configFound = false;
  const config = {
    host: "",
    port: 8317,
    managementKey: "",
    authDir: "~/.cli-proxy-api",
  };

  try {
    const configText = await fs.readFile(configPath, "utf8");
    configFound = true;
    const lines = configText.split(/\r?\n/);
    let section = "";
    for (const line of lines) {
      if (!line.trim() || line.trimStart().startsWith("#")) continue;
      const top = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
      if (top) {
        section = top[1];
        if (top[1] === "host") config.host = parseScalar(top[2]);
        if (top[1] === "port") config.port = parseScalar(top[2]);
        if (top[1] === "auth-dir") config.authDir = parseScalar(top[2]);
        continue;
      }
      const nested = line.match(/^\s{2}([A-Za-z0-9_-]+):\s*(.*)$/);
      if (nested && section === "remote-management" && nested[1] === "secret-key") {
        config.managementKey = parseScalar(nested[2]);
      }
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  if (process.env.CPA_HOST) config.host = process.env.CPA_HOST;
  if (process.env.CPA_PORT) config.port = Number(process.env.CPA_PORT);
  if (process.env.CPA_MANAGEMENT_KEY) config.managementKey = process.env.CPA_MANAGEMENT_KEY;
  if (process.env.CPA_AUTH_DIR) config.authDir = process.env.CPA_AUTH_DIR;

  if (!configFound && !process.env.CPA_HOST && !process.env.CPA_PORT && !process.env.CPA_MANAGEMENT_KEY) {
    const error = new Error(`找不到 CLIProxyAPI 配置文件：${configPath}`);
    error.statusCode = 400;
    throw error;
  }

  return config;
}

function resolveUserPath(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (raw === "~") return process.env.USERPROFILE || process.env.HOME || raw;
  if (raw.startsWith("~/") || raw.startsWith("~\\")) return path.join(process.env.USERPROFILE || process.env.HOME || "", raw.slice(2));
  return path.isAbsolute(raw) ? raw : path.join(rootDir, raw);
}

async function managementFetch(apiPath, managementKeyOverride = "", options = {}) {
  const config = await readConfig();
  const managementKey = managementKeyOverride || config.managementKey;
  if (!managementKey) {
    const error = new Error("请先输入 CLIProxyAPI 管理密钥");
    error.statusCode = 400;
    throw error;
  }

  const targetHost = config.host && config.host !== "0.0.0.0" ? config.host : "127.0.0.1";
  const url = `http://${targetHost}:${config.port}${apiPath}`;
  const response = await fetch(url, {
    method: options.method || "GET",
    headers: {
      "Authorization": `Bearer ${managementKey}`,
      "X-Management-Key": managementKey,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  let body = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    // Keep non-JSON management responses readable for diagnostics.
  }
  if (!response.ok) {
    const error = new Error(`Management API ${response.status}: ${typeof body === "string" ? body : JSON.stringify(body)}`);
    error.statusCode = response.status;
    throw error;
  }
  return body;
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function parseMaybeJson(value) {
  if (!value) return null;
  if (typeof value === "object") return value;
  if (typeof value !== "string") return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function parseJwtPayload(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = payload.padEnd(Math.ceil(payload.length / 4) * 4, "=");
    return JSON.parse(Buffer.from(padded, "base64").toString("utf8"));
  } catch {
    return null;
  }
}

function normalizeAuthFiles(payload) {
  const list = Array.isArray(payload) ? payload : payload?.files || payload?.auth_files || payload?.authFiles || payload?.data || [];
  return list.map((item, index) => ({
    id: item.id || item.name || item.fileName || item.filename || item.path || String(index),
    name: item.name || item.email || item.label || item.fileName || item.filename || `auth-${index + 1}`,
    email: item.email || item.account?.email || "",
    label: item.label || "",
    accountType: item.account_type || item.accountType || item.plan || "",
    type: item.provider || item.type || item.channel || "unknown",
    disabled: Boolean(item.disabled),
    unavailable: Boolean(item.unavailable),
    status: item.status || item.health_status || item.state || "unknown",
    statusMessage: item.status_message || item.statusMessage || item.message || "",
    success: Number(item.success ?? item.success_count ?? item.successCount ?? 0),
    failed: Number(item.failed ?? item.failed_count ?? item.failedCount ?? 0),
    authIndex: item.auth_index ?? item.authIndex ?? null,
    recentRequests: Array.isArray(item.recent_requests) ? item.recent_requests : [],
    priority: item.priority ?? null,
    updatedAt: item.updated_at || item.updatedAt || item.last_used_at || item.lastUsedAt || item.last_refresh || item.lastRefresh || "",
    raw: item,
  }));
}

function normalizeUsageEvents(payload) {
  const list = Array.isArray(payload) ? payload : payload?.items || payload?.events || payload?.data || [];
  return list.map((item) => ({
    eventId: item.id || item.event_id || item.eventId || item.request_id || item.requestId || "",
    collectedAt: item.timestamp || item.created_at || item.createdAt || item.time || new Date().toISOString(),
    provider: item.provider || item.channel || item.type || "unknown",
    model: item.model || item.model_name || item.modelName || "unknown",
    alias: item.alias || "",
    source: item.source || "",
    authIndex: item.auth_index ?? item.authIndex ?? null,
    inputTokens: Number(item.input_tokens ?? item.inputTokens ?? item.prompt_tokens ?? item.promptTokens ?? item.tokens?.input_tokens ?? item.tokens?.inputTokens ?? 0),
    outputTokens: Number(item.output_tokens ?? item.outputTokens ?? item.completion_tokens ?? item.completionTokens ?? item.tokens?.output_tokens ?? item.tokens?.outputTokens ?? 0),
    cachedTokens: Number(item.cached_tokens ?? item.cachedTokens ?? item.tokens?.cached_tokens ?? item.tokens?.cachedTokens ?? 0),
    reasoningTokens: Number(item.reasoning_tokens ?? item.reasoningTokens ?? item.tokens?.reasoning_tokens ?? item.tokens?.reasoningTokens ?? 0),
    totalTokens: Number(item.total_tokens ?? item.totalTokens ?? item.tokens?.total_tokens ?? item.tokens?.totalTokens ?? item.tokens ?? 0),
    success: !(item.error || item.failed || item.status === "error"),
    latencyMs: Number(item.latency_ms ?? item.latencyMs ?? item.duration_ms ?? item.durationMs ?? 0),
    raw: item,
  }));
}

function usageEventKey(event) {
  if (event.eventId) return `id:${event.eventId}`;
  return [
    event.collectedAt,
    event.provider,
    event.model,
    event.authIndex ?? "",
    event.inputTokens,
    event.outputTokens,
    event.cachedTokens,
    event.reasoningTokens,
    event.totalTokens,
    event.success ? "1" : "0",
  ].map((part) => String(part ?? "")).join("|");
}

async function initUsageDb() {
  if (usageDbReady || usageDbFailed) return usageDb;
  try {
    const { DatabaseSync } = await import("node:sqlite");
    await fs.mkdir(dataDir, { recursive: true });
    usageDb = new DatabaseSync(usageDbPath);
    usageDb.exec(`
      CREATE TABLE IF NOT EXISTS usage_events (
        event_key TEXT PRIMARY KEY,
        event_id TEXT,
        collected_at TEXT NOT NULL,
        day TEXT NOT NULL,
        provider TEXT,
        model TEXT,
        alias TEXT,
        source TEXT,
        auth_index TEXT,
        input_tokens INTEGER DEFAULT 0,
        output_tokens INTEGER DEFAULT 0,
        cached_tokens INTEGER DEFAULT 0,
        reasoning_tokens INTEGER DEFAULT 0,
        total_tokens INTEGER DEFAULT 0,
        success INTEGER DEFAULT 1,
        latency_ms INTEGER DEFAULT 0,
        payload TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_usage_events_day ON usage_events(day);
      CREATE INDEX IF NOT EXISTS idx_usage_events_collected_at ON usage_events(collected_at);
      CREATE INDEX IF NOT EXISTS idx_usage_events_auth_index ON usage_events(auth_index);
      CREATE TABLE IF NOT EXISTS quota_snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        auth_index TEXT NOT NULL,
        auth_name TEXT NOT NULL,
        provider TEXT NOT NULL,
        group_name TEXT,
        checked_at TEXT NOT NULL,
        result_class TEXT NOT NULL,
        status_code INTEGER DEFAULT 0,
        primary_percent REAL,
        weekly_percent REAL,
        monthly_percent REAL,
        payload TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_quota_snapshots_auth_index ON quota_snapshots(auth_index);
      CREATE INDEX IF NOT EXISTS idx_quota_snapshots_checked_at ON quota_snapshots(checked_at);
    `);
    usageDbReady = true;
    await migrateUsageJsonlToSqlite();
  } catch (error) {
    usageDbFailed = true;
    console.warn(`SQLite usage store unavailable, falling back to JSONL: ${error.message}`);
  }
  return usageDb;
}

function eventToDbRow(event) {
  const totalTokens = Number(event.totalTokens || event.inputTokens + event.outputTokens || 0);
  return {
    event_key: usageEventKey(event),
    event_id: String(event.eventId || ""),
    collected_at: String(event.collectedAt || new Date().toISOString()),
    day: String(event.collectedAt || new Date().toISOString()).slice(0, 10),
    provider: String(event.provider || "unknown"),
    model: String(event.model || "unknown"),
    alias: String(event.alias || ""),
    source: String(event.source || ""),
    auth_index: event.authIndex === null || event.authIndex === undefined ? "" : String(event.authIndex),
    input_tokens: Number(event.inputTokens || 0),
    output_tokens: Number(event.outputTokens || 0),
    cached_tokens: Number(event.cachedTokens || 0),
    reasoning_tokens: Number(event.reasoningTokens || 0),
    total_tokens: totalTokens,
    success: event.success ? 1 : 0,
    latency_ms: Number(event.latencyMs || 0),
    payload: JSON.stringify({ ...event, totalTokens }),
  };
}

function dbRowToEvent(row) {
  try {
    return JSON.parse(row.payload);
  } catch {
    return {
      eventId: row.event_id,
      collectedAt: row.collected_at,
      provider: row.provider,
      model: row.model,
      alias: row.alias,
      source: row.source,
      authIndex: row.auth_index || null,
      inputTokens: row.input_tokens,
      outputTokens: row.output_tokens,
      cachedTokens: row.cached_tokens,
      reasoningTokens: row.reasoning_tokens,
      totalTokens: row.total_tokens,
      success: Boolean(row.success),
      latencyMs: row.latency_ms,
      raw: {},
    };
  }
}

function insertUsageEventsSqlite(events) {
  if (!usageDb || !events.length) return 0;
  const insert = usageDb.prepare(`
    INSERT OR IGNORE INTO usage_events (
      event_key, event_id, collected_at, day, provider, model, alias, source, auth_index,
      input_tokens, output_tokens, cached_tokens, reasoning_tokens, total_tokens, success, latency_ms, payload
    ) VALUES (
      $event_key, $event_id, $collected_at, $day, $provider, $model, $alias, $source, $auth_index,
      $input_tokens, $output_tokens, $cached_tokens, $reasoning_tokens, $total_tokens, $success, $latency_ms, $payload
    )
  `);
  let inserted = 0;
  usageDb.exec("BEGIN");
  try {
    for (const event of events) {
      const result = insert.run(eventToDbRow(event));
      inserted += Number(result.changes || 0);
    }
    usageDb.exec("COMMIT");
  } catch (error) {
    usageDb.exec("ROLLBACK");
    throw error;
  }
  return inserted;
}

async function readUsageEventsJsonl(options = {}) {
  const limit = Number(options.limit || 0);
  const start = options.start ? String(options.start) : "";
  const end = options.end ? String(options.end) : "";
  try {
    const text = await fs.readFile(usageLogPath, "utf8");
    const lines = text.trim().split(/\r?\n/).filter(Boolean);
    const byKey = new Map();
    for (const line of lines) {
      const event = JSON.parse(line);
      const day = String(event.collectedAt || "").slice(0, 10);
      if (start && day < start) continue;
      if (end && day > end) continue;
      byKey.set(usageEventKey(event), event);
    }
    const events = [...byKey.values()].sort((a, b) => String(a.collectedAt).localeCompare(String(b.collectedAt)));
    return limit > 0 ? events.slice(-limit) : events;
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function migrateUsageJsonlToSqlite() {
  if (!usageDb) return;
  const events = await readUsageEventsJsonl();
  insertUsageEventsSqlite(events);
}

function authChatgptAccountId(auth) {
  const raw = auth.raw || {};
  const meta = raw.metadata && typeof raw.metadata === "object" ? raw.metadata : {};
  const attrs = raw.attributes && typeof raw.attributes === "object" ? raw.attributes : {};
  if (raw.account_id) return String(raw.account_id);
  if (raw.chatgpt_account_id || raw.chatgptAccountId) return String(raw.chatgpt_account_id || raw.chatgptAccountId);
  const candidates = [raw.id_token, meta.id_token, attrs.id_token]
    .flatMap((value) => [parseMaybeJson(value), parseJwtPayload(value)])
    .filter(Boolean);
  for (const item of candidates) {
    const authBlock = item["https://api.openai.com/auth"] || {};
    const value = item.chatgpt_account_id || item.chatgptAccountId || authBlock.chatgpt_account_id || authBlock.chatgptAccountId;
    if (value) return String(value);
  }
  return "";
}

function quotaResetInfo(seconds) {
  const value = Number(seconds);
  if (!Number.isFinite(value) || value <= 0) return {};
  const resetAt = new Date(Date.now() + value * 1000);
  return {
    resetAfterSeconds: Math.round(value),
    resetAt: resetAt.toISOString(),
  };
}

function quotaWindowFromWham(window, fallbackLabel) {
  if (!window) return null;
  const seconds = Number(window.limit_window_seconds ?? window.limitWindowSeconds ?? 0);
  const usedPercent = Number(window.used_percent ?? window.usedPercent);
  const resetSeconds = window.resets_after_seconds ?? window.resetsAfterSeconds ?? window.reset_after_seconds ?? window.resetAfterSeconds;
  const remainingPercent = Number.isFinite(usedPercent) ? Math.max(0, Math.min(100, 100 - usedPercent)) : null;
  const label = seconds === 18000 ? "5 \u5c0f\u65f6\u9650\u989d" : seconds === 604800 ? "\u5468\u9650\u989d" : fallbackLabel;
  return {
    key: seconds === 18000 ? "5h" : seconds === 604800 ? "week" : fallbackLabel,
    label,
    percent: remainingPercent,
    usedPercent: Number.isFinite(usedPercent) ? usedPercent : null,
    ...quotaResetInfo(resetSeconds),
  };
}
function codexQuotaFromWham(payload) {
  const rate = payload?.rate_limit || payload?.rateLimit || {};
  const primary = quotaWindowFromWham(rate.primary_window || rate.primaryWindow, "5 小时限额");
  const secondary = quotaWindowFromWham(rate.secondary_window || rate.secondaryWindow, "周限额");
  const windows = [primary, secondary].filter(Boolean);
  return windows.length ? {
    windows,
    plan: payload.plan_type || payload.planType || "",
    activeLimit: "wham",
  } : null;
}

async function fetchCodexQuota(auth, managementKey) {
  if (auth.type !== "codex" || auth.authIndex === null || auth.authIndex === undefined) return null;
  const accountId = authChatgptAccountId(auth);
  const header = {
    Authorization: "Bearer $TOKEN$",
    "Content-Type": "application/json",
    "User-Agent": "codex_cli_rs/0.76.0 (Debian 13.0.0; x86_64) WindowsTerminal",
  };
  if (accountId) header["Chatgpt-Account-Id"] = accountId;
  const payload = await managementFetch("/v0/management/api-call", managementKey, {
    method: "POST",
    body: {
      authIndex: auth.authIndex,
      method: "GET",
      url: "https://chatgpt.com/backend-api/wham/usage",
      header,
    },
  });
  const statusCode = Number(payload?.status_code ?? payload?.statusCode ?? 0);
  if (statusCode < 200 || statusCode >= 300) {
    const bodyText = typeof payload.body === "string" ? payload.body : JSON.stringify(payload.body || {});
    return {
      windows: [],
      error: `额度获取失败：${statusCode || "未知状态"} ${bodyText.slice(0, 180)}`,
      statusCode,
      activeLimit: "wham",
    };
  }
  const body = typeof payload.body === "string" ? parseMaybeJson(payload.body) : payload.body;
  return codexQuotaFromWham(body) || {
    windows: [],
    error: "额度接口未返回 5 小时/周限额数据",
    activeLimit: "wham",
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryableQuotaStatus(errorOrQuota) {
  const statusCode = Number(errorOrQuota?.statusCode || 0);
  if ([408, 429, 500, 501, 502, 503, 504].includes(statusCode)) return statusCode;
  const match = String(errorOrQuota?.error || errorOrQuota?.message || "").match(/\b(408|429|500|501|502|503|504)\b/);
  return match ? Number(match[1]) : 0;
}

async function fetchCodexQuotaWithRetry(auth, managementKey) {
  let lastResult = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const result = await fetchCodexQuota(auth, managementKey);
      lastResult = result;
      if (!retryableQuotaStatus(result)) return result;
    } catch (error) {
      const statusMatch = String(error.message || "").match(/\b(400|401|402|403|404|408|409|422|429|500|501|502|503|504)\b/);
      lastResult = { error: error.message, statusCode: error.statusCode || (statusMatch ? Number(statusMatch[1]) : 0) };
      if (!retryableQuotaStatus(lastResult)) return lastResult;
    }
    await sleep(450 + attempt * 350);
  }
  return lastResult;
}

function quotaStatusCode(quota) {
  const direct = Number(quota?.statusCode || 0);
  if (direct) return direct;
  const match = String(quota?.error || quota?.message || "").match(/\b(400|401|402|403|404|408|409|422|429|500|501|502|503|504)\b/);
  return match ? Number(match[1]) : 0;
}

function quotaPercentByKey(quota, key) {
  const window = (quota?.windows || []).find((item) => item?.key === key);
  const percent = Number(window?.percent);
  return Number.isFinite(percent) ? percent : null;
}

function quotaResultClass(quota) {
  const code = quotaStatusCode(quota);
  if ([400, 401, 402, 403, 404, 409, 422].includes(code)) return "abnormal";
  if ([408, 429, 500, 501, 502, 503, 504].includes(code)) return "retryable";
  if (quota?.error) return "abnormal";
  if ((quota?.windows || []).some((item) => Number(item?.percent) <= 0)) return "empty";
  if ((quota?.windows || []).length) return "ok";
  return "unknown";
}

async function appendQuotaSnapshot(auth, quota) {
  const db = await initUsageDb();
  if (!db || auth.authIndex === null || auth.authIndex === undefined || !quota) return;
  const checkedAt = new Date().toISOString();
  quota.checkedAt = checkedAt;
  const row = {
    auth_index: String(auth.authIndex),
    auth_name: String(auth.name || ""),
    provider: String(auth.type || "unknown"),
    group_name: String(auth.group || ""),
    checked_at: checkedAt,
    result_class: quotaResultClass(quota),
    status_code: quotaStatusCode(quota),
    primary_percent: quotaPercentByKey(quota, "5h"),
    weekly_percent: quotaPercentByKey(quota, "week"),
    monthly_percent: quotaPercentByKey(quota, "month"),
    payload: JSON.stringify({ ...quota, checkedAt }),
  };
  db.prepare(`
    INSERT INTO quota_snapshots (
      auth_index, auth_name, provider, group_name, checked_at, result_class, status_code,
      primary_percent, weekly_percent, monthly_percent, payload
    ) VALUES (
      $auth_index, $auth_name, $provider, $group_name, $checked_at, $result_class, $status_code,
      $primary_percent, $weekly_percent, $monthly_percent, $payload
    )
  `).run(row);
}

async function readLatestQuotaSnapshots() {
  const db = await initUsageDb();
  if (!db) return {};
  const rows = db.prepare(`
    SELECT q.*
    FROM quota_snapshots q
    INNER JOIN (
      SELECT auth_index, MAX(checked_at) AS checked_at
      FROM quota_snapshots
      GROUP BY auth_index
    ) latest ON latest.auth_index = q.auth_index AND latest.checked_at = q.checked_at
    ORDER BY q.checked_at DESC
  `).all();
  const latest = {};
  for (const row of rows) {
    let payload = {};
    try {
      payload = JSON.parse(row.payload || "{}");
    } catch {
      payload = {};
    }
    latest[row.auth_index] = {
      ...payload,
      checkedAt: row.checked_at,
      resultClass: row.result_class,
      statusCode: Number(row.status_code || payload.statusCode || 0),
      authName: row.auth_name,
      groupName: row.group_name || "",
    };
  }
  return latest;
}

async function readQuotaSnapshotHistory(authIndex, limit = 20) {
  const db = await initUsageDb();
  if (!db) return [];
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
  const rows = db.prepare(`
    SELECT *
    FROM quota_snapshots
    WHERE auth_index = $auth_index
    ORDER BY checked_at DESC
    LIMIT $limit
  `).all({ auth_index: String(authIndex), limit: safeLimit });
  return rows.map((row) => {
    let payload = {};
    try {
      payload = JSON.parse(row.payload || "{}");
    } catch {
      payload = {};
    }
    return {
      id: row.id,
      authIndex: row.auth_index,
      authName: row.auth_name,
      provider: row.provider,
      groupName: row.group_name || "",
      checkedAt: row.checked_at,
      resultClass: row.result_class,
      statusCode: Number(row.status_code || payload.statusCode || 0),
      primaryPercent: row.primary_percent,
      weeklyPercent: row.weekly_percent,
      monthlyPercent: row.monthly_percent,
      quota: payload,
    };
  });
}

async function readAuthGroups() {
  try {
    return JSON.parse(await fs.readFile(authGroupsPath, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw error;
  }
}

async function writeAuthGroups(groups) {
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(authGroupsPath, JSON.stringify(groups, null, 2), "utf8");
}

function applyAuthGroups(authFiles, groups) {
  return authFiles.map((auth) => ({
    ...auth,
    group: groups[auth.name] || groups[auth.id] || auth.raw?.dashboard_group || auth.raw?.group || "",
  }));
}

function uploadedAuthHints(file) {
  const hints = new Set([file.name]);
  try {
    const parsed = JSON.parse(file.content);
    const objects = Array.isArray(parsed) ? parsed : [parsed];
    for (const item of objects) {
      [
        item?.email,
        item?.account?.email,
        item?.user?.email,
        item?.name,
        item?.filename,
        item?.fileName,
      ].filter(Boolean).forEach((value) => hints.add(String(value)));
    }
  } catch {
    // JSON was already validated by the upload route.
  }
  return [...hints].map((item) => item.toLowerCase());
}

function matchUploadedAuth(authFiles, file) {
  const hints = uploadedAuthHints(file);
  return authFiles.filter((auth) => {
    const values = [auth.name, auth.id, auth.email, auth.label].filter(Boolean).map((item) => String(item).toLowerCase());
    return hints.some((hint) => values.some((value) => value === hint || value.includes(hint) || hint.includes(value)));
  });
}

async function managementUploadAuthFiles(files, managementKeyOverride = "") {
  const config = await readConfig();
  const managementKey = managementKeyOverride || config.managementKey;
  if (!managementKey) {
    const error = new Error("请先输入 CLIProxyAPI 管理密钥");
    error.statusCode = 400;
    throw error;
  }
  const targetHost = config.host && config.host !== "0.0.0.0" ? config.host : "127.0.0.1";
  const url = `http://${targetHost}:${config.port}/v0/management/auth-files`;
  const form = new FormData();
  for (const file of files) {
    form.append("file", new Blob([file.content], { type: "application/json" }), file.name);
  }
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${managementKey}`,
      "X-Management-Key": managementKey,
    },
    body: form,
  });
  const text = await response.text();
  let body = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    // Keep plain-text upload responses visible.
  }
  if (!response.ok) {
    const error = new Error(`Management API ${response.status}: ${typeof body === "string" ? body : JSON.stringify(body)}`);
    error.statusCode = response.status;
    throw error;
  }
  return body;
}

async function writeAuthFilesDirectly(files) {
  const config = await readConfig();
  const authDir = resolveUserPath(config.authDir);
  if (!authDir) throw new Error("config.yaml 未配置 auth-dir");
  await fs.mkdir(authDir, { recursive: true });
  const written = [];
  for (const file of files) {
    const target = path.join(authDir, file.name);
    const resolved = path.resolve(target);
    const root = path.resolve(authDir);
    if (!resolved.startsWith(root + path.sep) && resolved !== root) {
      throw new Error(`非法文件名：${file.name}`);
    }
    await fs.writeFile(resolved, file.content, "utf8");
    written.push(file.name);
  }
  return { status: "ok", written };
}

async function appendUsageEvents(events) {
  if (!events.length) return 0;
  await fs.mkdir(dataDir, { recursive: true });
  const db = await initUsageDb();
  if (db) {
    const inserted = insertUsageEventsSqlite(events);
    if (inserted > 0) {
      const existing = new Set((await readUsageEventsJsonl()).map(usageEventKey));
      const freshForBackup = events.filter((event) => !existing.has(usageEventKey(event)));
      if (freshForBackup.length) {
        await fs.appendFile(usageLogPath, `${freshForBackup.map((event) => JSON.stringify(event)).join("\n")}\n`, "utf8");
      }
    }
    return inserted;
  }
  const existing = new Set((await readUsageEventsJsonl()).map(usageEventKey));
  const fresh = [];
  for (const event of events) {
    const key = usageEventKey(event);
    if (existing.has(key)) continue;
    existing.add(key);
    fresh.push(event);
  }
  if (!fresh.length) return 0;
  await fs.appendFile(usageLogPath, `${fresh.map((event) => JSON.stringify(event)).join("\n")}\n`, "utf8");
  return fresh.length;
}

async function readUsageEvents(options = {}) {
  const limit = Number(options.limit || 0);
  const start = options.start ? String(options.start) : "";
  const end = options.end ? String(options.end) : "";
  const db = await initUsageDb();
  if (!db) return readUsageEventsJsonl(options);
  const where = [];
  const params = {};
  if (start) {
    where.push("day >= $start");
    params.start = start;
  }
  if (end) {
    where.push("day <= $end");
    params.end = end;
  }
  if (limit > 0) {
    const rows = db.prepare(`
      SELECT payload FROM (
        SELECT payload, collected_at FROM usage_events
        ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
        ORDER BY collected_at DESC
        LIMIT ${limit}
      )
      ORDER BY collected_at ASC
    `).all(params);
    return rows.map(dbRowToEvent);
  }
  const rows = db.prepare(`
    SELECT payload FROM usage_events
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY collected_at ASC
  `).all(params);
  return rows.map(dbRowToEvent);
}

function dailyUsage(usageEvents) {
  const byDay = {};
  for (const event of usageEvents) {
    const day = String(event.collectedAt || "").slice(0, 10);
    if (!day) continue;
    const tokens = event.totalTokens || event.inputTokens + event.outputTokens;
    const bucket = byDay[day] ??= { requests: 0, tokens: 0, inputTokens: 0, outputTokens: 0, cachedTokens: 0, reasoningTokens: 0, failed: 0, byModel: {} };
    bucket.requests += 1;
    bucket.tokens += tokens;
    bucket.inputTokens += event.inputTokens;
    bucket.outputTokens += event.outputTokens;
    bucket.cachedTokens += event.cachedTokens;
    bucket.reasoningTokens += event.reasoningTokens;
    const model = event.model || "unknown";
    bucket.byModel[model] = (bucket.byModel[model] || 0) + tokens;
    if (!event.success) bucket.failed += 1;
  }
  return Object.entries(byDay).sort((a, b) => a[0].localeCompare(b[0])).map(([day, item]) => ({
    day,
    ...item,
    cacheHitRate: item.inputTokens ? Math.round((item.cachedTokens / item.inputTokens) * 1000) / 10 : 0,
    successRate: item.requests ? Math.round(((item.requests - item.failed) / item.requests) * 1000) / 10 : null,
  }));
}

function summarize(authFiles, usageEvents) {
  const byProvider = {};
  const byModel = {};
  const byAuthIndex = {};
  const byDay = {};
  let totalTokens = 0;
  let inputTokens = 0;
  let outputTokens = 0;
  let cachedTokens = 0;
  let requestCount = usageEvents.length;
  let failedRequests = 0;

  for (const auth of authFiles) {
    const bucket = byProvider[auth.type] ??= { authCount: 0, enabled: 0, disabled: 0, unavailable: 0, requests: 0, tokens: 0 };
    bucket.authCount += 1;
    if (auth.disabled) bucket.disabled += 1;
    else bucket.enabled += 1;
    if (auth.unavailable) bucket.unavailable += 1;
  }

  for (const event of usageEvents) {
    const tokens = event.totalTokens || event.inputTokens + event.outputTokens;
    totalTokens += tokens;
    inputTokens += event.inputTokens;
    outputTokens += event.outputTokens;
    cachedTokens += event.cachedTokens;
    if (!event.success) failedRequests += 1;
    const providerBucket = byProvider[event.provider] ??= { authCount: 0, enabled: 0, disabled: 0, unavailable: 0, requests: 0, tokens: 0, failed: 0 };
    providerBucket.requests += 1;
    providerBucket.tokens += tokens;
    if (!event.success) providerBucket.failed += 1;
    const modelBucket = byModel[event.model] ??= { requests: 0, tokens: 0 };
    modelBucket.requests += 1;
    modelBucket.tokens += tokens;
    if (event.authIndex !== null && event.authIndex !== undefined) {
      const authBucket = byAuthIndex[event.authIndex] ??= { requests: 0, tokens: 0, failed: 0, latestAt: "" };
      authBucket.requests += 1;
      authBucket.tokens += tokens;
      if (!event.success) authBucket.failed += 1;
      if (!authBucket.latestAt || String(event.collectedAt) > String(authBucket.latestAt)) authBucket.latestAt = event.collectedAt;
    }
    const day = String(event.collectedAt).slice(0, 10);
    const dayBucket = byDay[day] ??= { requests: 0, tokens: 0, inputTokens: 0, outputTokens: 0, cachedTokens: 0, reasoningTokens: 0, failed: 0 };
    dayBucket.requests += 1;
    dayBucket.tokens += tokens;
    dayBucket.inputTokens += event.inputTokens;
    dayBucket.outputTokens += event.outputTokens;
    dayBucket.cachedTokens += event.cachedTokens;
    dayBucket.reasoningTokens += event.reasoningTokens;
    if (!event.success) dayBucket.failed += 1;
  }

  return {
    authTotal: authFiles.length,
    authEnabled: authFiles.filter((item) => !item.disabled).length,
    authDisabled: authFiles.filter((item) => item.disabled).length,
    authUnavailable: authFiles.filter((item) => item.unavailable).length,
    requestCount,
    failedRequests,
    successRate: requestCount ? Math.round(((requestCount - failedRequests) / requestCount) * 1000) / 10 : null,
    totalTokens,
    inputTokens,
    outputTokens,
    cachedTokens,
    byProvider,
    byModel,
    byAuthIndex,
    byDay,
  };
}

async function jsonResponse(res, data, statusCode = 200) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

async function staticResponse(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
  const resolved = path.normalize(path.join(publicDir, pathname));
  if (!resolved.startsWith(publicDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  try {
    const body = await fs.readFile(resolved);
    const ext = path.extname(resolved).toLowerCase();
    const type = ext === ".html" ? "text/html; charset=utf-8" : ext === ".css" ? "text/css; charset=utf-8" : ext === ".js" ? "text/javascript; charset=utf-8" : "application/octet-stream";
    res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (url.pathname === "/api/health") {
      const config = await readConfig();
      await jsonResponse(res, { ok: true, cliProxyPort: config.port, dashboardPort });
      return;
    }

    if (url.pathname === "/api/snapshot") {
      const managementKey = req.headers["x-dashboard-management-key"] || "";
      const start = url.searchParams.get("start") || "";
      const end = url.searchParams.get("end") || "";
      const authPayload = await managementFetch("/v0/management/auth-files", managementKey);
      const groups = await readAuthGroups();
      const authFiles = applyAuthGroups(normalizeAuthFiles(authPayload), groups);
      let newUsageEventCount = 0;
      try {
        const usagePayload = await managementFetch("/v0/management/usage-queue?count=1000", managementKey);
        newUsageEventCount = await appendUsageEvents(normalizeUsageEvents(usagePayload));
      } catch {
        newUsageEventCount = 0;
      }
      const usageEvents = await readUsageEvents({ start, end });
      const summary = summarize(authFiles, usageEvents);
      const quotaSnapshots = await readLatestQuotaSnapshots();
      await jsonResponse(res, {
        collectedAt: new Date().toISOString(),
        newUsageEvents: newUsageEventCount,
        usageRange: { start, end },
        dailyUsage: dailyUsage(usageEvents),
        quotaSnapshots,
        summary,
        authFiles,
        recentUsage: usageEvents.slice(-1000).reverse(),
      });
      return;
    }

    if (url.pathname === "/api/usage/daily") {
      const start = url.searchParams.get("start") || "";
      const end = url.searchParams.get("end") || "";
      const usageEvents = await readUsageEvents({ start, end });
      await jsonResponse(res, {
        ok: true,
        range: { start, end },
        days: dailyUsage(usageEvents),
        total: summarize([], usageEvents),
      });
      return;
    }

    if (url.pathname === "/api/quota-snapshots") {
      const authIndex = url.searchParams.get("authIndex") || "";
      const limit = url.searchParams.get("limit") || "20";
      if (!authIndex) {
        await jsonResponse(res, { ok: false, error: "缺少 authIndex" }, 400);
        return;
      }
      const snapshots = await readQuotaSnapshotHistory(authIndex, limit);
      await jsonResponse(res, { ok: true, authIndex, snapshots });
      return;
    }

    if (url.pathname === "/api/quotas/codex" && req.method === "POST") {
      const managementKey = req.headers["x-dashboard-management-key"] || "";
      const body = await readJsonBody(req);
      const requested = Array.isArray(body?.accounts) ? body.accounts : [];
      const indexes = new Set(requested.map((item) => String(item.authIndex)).filter((item) => item && item !== "null" && item !== "undefined"));
      const names = new Set(requested.map((item) => String(item.name || "")).filter(Boolean));
      if (!indexes.size && !names.size) {
        await jsonResponse(res, { ok: false, error: "缺少要刷新的账号" }, 400);
        return;
      }
      const authPayload = await managementFetch("/v0/management/auth-files", managementKey);
      const groups = await readAuthGroups();
      const authFiles = applyAuthGroups(normalizeAuthFiles(authPayload), groups).filter((auth) => (
        auth.type === "codex"
        && !auth.disabled
        && (indexes.has(String(auth.authIndex)) || names.has(String(auth.name)))
      ));
      const quotas = {};
      for (const auth of authFiles) {
        const quota = await fetchCodexQuotaWithRetry(auth, managementKey);
        quotas[String(auth.authIndex)] = quota;
        await appendQuotaSnapshot(auth, quota);
        await sleep(120);
      }
      await jsonResponse(res, { ok: true, quotas, refreshed: authFiles.length });
      return;
    }

    if (url.pathname === "/api/auth-files/delete" && req.method === "POST") {
      const managementKey = req.headers["x-dashboard-management-key"] || "";
      const body = await readJsonBody(req);
      const names = Array.isArray(body?.names) ? body.names.filter(Boolean).map(String) : [];
      if (!names.length) {
        await jsonResponse(res, { ok: false, error: "缺少要删除的账号文件名" }, 400);
        return;
      }
      const result = await managementFetch("/v0/management/auth-files", managementKey, {
        method: "DELETE",
        body: { names },
      });
      const groups = await readAuthGroups();
      let changed = false;
      names.forEach((name) => {
        if (Object.prototype.hasOwnProperty.call(groups, name)) {
          delete groups[name];
          changed = true;
        }
      });
      if (changed) await writeAuthGroups(groups);
      await jsonResponse(res, { ok: true, result });
      return;
    }

    if (url.pathname === "/api/auth-files/toggle" && req.method === "POST") {
      const managementKey = req.headers["x-dashboard-management-key"] || "";
      const body = await readJsonBody(req);
      const name = String(body?.name || "").trim();
      const disabled = Boolean(body?.disabled);
      if (!name) {
        await jsonResponse(res, { ok: false, error: "缺少要切换的账号文件名" }, 400);
        return;
      }
      const result = await managementFetch("/v0/management/auth-files", managementKey, {
        method: "PATCH",
        body: { name, disabled },
      });
      await jsonResponse(res, { ok: true, result });
      return;
    }

    if (url.pathname === "/api/auth-files/upload" && req.method === "POST") {
      const managementKey = req.headers["x-dashboard-management-key"] || "";
      const body = await readJsonBody(req);
      const groupName = String(body?.groupName || "").trim();
      const files = Array.isArray(body?.files) ? body.files : [];
      const cleanFiles = files.map((file, index) => ({
        name: path.basename(String(file?.name || `auth-${index + 1}.json`)).replace(/[^\w.\-\u4e00-\u9fa5]/g, "_"),
        content: String(file?.content || ""),
      })).filter((file) => file.name.toLowerCase().endsWith(".json") && file.content.trim());
      if (!cleanFiles.length) {
        await jsonResponse(res, { ok: false, error: "请选择有效的 JSON 账号文件" }, 400);
        return;
      }
      for (const file of cleanFiles) {
        try {
          JSON.parse(file.content);
        } catch {
          await jsonResponse(res, { ok: false, error: `${file.name} 不是有效 JSON` }, 400);
          return;
        }
      }
      const result = await managementUploadAuthFiles(cleanFiles, managementKey);
      const uploaded = Number(result?.uploaded ?? result?.files?.length ?? cleanFiles.length);
      const failed = Array.isArray(result?.failed) ? result.failed : [];
      if (uploaded <= 0 && failed.length) {
        await jsonResponse(res, { ok: false, error: `上传失败：${failed.map((item) => item.name || item.file || item.error || item).join("；")}`, result }, 400);
        return;
      }
      const authPayload = await managementFetch("/v0/management/auth-files", managementKey);
      let authFiles = normalizeAuthFiles(authPayload);
      const matchedNames = new Set();
      cleanFiles.forEach((file) => {
        matchUploadedAuth(authFiles, file).forEach((auth) => matchedNames.add(auth.name));
      });
      if (!matchedNames.size) {
        const direct = await writeAuthFilesDirectly(cleanFiles);
        const retryPayload = await managementFetch("/v0/management/auth-files", managementKey);
        authFiles = normalizeAuthFiles(retryPayload);
        cleanFiles.forEach((file) => {
          matchUploadedAuth(authFiles, file).forEach((auth) => matchedNames.add(auth.name));
        });
        if (!matchedNames.size) {
          await jsonResponse(res, {
            ok: false,
            error: "已写入 auth-dir，但管理列表仍未识别该 JSON。请确认文件是 CLIProxyAPI 支持的账号 JSON 格式。",
            result,
            direct,
          }, 409);
          return;
        }
      }
      if (groupName) {
        const groups = await readAuthGroups();
        cleanFiles.forEach((file) => {
          groups[file.name] = groupName;
        });
        matchedNames.forEach((name) => {
          groups[name] = groupName;
        });
        await writeAuthGroups(groups);
      }
      await jsonResponse(res, { ok: true, uploaded, synced: matchedNames.size, files: [...matchedNames], groupName, result });
      return;
    }

    await staticResponse(req, res);
  } catch (error) {
    await jsonResponse(res, { ok: false, error: error.message }, error.statusCode || 500);
  }
});

server.listen(dashboardPort, bindHost, () => {
  console.log(`CLIProxyAPI Dashboard Lite listening at http://${bindHost}:${dashboardPort}`);
});
