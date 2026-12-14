# Run BlinkVaani AI on Windows

## 1. Start the app

Double-click **start_project.bat**. It installs missing dependencies, starts the service and opens **http://127.0.0.1:8765** in your browser. Double-click **stop_project.bat** in the same project folder to stop that copy. Use **setup.bat** if you want to install the packages separately.

On a new Windows computer, extract the entire ZIP to a writable folder and connect to the internet for the first installation. BlinkVaani uses 64-bit Python 3.13. The installer tries to obtain it through Windows Package Manager if it is missing. If Windows Package Manager is unavailable, install official 64-bit Python 3.13 and run the launcher again. The prebuilt interface runs without Node.js.

The original workspace already contains the Dlib predictor for webcam input. On a new extraction, place an authorized `shape_predictor_68_face_landmarks.dat` in the launcher's folder or its immediately enclosing folder. If it lives elsewhere, use PowerShell in the project folder and substitute its actual path below. Manual Morse is available without the predictor. [Asset provenance](documentation/ASSET-PROVENANCE.md)

```powershell
$env:BLINKVAANI_LANDMARK_MODEL = 'D:\models\shape_predictor_68_face_landmarks.dat'
.\start_project.bat
```

## 2. Try the guest demo

Open **Live demo**. Without a camera, press **Dot** four times and **Commit letter**, then **Dot** twice and **Commit letter**. The message should read **HI**. Select **Speak**. Windows must have a local speech voice matching the selected language. Browser speech availability varies by installation.

For eye input, open **Calibration**, start the camera and follow the Open, Natural, Short and Long exercises. Collect at least three examples of each blink. Calculate and save thresholds. If an initial closed-eye threshold misses closures, adjust it manually using the displayed EAR, save it, and restart the camera. Set the dot longer than your relaxed blink and the dash longer than your dot.

Return to the studio and start the camera. Use short blinks for dots, long blinks for dashes and pauses to finish letters. A longer sustained closure switches to the control scanner. A deliberate blink selects the highlighted item. Use **Pause** to suspend communication and a sustained closure to resume scanning. The scanner exposes quick phrases, speech, editing, saving and sharing. Starting the camera or choosing the initial setup may require a helper. The app makes no video recording during normal communication.

## 3. Register a user and caregiver

Select **Register** and create a user account. The launcher runs in local demonstration mail mode and displays verification and recovery codes in its terminal. Enter the code under **Verify email**, sign in, and save onboarding preferences. Register a caregiver in a separate browser profile or private window. From **My caregivers**, invite the caregiver by verified email. The caregiver opens **Connected users** and accepts.

From the user studio, choose the recipient, select **Share** or **Request help**, then **Confirm**. The caregiver can acknowledge the request. The user sees the result under **Notifications**. Personal history, saved explicitly through **Save**, is separate from shared deliveries. Removal of a connection removes its shared records.

## 4. Create an administrator

From PowerShell in the project folder:

```powershell
.\.blinkvaani-env\Scripts\python.exe -m blinkvaani admin
```

To enroll a new administrator with a time-based authenticator, add --totp to the admin command. Enter the setup key into the authenticator and confirm a current code. Enter a new email and password at the prompts. Use **Sign in** in another browser profile. The administrator can manage account access, view actual model metrics after training, export audit information, review feedback and publish a system announcement.

## 5. Collect measurements and train the classifier

Open **Admin dashboard → Model management → Open research collector** on the camera laptop. Calibrate for the participant first using the Calibration page in a guest browser profile, then open the collector in that same profile at **/#Collect%20blink%20data**. The collector uses the active profile's saved calibration. Use a pseudonym and record consent. Select the exercise before recording its events. Export numeric measurements as CSV. Keep only correctly labelled events. Retain test participants separately for a final prospective study.

```powershell
.\.blinkvaani-env\Scripts\python.exe -m blinkvaani.train participant-a.csv participant-b.csv participant-c.csv
```

Training requires at least three distinct participant IDs and all three labels across training folds. The output goes to **runtime/metrics.json** and **runtime/models/<version>/classifier.joblib**. Enable the trained classifier in Settings and start a new camera session. The default is calibrated timing. Never load an untrusted joblib file. The synthetic test fixture is temporary and never becomes the application's trained model.

## 6. Operate and verify

- **Offline operation.** Guest input, phrase translation for the six quick phrases, local voices, practice and the local database work after dependencies are installed. The phrasebook covers English, Hindi and Marathi. For additional text, set BLINKVAANI_TRANSLATOR to a local LibreTranslate service (for example http://127.0.0.1:5000) with the relevant language models installed. The studio translates on explicit request. Hands-free navigation uses blink scanning.
- **Online accounts.** Configure BLINKVAANI_SMTP, BLINKVAANI_PORT, BLINKVAANI_FROM and optional BLINKVAANI_SMTP_USER and BLINKVAANI_SMTP_PASSWORD for a STARTTLS mail relay. Launch without --local-mail. Keep secrets outside source control.
- **Caregiver access.** The launcher binds to loopback. Two local browser profiles can demonstrate the full workflow. For remote caregiver access, put this instance behind an authenticated-network HTTPS reverse proxy, register its exact hostname in BLINKVAANI_HOST, use real SMTP and disable development mail. Keep the camera page on loopback. Remote network deployment requires separate configuration and testing.
- **Storage.** Runtime data lives in runtime/ by default. Set BLINKVAANI_DATA to change the directory. It contains private accounts and messages. Back it up privately. The source ZIP excludes it.
- **API reference.** Open /docs on the running server. Browser writes require the X-BlinkVaani header and the same origin.
- **Test suite.** Run the following from the project root. The browser tests create a temporary server and accounts. They use Edge and replay camera events without accessing a real camera.
```powershell
.\.blinkvaani-env\Scripts\python.exe -m unittest discover -s tests -v
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run check
npm.cmd --prefix frontend run build
node frontend/tests/workflows.cjs
```

## 7. Academic submission

### Run a participant field trial

Open **Field trials** on the camera laptop after saving the participant's calibration. Enter a pseudonymous participant code, record agreement, start the camera and wait until one face is tracked. The displayed classifier is the one actually loaded for the session.

- **Phrase** measures uncorrected Morse transcription. Pick a fixed target and begin. The observer selects **Finish trial** after the participant's final blink reopens. Finishing commits a pending letter. The score counts insertions, deletions and substitutions against the target, including internal spaces. Output characters per minute measures raw transcription speed and includes errors.
- **Idle** measures unintended dot and dash events while the participant blinks naturally. End the trial after the planned observation interval. The rate uses tracked minutes, counting intervals between valid frames at most 450 ms apart. The export also records elapsed seconds, tracking interruptions, uncertain events and control closures.
- **Natural**, **Short** and **Long** exercises measure class recall and precision across the displayed trials for each classifier. Perform one observed blink at a time. Choose **Record missed blink** if the observer sees the requested blink and the system produces no event. Pause between blocks or when the participant needs a break.
- Set lighting, glasses, camera distance and head angle under **Observation conditions**. The export includes participant code, consent timestamp, session ID, calibration profile, actual classifier and interruption times. Words per minute counts output word tokens per active minute. The commit latency measures the time between the last symbol and letter commitment, including any configured pause.
- Export results as CSV or a printable PDF in the browser. **Export Excel** asks this BlinkVaani server to generate a workbook. A signed-in user or administrator can explicitly save trial results to their own research archive, load them or remove saved trials. Guest results remain in the browser tab until export. Stopping the camera during a trial discards that unfinished run.

### Reproduce the study

The eight notebooks in `notebooks/` cover collection, cleaning, exploratory analysis, feature engineering, training, evaluation, comparison and prediction. Command-line training uses the application dependencies. For the notebook interface or the optional XGBoost experiment, run the relevant commands in PowerShell from the project directory. The versions below were exercised on this Windows Python 3.13 environment.

```powershell
# Optional notebook interface and plots
.\.blinkvaani-env\Scripts\python.exe -m pip install notebook==7.6.5 ipykernel==7.4.0 matplotlib==3.11.2
.\.blinkvaani-env\Scripts\python.exe -m notebook

# Optional sixth learned classifier
.\.blinkvaani-env\Scripts\python.exe -m pip install xgboost==3.4.1
```

The trainer compares logistic regression, SVM, decision tree, random forest and gradient boosting against personal timing rules. It also compares XGBoost when installed. Participant codes are case-insensitive. The split uses `GroupShuffleSplit(test_size=0.2, random_state=42)`, reserving 20% of participant groups rounded up. It takes the first of up to 64 candidate splits with all labels in the test set and in each inner training set. With three participants the test group has one person and the development group has two.

Inside the development cohort, `GroupKFold` uses up to five folds. Each classifier tries two parameter settings. Pooled out-of-fold predictions select the learned model with the highest macro F1; confidence below 0.70 yields an uncertain prediction. The saved model is fitted on all development participants. Only that model and the timing baseline receive independent test scores for this run. Keep the calibrated rules available if they perform better. Keep the test cohort untouched during later design decisions or use a fresh cohort for confirmation.

The reported inference latency times prediction and confidence rejection for one precomputed event at a time. Phrase-entry speed, idle false activations and time from blink to letter commitment come from separate field trials. Keep exercise labels and consent records on the study laptop.
See **documentation/PROJECT.md** for the synopsis, requirements, diagrams, research protocol, viva and speaking notes. Record physical webcam trials, installed voices and participant outcomes on the demonstration laptop before reporting real-world performance.

