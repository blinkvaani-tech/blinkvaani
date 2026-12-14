# BlinkVaani AI final development report

**Decoding of Morse Code from Eye Blinks Using Machine Learning**  
Savitribai Phule Pune University · Computer Engineering · Academic year 2026–2027  
Bengare Bhagyashree, Chavan Bhumika and Jadhav Trupti · Guide Prof. Dhumal S.N.  
Release verification on 8 December 2026.

## Release and startup

The final archive is `BlinkVaani-AI-Final-Year-Project.zip` at the top level of the original project directory. On Windows, double-click **start_blinkvaani.bat** inside the project folder. It installs missing packages, starts BlinkVaani and opens **http://127.0.0.1:8765** in your browser.

1. Extract the complete ZIP to a writable folder and connect to the internet for the first installation. The supported interpreter is 64-bit Python 3.13. If it is missing, the installer tries Windows Package Manager. If unavailable, install official 64-bit Python 3.13 and launch again. Run **install_dependencies.bat** to install packages separately.
2. For webcam input, place an authorized `shape_predictor_68_face_landmarks.dat` next to the launcher or in its immediately enclosing folder. To use a predictor elsewhere, set its path in PowerShell before launching as shown below. Guest manual Morse also works without the predictor.
3. Open **Live demo**, enter four dots and commit, then two dots and commit. The message reads **HI**.
4. Double-click **stop_blinkvaani.bat** in the same project folder to shut down that copy. The application runs without Node.js. To run the browser tests, install Node.js with npm and Microsoft Edge, configure the predictor path and run `.\run_tests.bat`.

```powershell
$env:BLINKVAANI_LANDMARK_MODEL = 'D:\models\shape_predictor_68_face_landmarks.dat'
.\start_blinkvaani.bat
```

The bundled interface runs offline after installation. SQLite is the default. The standard launcher prints verification and recovery codes for local demonstrations. Account delivery, operator setup and optional integrations are documented in the [Windows guide](../BLINKVAANI.md).

## Before and after

| Area | Verified starting point | Release work |
|---|---|---|
| Communication | Guest studio, webcam transport, personalized timing and Morse letters and digits | Separate eye measurements, tracking warnings, FPS, blink rate, signal plot, punctuation, undo/redo, copy, guided profiles and row/column selection |
| Language | Local word suggestions, quick phrases and browser speech | Prefix, previous-word and edit-distance suggestions, explicit sentence selection, personal vocabulary, four phrase categories, editable favorites, language and installed-voice controls |
| Accounts and caregivers | Three roles, verification and recovery, invitations, confirmed deliveries, acknowledgments | Remembered sessions, optional admin authenticator, optional linked Google identity, per-connection sharing controls, acknowledgment times and optional email alerts |
| Dashboards | Basic role-specific views and private history | Actual session counts, seven-day activity, history filters, favorites, selected exports, retention, administrator health, backups and feedback resolution |
| Research | A feature collector, grouped training, phrase and idle trials | Independent held-out participants, five included estimator families plus optional XGBoost, versioned comparison, three additional prompted trial types, observer conditions, consent and CSV/Excel/print reports |
| Delivery | Windows launcher, sample data, initial tests and academic submission | Four ordered migrations, optional PostgreSQL, fresh Windows installation and backup/restore scripts, eight numbered notebooks, revised report, diagrams, slides, walkthrough and viva |

The original default runtime directory contained no participant database during inspection. A private pre-change source checkpoint was made before editing. Migration tests use temporary databases populated under the previous schema to verify that existing data survives an upgrade.

## Application inventory

**42 distinct navigable screens** comprise seven public pages, six authentication/onboarding pages, sixteen user pages, six caregiver pages, six administrator pages and a shared research collector. Several pages can also be used as a guest. A screen is counted once even when two roles can open it.

| Workspace | Screens |
|---|---|
| Public | Home, About, Features, How it works, Live demo, Contact, Privacy |
| Authentication | Sign in, Register, Verify email, Forgot password, Reset password, Onboarding |
| User | Dashboard, Live communication, Field trials, Calibration, Word assistant, Virtual keyboard, Quick messages, Morse guide, Practice, History, Analytics, My caregivers, Notifications, Profile, Settings, Help |
| Caregiver | Caregiver dashboard, Connected users, Inbox, Assistance requests, Shared activity, Caregiver settings |
| Administrator | Admin dashboard, User management, Caregiver management, Model management, Logs and reports, System settings |
| Research collector | Collect blink data, with consent and local feature export |

**16 Python package modules** in `blinkvaani/` include the package initializer and CLI entry point. The remaining fourteen are `api`, `engine`, `exports`, `google_login`, `history`, `mail`, `maintenance`, `postgres`, `research_reports`, `service`, `storage`, `train`, `translation` and `vision`. The legacy standalone image utility is outside this count.

**15 application tables** comprise `accounts`, `sessions`, `codes`, `links`, `messages`, `deliveries`, `practice`, `audit`, `settings`, `feedback`, `limits`, `communication_sessions`, `research_trials`, `google_identities` and `google_attempts`. PostgreSQL additionally maintains `blink_schema_versions`. User preferences hold calibration profiles and quick phrases. Confirmed trial records carry the consent timestamp, participant code and measurements. The collector exports numeric features to a user-selected file. A version directory and manifest hold classifier artifacts and results. Raw camera video is transient in the communication studio.

**21 documented HTTP route templates and one camera WebSocket** are exposed by the application. The two action templates each accept multiple validated operations. Browser-side functions handle Morse composition, suggestions and installed speech without transmitting every edit to the backend.

| Method | Path under /api | Purpose |
|---|---|---|
| POST | /auth/{action}, /logout | Register, verify, resend, sign in, recover or reset a password, end a session |
| GET | /me, /portal | Current identity and role-scoped workspace |
| POST | /action/{action} | Preferences, sessions, connections, delivery, acknowledgment, history and operator actions |
| POST | /translate, /contact | Requested local translation and project feedback |
| GET | /reports/audit.xlsx, /info, /health | Operator export, public Morse dictionary and service health |
| POST | /admin/backup | Administrator-authorized SQLite snapshot |
| GET / POST | /history, /history/workbook | Paginated owner history and confirmed selected-message workbook respectively |
| POST | /research/save, /research/delete/{session_id}, /research/workbook | Owner-authorized storage and deletion, or workbook generation |
| GET | /research/saved | Read the current owner's stored trials |
| GET | /google/status, /google/callback | Availability and the configured Google authentication callback |
| POST | /google/start, /google/unlink | Start the sign-in or linking flow, or disconnect the current user's identity |
| WebSocket | /camera | Local two-way camera configuration, preview, diagnostics and blink events |

The launcher also uses an internal loopback instance check to recognize its own running copy. The live server exposes its generated HTTP reference at **/docs**. [Developer guide](DEVELOPER-GUIDE.md)

## Verification and measured results

| Check | Outcome |
|---|---|
| Starting code | Nine backend tests and the existing browser workflow passed before major development. |
| 8 December release backend, SQLite | 23 tests discovered. 22 passed, zero failed, one optional PostgreSQL test skipped in the default configuration. |
| Optional PostgreSQL | The skipped workflow was separately run and passed on PostgreSQL 17.12 with psycopg 3.3.10, including migrations, registration, authorization, private messages and acknowledgment. |
| Frontend | TypeScript type checking, esbuild bundling and three headless Microsoft Edge suites passed. Coverage included guest and signed-in communication, role boundaries, calibrated timings, suggestion selection, research exports and saved regional-language settings. |
| Automated accessibility | The axe checks returned zero violations for the selected WCAG A/AA rules on Home, Live demo, Settings and Sign in. Mobile width and localized form labels were also exercised. |
| Academic and research artifacts | The 15-page report, 13 diagrams and nine-slide presentation were checked. The viva bank has 100 answered questions. The local 27.6-second walkthrough contains 276 frames. All eight numbered notebooks executed with an empty study and temporary synthetic inputs. |
| Windows installation | The final ZIP was extracted to a fresh Windows 11 directory with spaces in its path. Setup created a new project-local Python environment from cached wheels. The browser dependencies were installed from the frontend lockfile. The pre-existing predictor was supplied by path. The extraction passed the backend and browser checks. |

Earlier browser runs exposed an outdated Marathi label assertion and a collision between two test servers using the same port. Both were corrected. The browser suites now use isolated temporary data and request OS-assigned ports by default. The test record describes the sample image, event replays, account checks and physical acceptance sequence. [Verification record](VERIFICATION.md)

### Research outcomes

The repository contained no consented participant dataset suitable for reporting human performance. **Real-participant classification accuracy, macro F1, false activations, character and word error, communication speed and end-to-end latency remain unmeasured.** The release uses personalized timing rules until a locally trained classifier is available. It includes the training and evaluation workflow needed to answer whether that classifier improves performance for new participants.

The trainer reserves approximately 20% of participants for final testing. It looks for adequate class coverage and uses up to five participant-grouped folds on the remaining participants. It compares two parameter settings per learned estimator and selects using validation macro F1. It fits the winner on development participants and evaluates it and the timing rules on the untouched test participants. It reports class-wise scores, confusion matrices, inference timing, the confidence rejection threshold and the model version. Optional XGBoost 3.4.1 is documented in the [study guide](../BLINKVAANI.md).

For one replay, the decoder produced **I** for target **HI**, which gives one edit and 50% character error. In a prompted short-blink fixture, one correct detection, one wrong classification and one missed blink gave short-class recall of 1/3. These are reproducible checks of scoring arithmetic. A real study needs labelled gestures, an independent observer for missed events, and repeated trials at recorded camera distances, head angles and lighting conditions. [Study protocol](PROJECT.md)

## Remaining verification and external configuration

- **Webcam and speech.** Physical acceptability, tracking stability, fatigue, repeatability, camera reconnect behavior and actual audible English, Hindi and Marathi output require trials with the intended hardware and users. The software checks for compatible local voices at runtime. Regional voices depend on the Windows and browser installation.
- **Machine learning and gaze.** Optional uncertain-event training requires enough labelled examples from different participants. The implemented hands-free selector uses blink scanning. Gaze-based selection and neural sequence models require further measurements and training data.
- **Localization.** Public pages, common communication controls, account forms, settings and navigation have regional-language coverage. Some technical, research and administrative text remains in English. Standard quick phrases translate locally. Free-text translation requires a local LibreTranslate service with the selected language pair installed.
- **Accounts and hosting.** Real email needs a TLS-capable SMTP relay and a configured sender. Real Google sign-in needs registered credentials and an exact callback. Internet-provider round trips, remote HTTPS caregiver deployment and remote PostgreSQL/TLS connectivity remain deployment checks. [Google setup](GOOGLE-LOGIN.md) · [PostgreSQL setup](POSTGRESQL.md)
- **Accessibility and operating systems.** Windows 10, a manual screen-reader audit, audio-device output and use by people with restricted movement remain to be evaluated. Automated checks cover selected rules and screens. The caregiver workflow is an academic communication aid. It requires a caregiver to read and acknowledge a request.
- **Storage and scale.** Confirmed private messages and saved trials live in the configured database. Protect its directory and backups with operating-system access controls. The private history API supports paging, while some dashboard views still load a user's complete record lists. Large-deployment performance has yet to be measured.
- **Distribution.** The original Dlib predictor remains available on the project owner's machine. The distributable ZIP omits the weights because redistribution rights for that copy could not be established. It also omits personal records, local configuration, virtual environments and downloaded dependencies. [Asset provenance](ASSET-PROVENANCE.md)

## Submission materials

The [academic report](BlinkSpeak-report.pdf), [presentation](BlinkSpeak-viva.pptx), [walkthrough](BlinkSpeak-walkthrough.mp4), [editable diagrams](SYSTEM-DIAGRAMS.md), [speeches and demo script](PRESENTATION-GUIDE.md) and [viva bank](VIVA.md) accompany the source. The [development changelog](DEVELOPMENT.md) records the implementation phases.

## One-click Windows launcher update

The 9 December build checks required Python packages at every start and obtains missing wheels automatically. It opens the local site once ready. A repeated start reopens the existing instance. Stop waits for that instance to shut down. From the extracted Windows 11 copy, the one-click batch file installed required packages into a new virtual environment and served the homepage. A second offline start reused the same server. Stop released port 8765 and tolerated a second stop. The release suite discovered 27 backend tests. All 26 applicable tests passed, including four launcher regressions, and the optional PostgreSQL check was skipped in this SQLite run. TypeScript, the production build and all three Edge browser suites passed. This machine already had Python 3.13 installed, so the WinGet interpreter-installation fallback was not exercised.

## Changed files

This inventory compares packaged files with the pre-development source checkpoint. Paths are relative to the project root.

### Created files (57)

| Directory | Files |
|---|---|
| . | `backup_database.bat`, `google-requirements.txt`, `install_dependencies.bat`, `postgres-requirements.txt`, `restore_database.bat`, `run_tests.bat`, `setup.bat`, `stop_blinkvaani.bat`, `train_model.bat` |
| blinkvaani | `google_login.py`, `history.py`, `mail.py`, `maintenance.py`, `postgres.py`, `research_reports.py`, `service.py` |
| blinkvaani/migrations | `002_workspace.sql`, `003_research_trials.sql`, `004_google_oauth.sql` |
| documentation | `ASSET-PROVENANCE.md`, `DEVELOPER-GUIDE.md`, `DEVELOPMENT.md`, `FINAL-REPORT.md`, `FRONTEND-NOTICES.txt`, `GOOGLE-LOGIN.md`, `POSTGRESQL.md`, `PRESENTATION-GUIDE.md`, `SYSTEM-DIAGRAMS.md`, `VIVA.md` |
| frontend/public | `workspace.css` |
| frontend/src | `communication-tools.tsx`, `google-login.tsx`, `localized.tsx`, `trial-scoring.ts`, `ui-language.ts`, `workspace.tsx` |
| frontend/tests | `communication.cjs`, `locales.cjs`, `portal-release.cjs`, `research.cjs`, `test-server.cjs`, `timed-morse.cjs` |
| notebooks | `01_Data_Collection.ipynb`, `02_Data_Cleaning.ipynb`, `03_Exploratory_Data_Analysis.ipynb`, `04_Feature_Engineering.ipynb`, `05_Model_Training.ipynb`, `06_Model_Evaluation.ipynb`, `07_Model_Comparison.ipynb`, `08_Final_Model_Prediction.ipynb` |
| scripts | `package_release.py` |
| tests | `test_google_login.py`, `test_postgres.py`, `test_release.py`, `test_research.py`, `test_service_launcher.py`, `test_vision_metrics.py` |

### Modified files (31)

| Directory | Files |
|---|---|
| . | `.gitignore`, `BLINKVAANI.md`, `BlinkVaani_Study.ipynb`, `README.md`, `blinkvaani-requirements.txt`, `main.py`, `setup_blinkvaani.bat`, `start_blinkvaani.bat`, `test_model.py` |
| blinkvaani | `__main__.py`, `api.py`, `engine.py`, `storage.py`, `train.py`, `translation.py`, `vision.py` |
| documentation | `BlinkSpeak-report.pdf`, `BlinkSpeak-viva.pptx`, `BlinkSpeak-walkthrough.mp4`, `PROJECT.md`, `VERIFICATION.md` |
| frontend | `package-lock.json`, `package.json` |
| frontend/public | `app.js`, `index.html` |
| frontend/src | `app.tsx`, `language.ts`, `shared.ts`, `studio.tsx`, `trials.tsx` |
| frontend/tests | `workflows.cjs` |
