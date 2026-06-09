# Configuration

CPA Pool Console reads configuration from environment variables and an optional `.env` file in the project root.

## Variables

```text
CPA_ROOT=
CPA_CONFIG_PATH=
DASHBOARD_HOST=127.0.0.1
DASHBOARD_PORT=8787
```

`CPA_CONFIG_PATH` has the highest priority. If it is empty, CPA Pool Console tries `CPA_ROOT/config.yaml`. If both are empty, it looks for `config.yaml` in the parent directory of this project.

## Recommended Local Setup

```powershell
copy .env.example .env
notepad .env
```

For a Windows CLIProxyAPI checkout at `D:\CLIProxyAPI`, use:

```text
CPA_ROOT=D:\CLIProxyAPI
CPA_CONFIG_PATH=D:\CLIProxyAPI\config.yaml
DASHBOARD_HOST=127.0.0.1
DASHBOARD_PORT=8787
```

Keep `DASHBOARD_HOST=127.0.0.1` unless you intentionally want other machines to reach the panel.
