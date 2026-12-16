# Career Radar public frontend

- This repository contains public frontend source, synthetic tests, and the approved workspace snapshot.
- Publish only the fields defined in scripts/public-workspace-fields.json through the audited snapshot. Never copy raw data/, migration snapshots, credentials, contact details, internal logs or private-repository history.
- The data repository remains Navv6/career-radar, PRIVATE.
- The user authorized remembering an editor token on the device after a successful connection. Persist it only as encrypted data in IndexedDB with a non-exportable Web Crypto key. Never use localStorage, sessionStorage, URL parameters, analytics or build-time credentials. Remove the saved token when disconnecting.
- The Pages artifact must contain only out/.
- Validate model tests, TypeScript, production build, privacy audit, and desktop/mobile Playwright.
- Preserve /career-radar-web as the deployment base path.
- Do not change the data repository or original scheduling when deploying this shell.
