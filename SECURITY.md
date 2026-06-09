# Security Policy

CPA Pool Console is a local dashboard for sensitive account-pool operations. Treat it as an operator tool, not a public web service.

## Recommended Use

- Bind the dashboard to `127.0.0.1`.
- Do not expose the panel directly to the public internet.
- Do not commit `.env`, logs, runtime `data/`, account JSON files, screenshots with real accounts, or management keys.
- Rotate your CLIProxyAPI management key if it is accidentally shared.

## Reporting

If you find a security issue, open a private advisory or contact the maintainer privately before publishing details.
