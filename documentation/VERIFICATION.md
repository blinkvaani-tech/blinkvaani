# Verification record

The release was exercised on 64-bit Windows 11 with Python 3.13, Dlib 20.0.1, OpenCV 5.1.0, FastAPI, SQLite and headless Microsoft Edge. The frontend passed TypeScript checking and an esbuild production build.

| Check | Observed outcome |
| --- | --- |
| Landmark integration | Dlib returned an eye ratio for a one-face crop of the bundled sample. A blank region produced no tracked eye. |
| Timed input | Synthetic closures produced natural, short, long, command and uncertain classifications. Lost tracking and a frame stall cancelled incomplete closures. |
| Guest studio | Four dots and two dots, committed as separate letters, produced HI. A scan selection left the Morse buffer unchanged. Cancelling Clear preserved HI. |
| Field trials | Replayed camera events produced I for a target of HI, yielding one edit and 50% character error. An idle short blink counted as one unintended symbol. CSV export contained both completed runs. Stopping the camera discarded the third, unfinished trial. |
| Authenticated workspace | Registration, single-use verification, sign-in, onboarding and private history worked in Edge. Resetting the password invalidated an existing session. |
| Caregiver workflow | A second browser context accepted an invitation and acknowledged a confirmed request. The user saw acknowledgment. Backend checks verified isolation for an unrelated caregiver and removal of shared records after revocation. |
| Administrator | Suspending an account ended its access. The restricted Excel export opened as a workbook with the expected columns. |
| Camera transport | The local WebSocket delivered a test frame and released its simulated camera on disconnect. |
| Model pipeline | Grouped training and model serialization ran on 27 synthetic events from three fictitious IDs in a temporary directory. No demonstration model or accuracy is installed in the user workspace. |
| Calibration | Replayed open-eye readings and labelled natural, short and long events drove the wizard. The derived thresholds, named profile reload and subsequent practice camera settings matched the inputs. |
| Editing and suggestions | The browser decoded punctuation, rejected an invalid pattern and exercised undo and redo. It saved a personal phrase and explicitly selected word, sentence and spelling suggestions. |
| Research workflows | Classification prompts, missed events, pause/resume, authorized retention, Excel and a browser-generated PDF were checked with temporary fixtures. All eight numbered notebooks ran on an empty study and synthetic fixtures. |
| Role portals and accessibility | Edge visited the user, caregiver and administration workspaces, checked selected private exports, theme and language preferences, account isolation, health and backup. Automated axe checks passed on Home, Live demo, Settings and Sign in. |
| Localization | Edge switched to Hindi and Marathi, refreshed the app and checked translated speech, registration, help and quick-message controls at mobile width. |
| Database and sign-in | Migration from the original schema, repeat and concurrent initialization, recovery from a trusted snapshot, private history deletion and remembered sessions passed. Tests covered authenticator replay prevention and Google account binding using a simulated provider. |
| PostgreSQL | A separate disposable PostgreSQL 17.12 schema passed its integration test with psycopg 3.3.10. The default SQLite suite skips this opt-in check. |
| Release archive | The ZIP contains the prebuilt UI, source, four migrations, launchers, research notebooks and academic materials. Webcam tests reused the owner's authorized predictor via the environment. See [asset provenance](ASSET-PROVENANCE.md). |

## Physical acceptance log

Complete these exercises during the live demonstration and record the observed result alongside the camera model, Windows voice and participant code.

1. Confirm actual frames per second, signal stability and tracking recovery with the selected webcam.
2. Calibrate for one participant. Enter HI and HELLO without typing. Record the intended and observed text, duration and number of corrections.
3. During one timed idle interval, count unintended symbols and tracking failures.
4. Verify the locally installed voice for English, Hindi and Marathi. Record unavailable voices separately.
5. For real email delivery, test verification and recovery against the configured SMTP relay. For remote caregiver access, test the HTTPS endpoint from a second device.
6. Repeat with consented participants before reporting accuracy or generalizing accessibility outcomes.

