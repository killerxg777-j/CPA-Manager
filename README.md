# CPA Pool Console

[简体中文](README.zh-CN.md) | English

![Node.js](https://img.shields.io/badge/node-%3E%3D18-2ea44f)
![License](https://img.shields.io/badge/license-MIT-f1c40f)
![Status](https://img.shields.io/badge/status-alpha-00d4ff)

![CPA Pool Console hero](./assets/hero.png)

CPA Pool Console is a local control center for CLIProxyAPI account pools. It gives CPA operators a clean way to watch account health, refresh Codex quota, import credential JSON files by group, inspect usage, and clean up abnormal accounts.

It is built around one rule: show real data only. Quota status comes from CPA management APIs and live per-account checks. The dashboard does not invent account quota, usage, or health values.

## Join The Community

![CPA QQ group](./assets/community-group.svg)

QQ group: **753488355**

## Highlights

- Local-first CPA account pool dashboard
- Codex 5-hour and weekly quota checks
- Abnormal account detection for empty quota, `401`, `402`, invalid token, failed quota checks, and unavailable accounts
- Current-page quota refresh and full-pool quota refresh
- JSON credential upload with required group names
- Batch delete by abnormal accounts, current group, or current filter
- Usage analytics with token totals, success rate, model distribution, and account-level aggregation
- SQLite-backed local usage history with JSONL compatibility backup
- Channel view for Codex, Claude, Gemini, OpenAI, Kimi, xAI, and Antigravity
- Browser-local management key storage

## Product Tour

### Dashboard

Watch account pool health, provider split, usage trend, and model distribution in one local console.

![Dashboard overview](./assets/display-dashboard.png)

### Account Management

Filter accounts, refresh visible quotas, upload JSON credentials into named groups, and delete one account or a batch of abnormal/grouped accounts.

![Account operations grid](./assets/display-accounts.png)

### Usage Records

Inspect request records, sort by recent time or consumption, and view account-level token totals.

![Usage analytics](./assets/display-usage.png)

### Channel Status

Review upstream providers at a glance, then drill into account health and quota status.

![Channel status](./assets/display-channels.png)

## Live UI Examples

These screenshots are redacted examples from a local CPA Pool Console instance.

![Redacted account table](./assets/accounts-redacted.png)

![Redacted usage records](./assets/usage-redacted.png)

![Provider cards](./assets/channels.png)

## Requirements

- Node.js 18+
- Node.js 22.5+ if you want native SQLite storage through `node:sqlite`; older supported Node versions automatically fall back to JSONL storage.
- A running CLIProxyAPI instance
- CLIProxyAPI Management API enabled

CPA Pool Console is intended to run locally. Keep it bound to `127.0.0.1` unless you intentionally expose it.

## Quick Start

Create your local config:

```powershell
copy .env.example .env
notepad .env
```

Point `.env` at your CLIProxyAPI checkout:

```text
CPA_ROOT=D:\CLIProxyAPI
CPA_CONFIG_PATH=D:\CLIProxyAPI\config.yaml
DASHBOARD_HOST=127.0.0.1
DASHBOARD_PORT=8787
```

Start the dashboard:

```powershell
npm start
```

Open:

```text
http://127.0.0.1:8787/
```

On Windows, you can also start it in the background and open the browser:

```powershell
.\start.ps1
```

Or double-click / run the batch launcher:

```powershell
.\start.bat
```

Stop it:

```powershell
.\stop.ps1
```

Batch stop script:

```powershell
.\stop.bat
```

## Configuration

Environment variables:

```text
CPA_ROOT=D:\CLIProxyAPI
CPA_CONFIG_PATH=D:\CLIProxyAPI\config.yaml
DASHBOARD_HOST=127.0.0.1
DASHBOARD_PORT=8787
```

If `CPA_CONFIG_PATH` is not set, CPA Pool Console looks for `config.yaml` under `CPA_ROOT`.

If neither is set, CPA Pool Console expects `config.yaml` in the parent directory of this project.

More details: [docs/CONFIGURATION.md](docs/CONFIGURATION.md)

## Quota Logic

For Codex credentials, CPA Pool Console asks CPA to call:

```text
https://chatgpt.com/backend-api/wham/usage
```

through CPA's management `api-call` endpoint. The dashboard passes the account's `authIndex` and `Chatgpt-Account-Id` when available.

Important interpretation:

- CPA/wham returns `used_percent`
- CPA Pool Console displays remaining quota as `100 - used_percent`
- `remaining 0%` is treated as abnormal empty quota
- `401` and `402` responses are treated as abnormal accounts

More details: [docs/QUOTA.md](docs/QUOTA.md)

## Upload Behavior

Credential upload requires a group name. This prevents mixed imports from becoming impossible to manage later.

Upload flow:

1. Send JSON files to CPA's auth-file upload endpoint.
2. Reload CPA's auth-file list.
3. Match uploaded files against returned accounts.
4. If CPA accepts the request but the file list does not update, write files directly to CPA's configured `auth-dir` as a fallback.
5. Store group mappings locally under `data/auth-groups.json`.

Runtime data is intentionally ignored by Git:

```text
data/
*.log
.env
```

Usage history is stored locally in `data/cpa-pool-console.sqlite` when native `node:sqlite` is available. Existing `data/usage-events.jsonl` files are migrated automatically in that mode. On Node versions without `node:sqlite`, CPA Pool Console keeps working with `data/usage-events.jsonl` as the local usage store.

## Development

Run syntax checks:

```powershell
npm run check
```

Start locally:

```powershell
npm start
```

## Roadmap

- Scheduled quota scans
- Export/import groups
- Docker packaging
- Multi-CPA instance management
- Windows tray app
- Configurable health rules

## Security Notes

- Keep CPA Pool Console bound to `127.0.0.1` unless you know what you are doing.
- Do not commit `.env`, logs, or `data/`.
- CPA management keys are stored only in the local browser's `localStorage`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).
