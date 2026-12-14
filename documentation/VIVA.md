# BlinkVaani AI viva questions and answers

The questions progress from a user demonstration to the evidence needed to evaluate it.

## Purpose and interaction

1. **What problem does BlinkVaani address?** It offers text entry and speech for a person who can deliberately close their eyes and finds a physical keyboard difficult.

2. **What is the academic title?** Decoding of Morse Code from Eye Blinks Using Machine Learning.

3. **Why keep a guest studio?** A person can communicate locally without entering account credentials first.

4. **Why choose Morse?** Two distinguishable input events can encode many characters using a small dictionary.

5. **What does the user need to learn?** The dot and dash gestures, pauses between letters, and the action for switching to controls.

6. **How can a beginner communicate before learning Morse?** Select a prepared phrase or use the scanning keyboard.

7. **What does scanning mean?** The interface highlights choices in sequence. A deliberate selection blink activates the highlighted choice.

8. **Why have separate compose and control modes?** The same physical event must have one meaning at a time. Selecting Speak should leave the Morse buffer unchanged.

9. **What is a practical design constraint?** Long or frequent deliberate closures may become tiring, so timing and selection speed need personal adjustment.

10. **What does an assistance acknowledgment establish?** A connected caregiver marked a delivered request as seen. Actual response time requires separate observation.

## Computer vision

11. **What enters the vision pipeline?** Frames from the selected webcam, read locally by OpenCV.

12. **What does the Dlib predictor return?** Estimated coordinates for 68 facial landmarks within a detected face.

13. **Which landmarks describe the eyes?** In the standard zero-based 68-point layout, points 36 to 41 form one eye and 42 to 47 the other.

14. **How is one eye's EAR computed?** Add the two vertical eyelid distances and divide by twice the horizontal eye width.

15. **Why divide by eye width?** Normalizing by a horizontal length reduces sensitivity to uniform image scale.

16. **What can still change an EAR after normalization?** Head rotation, glare, occlusion, poor landmark placement and eyelid geometry.

17. **What should happen when eye width is invalid?** Reject the observation so an unstable ratio cannot generate a symbol.

18. **Why measure both eyes?** Two eye measurements can provide a more stable estimate and reveal disagreement caused by poor tracking.

19. **Why require one tracked face?** The software must associate the input stream with one communicator.

20. **What does the sample-image test establish?** The detector and predictor can produce an eye measurement from a particular fixture in the tested environment.

## Timing and Morse

21. **Why use a monotonic clock?** Elapsed durations remain meaningful when the wall clock changes.

22. **Why not count only closed frames?** The same number of frames can span different durations when processing speed changes.

23. **What arms the blink detector?** A valid open-eye observation establishes a reference before a closure.

24. **When is one closure classified?** On reopening after a continuous tracked closure.

25. **What prevents repeated dots while the eyes stay closed?** The state machine accumulates one closure until reopening and emits one event at its boundary.

26. **What should a prolonged tracking gap do?** Invalidate the unfinished closure before input resumes.

27. **How are a natural blink and a dot separated in the baseline?** The user's minimum deliberate-short duration defines their boundary.

28. **Why keep sustained closures separate?** They can act as a control gesture without adding a dot or dash.

29. **How is HI encoded?** H is four dots and I is two dots, separated by a letter boundary.

30. **Why can the decoder wait before committing a letter?** One valid Morse sequence can be the prefix of another, so a boundary resolves the ambiguity.

## Calibration and controls

31. **Why collect open-eye measurements?** They estimate the person's typical open state under the current camera setup.

32. **Why collect natural blink examples?** They show how ordinary blinking compares with deliberate gestures.

33. **What does a median estimate?** The middle observed value, giving a typical duration with reduced sensitivity to a single outlier.

34. **What does overlap between gesture durations imply?** A timing boundary will misclassify some events. Repeat calibration or choose more distinct comfortable gestures.

35. **Why recalibrate after moving the camera?** Position, scale, head angle and lighting can change landmark measurements.

36. **What is a letter gap?** A time interval after a symbol that commits the pending sequence as one character.

37. **How does a word gap differ?** A longer pause separates words after the current letter is complete.

38. **What does Delete correct?** Depending on the current buffer, it removes the most recent uncommitted symbol or committed character.

39. **Why confirm Clear or Share?** One accidental selection could erase work or disclose a private message.

40. **What should a calibration demonstration include?** Show actual measurements, save the personal settings, and enter a phrase using those settings.

## Machine learning

41. **What are the two distinct learned tasks?** A pretrained predictor locates landmarks. A separate supervised classifier can learn categories of blink events.

42. **What is the rule baseline?** Apply personal duration cutoffs to a valid closure to select natural, short or long.

43. **What is one labelled training example?** A closure's numeric features paired with the verified event class and pseudonymous participant code.

44. **Why retain a participant identifier?** It allows grouping correlated measurements during validation without storing the participant's name.

45. **What are three baseline features?** Closure duration, minimum EAR and mean EAR during closure.

46. **How can logistic regression classify a blink?** It maps a weighted combination of features to class scores, providing an interpretable linear comparison.

47. **How does an SVM separate classes?** It learns a boundary with a margin and can use a kernel for nonlinear separation.

48. **How does a decision tree classify a sample?** It follows a sequence of feature splits to a leaf containing a class decision.

49. **Why compare a Random Forest?** Combining many differently sampled trees can reduce the variability of a single tree.

50. **What is gradient boosting?** A sequence of learners improves the current predictor by fitting subsequent models to remaining error.

## Research design

51. **Why hold out whole participants?** Events from one person share blink style and camera conditions. A random event split can leak those characteristics into testing.

52. **What is leave-one-group-out evaluation?** Train on all groups except one, score the held-out group, and rotate until each group has been evaluated.

53. **Why separate tuning from the final test?** Repeated choices based on test results can overfit the test set.

54. **Where should feature scaling be fitted?** Only on training observations inside each fold, then applied unchanged to that fold's held-out data.

55. **What is class imbalance?** One event class has far more examples than another and can dominate an overall score.

56. **Why save a model version?** It links predictions and trial outcomes to the exact model evaluated.

57. **Why reject low-confidence predictions?** Deferring an uncertain event can prevent an unwanted symbol, at the cost of requiring another attempt.

58. **What is a limitation of model probabilities?** Confidence can be poorly calibrated on unfamiliar people or conditions.

59. **What can synthetic examples verify?** They can verify parsing, folds, fitting, prediction and serialization for controlled inputs.

60. **What evidence supports reporting real-world accuracy?** Consented, annotated events from real participants evaluated on independent groups with sample counts and conditions.

## Metrics and field trials

61. **What is precision for the short-blink class?** The fraction of events predicted short whose reference label is short.

62. **What is recall for long blinks?** The fraction of true long events the system recognizes as long.

63. **What does macro F1 summarize?** It gives each class equal weight by averaging its F1 score across classes.

64. **What does a confusion matrix reveal?** Which actual categories the classifier systematically mixes up, using a specified row and column order.

65. **What does character error rate measure?** Character insertions, deletions and substitutions divided by the number of reference characters.

66. **For target HI and output I, what is the error rate?** One deletion divided by two reference characters gives 50 percent.

67. **Why measure false activations during idle time?** A user can leave the system on between messages, when any detected dot or dash is unintended.

68. **Why record valid tracking time?** A disconnected or poorly tracking interval provides no comparable opportunity to detect an event.

69. **How should zero observed tracking time be reported?** Show an unavailable rate and record zero tracked seconds. There is no valid denominator.

70. **Why pair typing speed with error rate?** A fast transcript can contain many errors and require substantial correction.

## Database and backend

71. **Why use SQLite on the laptop?** It stores structured records locally and has no separate database service to maintain.

72. **What is a primary key?** A field or field combination that uniquely identifies a database record.

73. **What is a foreign key in this application?** For example, the owner of a saved message references a real account.

74. **Why key connections by user and caregiver?** The pair represents one permission relationship and permits checks for a particular delivery recipient.

75. **What does a transaction provide?** Related updates either commit consistently or roll back when a step fails.

76. **Why use migrations?** They evolve the schema in a versioned order while preserving existing application data.

77. **What is an HTTP endpoint used for here?** Actions such as registration, saving a message and acknowledging a request use request-response operations.

78. **Why use a WebSocket for the camera?** It streams repeated frame measurements and event updates during an active session.

79. **What belongs in private history?** Messages the user explicitly chooses to save for their own account.

80. **What does revocation change?** It ends permission for that relationship and blocks later deliveries through it.

## Authentication and privacy

81. **What is authentication?** Establishing which account is making a request.

82. **What is authorization?** Checking whether that account may perform a specific operation on a specific record.

83. **Why hash passwords?** The server can verify a password without storing its original text.

84. **Why use Argon2id?** It is a password hashing design with configurable memory and computation costs.

85. **What makes a verification code single-use?** The server invalidates or consumes it after a successful check, with expiry limiting its lifetime.

86. **Why revoke sessions after password recovery?** Previously issued sessions should no longer provide access after credentials change.

87. **Why can hiding a button never be the only permission check?** A client can send HTTP requests directly. The backend must enforce ownership and role rules.

88. **How do parameterized SQL statements help?** They keep input values separate from the structure of the query.

89. **What limits cross-origin state changes?** The implementation checks the request origin and requires a custom header for browser writes.

90. **What does pseudonymization achieve?** A code reduces direct identification. A separate lookup key or linked metadata can still identify the person.

## Testing, speech and extensions

91. **Which test checks the decoder without hardware?** A browser test enters known dot and dash sequences and checks the displayed text.

92. **What does a replayed camera event verify?** The studio's response to a known event under controlled timing.

93. **What requires a physical webcam?** Actual frame cadence, tracking stability, head movement, lighting response and user comfort.

94. **What should happen if camera access fails?** The application should show a recoverable error and release the device when the session ends.

95. **Why use separate browser contexts in the caregiver test?** They provide independent authenticated sessions for the user and caregiver roles.

96. **How is regional-language speech checked?** Enumerate the available local voices, choose a matching language, and listen to a real sample on the target machine.

97. **Why confirm a word suggestion?** A likely continuation can change what the user meant to say.

98. **What are important limitations of an offline phrasebook?** It covers only its stored phrases and cannot guarantee translation of arbitrary sentences.

99. **Why verify model redistribution terms?** Permission to run a local model and permission to distribute its weights can differ.

100. **What would strengthen the next evaluation?** Repeat a counterbalanced study with new participants, record idle exposure and timing, and publish anonymized summary statistics with their denominators.
