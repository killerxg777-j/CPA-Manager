# Architecture

CPA Pool Console is intentionally small:

```text
browser UI -> local CPA Pool Console server -> CLIProxyAPI management API -> upstream providers
```

## Runtime Pieces

- `server.js`: local HTTP server, static file host, CPA management API bridge, upload/delete/quota endpoints, local runtime data writer.
- `public/index.html`: dashboard shell.
- `public/app.js`: UI state, rendering, filters, refresh flows, upload/delete actions.
- `public/styles.css`: visual system.
- `data/`: local runtime state, ignored by Git. Usage history is stored in `data/cpa-pool-console.sqlite` when native `node:sqlite` is available; otherwise `usage-events.jsonl` is used as the local fallback store.

## Data Flow

1. The browser stores the CPA management key in `localStorage`.
2. The browser calls CPA Pool Console local endpoints.
3. CPA Pool Console forwards management operations to CLIProxyAPI.
4. Usage events are stored locally in SQLite when available, with JSONL fallback. Group mappings are stored under `data/auth-groups.json`.
5. Quota checks are performed live through CPA's management `api-call` endpoint.

## Non-Goals

- No mock quota values in production UI.
- No cloud sync.
- No public multi-user auth model yet.
