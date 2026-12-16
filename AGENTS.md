# Career Radar public frontend

- This repository contains public frontend source, synthetic tests, and the approved workspace snapshot.
- Publish only the fields defined in scripts/public-workspace-fields.json through the audited snapshot. Never copy raw data/, migration snapshots, credentials, contact details, internal logs or private-repository history.
- The data repository remains Navv6/career-radar, PRIVATE.
- API credentials stay in browser memory only. Never use localStorage, URL parameters, analytics or build-time credentials.
- The Pages artifact must contain only out/.
- Validate model tests, TypeScript, production build, privacy audit, and desktop/mobile Playwright.
- Preserve /career-radar-web as the deployment base path.
- Do not change the data repository or original scheduling when deploying this shell.
