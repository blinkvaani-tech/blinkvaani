# Faculty demonstration and speaking guide

**BlinkVaani AI**  
Decoding of Morse Code from Eye Blinks Using Machine Learning  
Savitribai Phule Pune University, 2026–2027  
Bengare Bhagyashree, Chavan Bhumika and Jadhav Trupti  
Project guide: Prof. Dhumal S.N.

## Suggested speaking responsibilities

These assignments are for the presentation. They do not assert how the original development work was divided.

| Speaker | Material | Live responsibility |
| --- | --- | --- |
| Bengare Bhagyashree | User problem, requirements and interaction | Introduce the task and operate the guest screen |
| Chavan Bhumika | Vision, Morse, calibration and ML | Explain measurement, show the decoder and a field-trial score |
| Jadhav Trupti | Architecture, privacy, testing and limitations | Operate the caregiver session and close with the evidence |

## Demonstration script

1. Start the app on the laptop and open the loopback address in the guide. Prepare a second browser profile for a caregiver and a separate test user. Use fictitious account details and a harmless demonstration message. Check the installed voice by playing a phrase before the review.
2. Show the guest live studio. Enter four dots, commit H, enter two dots and commit I. Identify the input as manual Morse. If a consenting demonstrator and camera are available, calibrate beforehand and repeat with eye input. Announce which input path the audience is seeing.
3. Open the controls. Select a quick phrase, demonstrate editing and select Speak. If a compatible voice is unavailable, show the visible text and the voice-availability feedback.
4. Sign in to the prepared user account and save a message privately. With an accepted connection, send a separate confirmed assistance request. Switch to the caregiver, acknowledge the request and show its new status in the user session.
5. Open Field trials. Explain the target, actual transcript and tracked exposure. Use previous replay results only when labelled as software checks. A human trial requires consent and a real observation interval.
6. Finish with the verification record. If camera access fails, demonstrate manual Morse and the recorded walkthrough, then state which device checks remain pending.

## Five-minute presentation speech

Allow roughly four minutes for speaking and one minute for the demonstration and speaker handovers. Times are rehearsal targets.

### 0:00–1:15 · Bengare Bhagyashree

Good morning. We are Bengare Bhagyashree, Chavan Bhumika and Jadhav Trupti, presenting BlinkVaani AI under the guidance of Prof. Dhumal S.N. Our academic title is Decoding of Morse Code from Eye Blinks Using Machine Learning.

Consider a person who wants to ask for water and can deliberately close and reopen their eyes. A physical keyboard may be difficult to use. A laptop camera can observe eye movement, but ordinary blinking continues while the person rests. A system that interprets every blink as a command can change a message without its author's intention. We designed our project around this problem.

The communicator can open the guest studio, set personal timings, enter a message and check it before speaking or sharing it. A familiar phrase can be selected directly. Let us demonstrate the smallest reproducible example. I will press the dot control four times and commit H, then twice and commit I. These clicks show the Morse decoder. They have not measured anybody's blink accuracy.

### 1:15–3:05 · Chavan Bhumika

For eye input, OpenCV reads the webcam and Dlib estimates facial landmarks. We take six points around each eye. As the lids come together the vertical distances decrease. We divide by the horizontal width to calculate the eye aspect ratio.

We observe open eyes first, then time one continuous closure and classify it when the eyes reopen. A short deliberate closure adds a dot and a longer one adds a dash. A longer control gesture lets the user select actions such as Speak. If the face leaves view during a closure, the incomplete event is discarded. The user can resume after tracking returns.

Calibration matters because two people can have very different comfortable blink lengths. Our baseline uses the person's timing cutoffs. The supervised experiment uses labelled measurements to learn natural, short and long classes. We keep each participant together during evaluation. Otherwise a model could recognize a person's familiar blink pattern in both its training and its test data.

I will point out the pending symbols and the committed text. Switching into control selection should preserve that text. When a compatible local voice is available, the user can ask the browser to read it aloud.

### 3:05–5:00 · Jadhav Trupti

A live draft stays under the communicator's control. Saving puts a chosen message in private history. Sharing is a separate operation. The user chooses an accepted caregiver and confirms the delivery. Here the caregiver can acknowledge the assistance request. The acknowledgment records an application action. Emergency response has no validated time guarantee.

To evaluate communication we need more than a tally of classified blinks. In an automated replay the target was HI and the output was I. Missing H gives one edit across two intended characters, or fifty percent character error. That example checks the calculation. A study must repeat comparable tasks with consenting people, record elapsed time, and include idle periods to measure unwanted symbols.

Our software checks cover decoding, permissions and recoverable interruptions. A live study on the intended laptop remains necessary to establish comfort, access to installed voices and usable communication speed. Thank you. We welcome questions about the detector, the permission model and the evaluation design.

## Ten-minute technical presentation speech

This version includes about two minutes of on-screen work. Keep the camera, studio and caregiver windows ready. Use the timings to rehearse the combined explanation and demonstrations.

### 0:00–2:00 · Bengare Bhagyashree

Good morning. Our team is presenting BlinkVaani AI for the 2026–2027 academic year at Savitribai Phule Pune University. I am Bengare Bhagyashree, with Chavan Bhumika and Jadhav Trupti. Our guide is Prof. Dhumal S.N.

A communication aid has to answer two questions. What did the person intend to enter, and did the person intend to send it? Those questions can have different answers. A person might be testing a letter or trying to correct a message. Someone might also blink while looking at the screen without trying to enter anything. Our prototype therefore treats composing, editing, speaking and sharing as separate actions.

The starting project could detect landmarks on an image or a webcam frame. A single image cannot tell us how long an eye stayed closed or whether the previous dot already finished a letter. We extended the system to retain a small amount of timing state across frames and to show the resulting message in a browser. The guest can begin locally. An account adds private history and authorized caregiver sharing.

Here is the live studio. Watch the difference between the mark in the current sequence and the character in the draft. I add four dots and commit the sequence. The decoder displays H. I add two dots to obtain I. A person learning the alphabet can consult the guide or use a quick phrase. If the person knows the word but finds Morse difficult today, scanning provides another selection path. The choice should fit the participant's comfort during that session.

### 2:00–5:00 · Chavan Bhumika

The camera component reads a frame, finds one face and estimates landmark positions. For each eye we use two horizontal corner points and two pairs of vertical points on the lids. The eye aspect ratio adds the two vertical distances and divides them by twice the eye width. A uniform increase in image size changes the numerator and denominator together. Turning the head can distort the geometry differently, so scale normalization alone cannot guarantee reliable tracking.

I will show the calibration controls. Begin with the face visible and eyes naturally open. Observe relaxed blinking before asking for deliberate short and deliberate long closures. If the three exercises give overlapping durations, we can repeat them with comfortably separated gestures. A fixed universal dot duration would hide this problem.

The event state machine requires an open observation before timing a closure. It measures elapsed time on a monotonic clock. This matters because a camera can deliver fewer frames when the processor is busy. Five frames on one laptop may represent a different duration on another. One closure produces at most one event on reopening. A stale interval or a lost face clears the pending closure. The studio can preserve completed text while discarding an interrupted letter.

The Morse decoder itself is deterministic. It looks up an accepted sequence after a letter boundary, and a longer gap separates words. For a sustained control gesture, the browser changes interaction mode. The next deliberate selection blink can choose the highlighted action. It should not also extend the pending Morse sequence. We test that distinction with replayed camera events.

The learned classifier is a separate engineering experiment. Its inputs can include closure duration and statistics of eye opening during the event. Each training row needs a trustworthy label and a pseudonymous participant code. We split by people because repeated blinks from a single person are correlated. We fit preprocessing using the training fold and score held-out observations in a fixed class order. A confusion matrix can reveal that ordinary blinks were mistaken for intentional dots even when the overall accuracy looks high.

We compare learned predictions with personal timing rules. A model should earn its place through held-out results and a useful interaction outcome. An event classifier that reduces one error but makes the interface reject many deliberate attempts may still increase the time required to send a phrase.

### 5:00–7:20 · Jadhav Trupti

The browser receives camera measurements through a local WebSocket. For account functions it uses HTTP endpoints on FastAPI. SQLite stores local account records, authorized links, deliveries and messages saved by the user. Credentials are verified with password hashing, and the server looks up the active account for protected requests. A button being visible in a browser is never sufficient evidence that the user may read somebody else's record.

I will show the account workflow in two separate browser profiles. The first profile belongs to the communicator. The second belongs to a caregiver. The communicator sends an invitation and the caregiver accepts the link. Saving a message in private history has no automatic delivery effect. For assistance, the communicator chooses the recipient and confirms the request. The server checks the accepted relationship and records the delivery. In the second profile the caregiver can acknowledge it. The communicator can inspect the changed status. Removing the connection prevents later deliveries through the same relationship.

This reduces accidental disclosure but cannot recall a message that someone has already seen or exported. A local administrator manages accounts and operational information. Personal communication is visible through the appropriate user and caregiver permissions. The demonstration uses fictitious accounts. A remote deployment needs verified email delivery, protected transport and a tested network configuration.

### 7:20–10:00 · Team close

**Bengare Bhagyashree:** For verification we separate software replay from a human trial. The sample-image check asks whether the landmark detector can produce a usable measurement in controlled input. Scripted eye events ask whether the state machine and browser produce the expected text. The browser workflow asks whether accounts can perform the intended actions. These tests identify software regressions and are repeatable after a change.

**Chavan Bhumika:** In a phrase trial the participant attempts a known target. The observer records the output and elapsed time. Edit distance counts inserted, removed or substituted characters. For target HI and output I, one missing letter divided by the two reference characters gives fifty percent error. This was a replay check of the scoring formula. During an idle trial, each unexpected dot or dash increments the false activation count. We divide that count by valid tracked minutes and also report total elapsed time. Otherwise a camera that loses the face frequently might appear artificially quiet.

**Jadhav Trupti:** The next empirical question is whether the communicator can repeatedly produce correct messages comfortably in realistic conditions. That needs informed participant agreement, documented calibration and the ability to stop. Compare the same phrases with and without a learned model, vary the order across people, and record assistance and breaks. Beyond event accuracy we would evaluate failed attempts, character errors, elapsed time and unwanted activations. These observations can guide improvements to timing and scanning. Thank you. We are ready to demonstrate any of these paths and discuss which measurements still require fieldwork.
