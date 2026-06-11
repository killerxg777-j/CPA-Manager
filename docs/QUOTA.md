# Quota And Health Logic

CPA Pool Console does not invent quota numbers. It reads CPA account data and performs live quota checks through CPA's management API.

The browser never receives local auth file contents. The server asks CLIProxyAPI to perform provider calls through its management `api-call` endpoint, then normalizes the response into quota windows for the UI.

## Supported Live Providers

Built-in live quota adapters currently cover:

- `codex`
- `antigravity`
- `claude`
- `gemini-cli`
- `kimi`
- `xai`

Other providers can still appear in the dashboard and usage analytics. Live quota display for a new provider works automatically only when the backend can normalize its response into `windows`; otherwise a provider-specific adapter must be added in `server.js`.

## Codex Quota Check

For Codex accounts, CPA Pool Console calls CPA's management `api-call` endpoint and asks CPA to request:

```text
https://chatgpt.com/backend-api/wham/usage
```

When CPA returns `used_percent`, CPA Pool Console displays remaining quota as:

```text
remaining = 100 - used_percent
```

## Abnormal Accounts

An account is treated as abnormal when any of these are true:

- live quota check returns `401`
- live quota check returns `402`
- token/auth is invalid
- request fails in a way that prevents a valid usage response
- remaining quota is `0%`
- CPA marks the account unavailable

Full refresh scans the account pool and keeps abnormal findings cached. Current-page refresh checks only the visible page.

## Antigravity Display

Antigravity returns model-level quota information. CPA Pool Console keeps the original two-row quota-bar layout in account management, but uses short display labels:

- `gemini-3-1-pro-series` -> `3.1-pro`
- `gemini-3-5-flash` -> `3.5-flash`

These labels are presentation-only. The provider keys remain unchanged in the normalized quota payload.
