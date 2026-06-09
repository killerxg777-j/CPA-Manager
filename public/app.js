const state = {
  snapshot: null,
  view: "dashboard",
  selectedProvider: null,
  accountPage: 1,
  accountMatrixPage: 1,
  usagePage: 1,
  accountPageSize: 6,
  usagePageSize: 6,
  usageFilter: "all",
  usageSort: "recent",
  accountSort: "priority",
  usageStartDate: "",
  usageEndDate: "",
  trendRange: "day",
  groupFilter: "",
  quotaByAuthIndex: {},
  quotaRefreshKey: "",
  isFullQuotaRefreshing: false,
  hasFullQuotaScan: false,
};

const knownProviders = ["codex", "claude", "gemini", "openai", "kimi", "xai", "antigravity"];

const els = {
  pageTitle: document.querySelector("#pageTitle"),
  subtitle: document.querySelector("#subtitle"),
  topHealth: document.querySelector("#topHealth"),
  topHealthSub: document.querySelector("#topHealthSub"),
  loginOverlay: document.querySelector("#loginOverlay"),
  loginKeyInput: document.querySelector("#loginKeyInput"),
  loginButton: document.querySelector("#loginButton"),
  lockButton: document.querySelector("#lockButton"),
  errorBox: document.querySelector("#errorBox"),
  navItems: [...document.querySelectorAll(".navItem")],
  sideAuthTotal: document.querySelector("#sideAuthTotal"),
  sideTokenTotal: document.querySelector("#sideTokenTotal"),
  views: {
    dashboard: document.querySelector("#dashboardView"),
    accounts: document.querySelector("#accountsView"),
    accountMatrix: document.querySelector("#accountMatrixView"),
    usage: document.querySelector("#usageView"),
    channels: document.querySelector("#channelsView"),
  },
  authTotal: document.querySelector("#authTotal"),
  authEnabled: document.querySelector("#authEnabled"),
  authDisabled: document.querySelector("#authDisabled"),
  authUnavailable: document.querySelector("#authUnavailable"),
  authTotalHint: document.querySelector("#authTotalHint"),
  requestCount: document.querySelector("#requestCount"),
  successRate: document.querySelector("#successRate"),
  totalTokens: document.querySelector("#totalTokens"),
  tokenBreakdown: document.querySelector("#tokenBreakdown"),
  providerCount: document.querySelector("#providerCount"),
  providerCards: document.querySelector("#providerCards"),
  healthRing: document.querySelector("#healthRing"),
  healthScore: document.querySelector("#healthScore"),
  trendChart: document.querySelector("#trendChart"),
  trendSubtitle: document.querySelector("#trendSubtitle"),
  trendControls: document.querySelector("#trendControls"),
  modelDonut: document.querySelector("#modelDonut"),
  modelBars: document.querySelector("#modelBars"),
  topAccounts: document.querySelector("#topAccounts"),
  recentMini: document.querySelector("#recentMini"),
  accountCount: document.querySelector("#accountCount"),
  accountRows: document.querySelector("#accountRows"),
  accountCards: document.querySelector("#accountCards"),
  accountPager: document.querySelector("#accountPager"),
  accountMatrixPager: document.querySelector("#accountMatrixPager"),
  searchInput: document.querySelector("#searchInput"),
  providerFilter: document.querySelector("#providerFilter"),
  stateFilter: document.querySelector("#stateFilter"),
  accountSort: document.querySelector("#accountSort"),
  groupFilter: document.querySelector("#groupFilter"),
  uploadGroupName: document.querySelector("#uploadGroupName"),
  uploadJsonInput: document.querySelector("#uploadJsonInput"),
  uploadJsonButton: document.querySelector("#uploadJsonButton"),
  uploadFileStatus: document.querySelector("#uploadFileStatus"),
  deleteProblemButton: document.querySelector("#deleteProblemButton"),
  deleteGroupButton: document.querySelector("#deleteGroupButton"),
  deleteFilteredButton: document.querySelector("#deleteFilteredButton"),
  currentPageQuotaButton: document.querySelector("#currentPageQuotaButton"),
  usageRequestCount: document.querySelector("#usageRequestCount"),
  usageTokenTotal: document.querySelector("#usageTokenTotal"),
  usageTokenBreakdown: document.querySelector("#usageTokenBreakdown"),
  usageSuccessRate: document.querySelector("#usageSuccessRate"),
  usageTable: document.querySelector("#usageTable"),
  usageTableHead: document.querySelector("#usageTableHead"),
  usagePager: document.querySelector("#usagePager"),
  usageFilters: document.querySelector("#usageFilters"),
  usageSort: document.querySelector("#usageSort"),
  usageStartDate: document.querySelector("#usageStartDate"),
  usageEndDate: document.querySelector("#usageEndDate"),
  usageQueryButton: document.querySelector("#usageQueryButton"),
  channelSummary: document.querySelector("#channelSummary"),
  channelSubtitle: document.querySelector("#channelSubtitle"),
  channelCards: document.querySelector("#channelCards"),
  channelDetail: document.querySelector("#channelDetail"),
  channelBackButton: document.querySelector("#channelBackButton"),
};

const refreshButtons = [...document.querySelectorAll("[data-refresh]")];

const titles = {
  dashboard: ["\u4eea\u8868\u76d8", "\u8d26\u53f7\u6c60\u7684\u5168\u5c40\u6982\u89c8\u3001\u8d8b\u52bf\u548c\u5065\u5eb7\u5ea6"],
  accounts: ["\u8d26\u53f7\u7ba1\u7406", "\u7b5b\u9009\u3001\u89c2\u5bdf\u6bcf\u4e2a\u8d26\u53f7\u7684\u72b6\u6001\u548c\u7528\u91cf"],
  accountMatrix: ["\u5065\u5eb7\u77e9\u9635", "\u4ee5\u5361\u7247\u89c6\u56fe\u89c2\u5bdf\u8d26\u53f7\u5065\u5eb7\u5ea6\u548c\u989d\u5ea6"],
  usage: ["\u4f7f\u7528\u8bb0\u5f55", "\u67e5\u770b\u4ee3\u7406\u8bf7\u6c42\u3001\u6a21\u578b\u548c Token \u6d88\u8017"],
  channels: ["\u6e20\u9053\u72b6\u6001", "\u6309\u5e73\u53f0\u89c2\u5bdf\u53ef\u7528\u7387\u3001\u9650\u989d\u548c\u964d\u7ea7\u98ce\u9669"],
};

function fmt(value) {
  return new Intl.NumberFormat("zh-CN").format(value ?? 0);
}

function compact(value) {
  return new Intl.NumberFormat("zh-CN", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value ?? 0);
}

function pct(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return "--";
  return `${Math.round(value * 10) / 10}%`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[char]);
}

function showError(message) {
  els.errorBox.textContent = message;
  els.errorBox.classList.remove("hidden");
}

function clearError() {
  els.errorBox.textContent = "";
  els.errorBox.classList.add("hidden");
}

function trendTooltipNode() {
  let node = document.querySelector("#trendTooltip");
  if (!node) {
    node = document.createElement("div");
    node.id = "trendTooltip";
    node.className = "trendTooltip hidden";
    document.body.appendChild(node);
  }
  return node;
}

function attachTrendTooltips() {
  const tooltip = trendTooltipNode();
  els.trendChart?.querySelectorAll("[data-trend-tooltip]").forEach((node) => {
    node.addEventListener("mousemove", (event) => {
      const lines = String(node.dataset.trendTooltip || "").split("\n").filter(Boolean);
      tooltip.innerHTML = lines.map((line, index) => index ? `<span>${escapeHtml(line)}</span>` : `<b>${escapeHtml(line)}</b>`).join("");
      tooltip.classList.remove("hidden");
      const rect = tooltip.getBoundingClientRect();
      const left = Math.min(window.innerWidth - rect.width - 12, event.clientX + 14);
      const top = Math.min(window.innerHeight - rect.height - 12, event.clientY + 14);
      tooltip.style.left = `${Math.max(12, left)}px`;
      tooltip.style.top = `${Math.max(12, top)}px`;
    });
    node.addEventListener("mouseleave", () => {
      tooltip.classList.add("hidden");
    });
  });
}

function syncRefreshButtonLabels() {
  refreshButtons.filter((button) => button.dataset.refresh !== "quota").forEach((button) => {
    button.textContent = state.view === "accounts" ? "全量核验" : "刷新";
  });
}

function setView(view) {
  state.view = view;
  els.navItems.forEach((item) => item.classList.toggle("active", item.dataset.view === view));
  Object.entries(els.views).forEach(([name, node]) => node.classList.toggle("active", name === view));
  els.pageTitle.textContent = titles[view][0];
  if (!state.snapshot) els.subtitle.textContent = titles[view][1];
  syncRefreshButtonLabels();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function paginate(items, page, pageSize) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.max(1, Math.min(page, totalPages));
  return {
    page: safePage,
    totalPages,
    items: items.slice((safePage - 1) * pageSize, safePage * pageSize),
  };
}

function renderPager(node, page, totalPages, total, onPage) {
  if (!node) return;
  const canPrev = page > 1;
  const canNext = page < totalPages;
  const pages = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let i = start; i <= end; i += 1) pages.push(i);
  node.innerHTML = `
    <div class="pagerInfo">\u5171 ${fmt(total)} \u6761 \u00b7 \u7b2c ${page} / ${totalPages} \u9875</div>
    <div class="pagerControls">
      <button data-page="${page - 1}" ${canPrev ? "" : "disabled"} type="button">\u4e0a\u4e00\u9875</button>
      ${start > 1 ? `<span>...</span>` : ""}
      ${pages.map((item) => `<button class="${item === page ? "active" : ""}" data-page="${item}" type="button">${item}</button>`).join("")}
      ${end < totalPages ? `<span>...</span>` : ""}
      <label class="pagerJump"><span>跳至</span><input type="number" min="1" max="${totalPages}" value="${page}" inputmode="numeric"><em>页</em></label>
      <button data-page="${page + 1}" ${canNext ? "" : "disabled"} type="button">\u4e0b\u4e00\u9875</button>
    </div>`;
  node.querySelectorAll("button[data-page]").forEach((button) => button.addEventListener("click", () => onPage(Number(button.dataset.page))));
  const jumpInput = node.querySelector(".pagerJump input");
  if (jumpInput) {
    const jump = () => {
      const target = Math.max(1, Math.min(totalPages, Number(jumpInput.value || page)));
      if (target !== page) onPage(target);
    };
    jumpInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") jump();
    });
    jumpInput.addEventListener("change", jump);
  }
}

function setLoginVisible(visible) {
  els.loginOverlay.classList.toggle("hidden", !visible);
  if (visible) {
    els.loginKeyInput.value = "";
    setTimeout(() => els.loginKeyInput.focus(), 60);
  }
}

function providerEntries(summary) {
  const merged = { ...(summary.byProvider || {}) };
  knownProviders.forEach((name) => {
    if (!merged[name]) merged[name] = { authCount: 0, enabled: 0, disabled: 0, unavailable: 0, requests: 0, tokens: 0 };
  });
  return Object.entries(merged).sort((a, b) => {
    const emptyDelta = Number(a[1].authCount === 0) - Number(b[1].authCount === 0);
    if (emptyDelta) return emptyDelta;
    const authDelta = b[1].authCount - a[1].authCount;
    return authDelta || b[1].tokens - a[1].tokens;
  });
}

function modelEntries(summary) {
  return Object.entries(summary.byModel || {}).sort((a, b) => b[1].tokens - a[1].tokens);
}

function authUsage(auth) {
  const byAuthIndex = state.snapshot?.summary?.byAuthIndex || {};
  if (auth.authIndex === null || auth.authIndex === undefined) return null;
  const usage = byAuthIndex[auth.authIndex] || {};
  const quota = state.quotaByAuthIndex[String(auth.authIndex)];
  return quota ? { ...usage, quota } : (byAuthIndex[auth.authIndex] || null);
}

function primaryQuotaWindow(source) {
  const windows = source?.quota?.windows || [];
  return windows.find((item) => item.key === "5h" || String(item.label || "").includes("5 小时")) || windows[0] || null;
}

function isQuotaEmpty(source) {
  const primary = primaryQuotaWindow(source);
  if (!primary) return false;
  const percent = Number(primary.percent);
  return Number.isFinite(percent) && percent <= 0;
}

function healthForAuth(auth) {
  const usage = authUsage(auth);
  if (usage?.quota?.error) return quotaErrorCode(usage.quota) === 502 ? 60 : 20;
  if (isQuotaEmpty(usage)) return 15;
  const requests = usage?.requests ?? auth.recentRequests?.length ?? 0;
  const failed = usage?.failed ?? auth.failed ?? 0;
  const success = requests ? Math.max(0, 100 - (failed / requests) * 100) : null;
  if (auth.disabled) return 0;
  if (auth.unavailable) return Math.max(0, Math.round(success ?? 35));
  const status = String(auth.status || "").toLowerCase();
  if (["error", "failed", "invalid", "expired"].some((item) => status.includes(item))) return Math.max(0, Math.round(success ?? 30));
  if (success === null) return null;
  let score = success;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function healthClass(score) {
  if (score === null || score === undefined) return "unknown";
  if (score >= 85) return "ok";
  if (score >= 60) return "warn";
  return "bad";
}

function authStatusInfo(auth) {
  if (auth.disabled) return { label: "\u505c\u7528", className: "warn", real: true };
  if (auth.unavailable) return { label: "\u4e0d\u53ef\u7528", className: "bad", real: true };
  const usage = authUsage(auth);
  if (usage?.quota?.error) {
    const statusCode = quotaErrorCode(usage.quota);
    if (statusCode === 502) return { label: "额度待重试 502", className: "warn", real: true };
    return { label: statusCode ? `额度异常 ${statusCode}` : "额度异常", className: "bad", real: true };
  }
  if (isQuotaEmpty(usage)) return { label: "额度空", className: "bad", real: true };
  const status = String(auth.status || "").toLowerCase();
  if (["ok", "healthy", "success", "ready", "available"].includes(status)) return { label: "\u53ef\u7528", className: "ok", real: true };
  if (["error", "failed", "invalid", "expired"].some((item) => status.includes(item))) return { label: auth.status || "\u5f02\u5e38", className: "bad", real: true };
  const requests = usage?.requests ?? auth.recentRequests?.length ?? 0;
  const failed = usage?.failed ?? auth.failed ?? 0;
  if (requests) {
    const rate = ((requests - failed) / requests) * 100;
    if (rate < 80) return { label: "\u8bf7\u6c42\u5f02\u5e38", className: "warn", real: true };
    return { label: "\u6709\u8bf7\u6c42", className: "ok", real: true };
  }
  return { label: "无状态字段", className: "neutral", real: false };
}


function providerClass(provider) {
  const value = String(provider || "").toLowerCase();
  if (value.includes("claude")) return "providerClaude";
  if (value.includes("gemini")) return "providerGemini";
  if (value.includes("kimi")) return "providerKimi";
  if (value.includes("xai") || value.includes("grok")) return "providerXai";
  if (value.includes("antigravity")) return "providerAntigravity";
  if (value.includes("openai")) return "providerOpenai";
  return "providerCodex";
}

function poolHealth(summary) {
  if (!summary.authTotal) return 0;
  const problemCount = (state.snapshot?.authFiles || []).filter(isProblemAuth).length;
  const enabledRatio = summary.authEnabled / summary.authTotal;
  const unavailablePenalty = problemCount / summary.authTotal;
  const disabledPenalty = summary.authDisabled / summary.authTotal;
  const success = summary.successRate ?? 85;
  return Math.max(0, Math.min(100, Math.round((enabledRatio * 55) + (success * 0.45) - (unavailablePenalty * 30) - (disabledPenalty * 15))));
}

function statusBadge(auth) {
  const info = authStatusInfo(auth);
  return `<span class="badge ${info.className}">${escapeHtml(info.label)}</span>`;
}


function renderMetrics(summary) {
  const health = poolHealth(summary);
  const problemCount = (state.snapshot?.authFiles || []).filter(isProblemAuth).length;
  els.authTotal.textContent = fmt(summary.authTotal);
  els.authEnabled.textContent = fmt(summary.authEnabled);
  els.authUnavailable.textContent = fmt(problemCount);
  els.authDisabled.textContent = fmt(summary.authDisabled);
  els.authTotalHint.textContent = `${fmt(summary.authEnabled)} \u542f\u7528 / ${fmt(summary.authDisabled)} \u505c\u7528`;
  els.requestCount.textContent = fmt(summary.requestCount);
  els.successRate.textContent = pct(summary.successRate);
  els.totalTokens.textContent = compact(summary.totalTokens);
  els.tokenBreakdown.textContent = `\u8f93\u5165 ${compact(summary.inputTokens)} / \u8f93\u51fa ${compact(summary.outputTokens)}`;
  els.healthRing.style.setProperty("--score", health);
  els.healthScore.textContent = health;
  els.topHealth.textContent = `\u5065\u5eb7\u5ea6 ${health}`;
  els.topHealthSub.textContent = `${summary.authEnabled} \u4e2a\u8d26\u53f7\u5728\u7ebf \u00b7 ${summary.requestCount} \u6b21\u8bf7\u6c42`;
  document.querySelector(".cyberStatus").className = `cyberStatus ${healthClass(health)}`;
  els.sideAuthTotal.textContent = fmt(summary.authTotal);
  els.sideTokenTotal.textContent = compact(summary.totalTokens);
}

function renderProviders(summary) {
  const entries = providerEntries(summary);
  const providerProblems = (state.snapshot?.authFiles || []).reduce((acc, auth) => {
    if (isProblemAuth(auth)) acc[auth.type] = (acc[auth.type] || 0) + 1;
    return acc;
  }, {});
  const visibleEntries = entries.slice(0, 2);
  els.providerCount.textContent = `${entries.length} \u4e2a\u5e73\u53f0 \u00b7 \u663e\u793a ${visibleEntries.length} \u4e2a`;
  els.providerCards.innerHTML = visibleEntries.map(([name, item]) => {
    const problemCount = providerProblems[name] ?? item.unavailable;
    const available = item.authCount ? Math.max(0, Math.round(((item.enabled - problemCount) / item.authCount) * 100)) : 0;
    return `<button class="providerCard ${providerClass(name)}" type="button" data-provider="${escapeHtml(name)}">
      <div class="providerTop"><div class="providerMark">${escapeHtml(name.slice(0, 2).toUpperCase())}</div><div><b>${escapeHtml(name)}</b><span>${fmt(item.authCount)} \u4e2a\u8d26\u53f7</span></div><em class="${available >= 80 ? "okText" : available >= 50 ? "warnText" : "badText"}">${available}%</em></div>
      <div class="providerMeter"><i style="width:${Math.max(2, available)}%"></i></div>
      <div class="providerMiniGrid"><div><span>\u542f\u7528</span><strong>${fmt(item.enabled)}</strong></div><div><span>\u5f02\u5e38</span><strong>${fmt(problemCount)}</strong></div><div><span>\u8bf7\u6c42</span><strong>${fmt(item.requests)}</strong></div><div><span>Token</span><strong>${compact(item.tokens)}</strong></div></div>
    </button>`;
  }).join("") || `<div class="emptyState">\u6682\u65e0\u5e73\u53f0\u6570\u636e</div>`;
  const current = els.providerFilter.value;
  els.providerFilter.innerHTML = `<option value="">\u5168\u90e8 Provider</option>${entries.map(([name]) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("")}`;
  els.providerFilter.value = current;
  if (els.groupFilter) {
    const groupCurrent = els.groupFilter.value;
    const groups = [...new Set((state.snapshot?.authFiles || []).map((auth) => auth.group).filter(Boolean))].sort();
    els.groupFilter.innerHTML = `<option value="">全部分组</option>${groups.map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("")}`;
    els.groupFilter.value = groupCurrent;
  }
  [...els.providerCards.querySelectorAll(".providerCard")].forEach((card) => card.addEventListener("click", () => { state.selectedProvider = card.dataset.provider; setView("channels"); renderChannels(state.snapshot.summary); }));
}

function renderTrend(summary) {
  const daily = Array.isArray(state.snapshot?.dailyUsage) ? state.snapshot.dailyUsage : [];
  const base = daily.length
    ? daily.map((item) => [item.day, item])
    : Object.entries(summary.byDay || {}).sort((a, b) => a[0].localeCompare(b[0]));
  const entries = trendEntries(base, state.trendRange);
  if (!entries.length) {
    els.trendChart.innerHTML = `<div class="emptyState">暂无趋势数据</div>`;
    return;
  }
  if (els.trendSubtitle) {
    els.trendSubtitle.textContent = state.trendRange === "week" ? "按周统计" : state.trendRange === "month" ? "按月统计" : "按日统计";
  }
  if (state.trendRange === "month") {
    renderMonthlyTrend(entries);
    return;
  }
  const max = Math.max(1, ...entries.flatMap(([, item]) => [
    Number(item.inputTokens || 0),
    Number(item.outputTokens || 0),
    Number(item.cachedTokens || 0),
    Number(item.reasoningTokens || 0),
  ]));
  const total = entries.reduce((sum, [, item]) => sum + Number(item.tokens || 0), 0);
  const requests = entries.reduce((sum, [, item]) => sum + Number(item.requests || 0), 0);
  const inputTotal = entries.reduce((sum, [, item]) => sum + Number(item.inputTokens || 0), 0);
  const outputTotal = entries.reduce((sum, [, item]) => sum + Number(item.outputTokens || 0), 0);
  const cacheTotal = entries.reduce((sum, [, item]) => sum + Number(item.cachedTokens || 0), 0);
  const cacheRate = inputTotal ? (cacheTotal / inputTotal) * 100 : 0;
  const yTicks = [max, max * 0.75, max * 0.5, max * 0.25, 0];
  const plot = { left: 62, top: 34, width: 398, height: 132 };
  const xFor = (index) => plot.left + (entries.length === 1 ? plot.width / 2 : index * (plot.width / (entries.length - 1)));
  const yFor = (value) => plot.top + plot.height - (Number(value || 0) / max) * plot.height;
  const yrFor = (value) => plot.top + plot.height - (Math.max(0, Math.min(100, Number(value || 0))) / 100) * plot.height;
  const pointItems = entries.map(([day, item]) => ({
    day,
    item,
    cacheHitRate: Number(item.cacheHitRate ?? (item.inputTokens ? (item.cachedTokens / item.inputTokens) * 100 : 0)),
  }));
  const series = [
    { key: "inputTokens", label: "输入", cls: "input" },
    { key: "outputTokens", label: "输出", cls: "output" },
    { key: "cachedTokens", label: "缓存写入", cls: "cache" },
    { key: "reasoningTokens", label: "推理/读取", cls: "read" },
  ];
  const valueFor = (point, key) => key === "cacheHitRate" ? point.cacheHitRate : Number(point.item[key] || 0);
  const lineFor = (key, rightAxis = false) => pointItems.map((point, index) => `${xFor(index)},${rightAxis ? yrFor(valueFor(point, key)) : yFor(valueFor(point, key))}`).join(" ");
  const trendDetailTitle = (point) => {
    const label = state.trendRange === "week" ? `${point.day} 周` : point.day;
    return [
      label,
      `总 Token ${fmt(point.item.tokens || 0)}`,
      `输入 ${fmt(point.item.inputTokens || 0)}`,
      `输出 ${fmt(point.item.outputTokens || 0)}`,
      `缓存写入 ${fmt(point.item.cachedTokens || 0)}`,
      `推理/读取 ${fmt(point.item.reasoningTokens || 0)}`,
      `缓存命中率 ${pct(point.cacheHitRate)}`,
      `请求 ${fmt(point.item.requests || 0)}`,
    ].join("\n");
  };
  const dotsFor = (key, cls, rightAxis = false) => pointItems.map((point, index) => {
    const value = valueFor(point, key);
    const label = rightAxis ? pct(value) : compact(value);
    return `<circle class="trendPoint ${cls}" cx="${xFor(index)}" cy="${rightAxis ? yrFor(value) : yFor(value)}" r="3.3"><title>${point.day} · ${label}</title></circle>`;
  }).join("");
  const inputLine = lineFor("inputTokens");
  const inputArea = `${plot.left},${plot.top + plot.height} ${inputLine} ${plot.left + plot.width},${plot.top + plot.height}`;
  const hitRateLine = lineFor("cacheHitRate", true);
  const hitWidth = entries.length > 1 ? Math.max(24, plot.width / (entries.length - 1) * 0.7) : 84;
  const hitZones = pointItems.map((point, index) => `<rect class="trendHitZone" data-trend-tooltip="${escapeHtml(trendDetailTitle(point))}" x="${xFor(index) - hitWidth / 2}" y="${plot.top - 12}" width="${hitWidth}" height="${plot.height + 44}"></rect>`).join("");
  const xLabels = pointItems.map((point, index) => `<text class="axisText xAxisText" x="${xFor(index)}" y="${plot.top + plot.height + 40}" text-anchor="middle">${shortTrendLabel(point.day)}</text>`).join("");
  els.trendChart.innerHTML = `
    <div class="trendLegend">
      ${series.map((item) => `<span class="${item.cls}"><i></i>${item.label}</span>`).join("")}
      <span class="hit"><i></i>缓存命中率</span>
    </div>
    <svg viewBox="0 0 520 230" role="img" aria-label="Token usage trend">
      <defs>
        <linearGradient id="trendInputFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.30" />
          <stop offset="100%" stop-color="#3b82f6" stop-opacity="0.03" />
        </linearGradient>
      </defs>
      <line class="axisLine" x1="${plot.left - 8}" y1="${plot.top}" x2="${plot.left - 8}" y2="${plot.top + plot.height + 12}" />
      <line class="axisLine" x1="${plot.left - 8}" y1="${plot.top + plot.height}" x2="${plot.left + plot.width + 20}" y2="${plot.top + plot.height}" />
      <line class="axisLine rightAxis" x1="${plot.left + plot.width + 20}" y1="${plot.top}" x2="${plot.left + plot.width + 20}" y2="${plot.top + plot.height}" />
      ${[plot.top, plot.top + plot.height / 4, plot.top + plot.height / 2, plot.top + plot.height * 0.75, plot.top + plot.height].map((y, index) => `<g><line class="gridLine" x1="${plot.left - 8}" y1="${y}" x2="${plot.left + plot.width + 20}" y2="${y}" /><text class="axisText" x="${plot.left - 16}" y="${y + 4}" text-anchor="end">${compact(yTicks[index])}</text><text class="axisText purpleAxis" x="${plot.left + plot.width + 28}" y="${y + 4}">${[100,75,50,25,0][index]}%</text></g>`).join("")}
      <polygon class="trendInputArea" points="${inputArea}" />
      ${series.map((item) => `<polyline class="trendMetricLine ${item.cls}" points="${lineFor(item.key)}" />${dotsFor(item.key, item.cls)}`).join("")}
      <polyline class="trendMetricLine hit" points="${hitRateLine}" />
      ${dotsFor("cacheHitRate", "hit", true)}
      ${xLabels}
      ${hitZones}
    </svg>
    <div class="trendFoot">总 Token ${compact(total)} · 输入 ${compact(inputTotal)} · 输出 ${compact(outputTotal)} · 缓存 ${compact(cacheTotal)} · 命中 ${pct(cacheRate)} · 请求 ${fmt(requests)}</div>
  `;
  attachTrendTooltips();
}

function weekKey(day) {
  const date = new Date(`${day}T00:00:00`);
  const start = new Date(date);
  start.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`;
}

function renderMonthlyTrend(entries) {
  const colors = ["#3b82f6", "#22d3ee", "#a855f7", "#22c55e", "#eab308", "#ef4444"];
  const entryMap = new Map(entries);
  const anchor = entries.length ? entries[entries.length - 1][0] : new Date().toISOString().slice(0, 7);
  const [year, month] = anchor.split("-").map(Number);
  const months = [2, 1, 0].map((offset) => {
    const date = new Date(year, month - 1 - offset, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    return [key, entryMap.get(key) || { tokens: 0, byModel: {}, requests: 0 }];
  });
  const modelNames = [...new Set(months.flatMap(([, item]) => Object.keys(item.byModel || {})))]
    .sort((a, b) => months.reduce((sum, [, item]) => sum + Number(item.byModel?.[b] || 0), 0) - months.reduce((sum, [, item]) => sum + Number(item.byModel?.[a] || 0), 0))
    .slice(0, 5);
  const max = Math.max(1, ...months.map(([, item]) => Number(item.tokens || 0)));
  const plot = { left: 62, top: 34, width: 398, height: 132 };
  const gap = months.length > 1 ? plot.width / (months.length - 1) : 0;
  const monthX = (monthIndex) => months.length === 1 ? plot.left + plot.width / 2 : plot.left + monthIndex * gap;
  const yFor = (value) => plot.top + plot.height - (Number(value || 0) / max) * plot.height;
  const points = months.map(([, item], index) => `${monthX(index)},${yFor(item.tokens)}`).join(" ");
  const area = `${plot.left},${plot.top + plot.height} ${points} ${plot.left + plot.width},${plot.top + plot.height}`;
  const yTicks = [max, max * 0.5, 0];
  const monthDetails = months.map(([month, item], monthIndex) => {
    const total = Number(item.tokens || 0);
    const center = monthX(monthIndex);
    const y = yFor(total);
    const detailTitle = [
      month,
      `总 Token ${fmt(total)}`,
      `输入 ${fmt(item.inputTokens || 0)}`,
      `输出 ${fmt(item.outputTokens || 0)}`,
      `缓存写入 ${fmt(item.cachedTokens || 0)}`,
      `推理/读取 ${fmt(item.reasoningTokens || 0)}`,
      `请求 ${fmt(item.requests || 0)}`,
      ...modelNames.map((name) => `${name} ${fmt(item.byModel?.[name] || 0)}`),
    ].join("\n");
    return `<g>
      <line class="monthGuide" x1="${center}" y1="${plot.top}" x2="${center}" y2="${plot.top + plot.height}" />
      <circle class="trendPoint input monthPoint" cx="${center}" cy="${y}" r="${total ? 4.4 : 3.2}"><title>${escapeHtml(detailTitle)}</title></circle>
      <text class="monthTotal" x="${center}" y="${total ? Math.max(18, y - 10) : plot.top + plot.height - 8}" text-anchor="middle">${compact(total)}</text>
      <text class="monthLabel" x="${center}" y="${plot.top + plot.height + 40}" text-anchor="middle">${month}</text>
      <rect class="trendHitZone" data-trend-tooltip="${escapeHtml(detailTitle)}" x="${center - 54}" y="${plot.top - 12}" width="108" height="${plot.height + 58}"></rect>
    </g>`;
  }).join("");
  const modelTotals = modelNames.map((name, index) => ({
    name,
    color: colors[index],
    tokens: months.reduce((sum, [, item]) => sum + Number(item.byModel?.[name] || 0), 0),
  }));
  els.trendChart.innerHTML = `
    <div class="monthLegend">${modelTotals.map((item) => `<span><i style="background:${item.color}"></i>${escapeHtml(item.name)} <b>${compact(item.tokens)}</b></span>`).join("") || "<span>暂无模型分量</span>"}</div>
    <svg viewBox="0 0 520 230" role="img" aria-label="最近三个月 Token 用量">
      <defs>
        <linearGradient id="monthTokenFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.28" />
          <stop offset="100%" stop-color="#3b82f6" stop-opacity="0.02" />
        </linearGradient>
      </defs>
      <line class="axisLine" x1="${plot.left - 8}" y1="${plot.top}" x2="${plot.left - 8}" y2="${plot.top + plot.height + 12}" />
      <line class="axisLine" x1="${plot.left - 8}" y1="${plot.top + plot.height}" x2="${plot.left + plot.width + 20}" y2="${plot.top + plot.height}" />
      ${[plot.top, plot.top + plot.height / 2, plot.top + plot.height].map((y, index) => `<g><line class="gridLine" x1="${plot.left - 8}" y1="${y}" x2="${plot.left + plot.width + 20}" y2="${y}" /><text class="axisText" x="${plot.left - 16}" y="${y + 4}" text-anchor="end">${compact(yTicks[index])}</text></g>`).join("")}
      <polygon class="trendInputArea monthArea" points="${area}" />
      <polyline class="trendMetricLine input monthLine" points="${points}" />
      ${monthDetails}
    </svg>
    <div class="trendFoot">最近 3 月用量 · 总 Token ${compact(months.reduce((sum, [, item]) => sum + Number(item.tokens || 0), 0))}</div>
  `;
  attachTrendTooltips();
}

function trendEntries(base, range) {
  if (range === "day") return base.slice(-7);
  const map = new Map();
  base.forEach(([day, item]) => {
    const key = range === "month" ? day.slice(0, 7) : weekKey(day);
    const current = map.get(key) || { tokens: 0, inputTokens: 0, outputTokens: 0, cachedTokens: 0, reasoningTokens: 0, requests: 0, failed: 0, byModel: {} };
    current.tokens += Number(item.tokens || 0);
    current.inputTokens += Number(item.inputTokens || 0);
    current.outputTokens += Number(item.outputTokens || 0);
    current.cachedTokens += Number(item.cachedTokens || 0);
    current.reasoningTokens += Number(item.reasoningTokens || 0);
    current.requests += Number(item.requests || 0);
    current.failed += Number(item.failed || 0);
    current.cacheHitRate = current.inputTokens ? (current.cachedTokens / current.inputTokens) * 100 : 0;
    Object.entries(item.byModel || {}).forEach(([model, tokens]) => {
      current.byModel[model] = (current.byModel[model] || 0) + Number(tokens || 0);
    });
    map.set(key, current);
  });
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(range === "month" ? -6 : -8);
}

function shortTrendLabel(label) {
  if (/^\d{4}-\d{2}$/.test(label)) return label.slice(5);
  return label.slice(5);
}

function renderModels(summary) {
  const entries = modelEntries(summary).slice(0, 5);
  const total = entries.reduce((sum, [, item]) => sum + item.tokens, 0);
  const colors = ["#3b82f6", "#22d3ee", "#a855f7", "#22c55e", "#eab308", "#ef4444"];
  let start = 0;
  const segments = entries.map(([, item], index) => {
    const deg = total ? (item.tokens / total) * 360 : 0;
    const part = `${colors[index]} ${start}deg ${start + deg}deg`;
    start += deg;
    return part;
  }).join(", ");
  els.modelDonut.style.background = entries.length ? `conic-gradient(${segments})` : "rgba(148, 163, 184, 0.15)";
  els.modelDonut.innerHTML = `<div><strong>${entries.length}</strong><span>模型</span><small>${compact(total)}</small></div>`;
  const max = Math.max(1, ...entries.map(([, item]) => item.tokens));
  els.modelBars.innerHTML = entries.map(([name, item], index) => {
    const width = Math.max(2, Math.round((item.tokens / max) * 100));
    const share = total ? (item.tokens / total) * 100 : 0;
    return `
      <div class="modelRow">
        <span><i style="background:${colors[index]}"></i><b>${escapeHtml(name)}</b><small>${pct(share)}</small></span>
        <div class="modelTrack"><b style="width:${width}%;background:${colors[index]}"></b></div>
        <strong>${compact(item.tokens)}</strong>
      </div>
    `;
  }).join("") || `<div class="emptyState">暂无模型统计</div>`;
}

function accountDisplayName(auth) {
  return auth.email || auth.label || auth.name || "unknown";
}

function renderTopAccounts() {
  const rows = [...(state.snapshot?.authFiles || [])].map((auth) => ({ auth, usage: authUsage(auth), score: healthForAuth(auth) })).sort((a, b) => (b.usage?.tokens || 0) - (a.usage?.tokens || 0)).slice(0, 3);
  els.topAccounts.innerHTML = rows.map(({ auth, usage, score }) => {
    const rate = usage?.requests ? ((usage.requests - (usage.failed || 0)) / usage.requests) * 100 : null;
    return `<div class="compactItem"><div><b>${escapeHtml(accountDisplayName(auth))}</b><span>${escapeHtml(auth.type)} \u00b7 \u6210\u529f\u7387 ${pct(rate)} \u00b7 \u72b6\u6001 ${score === null ? "\u672a\u77e5" : score}</span></div><strong>${compact(usage?.tokens || 0)}</strong></div>`;
  }).join("") || `<div class="emptyState">\u6682\u65e0\u8d26\u53f7\u7528\u91cf</div>`;
}

function renderRecentMini() {
  const events = state.snapshot?.recentUsage || [];
  els.recentMini.innerHTML = events.slice(0, 3).map((event) => {
    const tokens = event.totalTokens || event.inputTokens + event.outputTokens;
    return `<div class="compactItem"><div><b>${escapeHtml(event.model)}</b><span>${escapeHtml(event.provider)} \u00b7 auth ${event.authIndex ?? "--"}</span></div><strong>${compact(tokens)}</strong></div>`;
  }).join("") || `<div class="emptyState">\u6682\u65e0\u8bf7\u6c42\u8bb0\u5f55</div>`;
}

function filteredAuthFiles() {
  const snapshot = state.snapshot;
  if (!snapshot) return [];
  const search = els.searchInput.value.trim().toLowerCase();
  const provider = els.providerFilter.value;
  const stateFilter = els.stateFilter.value;
  const group = els.groupFilter?.value || "";
  return snapshot.authFiles.filter((auth) => {
    if (provider && auth.type !== provider) return false;
    if (group && auth.group !== group) return false;
    if (stateFilter === "enabled" && auth.disabled) return false;
    if (stateFilter === "disabled" && !auth.disabled) return false;
    if (stateFilter === "unavailable" && !auth.unavailable) return false;
    if (stateFilter === "problem" && !isProblemAuth(auth)) return false;
    if (!search) return true;
    return `${auth.name} ${auth.email} ${auth.label} ${auth.type} ${auth.group} ${auth.status} ${auth.statusMessage}`.toLowerCase().includes(search);
  }).sort(authSort);
}

function quotaSortValue(auth) {
  const usage = authUsage(auth);
  if (usage?.quota?.error) return -1;
  const primary = primaryQuotaWindow(usage);
  const percent = Number(primary?.percent);
  return Number.isFinite(percent) ? percent : -1;
}

function authSort(a, b) {
  if (state.accountSort === "quota") {
    const delta = quotaSortValue(b) - quotaSortValue(a);
    if (delta) return delta;
    return authPrioritySort(a, b);
  }
  if (state.accountSort === "health") {
    const ah = healthForAuth(a);
    const bh = healthForAuth(b);
    const delta = (bh ?? -1) - (ah ?? -1);
    if (delta) return delta;
    return authPrioritySort(a, b);
  }
  return authPrioritySort(a, b);
}

function authPrioritySort(a, b) {
  const priority = (auth) => {
    const usage = authUsage(auth);
    if (usage?.quota?.error) {
      const code = quotaErrorCode(usage.quota);
      if (code === 401 || code === 402) return 0;
      if (code === 502) return 1;
      return 2;
    }
    if (isQuotaEmpty(usage)) return 0;
    const status = authStatusInfo(auth);
    if (auth.unavailable || status.className === "bad") return 2;
    if (status.className === "warn") return 3;
    if (status.className === "neutral") return 4;
    return 5;
  };
  const delta = priority(a) - priority(b);
  if (delta) return delta;
  return String(accountDisplayName(a)).localeCompare(String(accountDisplayName(b)));
}

function isProblemAuth(auth) {
  const status = authStatusInfo(auth);
  return auth.unavailable || status.className === "bad";
}

function currentGroupAuthFiles() {
  const group = els.groupFilter?.value || "";
  if (!group) return [];
  return (state.snapshot?.authFiles || []).filter((auth) => auth.group === group);
}

function updateBatchDeleteButtons() {
  const problemCount = (state.snapshot?.authFiles || []).filter(isProblemAuth).length;
  const groupCount = currentGroupAuthFiles().length;
  const filteredCount = filteredAuthFiles().length;
  if (els.deleteProblemButton) {
    els.deleteProblemButton.disabled = problemCount === 0;
    els.deleteProblemButton.textContent = `批量删除异常 ${problemCount}`;
  }
  if (els.deleteGroupButton) {
    els.deleteGroupButton.disabled = groupCount === 0;
    els.deleteGroupButton.textContent = groupCount ? `删除当前分组 ${groupCount}` : "删除当前分组";
  }
  if (els.deleteFilteredButton) {
    els.deleteFilteredButton.disabled = filteredCount === 0;
    els.deleteFilteredButton.textContent = `删除当前筛选 ${filteredCount}`;
  }
}

function quotaMiniMarkup(usage) {
  if (usage?.quota?.error) {
    const code = quotaErrorCode(usage.quota);
    const label = code === 401 ? "401 授权失效" : code === 402 ? "402 额度/权限" : code === 502 ? "502 获取失败" : code ? `${code} 检测失败` : "检测失败";
    return `<div class="quotaMini ${code === 502 ? "warn" : "error"}">${escapeHtml(label)}</div>`;
  }
  const windows = quotaWindows(usage).slice(0, 2);
  if (!windows.length) return `<div class="quotaMini muted">未返回</div>`;
  return `<div class="quotaMini">${windows.map((item) => {
    const percent = Math.max(0, Math.min(100, Number(item.percent ?? 0)));
    const empty = percent <= 0;
    return `<div class="${empty ? "empty" : ""}"><span>${escapeHtml(item.key === "5h" ? "5h" : item.key === "week" ? "7d" : item.label)}</span><b>${empty ? "空" : `${pct(percent)}`}</b><i><em style="width:${Math.max(2, percent)}%"></em></i></div>`;
  }).join("")}</div>`;
}

function accountStatusCell(auth, usage, score) {
  const status = authStatusInfo(auth);
  if (usage?.quota?.error) {
    const code = quotaErrorCode(usage.quota);
    if (code === 401) return { label: "401", note: "授权失效", cls: "bad" };
    if (code === 402) return { label: "402", note: "额度/权限", cls: "bad" };
    if (code === 502) return { label: "502", note: "获取额度失败，可重试", cls: "warn" };
    if (code) return { label: String(code), note: "额度检测失败", cls: "bad" };
    return { label: "异常", note: "额度检测失败", cls: "bad" };
  }
  const emptyQuota = quotaWindows(usage).some((item) => Number(item.percent) <= 0);
  if (emptyQuota) return { label: "额度空", note: "存在 0% 窗口", cls: "bad" };
  if (auth.disabled) return { label: "停用", note: "不参与调度", cls: "warn" };
  if (auth.unavailable || status.className === "bad") return { label: status.label || "异常", note: status.message || "需要检查", cls: "bad" };
  if (score === null) return { label: "未检测", note: "等待刷新", cls: "unknown" };
  return { label: "正常", note: `健康度 ${score}`, cls: "ok" };
}

function quotaErrorCode(quota) {
  const direct = Number(quota?.statusCode || 0);
  if (direct) return direct;
  const match = String(quota?.error || "").match(/\b(401|402|429|500|502|503|504)\b/);
  return match ? Number(match[1]) : 0;
}

function renderAccounts() {
  const authFiles = filteredAuthFiles();
  const paged = paginate(authFiles, state.accountPage, 6);
  state.accountPage = paged.page;
  els.accountCount.textContent = `\u663e\u793a ${fmt(authFiles.length)} / ${fmt(state.snapshot?.authFiles?.length || 0)} \u4e2a\u8d26\u53f7`;
  els.accountRows.innerHTML = paged.items.map((auth) => {
    const usage = authUsage(auth);
    const score = healthForAuth(auth);
    const failed = usage?.failed ?? auth.failed ?? 0;
    const requests = usage?.requests ?? auth.recentRequests?.length ?? 0;
    const latest = usage?.latestAt || auth.updatedAt || "";
    const status = accountStatusCell(auth, usage, score);
    const group = auth.group ? ` · ${auth.group}` : "";
    const authId = auth.authIndex ?? "--";
    return `<article class="accountRow ${status.cls}">
      <div class="accountRowMain">
        <div class="avatar small">${escapeHtml(accountDisplayName(auth).slice(0, 1).toUpperCase())}</div>
        <div class="accountIdentity"><b>${escapeHtml(accountDisplayName(auth))}</b><span>${escapeHtml(auth.type)} · ${escapeHtml(auth.accountType || "oauth")}${escapeHtml(group)}</span><small>auth ${escapeHtml(authId)}</small></div>
      </div>
      <div class="statusCell"><strong>${escapeHtml(status.label)}</strong><span>${escapeHtml(status.note)}</span></div>
      <div>${quotaMiniMarkup(usage)}</div>
      <div class="usageCell"><b>${compact(usage?.tokens || 0)}</b><span>${fmt(requests)} 请求 · ${fmt(failed)} 失败</span><small>${latest ? new Date(latest).toLocaleString() : "暂无使用"}</small></div>
      <div class="rowActions"><button data-refresh-one="${escapeHtml(auth.name)}" title="只刷新此账号额度" type="button">查额</button><button data-refresh-account="${escapeHtml(auth.name)}" title="只核验此账号状态" type="button">核验</button><button data-toggle-auth="${escapeHtml(auth.name)}" data-disabled="${auth.disabled ? "0" : "1"}" title="${auth.disabled ? "启用此账号" : "停用此账号"}" type="button">${auth.disabled ? "启用" : "停用"}</button><button class="danger" data-delete-auth="${escapeHtml(auth.name)}" title="删除此账号" type="button">删除</button></div>
    </article>`;
  }).join("") || `<div class="emptyState">\u6ca1\u6709\u5339\u914d\u7684\u8d26\u53f7</div>`;
  renderPager(els.accountPager, paged.page, paged.totalPages, authFiles.length, (page) => { state.accountPage = page; renderAccounts(); });
  els.accountRows.querySelectorAll("[data-delete-auth]").forEach((button) => button.addEventListener("click", () => deleteAuthFile(button.dataset.deleteAuth)));
  els.accountRows.querySelectorAll("[data-toggle-auth]").forEach((button) => button.addEventListener("click", () => toggleAuthFile(button.dataset.toggleAuth, button.dataset.disabled === "1")));
  els.accountRows.querySelectorAll("[data-refresh-one]").forEach((button) => {
    button.addEventListener("click", () => {
      const auth = (state.snapshot?.authFiles || []).find((item) => item.name === button.dataset.refreshOne);
      if (auth) refreshCurrentPageQuotas([auth], true);
    });
  });
  els.accountRows.querySelectorAll("[data-refresh-account]").forEach((button) => {
    button.addEventListener("click", () => refreshOneAccount(button.dataset.refreshAccount));
  });
  updateBatchDeleteButtons();
}

function renderAccountMatrix() {
  const authFiles = filteredAuthFiles();
  const paged = paginate(authFiles, state.accountMatrixPage, state.accountPageSize);
  state.accountMatrixPage = paged.page;
  els.accountCards.innerHTML = paged.items.map((auth) => {
    const usage = authUsage(auth);
    const score = healthForAuth(auth);
    const failed = usage?.failed ?? auth.failed ?? 0;
    const requests = usage?.requests ?? auth.recentRequests?.length ?? 0;
    const rate = requests ? ((requests - failed) / requests) * 100 : null;
    const latest = usage?.latestAt || auth.updatedAt || "";
    const status = authStatusInfo(auth);
    const meter = score === null ? 0 : score;
    const canDelete = true;
    const groupTag = auth.group ? `<span class="tag groupTag">${escapeHtml(auth.group)}</span>` : "";
    const quotaBlock = usage?.quota?.error ? "" : quotaMarkup(usage);
    return `<article class="accountCard ${providerClass(auth.type)} ${healthClass(score)}">
      <div class="accountCardTop"><div class="avatar">${escapeHtml(accountDisplayName(auth).slice(0, 1).toUpperCase())}</div><div class="accountTitle"><b>${escapeHtml(accountDisplayName(auth))}</b><span>${escapeHtml(auth.name)}</span></div>${statusBadge(auth)}</div>
      <div class="accountTags"><span class="tag">${escapeHtml(auth.type)}</span>${groupTag}<span class="tag mutedTag">${escapeHtml(auth.accountType || "oauth")}</span><span class="tag mutedTag">auth ${auth.authIndex ?? "--"}</span>${status.real ? "" : `<span class="tag warnTag">无状态字段</span>`}</div>
      <div class="latencyGrid realStats"><div><span>\u8bf7\u6c42\u6210\u529f\u7387</span><b>${pct(rate)}</b></div><div><span>\u6700\u8fd1\u8bf7\u6c42</span><b>${latest ? new Date(latest).toLocaleTimeString() : "--"}</b></div></div>
      <div class="accountHealth ${healthClass(score)}"><div><span>\u72b6\u6001\u8bc4\u5206</span><b>${score === null ? "--" : score}</b></div><i><b style="width:${meter}%"></b></i></div>
      ${quotaBlock}
      <div class="accountStats"><div><span>\u8bf7\u6c42</span><b>${fmt(requests)}</b></div><div><span>Token</span><b>${compact(usage?.tokens || 0)}</b></div><div><span>\u5931\u8d25</span><b>${fmt(failed)}</b></div></div>
      ${canDelete ? `<button class="dangerMiniButton" data-delete-auth="${escapeHtml(auth.name)}" type="button">删除此账号</button>` : ""}
    </article>`;
  }).join("") || `<div class="emptyState">\u6ca1\u6709\u5339\u914d\u7684\u8d26\u53f7</div>`;
  renderPager(els.accountMatrixPager, paged.page, paged.totalPages, authFiles.length, (page) => {
    state.accountMatrixPage = page;
    renderAccountMatrix();
    if (state.view === "accountMatrix") refreshCurrentPageQuotas(null, true);
  });
  els.accountCards.querySelectorAll("[data-delete-auth]").forEach((button) => button.addEventListener("click", () => deleteAuthFile(button.dataset.deleteAuth)));
}

function currentQuotaPageItems() {
  const page = state.view === "accountMatrix" ? state.accountMatrixPage : state.accountPage;
  const pageSize = state.view === "accountMatrix" ? state.accountPageSize : 6;
  return paginate(filteredAuthFiles(), page, pageSize).items;
}

async function refreshCurrentPageQuotas(items = null, force = true) {
  const visible = (items || currentQuotaPageItems())
    .filter((auth) => auth.type === "codex" && !auth.disabled && auth.authIndex !== null && auth.authIndex !== undefined);
  const key = visible.map((auth) => `${auth.name}:${auth.authIndex}`).join("|");
  if (!visible.length || (!force && key === state.quotaRefreshKey)) return;
  state.quotaRefreshKey = key;
  if (els.currentPageQuotaButton) {
    els.currentPageQuotaButton.disabled = true;
      els.currentPageQuotaButton.textContent = "查额中";
  }
  try {
    const managementKey = localStorage.getItem("cliproxyapi.managementKey") || "";
    const response = await fetch("/api/quotas/codex", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Dashboard-Management-Key": managementKey },
      body: JSON.stringify({ accounts: visible.map((auth) => ({ name: auth.name, authIndex: auth.authIndex })) }),
    });
    const data = await response.json();
    if (!response.ok || data.ok === false) throw new Error(data.error || `HTTP ${response.status}`);
    applyQuotaResults(data.quotas || {});
    renderAfterQuotaUpdate();
  } catch (error) {
    showError(error.message);
  } finally {
    if (els.currentPageQuotaButton) {
      els.currentPageQuotaButton.disabled = false;
      els.currentPageQuotaButton.textContent = "本页查额";
    }
  }
}

function applyQuotaResults(quotas) {
  Object.entries(quotas || {}).forEach(([authIndex, quota]) => {
    if (quota) state.quotaByAuthIndex[authIndex] = quota;
  });
}

function renderAfterQuotaUpdate() {
  if (!state.snapshot?.summary) return;
  renderMetrics(state.snapshot.summary);
  renderProviders(state.snapshot.summary);
  renderAccounts();
  renderAccountMatrix();
  renderChannels(state.snapshot.summary);
}

async function refreshAllQuotas() {
  const accounts = (state.snapshot?.authFiles || [])
    .filter((auth) => auth.type === "codex" && !auth.disabled && auth.authIndex !== null && auth.authIndex !== undefined);
  if (!accounts.length) return;
  const managementKey = localStorage.getItem("cliproxyapi.managementKey") || "";
  const buttons = refreshButtons.filter((button) => button.dataset.refresh !== "quota");
  const chunkSize = 3;
  state.quotaRefreshKey = "";
  state.isFullQuotaRefreshing = true;
  try {
    for (let start = 0; start < accounts.length; start += chunkSize) {
      const chunk = accounts.slice(start, start + chunkSize);
      buttons.forEach((button) => {
        button.disabled = true;
        button.textContent = `核验 ${Math.min(start + chunk.length, accounts.length)}/${accounts.length}`;
      });
      const response = await fetch("/api/quotas/codex", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Dashboard-Management-Key": managementKey },
        body: JSON.stringify({ accounts: chunk.map((auth) => ({ name: auth.name, authIndex: auth.authIndex })) }),
      });
      const data = await response.json();
      if (!response.ok || data.ok === false) throw new Error(data.error || `HTTP ${response.status}`);
      applyQuotaResults(data.quotas || {});
      renderAfterQuotaUpdate();
    }
    if (state.view === "accounts") {
      state.accountPage = 1;
      renderAccounts();
    }
    state.hasFullQuotaScan = true;
  } finally {
    state.isFullQuotaRefreshing = false;
    buttons.forEach((button) => {
      button.disabled = false;
      syncRefreshButtonLabels();
    });
  }
}

async function ensureGlobalSortReady() {
  if (!["quota", "health"].includes(state.accountSort)) return;
  if (state.hasFullQuotaScan || state.isFullQuotaRefreshing) return;
  await refreshAllQuotas();
}

async function refreshNamedAuthQuotas(names) {
  const nameSet = new Set((names || []).filter(Boolean));
  const items = (state.snapshot?.authFiles || []).filter((auth) => nameSet.has(auth.name));
  if (!items.length) return { checked: 0, abnormal: 0, retry: 0 };
  await refreshCurrentPageQuotas(items, true);
  let abnormal = 0;
  let retry = 0;
  for (const auth of items) {
    const usage = authUsage(auth);
    const code = usage?.quota?.error ? quotaErrorCode(usage.quota) : 0;
    if (code === 502) retry += 1;
    else if (code || isQuotaEmpty(usage) || auth.unavailable) abnormal += 1;
  }
  state.accountPage = 1;
  renderAccounts();
  return { checked: items.length, abnormal, retry };
}


function usageTokens(event) {
  return event.totalTokens || event.inputTokens + event.outputTokens;
}

function authForEvent(event) {
  return (state.snapshot?.authFiles || []).find((item) => String(item.authIndex) === String(event.authIndex));
}

function authSuccessRate(auth) {
  const usage = auth ? authUsage(auth) : null;
  if (!usage?.requests) return null;
  return ((usage.requests - (usage.failed || 0)) / usage.requests) * 100;
}

function filteredUsageEvents() {
  let events = [...(state.snapshot?.recentUsage || [])];
  const filter = state.usageFilter;
  if (filter === "total" || state.usageSort === "tokens") events.sort((a, b) => usageTokens(b) - usageTokens(a));
  else if (state.usageSort === "success") events.sort((a, b) => (authSuccessRate(authForEvent(b)) ?? -1) - (authSuccessRate(authForEvent(a)) ?? -1));
  else events.sort((a, b) => new Date(b.collectedAt) - new Date(a.collectedAt));
  return events;
}

function aggregateUsageByAccount(events) {
  const map = new Map();
  events.forEach((event) => {
    const key = event.authIndex ?? `unknown:${event.provider}:${event.model}`;
    const current = map.get(key) || {
      aggregate: true,
      authIndex: event.authIndex,
      provider: event.provider,
      model: "全部模型",
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      success: true,
      collectedAt: event.collectedAt,
      requestCount: 0,
      failedCount: 0,
      successCount: 0,
    };
    current.inputTokens += Number(event.inputTokens || 0);
    current.outputTokens += Number(event.outputTokens || 0);
    current.totalTokens += usageTokens(event);
    current.requestCount += 1;
    if (!event.success) {
      current.failedCount += 1;
      current.success = false;
    } else {
      current.successCount += 1;
    }
    if (new Date(event.collectedAt) > new Date(current.collectedAt)) current.collectedAt = event.collectedAt;
    map.set(key, current);
  });
  return [...map.values()].sort((a, b) => usageTokens(b) - usageTokens(a));
}

function quotaWindows(source) {
  return source?.quota?.windows || [];
}

function quotaMarkup(source) {
  if (source?.quota?.error) return `<div class="quotaEmpty quotaError">${escapeHtml(source.quota.error)}</div>`;
  const windows = quotaWindows(source);
  if (!windows.length) return `<div class="quotaGrid"><div class="quotaItem missingQuota"><span>5 小时额度</span><b>未返回</b><i><em style="width:2%"></em></i></div></div>`;
  return `<div class="quotaGrid">${windows.slice(0, 3).map((item) => { const rawPercent = Number(item.percent); const percent = Math.max(0, Math.min(100, Number.isFinite(rawPercent) ? rawPercent : 0)); const empty = percent <= 0; const title = item.usedPercent !== null && item.usedPercent !== undefined ? `已用 ${pct(Number(item.usedPercent))}` : ""; return `<div class="quotaItem ${empty ? "emptyQuota" : ""}" title="${escapeHtml(title)}"><span>${escapeHtml(item.label)}</span><b>${empty ? "剩余 0%" : `剩余 ${pct(percent)}`}</b><i><em style="width:${Math.max(2, percent)}%"></em></i></div>`; }).join("")}</div>`;
}

function renderUsageTable(summary) {
  const rawEvents = filteredUsageEvents();
  let events = state.usageFilter === "all" ? rawEvents : aggregateUsageByAccount(rawEvents);
  if (state.usageFilter === "rate") events.sort((a, b) => {
    const br = (b.successCount || 0) / Math.max(1, b.requestCount || 0);
    const ar = (a.successCount || 0) / Math.max(1, a.requestCount || 0);
    return br - ar || (b.requestCount || 0) - (a.requestCount || 0);
  });
  if (state.usageFilter === "total") events.sort((a, b) => usageTokens(b) - usageTokens(a));
  const paged = paginate(events, state.usagePage, state.usagePageSize);
  state.usagePage = paged.page;
  els.usageRequestCount.textContent = fmt(summary.requestCount);
  els.usageTokenTotal.textContent = compact(summary.totalTokens);
  els.usageTokenBreakdown.textContent = `\u8f93\u5165 ${compact(summary.inputTokens)} / \u8f93\u51fa ${compact(summary.outputTokens)}`;
  els.usageSuccessRate.textContent = pct(summary.successRate);
  const rateMode = state.usageFilter === "rate";
  if (els.usageTableHead) {
    els.usageTableHead.innerHTML = rateMode
      ? `<tr><th>时间</th><th>账号</th><th>模型</th><th>成功</th><th>失败</th><th>成功率</th><th>总 Token</th></tr>`
      : `<tr><th>时间</th><th>账号</th><th>模型</th><th>输入</th><th>输出</th><th>总 Token</th><th>状态</th></tr>`;
  }
  els.usageTable.innerHTML = paged.items.map((event) => {
    const tokens = usageTokens(event);
    const auth = authForEvent(event);
    const account = auth ? accountDisplayName(auth) : (event.authIndex ?? "--");
    const rate = authSuccessRate(auth);
    const status = event.aggregate
      ? (state.usageFilter === "rate" ? `<span class="badge neutral">成功/失败</span>` : `<span class="badge neutral">汇总</span>`)
      : (event.success ? `<span class="badge ok">\u6210\u529f</span>` : `<span class="badge bad">\u5931\u8d25</span>`);
    if (rateMode) {
      const successCount = event.successCount || 0;
      const failedCount = event.failedCount || 0;
      const successRate = event.requestCount ? ((successCount / event.requestCount) * 100) : null;
      return `<tr><td>${new Date(event.collectedAt).toLocaleString()}</td><td><div class="usageAccount"><b>${escapeHtml(account)}</b></div></td><td>${escapeHtml(event.model)}</td><td><strong class="okText">${fmt(successCount)}</strong></td><td><strong class="badText">${fmt(failedCount)}</strong></td><td><strong class="tokenStrong">${pct(successRate)}</strong></td><td>${compact(tokens)}</td></tr>`;
    }
    return `<tr><td>${new Date(event.collectedAt).toLocaleString()}</td><td><div class="usageAccount"><b>${escapeHtml(account)}</b></div></td><td>${escapeHtml(event.model)}</td><td>${compact(event.inputTokens)}</td><td>${compact(event.outputTokens)}</td><td><strong class="tokenStrong">${compact(tokens)}</strong></td><td>${status}</td></tr>`;
  }).join("") || `<tr><td colspan="7">\u6682\u65e0\u5339\u914d\u8bb0\u5f55</td></tr>`;
  renderPager(els.usagePager, paged.page, paged.totalPages, events.length, (page) => { state.usagePage = page; renderUsageTable(summary); });
}


function sparkBars(providerName) {
  const events = (state.snapshot?.recentUsage || []).filter((event) => event.provider === providerName).slice(0, 40).reverse();
  if (!events.length) return `<div class="spark empty"></div>`;
  return `<div class="spark">${events.map((event) => `<i class="${event.success ? "ok" : "bad"}"></i>`).join("")}</div>`;
}

function renderChannels(summary) {
  const entries = providerEntries(summary);
  const selected = state.selectedProvider;
  els.channelBackButton.classList.toggle("hidden", !selected);
  els.channelCards.classList.toggle("hidden", Boolean(selected));
  els.channelDetail.classList.toggle("hidden", !selected);
  els.channelSummary.textContent = selected ? selected : `${entries.length} provider`;
  els.channelSubtitle.textContent = selected ? `${selected} \u4e0b\u7684\u8d26\u53f7\u771f\u5b9e\u72b6\u6001\u3001\u7528\u91cf\u548c\u9650\u989d` : "\u5148\u770b\u4e0a\u6e38\u4f9b\u5e94\u5546\u603b\u89c8\uff0c\u70b9\u5f00\u67e5\u770b\u6bcf\u4e2a\u8d26\u53f7\u5065\u5eb7\u5ea6";
  if (selected) {
    const accounts = (state.snapshot?.authFiles || []).filter((auth) => auth.type === selected);
    els.channelDetail.innerHTML = `<div class="detailHero"><div><h3>${escapeHtml(selected)}</h3><p>${fmt(accounts.length)} \u4e2a\u8d26\u53f7 \u00b7 \u6309\u771f\u5b9e\u72b6\u6001\u4e0e\u6210\u529f\u7387\u6392\u5e8f</p></div></div><div class="accountHealthGrid">${accounts.length ? accounts.map((auth) => ({ auth, score: healthForAuth(auth), usage: authUsage(auth) })).sort((a, b) => (b.score ?? -1) - (a.score ?? -1)).map(({ auth, score, usage }) => { const failed = usage?.failed ?? auth.failed ?? 0; const requests = usage?.requests ?? auth.recentRequests?.length ?? 0; const rate = requests ? ((requests - failed) / requests) * 100 : null; const meter = score === null ? 0 : score; return `<article class="healthAccountCard ${healthClass(score)}"><div class="healthAccountTop"><div class="avatar">${escapeHtml(accountDisplayName(auth).slice(0, 1).toUpperCase())}</div><div><b>${escapeHtml(accountDisplayName(auth))}</b><span>${escapeHtml(auth.name)}</span></div>${statusBadge(auth)}</div><div class="bigScore">${score === null ? "--" : score}<small>%</small></div><div class="channelMeter"><i style="width:${meter}%"></i></div>${quotaMarkup(usage)}<div class="healthMiniStats"><span>\u8bf7\u6c42 ${fmt(requests)}</span><span>\u6210\u529f\u7387 ${pct(rate)}</span><span>Token ${compact(usage?.tokens || 0)}</span><span>\u5931\u8d25 ${fmt(failed)}</span></div></article>`; }).join("") : `<div class="emptyState">\u8fd9\u4e2a\u4f9b\u5e94\u5546\u8fd8\u6ca1\u6709\u8d26\u53f7\uff0c\u540e\u7eed\u63a5\u5165\u540e\u4f1a\u81ea\u52a8\u6620\u5c04\u5230\u8fd9\u91cc\u3002</div>`}</div>`;
    return;
  }
  els.channelCards.innerHTML = entries.map(([name, item]) => {
    const availability = item.authCount ? Math.max(0, Math.round(((item.enabled - item.unavailable) / item.authCount) * 100)) : 0;
    const stateClass = availability >= 80 ? "ok" : availability >= 50 ? "warn" : "bad";
    const stateLabel = availability >= 80 ? "\u6b63\u5e38" : availability >= 50 ? "\u964d\u7ea7" : "\u98ce\u9669";
    const success = item.requests ? ((item.requests - (item.failed || 0)) / item.requests) * 100 : null;
    const failure = item.requests ? ((item.failed || 0) / item.requests) * 100 : null;
    return `<button class="channelCard ${stateClass} ${providerClass(name)}" type="button" data-provider="${escapeHtml(name)}"><div class="channelTop"><div class="providerMark">${escapeHtml(name.slice(0, 2).toUpperCase())}</div><div><h3>${escapeHtml(name)}</h3><p>${fmt(item.authCount)} accounts \u00b7 ${fmt(item.requests)} requests</p></div><span class="badge ${stateClass}">${stateLabel}</span></div><div class="channelStats"><div><span>\u53ef\u7528\u7387</span><strong>${availability}%</strong></div><div><span>\u6210\u529f\u7387</span><strong>${pct(success)}</strong></div><div><span>Token</span><strong>${compact(item.tokens)}</strong></div></div><div class="channelRateBars ${item.requests ? "" : "empty"}"><div><span>成功</span><i><em class="okBar" style="width:${success === null ? 0 : Math.max(2, success)}%"></em></i><b>${pct(success)}</b></div><div><span>失败</span><i><em class="badBar" style="width:${failure === null ? 0 : Math.max(2, failure)}%"></em></i><b>${pct(failure)}</b></div></div></button>`;
  }).join("") || `<div class="emptyState">\u6682\u65e0\u6e20\u9053\u6570\u636e</div>`;
  [...els.channelCards.querySelectorAll(".channelCard")].forEach((card) => card.addEventListener("click", () => { state.selectedProvider = card.dataset.provider; renderChannels(summary); }));
}

function renderAll(data) {
  state.snapshot = data;
  const validIndexes = new Set((data.authFiles || []).map((auth) => String(auth.authIndex)).filter((value) => value !== "null" && value !== "undefined"));
  Object.keys(state.quotaByAuthIndex).forEach((authIndex) => {
    if (!validIndexes.has(String(authIndex))) delete state.quotaByAuthIndex[authIndex];
  });
  const summary = data.summary;
  els.subtitle.innerHTML = `<span>${titles[state.view][1]}</span><small>最后刷新 ${new Date(data.collectedAt).toLocaleString()} · 新采集 ${data.newUsageEvents} 条</small>`;
  renderMetrics(summary);
  renderProviders(summary);
  renderTrend(summary);
  renderModels(summary);
  renderTopAccounts();
  renderRecentMini();
  renderAccounts();
  renderAccountMatrix();
  renderUsageTable(summary);
  renderChannels(summary);
}

async function toggleAuthFile(name, disabled) {
  if (!name) return;
  clearError();
  try {
    const managementKey = localStorage.getItem("cliproxyapi.managementKey") || "";
    const response = await fetch("/api/auth-files/toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Dashboard-Management-Key": managementKey },
      body: JSON.stringify({ name, disabled }),
    });
    const data = await response.json();
    if (!response.ok || data.ok === false) throw new Error(data.error || `HTTP ${response.status}`);
    await loadSnapshot();
  } catch (error) {
    showError(error.message);
  }
}

async function refreshOneAccount(name) {
  if (!name) return;
  const auth = (state.snapshot?.authFiles || []).find((item) => item.name === name);
  if (auth) await refreshCurrentPageQuotas([auth], true);
}

async function deleteAuthFile(name) {
  if (!name) return;
  if (!confirm(`\u786e\u5b9a\u8981\u5220\u9664\u4e0d\u53ef\u7528\u8d26\u53f7\u6587\u4ef6 "${name}" \u5417\uff1f\u6b64\u64cd\u4f5c\u4e0d\u53ef\u6062\u590d\u3002`)) return;
  clearError();
  try {
    const managementKey = localStorage.getItem("cliproxyapi.managementKey") || "";
    const response = await fetch("/api/auth-files/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Dashboard-Management-Key": managementKey },
      body: JSON.stringify({ names: [name] }),
    });
    const data = await response.json();
    if (!response.ok || data.ok === false) throw new Error(data.error || `HTTP ${response.status}`);
    await loadSnapshot();
    if (state.view === "accounts") await refreshCurrentPageQuotas(null, true);
  } catch (error) {
    showError(error.message);
  }
}

async function deleteAuthFiles(names, label = "账号") {
  const uniqueNames = [...new Set((names || []).filter(Boolean))];
  if (!uniqueNames.length) {
    showError("没有可删除的账号文件");
    return;
  }
  if (!confirm(`确定要批量删除 ${uniqueNames.length} 个${label}吗？此操作不可恢复。`)) return;
  clearError();
  try {
    const managementKey = localStorage.getItem("cliproxyapi.managementKey") || "";
    const response = await fetch("/api/auth-files/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Dashboard-Management-Key": managementKey },
      body: JSON.stringify({ names: uniqueNames }),
    });
    const data = await response.json();
    if (!response.ok || data.ok === false) throw new Error(data.error || `HTTP ${response.status}`);
    state.quotaRefreshKey = "";
    await loadSnapshot();
    if (state.view === "accounts") await refreshCurrentPageQuotas(null, true);
  } catch (error) {
    showError(error.message);
  }
}

function deleteProblemAuthFiles() {
  const names = (state.snapshot?.authFiles || []).filter(isProblemAuth).map((auth) => auth.name);
  deleteAuthFiles(names, "异常/不可用账号");
}

function deleteCurrentGroupAuthFiles() {
  const group = els.groupFilter?.value || "";
  const names = currentGroupAuthFiles().map((auth) => auth.name);
  deleteAuthFiles(names, group ? `分组「${group}」账号` : "当前分组账号");
}

function deleteFilteredAuthFiles() {
  const names = filteredAuthFiles().map((auth) => auth.name);
  deleteAuthFiles(names, "当前筛选账号");
}

async function uploadJsonFiles() {
  const files = [...(els.uploadJsonInput?.files || [])];
  const groupName = els.uploadGroupName?.value?.trim() || "";
  if (!groupName) {
    showError("请先填写分组名，再上传 JSON。");
    els.uploadGroupName?.focus();
    return;
  }
  if (!files.length) {
    els.uploadJsonInput?.click();
    showError("请先选择要导入的 JSON 文件");
    return;
  }
  clearError();
  if (els.uploadJsonButton) {
    els.uploadJsonButton.disabled = true;
    els.uploadJsonButton.textContent = "上传中";
  }
  els.uploadFileStatus?.classList.remove("ok", "warn");
  try {
    const payloadFiles = await Promise.all(files.map(async (file) => ({ name: file.name, content: await file.text() })));
    const managementKey = localStorage.getItem("cliproxyapi.managementKey") || "";
    const response = await fetch("/api/auth-files/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Dashboard-Management-Key": managementKey },
      body: JSON.stringify({ groupName, files: payloadFiles }),
    });
    const data = await response.json();
    if (!response.ok || data.ok === false) throw new Error(data.error || `HTTP ${response.status}`);
    if (els.uploadJsonInput) els.uploadJsonInput.value = "";
    await loadSnapshot();
    const uploadedNames = Array.isArray(data.files) ? data.files.filter(Boolean) : Array.isArray(data.matched) ? data.matched.map((item) => item.name).filter(Boolean) : [];
    const fallbackNames = (state.snapshot?.authFiles || []).filter((auth) => auth.group === groupName).map((auth) => auth.name);
    const result = await refreshNamedAuthQuotas(uploadedNames.length ? uploadedNames : fallbackNames);
    const uploaded = data.synced || data.uploaded || files.length;
    if (els.uploadFileStatus) {
      els.uploadFileStatus.textContent = `上传 ${uploaded} 个 · 核验 ${result.checked} 个 · 异常 ${result.abnormal} 个 · 502 ${result.retry} 个`;
      els.uploadFileStatus.classList.add(result.abnormal || result.retry ? "warn" : "ok");
    }
  } catch (error) {
    showError(error.message);
  } finally {
    if (els.uploadJsonButton) {
      els.uploadJsonButton.textContent = "上传 JSON";
      updateUploadButtonState();
    }
  }
}

function updateUploadFileStatus() {
  const files = [...(els.uploadJsonInput?.files || [])];
  if (!els.uploadFileStatus) return;
  els.uploadFileStatus.classList.remove("ok", "warn");
  updateUploadButtonState();
  if (!files.length) {
    els.uploadFileStatus.textContent = "未选择文件";
    return;
  }
  clearError();
  els.uploadFileStatus.textContent = files.length === 1 ? files[0].name : `已选择 ${files.length} 个 JSON 文件`;
}

function updateUploadButtonState() {
  if (!els.uploadJsonButton) return;
  const hasGroup = Boolean(els.uploadGroupName?.value?.trim());
  const hasFiles = Boolean(els.uploadJsonInput?.files?.length);
  els.uploadJsonButton.disabled = !hasGroup || !hasFiles;
  els.uploadJsonButton.title = !hasGroup ? "请先填写分组名" : !hasFiles ? "请先选择 JSON 文件" : "";
}
async function loadSnapshot(options = {}) {
  const scanAll = Boolean(options.scanAll);
  state.hasFullQuotaScan = false;
refreshButtons.filter((button) => button.dataset.refresh !== "quota").forEach((button) => {
    button.disabled = true;
    button.textContent = scanAll ? "全量核验中" : "刷新中";
  });
  clearError();
  try {
    const managementKey = localStorage.getItem("cliproxyapi.managementKey") || "";
    if (!managementKey) {
      showError("请输入 CLIProxyAPI 管理密钥，然后进入面板。");
      return;
    }
    const params = new URLSearchParams();
    if (state.usageStartDate) params.set("start", state.usageStartDate);
    if (state.usageEndDate) params.set("end", state.usageEndDate);
    const response = await fetch(`/api/snapshot${params.toString() ? `?${params}` : ""}`, {
      headers: { "X-Dashboard-Management-Key": managementKey },
    });
    const data = await response.json();
    if (!response.ok || data.ok === false) throw new Error(data.error || `HTTP ${response.status}`);
    renderAll(data);
    if (scanAll) await refreshAllQuotas();
  } catch (error) {
    showError(error.message);
  } finally {
    refreshButtons.filter((button) => button.dataset.refresh !== "quota").forEach((button) => {
      button.disabled = false;
      syncRefreshButtonLabels();
    });
  }
}
function loadSavedKey() {
  const key = localStorage.getItem("cliproxyapi.managementKey") || "";
  setLoginVisible(!key);
}

function saveKeyFromLogin() {
  const key = els.loginKeyInput.value.trim();
  if (key) localStorage.setItem("cliproxyapi.managementKey", key);
  else localStorage.removeItem("cliproxyapi.managementKey");
  setLoginVisible(!key);
  loadSnapshot();
}

els.navItems.forEach((item) => {
  item.addEventListener("click", () => {
    setView(item.dataset.view);
    if (state.snapshot) {
      els.subtitle.innerHTML = `<span>${titles[state.view][1]}</span><small>最后刷新 ${new Date(state.snapshot.collectedAt).toLocaleString()}</small>`;
      if (state.view === "accounts" || state.view === "accountMatrix") {
        refreshCurrentPageQuotas(null, true);
      }
    }
  });
});
refreshButtons.filter((button) => button.dataset.refresh !== "quota").forEach((button) => button.addEventListener("click", () => {
  loadSnapshot({ scanAll: state.view === "accounts" });
}));
els.usageQueryButton?.addEventListener("click", () => {
  state.usageStartDate = els.usageStartDate?.value || "";
  state.usageEndDate = els.usageEndDate?.value || "";
  state.usagePage = 1;
  loadSnapshot();
});
els.usageStartDate?.addEventListener("change", () => { state.usageStartDate = els.usageStartDate.value || ""; });
els.usageEndDate?.addEventListener("change", () => { state.usageEndDate = els.usageEndDate.value || ""; });
els.currentPageQuotaButton?.addEventListener("click", () => refreshCurrentPageQuotas(null, true));
els.trendControls?.querySelectorAll("button[data-range]").forEach((button) => {
  button.addEventListener("click", () => {
    state.trendRange = button.dataset.range;
    els.trendControls.querySelectorAll("button").forEach((item) => item.classList.toggle("active", item === button));
    if (state.snapshot?.summary) renderTrend(state.snapshot.summary);
  });
});
els.uploadJsonButton?.addEventListener("click", uploadJsonFiles);
els.uploadJsonInput?.addEventListener("change", updateUploadFileStatus);
els.uploadGroupName?.addEventListener("input", updateUploadButtonState);
els.deleteProblemButton?.addEventListener("click", deleteProblemAuthFiles);
els.deleteGroupButton?.addEventListener("click", deleteCurrentGroupAuthFiles);
els.deleteFilteredButton?.addEventListener("click", deleteFilteredAuthFiles);
els.loginButton.addEventListener("click", saveKeyFromLogin);
els.loginKeyInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") saveKeyFromLogin();
});
els.lockButton.addEventListener("click", () => {
  localStorage.removeItem("cliproxyapi.managementKey");
  setLoginVisible(true);
});
els.channelBackButton.addEventListener("click", () => {
  state.selectedProvider = null;
  renderChannels(state.snapshot.summary);
});
els.searchInput.addEventListener("input", () => {
  state.accountPage = 1;
  state.accountMatrixPage = 1;
  state.quotaRefreshKey = "";
  renderAccounts();
  renderAccountMatrix();
});
els.providerFilter.addEventListener("change", () => {
  state.accountPage = 1;
  state.accountMatrixPage = 1;
  state.quotaRefreshKey = "";
  renderAccounts();
  renderAccountMatrix();
});
els.stateFilter.addEventListener("change", () => {
  state.accountPage = 1;
  state.accountMatrixPage = 1;
  state.quotaRefreshKey = "";
  renderAccounts();
  renderAccountMatrix();
});
els.accountSort?.addEventListener("change", () => {
  state.accountSort = els.accountSort.value || "priority";
  state.accountPage = 1;
  state.accountMatrixPage = 1;
  ensureGlobalSortReady().finally(() => {
    renderAccounts();
    renderAccountMatrix();
  });
});
els.groupFilter?.addEventListener("change", () => {
  state.accountPage = 1;
  state.accountMatrixPage = 1;
  state.quotaRefreshKey = "";
  renderAccounts();
  renderAccountMatrix();
});
els.usageFilters?.querySelectorAll("button[data-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    state.usageFilter = button.dataset.filter;
    state.usagePage = 1;
    els.usageFilters.querySelectorAll("button").forEach((item) => item.classList.toggle("active", item === button));
    renderUsageTable(state.snapshot.summary);
  });
});
els.usageSort?.addEventListener("change", () => {
  state.usageSort = els.usageSort.value;
  state.usagePage = 1;
  renderUsageTable(state.snapshot.summary);
});

loadSavedKey();
setView("dashboard");
updateUploadButtonState();
loadSnapshot();
