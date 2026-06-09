# Quota And Health Logic

CPA Pool Console does not invent quota numbers. It reads CPA account data and performs live quota checks through CPA's management API.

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
