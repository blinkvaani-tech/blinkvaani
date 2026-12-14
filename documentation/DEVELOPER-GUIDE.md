# Developer guide

BlinkVaani has two entry points. The older landmark utility in `main.py` produces annotated images or a direct camera preview. The assistive communication application starts with `python -m blinkvaani serve`. Its default host is loopback and its default port is 8765. Use the installation guide at the project root for the tested environment and launcher.

## Follow one interaction through the code

1. The frontend entry in `frontend/src/app.tsx` selects the current workspace from the route and active account. `studio.tsx` owns the draft and active camera session.
2. The browser opens `WS /api/camera` and sends the selected camera index and calibration. `blinkvaani/vision.py` owns the device, loads the landmark predictor, and calls the event engine. Stop or close the session to release the device.
3. `blinkvaani/engine.py` computes the eye ratio, maintains closure state and emits an event on reopening. The studio maps a deliberate event to a Morse symbol or a scanner selection according to mode. Commit boundaries resolve symbols using the dictionary exposed by the server.
4. A user action passes through `frontend/src/shared.ts` to a FastAPI endpoint. The server validates the session and applicable role or relationship before reading or writing SQLite. Parameterized statements bind input values.
5. The frontend refreshes the role-scoped portal view after a successful change. Reported model metrics come from the published training output. Trial results derive from actual observations during the active trial.

## API orientation

Start the local server, then use **/docs** for the generated interactive reference and **/openapi.json** for the release's exact HTTP schemas. The WebSocket is outside the OpenAPI document. These are examples of the existing interface; the generated reference also lists endpoints added in this release.

| Request | Purpose | Access and expected result |
| --- | --- | --- |
| GET /api/info | Read the supported Morse dictionary and announcement | Public, JSON |
| POST /api/auth/register | Create a user or caregiver | Valid role, name, email and password |
| POST /api/auth/verify | Consume an email verification code | Single-use code for the correct account |
| POST /api/auth/login | Authenticate a verified active account | Sets a session cookie |
| GET /api/me | Read the active account | Requires a current session |
| GET /api/portal | Read the workspace for the current role | User history, authorized deliveries or admin operational data |
| POST /api/action/share | Deliver selected text | User session plus an accepted connection and selected recipient |
| POST /api/action/ack | Acknowledge an assistance request | Intended caregiver's session |
| GET /api/reports/audit.xlsx | Download an operational audit workbook | Administrator session |
| POST /api/research/save | Explicitly store a completed trial batch | Signed-in authorized owner |
| GET /api/research/saved | Read the signed-in owner's saved trial records | Owner-scoped and paginated |
| POST /api/research/workbook | Generate a spreadsheet from supplied observations | Validated research batch |
| WS /api/camera | Receive frames, eye measurements and events | Local origin and available camera |

Read FastAPI's response detail for input and authorization errors. Test writes from a same-origin browser with the required X-BlinkVaani header. Do not place real credentials or messages in test fixtures. The session cookie belongs to the browser profile that authenticated. Separate browser contexts provide distinct identities during integration tests.

## Data, models and migrations

Read `blinkvaani/storage.py` and the numbered SQL files under `blinkvaani/migrations/` before changing schema behavior. Add a numbered migration, preserve earlier records, and exercise the upgrade on a copy. Use transactions around related changes. Check foreign keys and the migrated schema version after the test. Keep backups, local measurements, raw emails and the runtime database outside release archives.

The collector and deployed model must agree on each feature name, unit, ordering and handling of missing observations. Record the model version used during the camera session. Test a legacy input file before changing a CSV schema. Use the research notebook workflow and the CLI trainer for repeatable comparisons. Keep development fixtures in temporary test paths. Restrict joblib loading to models produced by the local trusted training process.

## Tests and diagnosis

From the repository root run the backend suite with the selected Python environment and `-m unittest discover -s tests -v`. Rebuild the React bundle after TypeScript changes using `npm.cmd --prefix frontend run check` and `npm.cmd --prefix frontend run build`. Run `node frontend/tests/workflows.cjs` for the browser workflow. The camera replay is intentional. Use a separate human session to evaluate hardware timing or speech.

If `/api/info` responds while the studio fails, inspect the camera status and WebSocket close reason first. An unavailable device, denied permission or inaccessible predictor file prevents physical tracking. If only caregiver delivery fails, verify the active identities and accepted link. For a failed translation or voice, check the installed language resources and the exact speech locale before examining the Morse decoder.

## Verify multilingual controls

Run `node frontend/tests/locales.cjs` from the repository root with the application environment and Edge installed. It switches the guest interface to Hindi and Marathi through Settings, reloads to verify the saved language and exercises accessible labels for speech settings, quick messages, registration and feedback. Static interface copy uses translation dictionaries. Portal records and user-entered drafts remain Unicode content owned by their author. Optional Google sign-in requires its own configuration and account-link flow. See GOOGLE-LOGIN.md.

## Release handoff

Keep source, migrations, dependencies, notebook instructions, checked documentation and verification records together. Confirm that the extracted package starts from a path containing spaces. Keep installations tied to the project environment. Reuse an existing legally obtained predictor through the release instructions. Archive only data and assets whose redistribution is authorized.
