# Decoding of Morse Code from Eye Blinks Using Machine Learning

## BlinkVaani AI

Giving a Voice Through Eyes.

Savitribai Phule Pune University • Final-year Computer Engineering project • Academic year 2026–2027

Bengare Bhagyashree, Chavan Bhumika and Jadhav Trupti  
Project guide: Prof. Dhumal S.N.

## 1. Abstract and synopsis

BlinkVaani lets a person compose a message by deliberately closing their eyes for a short or long interval. A webcam supplies images to a local Python process. Facial landmarks give an estimate of eye opening. Personalized timing or a trained classifier assigns an event label, and a Morse decoder converts accepted sequences into characters. The browser can read the confirmed message aloud using an installed voice. Users can also send a chosen message to a caregiver who has accepted their invitation.

The research question is whether a model trained on labelled closures improves recognition for a person whose measurements were held out during training. The software includes a rule baseline, a dataset collector, model comparison and phrase and idle trials. Automated replay demonstrates that events, messages and permissions follow the implemented rules. The project has no verified real-world accuracy, communication speed or emergency response time. Those outcomes require a physical study with consenting participants.

## 2. Introduction, problem and objectives

A person may retain voluntary eyelid movement while finding speech or a physical keyboard difficult. An input method based on eyelid closure must distinguish deliberate signals from the natural blinking that continues throughout the session. If one relaxed blink becomes a dot, subsequent letters can be wrong even when most events were classified correctly. This makes idle false activations a central outcome.

The existing landmark utility places 68 points on a face in a photograph or webcam frame. That demonstration supplies the geometric input to a larger engineering task. The proposed system needs temporal memory, a way to recover from tracking loss, adjustable timings, feedback about incomplete letters and a separate action for sending a message.

The objectives are to compose and edit Morse text locally, make essential studio actions reachable by scanning, allow explicit sharing with a caregiver, and compare prediction methods on unseen participants. User suitability, clinical claims and emergency monitoring fall outside the validated scope of this academic prototype.

## 3. Literature survey

**Facial alignment.** Kazemi and Sullivan use a cascade of regression trees to predict landmark positions from image intensities. BlinkVaani reuses Dlib’s existing predictor. The paper’s timing result concerns alignment under its own experimental setup. It cannot serve as a performance claim for webcam capture, detection, classification and rendering on the demonstration laptop. [1, 2]

**Blink detection.** Soukupová and Čech derive a scalar eye aspect ratio (EAR) from six landmarks and classify a temporal window with an SVM. BlinkVaani uses the same geometric principle to locate closure events. It additionally needs to distinguish intentional short and long closures, ignore natural blinking, and interpret a pause as a letter boundary. These are separate evaluation targets. [3]

**Encoding and evaluation.** ITU-R M.1677-1 specifies International Morse symbols. BlinkVaani maps input gestures to a supported subset of this alphabet while allowing personal gesture timings. Scikit-learn’s grouped evaluation methods support a split where the same participant never appears in both training and evaluation within a fold. [4, 5]

## 4. Feasibility and requirements

**Hardware and software.** The local path uses a Windows laptop, one functioning webcam, the existing 68-point landmark predictor, a current browser, and output audio with an installed voice for speech trials. Python runs OpenCV, Dlib, FastAPI and scikit-learn. React and TypeScript implement the browser interface. The production frontend is bundled. Node.js is required to rebuild it or run the browser test suite. SQLite stores accounts and application records locally. The handoff guide specifies the tested interpreter and dependency installation steps.

**Technical feasibility.** A bundled-sample test exercises landmark inference. Event replays exercise the decoder independently of hardware. Running on a general-purpose laptop avoids installing special tracking hardware, but frame cadence, glare, camera placement, user fatigue and individual blink timing still need verification in the intended environment.

**Operational feasibility.** A helper can enable the camera and assist with setup. Participant agreement is required before recording study measurements. Core typing can run after installation without internet access. Remote accounts need separately configured transport and email. Verify rights to use the existing predictor before distributing weights. Dlib documents a commercial-use restriction associated with its training dataset. [2]

## 5. Software requirements specification

| ID | Functional requirement | Acceptance evidence or exercise |
| --- | --- | --- |
| F1 | Open a guest studio and compose a demonstration phrase | Enter four dots and commit H, then two dots and commit I |
| F2 | Convert reliable closures to input with personal thresholds | Measure natural, deliberate short and long closures separately |
| F3 | Preserve already committed text during tracking loss | Interrupt a partial letter and verify recovery |
| F4 | Separate symbol entry, scanning and speech | Select a control and verify the sequence buffer stays unchanged |
| F5 | Protect private account history | Save privately, then inspect the authorized caregiver’s inbox |
| F6 | Require an accepted link and confirmation for sharing | Send, acknowledge, revoke, then attempt another delivery |
| F7 | Evaluate event classes and communication outcomes | Compare held-out labels, phrase transcriptions and idle exposure |
| F8 | Support role-scoped account administration | Verify that suspension prevents further authenticated access |

| ID | Non-functional requirement | Verification method |
| --- | --- | --- |
| N1 | Local camera processing and no default video archive | Inspect the WebSocket path and check file outputs |
| N2 | Input recovery and understandable failure feedback | Remove the face, stop the camera and reopen the studio |
| N3 | User-controlled timing, readable text and accessible controls | Exercise keyboard and blink paths, then perform a physical usability review |
| N4 | Reproducible deployment and evaluation | Test a clean extraction and record dependency and model versions |
| N5 | Measured end-to-end performance | Record tracking availability, errors, elapsed time and camera conditions |

## 6. Architecture and data ownership

The camera service owns the device and detector. It emits preview frames, measurements and closure events over a local WebSocket. The studio owns the in-progress symbol buffer and text. A browser action routes an explicit save or share to the HTTP API. The API resolves the signed-in account and checks ownership or the accepted relationship inside the write operation.

Accounts own sessions, verification or recovery codes, personal history, and practice attempts. A connection identifies a user and a caregiver. Each delivery references the pair. Revocation removes the associated deliveries. A system administrator can manage account access and inspect aggregate or operational information. An ordinary administrator page does not grant access to private drafts or webcam images. See the diagram atlas for use cases, component boundaries, data flows, state transitions, data relationships and navigation.

**Release implementation.** Private history supports selected exports, favorites and account-specific retention. Communication sessions are counted separately from authentication sessions. Shared deliveries retain a relationship key and permission flags distinguish ordinary messages from help requests. Signed-in owners can explicitly save completed research trials with the participant code, consent timestamp, session identifier and measurements.

The interface language and speech language are independently configurable. English, Hindi and Marathi labels cover navigation, key communication controls, public information, registration, login and common settings. A browser test switched each regional interface, reloaded the page to check persistence, located the translated registration fields, and verified that participant-entered text stayed unchanged. Installed voices and intelligibility still require separate device tests.

## 7. Mathematical model and algorithms

Number each eye’s six contour points clockwise, starting at the outer corner. With Euclidean distance d, EAR = [d(p2,p6) + d(p3,p5)] / [2 × d(p1,p4)]. Both numerator and denominator are lengths in image pixels, so their ratio has no unit. Average the two usable eye ratios. A nearly vanishing eye width makes the division unreliable. A width check and tracking-quality conditions prevent such input from becoming a symbol. Head rotation and landmark error can still distort EAR.

An open observation arms the detector. A continuous run below the personal closed-eye threshold begins a closure. On reopening, elapsed monotonic time gives its duration t. Let a, b and c be increasing cutoffs. In the timing baseline, t below a is natural, a ≤ t < b gives a short event, b ≤ t < c gives a long event, and sustained closures in the accepted control range request a mode change. Excessively long or interrupted closures can be rejected. A tracking gap resets the pending closure. Decision cutoffs remain user-adjustable.

A short event appends a dot and a long event appends a dash. A deliberate command closure switches between composing and selecting controls. At a letter gap, the decoder looks up the complete sequence. For example, “....” yields H and “..” yields I. A longer pause inserts a word boundary. Invalid sequences receive feedback. An accepted control selection must have exactly one effect. Speech and delivery are distinct actions.

## 8. Machine learning methodology

Collect agreed, labelled closure measurements with pseudonymous participant codes, retaining raw imagery only under a separate justified protocol. Include natural blinking between tasks as well as prompted short and long closures. Capture calibration in an independent session. Record session conditions and use the participant’s intended exercise to verify the ground truth. Exclude interrupted or ambiguously labelled examples from supervised training and document how many were excluded.

Duration, minimum EAR and mean EAR provide a baseline feature vector. Additional measurements are meaningful only when both the collector and the deployed inference path supply them with the same units and ordering. Validate data types, finite values, label coverage and participant grouping before training. Fit any scaler inside each training fold. A classifier that outputs a score below its confidence requirement should reject the event.

Compare the personal timing baseline with supported classifiers using held-out participants. Keep the final evaluation cohort independent of model selection and threshold tuning. The saved run should identify its training data schema, model version, evaluation procedure and class order. A model trained only on a tiny synthetic fixture belongs in a software test. The filenames and numerical scores from such a run must never be presented as experimental findings about people.

**Trainer implementation.** The trainer reserves participants for one held-out test, then tunes logistic regression, SVM, decision tree, Random Forest and gradient boosting on the remaining groups. XGBoost enters the comparison when its compatible library is installed. Balanced sample weights reduce the influence of frequent classes. Macro F1 over grouped validation predictions selects the learned candidate. Only development participants are used to fit the published model. The recorded results distinguish the held-out winner and calibrated rules from the development comparison. Extended feature columns include maximum EAR, EAR variability, per-eye ratios, symmetry, movement speeds and sample count when consistently present in the dataset.

## 9. Evaluation protocol and measured software results

For phrase trials, record the target, actual decoded string and elapsed seconds. Character error rate is 100 × edit distance / reference characters. Deletions, insertions and substitutions each cost one. Word error rate uses word tokens in the same calculation. Raw output characters per minute is output length × 60 / elapsed seconds. Report the convention used for words per minute. A high raw speed can coexist with a high error rate.

For idle trials, count dots and dashes generated while a participant is instructed to blink naturally. Divide by valid tracked minutes, report elapsed minutes alongside that rate, and leave the rate undefined at zero exposure. Tracking availability is tracked seconds divided by elapsed seconds under the trial’s pause policy. For event classes, precision = TP/(TP+FP), recall = TP/(TP+FN), and F1 is their harmonic mean. Report support per class, confusion matrices and the policy for rejected events.

| Software case | Observation in the recorded verification run |
| --- | --- |
| Guest manual Morse | Two committed sequences produced HI |
| Simulated sorting of gestures | Natural, short, long, command and uncertain test events reached their expected states |
| Phrase trial replay | Target HI and output I produced one deletion and 50% character error |
| Idle replay | One synthetic short event increased the unintended-symbol count by one |
| Private delivery | A connected caregiver acknowledged a request, an unrelated account had no delivery, and revocation blocked later sharing |
| Image measurement | A one-face sample crop produced an EAR measurement and a blank region produced no tracked eye |

These observations validate software paths under controlled conditions. Real participant count, participant-level scores, camera performance under changed lighting, local speech intelligibility and sustained communication speed are unmeasured. See the final verification record for the release test commands and results.

**Trial interpretation.** Phrase speed in words per minute counts whitespace-separated output words per active minute. Elapsed time excludes paused intervals. Mean commit latency covers the interval between a detected symbol and a character commit. The trainer's single-event inference latency measures a different operation. Natural, short and long exercises let an observer compare prompted and classified events. Record a missed prompt even when the detector emitted no event.

## 10. Study procedure and limitations

Obtain informed agreement, allocate a code, record the camera position and lighting, and demonstrate how to stop immediately. Calibrate each person and record the profile used. Counterbalance the order of rules and learned classification. Use the same phrases and observation durations in both conditions. Include separate idle periods. Permit breaks and document any assistance. Report failures and interrupted attempts in addition to completed trials.

A user who cannot comfortably maintain the required closures may need a different input method. Glasses, reflections, poor contrast, head rotation and changes in distance can alter the apparent eye shape. Small datasets and repeated measurements from the same people can exaggerate performance. An acknowledgment confirms a portal action and has no validated response-time guarantee. Use requires no assumption that the system can monitor an emergency.

## 11. Conclusion and future scope

The application connects measured eyelid motion, personalized event interpretation, editable text, optional speech and selective caregiver communication. Its most important unresolved engineering question concerns unintended symbols under everyday use. A defensible next experiment would compare classifiers on new participants, then evaluate corrected phrase-entry time and idle false activations on the same device. Future work should prioritize comfort and independent use, measuring whether prediction, calibration or alternative scanning patterns reduce the effort needed to send a correct message.

## 12. References

[1] V. Kazemi and J. Sullivan. One Millisecond Face Alignment with an Ensemble of Regression Trees. CVPR, 2014, pp. 1867–1874. https://www.cv-foundation.org/openaccess/content_cvpr_2014/html/Kazemi_One_Millisecond_Face_2014_CVPR_paper.html

[2] Dlib. Face landmark detection example, model source and usage note. https://dlib.net/face_landmark_detection.py.html

[3] T. Soukupová and J. Čech. Real-Time Eye Blink Detection using Facial Landmarks. Computer Vision Winter Workshop, 2016. https://vision.fe.uni-lj.si/cvww2016/proceedings/papers/05.pdf

[4] International Telecommunication Union. International Morse code. Recommendation ITU-R M.1677-1, 2009. https://www.itu.int/rec/R-REC-M.1677/en

[5] Scikit-learn. Cross-validation and grouped splits. https://scikit-learn.org/stable/modules/cross_validation.html#cross-validation-iterators-for-grouped-data

## Companion materials

The **SYSTEM-DIAGRAMS.md** atlas contains thirteen editable Mermaid diagrams. **PRESENTATION-GUIDE.md** includes the demonstration script and both timed talks. **VIVA.md** contains the viva question bank. Use **BLINKVAANI.md** at the project root for installation and daily operation, **DEVELOPER-GUIDE.md** for code and API orientation, and **VERIFICATION.md** for software tests and physical acceptance checks.
