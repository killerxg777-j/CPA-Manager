# Contributing

CPA Pool Console is intentionally local-first and data-accurate. Contributions should keep those two principles intact.

## Development

```powershell
npm install
npm run check
npm start
```

The project has no runtime npm dependencies today. If a dependency is added, explain why it is worth the extra install surface.

## Data Rules

- Do not add mock account, quota, or usage values to production UI paths.
- Label derived values clearly when they are calculated from CPA responses.
- Treat `401`, `402`, invalid tokens, request failures, and remaining quota `0%` as abnormal unless CPA's upstream behavior changes.
- Runtime files under `data/`, logs, and `.env` must never be committed.

## Pull Requests

- Keep changes focused.
- Run `npm run check`.
- Include screenshots for UI changes.
- Mention which CPA API fields your change depends on when touching quota, auth, usage, or channel logic.
