# Changelog

## Unreleased

- Synced the latest dashboard UI from the local working copy into the open-source package.
- Added live quota adapters for Antigravity, Claude, Gemini CLI, Kimi, and xAI alongside Codex.
- Updated Antigravity account quota labels to show `3.1-pro` and `3.5-flash` in the original two-row quota-bar layout.
- Added quota scan progress UI, quota snapshot history, retryable/fatal status classification, and status-code filters.
- Updated channel cards so providers with no accounts show as empty instead of risky, and provider cards jump to the health matrix filter.
- Hardened `.gitignore` for open-source publishing by excluding local configs, runtime databases, JSONL usage logs, backups, and token export files.
- Updated README copy for the current upload and quota workflows.

## 0.1.0

- Initial CPA Pool Console project packaging.
- Added local dashboard for CLIProxyAPI account pool management.
- Added Codex quota refresh and abnormal account detection.
- Added grouped JSON upload and batch account cleanup.
- Added usage analytics, channel overview, startup scripts, docs, and GitHub syntax checks.
