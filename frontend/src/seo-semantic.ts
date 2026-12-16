import { ACADEMIC_INFO, PROJECT_GUIDE, TEAM_MEMBERS } from "./team-config";

export type SemanticSection = {
  heading: string;
  paragraphs?: string[];
  items?: string[];
  links?: Array<{ label: string; path: string }>;
};

export const PUBLIC_SEMANTIC_SECTIONS: Record<string, SemanticSection[]> = {
  "/": [
    {
      heading: "Your Eyes. Your Voice. Assistive Communication Without Barriers",
      paragraphs: [
        "BlinkVaani AI is an accessible eye-blink-to-text and eye-blink-to-speech academic prototype developed in the Department of Computer Engineering at Sharadchandra Pawar College of Engineering and Technology, Someshwarnagar, Baramati (Savitribai Phule Pune University, 2026–2027).",
        "Using standard webcam video—processed locally in your browser via MediaPipe Face Landmarker or on Windows desktop via OpenCV and 68-point Dlib landmarks—BlinkVaani filters natural involuntary reflex blinks from intentional dot, dash, and control closures.",
      ],
      links: [
        { label: "Try Communication Studio as Guest", path: "/guest" },
        { label: "Sign in to Workspace", path: "/login" },
      ],
    },
    {
      heading: "Core Capabilities",
      items: [
        "Eye-to-Text Morse Decoding: short intentional blinks map to dots and long closures map to dashes with calibrated letter and word pauses.",
        "Eye-to-Speech Voice Output: converts composed messages to spoken audio in English (en-US), Hindi (hi-IN), and Marathi (mr-IN).",
        "4-Stage Personal Calibration: tunes open-eye, natural reflex, dot, dash, and control blink cutoffs per person.",
        "Row-Column Virtual Keyboard & Quick Phrases: hands-free blink scanning across predicted words, urgent phrases, and actions.",
        "Consented Caregiver Portal & Machine Learning Workbench: opt-in caregiver alerts plus participant-separated classifier training and evaluation.",
      ],
      links: [
        { label: "Explore All Features", path: "/features" },
        { label: "See the 4-Stage Pipeline", path: "/how-it-works" },
      ],
    },
    {
      heading: "Academic Team, Guide & Research",
      paragraphs: [
        `${ACADEMIC_INFO.academicTitle} — developed by ${TEAM_MEMBERS.map((m) => m.name).join(" and ")} under the guidance of ${PROJECT_GUIDE.name} (${ACADEMIC_INFO.department}, ${ACADEMIC_INFO.college}).`,
      ],
      links: [
        { label: "Meet Our Team & Academic Details", path: "/team" },
        { label: "Read Machine Learning Methodology", path: "/research" },
        { label: "Read Technical Guides", path: "/resources" },
        { label: "Frequently Asked Questions", path: "/faq" },
      ],
    },
  ],
  "/about": [
    {
      heading: "Problem Statement & Motivation",
      paragraphs: [
        "People facing severe speech or motor impairments often cannot operate touchscreens, mice, or voice keyboards reliably, while dedicated clinical eye-gaze hardware can be expensive and inflexible.",
        "Voluntary eyelid control frequently remains dependable. BlinkVaani AI investigates how standard webcams, Eye Aspect Ratio geometry, adaptive calibration, and ITU Morse timing can provide an accessible communication software prototype.",
      ],
    },
    {
      heading: "Hybrid Computer Vision Architecture",
      items: [
        "Browser WebAssembly mode: MediaPipe Face Landmarker runs locally inside the user's browser on blinkvaani.in with zero cloud frame uploads.",
        "Windows Desktop mode: OpenCV and Dlib 68-landmark detection operate locally on localhost alongside scikit-learn classifiers.",
        "Guest & Registered Separation: immediate interactive testing via /guest without creating an account, plus consented PostgreSQL storage for registered communicators and caregivers.",
      ],
      links: [
        { label: "Explore Technical Features", path: "/features" },
        { label: "Compare MediaPipe vs Dlib", path: "/resources/mediapipe-vs-dlib-eye-tracking" },
      ],
    },
  ],
  "/features": [
    {
      heading: "Key Accessibility & AI Features",
      items: [
        "Live Eye-Blink Morse Composer: real-time Eye Aspect Ratio waveform, dot/dash decoder, undo/redo, predictive words, and instant text export.",
        "Multilingual Support (English, Hindi, Marathi): localized workspace controls, quick phrases, and SpeechSynthesis playback.",
        "Guided Calibration Profiles: four guided steps measure comfortable open EAR, natural reflex blinks, short dots, and long dashes.",
        "Scanning Virtual Keyboard: control blink toggles hands-free row-and-column scanning over alphabet keys, phrases, Speak, and Save.",
        "Role-Isolated Dashboards: dedicated communicator workspace, caregiver alert acknowledgment inbox, and 15-module administrator analytics portal.",
      ],
      links: [
        { label: "How Eye-Blink Decoding Works", path: "/how-it-works" },
        { label: "Read the Eye-Blink Communication Guide", path: "/resources/how-eye-blink-communication-works" },
      ],
    },
  ],
  "/how-it-works": [
    {
      heading: "Four-Stage Eye-Blink Communication Pipeline",
      items: [
        "Stage 1 — Facial & Eye Landmark Alignment: locate six contour vertices per eye using MediaPipe in the browser or 68-point Dlib on desktop.",
        "Stage 2 — Eye Aspect Ratio & Quality Gating: compute bilateral EAR = (||p2 - p6|| + ||p3 - p5||) / (2 * ||p1 - p4||) while filtering dark frames, excessive left/right asymmetry (> 0.21), or multiple faces.",
        "Stage 3 — Hysteresis State Machine & Blink Classification: close below calibrated cutoff, reopen past 1.06x cutoff, ignore brief natural reflex blinks, map short holds to dots and longer holds to dashes, and commit letters on pauses.",
        "Stage 4 — Word Prediction, Multilingual Speech & Alerts: complete words, trigger browser Text-to-Speech in English/Hindi/Marathi, or send consented caregiver notifications.",
      ],
      links: [
        { label: "Eye Aspect Ratio (EAR) Mathematical Guide", path: "/resources/eye-aspect-ratio-explained" },
        { label: "Morse Timing & Calibration Guide", path: "/resources/morse-code-for-eye-blinks" },
      ],
    },
  ],
  "/research": [
    {
      heading: "11-Feature Blink Representation & Participant Separation",
      paragraphs: [
        "Each recorded closure outputs 11 continuous features: duration, min_ratio, mean_ratio, max_ratio, std_ratio, left_ratio, right_ratio, symmetry, closure_speed, reopening_speed, and sample count.",
        "Dataset splits keep all samples from any participant on one side of GroupKFold or group-based holdout folds to prevent subject-leakage bias when evaluating Logistic Regression, SVM, Decision Tree, and Random Forest models.",
      ],
      items: [
        "Classifiers compared: Logistic Regression, Support Vector Machine (SVM), Decision Tree, and Random Forest via scikit-learn.",
        "Low-confidence gating: predictions below the confidence margin defer safely to calibrated timing rules.",
        "Cross-engine safeguard: desktop Dlib-trained models are never applied directly to browser MediaPipe landmarks without independent validation.",
      ],
      links: [
        { label: "MediaPipe vs Dlib Vision Comparison", path: "/resources/mediapipe-vs-dlib-eye-tracking" },
        { label: "About the Academic Project", path: "/about" },
      ],
    },
  ],
  "/team": [
    {
      heading: "Project Team Members",
      items: TEAM_MEMBERS.map(
        (m) =>
          `${m.name} (${m.role}, ${m.department}, Batch ${m.academicYear}): ${m.bio}`,
      ),
    },
    {
      heading: "Academic Guidance & Institution",
      paragraphs: [
        `Guided by ${PROJECT_GUIDE.name} (${PROJECT_GUIDE.designation}, ${PROJECT_GUIDE.department}).`,
        `${ACADEMIC_INFO.college}, ${ACADEMIC_INFO.collegeLocation} — Affiliated to ${ACADEMIC_INFO.university}. Project Title: ${ACADEMIC_INFO.academicTitle} (${ACADEMIC_INFO.academicYear}).`,
      ],
      links: [
        { label: "Contact Project Team", path: "/contact" },
        { label: "Try Communication Demo", path: "/guest" },
      ],
    },
  ],
  "/contact": [
    {
      heading: "Academic Inquiry & Accessibility Feedback",
      paragraphs: [
        `Use the online contact form on blinkvaani.in/contact to share accessibility feedback, technical review notes, or academic inquiries with the ${ACADEMIC_INFO.department} team at ${ACADEMIC_INFO.college}, ${ACADEMIC_INFO.collegeLocation}.`,
      ],
      items: [
        `Project Guide: ${PROJECT_GUIDE.name}`,
        `Team Members: ${TEAM_MEMBERS.map((m) => m.name).join(", ")}`,
        `University & Batch: ${ACADEMIC_INFO.university} (${ACADEMIC_INFO.academicYear})`,
      ],
      links: [
        { label: "Meet Our Team", path: "/team" },
        { label: "Read Privacy & Terms", path: "/privacy" },
      ],
    },
  ],
  "/privacy": [
    {
      heading: "On-Device Camera Privacy & Data Consent",
      items: [
        "Zero video storage: browser MediaPipe landmarks execute strictly inside tab memory and desktop OpenCV/Dlib stays isolated on localhost; /api/camera rejects remote WebSocket connections on cloud deployments.",
        "Ephemeral Guest Mode: /guest never stores drafts, blink history, or calibration profiles in permanent server databases.",
        "Consented account controls: registered communicators control history retention windows (7, 30, 90 days, or keep until deleted), caregiver sharing toggles, JSON export, and permanent deletion.",
        "Academic Prototype Scope: BlinkVaani AI is a Computer Engineering academic prototype and is not a certified medical or emergency life-safety device.",
      ],
      links: [
        { label: "Privacy in Browser Computer Vision Guide", path: "/resources/privacy-in-browser-computer-vision" },
        { label: "Read FAQ", path: "/faq" },
      ],
    },
  ],
};
