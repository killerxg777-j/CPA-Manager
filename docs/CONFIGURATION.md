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

## CLIProxyAPI Requirements

Before opening CPA Pool Console, start CLIProxyAPI and enable its Management API.

The dashboard login key is the `remote-management.secret-key` value from CLIProxyAPI's `config.yaml`:

```yaml
remote-management:
  secret-key: your-management-key
```

If the dashboard reports that it cannot find the CLIProxyAPI config file, set `CPA_CONFIG_PATH` to the absolute path of that `config.yaml`.

Runtime files are created under `data/` and are ignored by Git. Do not commit `.env`, `config.yaml`, runtime databases, JSONL usage logs, or exported credential files.
