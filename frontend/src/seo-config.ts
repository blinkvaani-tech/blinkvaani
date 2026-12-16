import { ACADEMIC_INFO, PROJECT_GUIDE, TEAM_MEMBERS } from "./team-config";

export type SchemaKind =
  | "WebSite"
  | "AboutPage"
  | "ContactPage"
  | "CollectionPage"
  | "FAQPage"
  | "Article"
  | "WebPage";

export type SemanticSection = {
  heading: string;
  paragraphs?: string[];
  items?: string[];
  links?: Array<{ label: string; path: string }>;
};

export type ResourceArticle = {
  slug: string;
  path: string;
  pageKey: string;
  title: string;
  metaTitle: string;
  description: string;
  kicker: string;
  readMinutes: number;
  publishedAt: string;
  updatedAt: string;
  author: string;
  primaryKeyword: string;
  summary: string;
  sections: Array<{ heading: string; paragraphs: string[] }>;
  relatedPaths: Array<{ label: string; path: string }>;
};

export type FaqItem = {
  question: string;
  answer: string;
};

export type SeoPageConfig = {
  path: string;
  pageKey: string;
  title: string;
  description: string;
  heading: string;
  summary: string;
  primaryKeyword: string;
  indexable: boolean;
  changefreq: "weekly" | "monthly";
  priority: string;
  schemaType: SchemaKind;
  ogType: "website" | "article";
  breadcrumbLabel?: string;
  lastmod?: string;
  article?: ResourceArticle;
};

export const CANONICAL_ORIGIN = "https://www.blinkvaani.in";
export const APEX_ORIGIN = "https://blinkvaani.in";
export const SOCIAL_IMAGE_PATH = "/og-image.png";
export const SOCIAL_IMAGE_ALT =
  "BlinkVaani AI – Your Eyes. Your Voice. AI-Powered Assistive Communication on www.blinkvaani.in";

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Can I try BlinkVaani AI without creating an account?",
    answer:
      "Yes. Click Try as Guest or visit /guest to use manual Morse buttons, predictive word completion, quick phrases, Text-to-Speech, and supported webcam eye-blink detection with no login required. Guest drafts and calibration remain temporary in your browser.",
  },
  {
    question: "How does eye-blink Morse code communication work?",
    answer:
      "BlinkVaani calculates your bilateral Eye Aspect Ratio (EAR) from webcam landmarks, filters out brief involuntary reflex blinks, maps short intentional blinks to Morse dots and longer closures to dashes, and speaks completed text aloud.",
  },
  {
    question: "Are my camera images uploaded or saved on a cloud server?",
    answer:
      "No. On the hosted website, MediaPipe Face Landmarker processes webcam frames locally inside your own browser memory and discards video frames immediately. On Windows desktop mode, OpenCV and Dlib run strictly on localhost without archiving camera footage.",
  },
  {
    question: "What is the difference between MediaPipe online mode and local Dlib mode?",
    answer:
      "Browser mode runs MediaPipe Face Landmarker directly inside your web browser using WebAssembly without installing Python. Local Windows desktop mode runs OpenCV with the 68-point Dlib landmark predictor and supports trained scikit-learn blink classifiers.",
  },
  {
    question: "Which languages are supported by BlinkVaani AI?",
    answer:
      "BlinkVaani AI supports English (en-US), Hindi (hi-IN), and Marathi (mr-IN) interface prompts, localized quick phrases, and browser speech synthesis when matching local voices are available on your device.",
  },
  {
    question: "How is privacy protected when connecting a caregiver?",
    answer:
      "Registered users invite accepted caregivers explicitly and control independent switches for sharing selected messages versus sending help alerts. Caregivers never see unshared user drafts or live user camera streams.",
  },
  {
    question: "Is BlinkVaani AI a certified clinical or emergency medical device?",
    answer:
      "No. BlinkVaani AI is an academic Computer Engineering assistive communication prototype developed for educational and research exploration under Savitribai Phule Pune University. Always maintain established emergency contacts for urgent needs.",
  },
];

export const RESOURCE_ARTICLES: ResourceArticle[] = [
  {
    slug: "how-eye-blink-communication-works",
    path: "/resources/how-eye-blink-communication-works",
    pageKey: "Resource:how-eye-blink-communication-works",
    title: "How Eye-Blink Communication Works",
    metaTitle: "How Eye-Blink Communication Works | BlinkVaani AI Guide",
    description:
      "Understand how eye-blink communication captures eyelid timing, filters natural blinks, decodes Morse code and generates spoken voice.",
    kicker: "Foundations Guide",
    readMinutes: 4,
    publishedAt: "2026-12-15",
    updatedAt: "2026-12-15",
    author: "BlinkVaani AI Project Team",
    primaryKeyword: "How to communicate using eye blinks",
    summary:
      "A step-by-step walkthrough of turning deliberate eyelid closures into hands-free text, word suggestions, and spoken speech on a standard webcam.",
    sections: [
      {
        heading: "Why Intentional Eye Blinks Work as an Input Signal",
        paragraphs: [
          "Individuals experiencing severe motor or speech constraints often retain dependable voluntary control over their eyelids. By measuring closure duration rather than requiring expensive infrared hardware, a normal webcam can serve as a lightweight switch.",
          "The main engineering challenge is separating quick involuntary reflex blinks from deliberate communication closures. BlinkVaani AI addresses this through personal calibration and optional machine learning classification.",
        ],
      },
      {
        heading: "Four-Stage Pipeline From Frame to Speech",
        paragraphs: [
          "First, facial landmarks locate six perimeter points around each eye. Second, bilateral Eye Aspect Ratio (EAR) tracks openness across frames while gating out poor lighting, blurred frames, or multiple faces.",
          "Third, closure durations classify events into natural (ignored), short (dot), long (dash), or command (toggle virtual keyboard scan). Finally, decoded letters trigger predictive word completion, multilingual speech synthesis, or optional caregiver alerts.",
        ],
      },
    ],
    relatedPaths: [
      { label: "Explore the Interactive Pipeline", path: "/how-it-works" },
      { label: "What Is Eye Aspect Ratio (EAR)?", path: "/resources/eye-aspect-ratio-explained" },
      { label: "Try Communication Studio", path: "/guest" },
    ],
  },
  {
    slug: "eye-aspect-ratio-explained",
    path: "/resources/eye-aspect-ratio-explained",
    pageKey: "Resource:eye-aspect-ratio-explained",
    title: "What Is the Eye Aspect Ratio (EAR)?",
    metaTitle: "Eye Aspect Ratio (EAR) Blink Detection Explained | BlinkVaani AI",
    description:
      "Learn the Eye Aspect Ratio (EAR) formula used in computer vision to detect eye blinks reliably across different webcam distances.",
    kicker: "Computer Vision Math",
    readMinutes: 4,
    publishedAt: "2026-12-15",
    updatedAt: "2026-12-15",
    author: "BlinkVaani AI Project Team",
    primaryKeyword: "Eye aspect ratio detection",
    summary:
      "Why computing vertical eyelid separation relative to horizontal eye width yields a scale-invariant signal for blink detection.",
    sections: [
      {
        heading: "The 6-Landmark Eye Aspect Ratio Formula",
        paragraphs: [
          "Each eye is represented by six ordered landmarks around the outer corner (p1), upper lid points (p2, p3), inner corner (p4), and lower lid points (p5, p6). The Eye Aspect Ratio computes EAR = (||p2 - p6|| + ||p3 - p5||) / (2 * ||p1 - p4||).",
          "Because vertical eyelid distance is normalized by horizontal eye width, moving slightly closer to or farther from the webcam barely distorts the ratio.",
        ],
      },
      {
        heading: "Hysteresis & Asymmetry Checks in BlinkVaani AI",
        paragraphs: [
          "To prevent rapid fluttering near a threshold from firing duplicate events, BlinkVaani uses hysteresis: closure begins below the calibrated closed cutoff and finishes only after reopening past 1.06x that threshold.",
          "If left and right EAR diverge by more than 0.21—often caused by awkward angles or shadows—the frame is marked unreliable instead of producing false characters.",
        ],
      },
    ],
    relatedPaths: [
      { label: "Read MediaPipe vs Dlib Comparison", path: "/resources/mediapipe-vs-dlib-eye-tracking" },
      { label: "View ML Research Details", path: "/research" },
    ],
  },
  {
    slug: "morse-code-for-eye-blinks",
    path: "/resources/morse-code-for-eye-blinks",
    pageKey: "Resource:morse-code-for-eye-blinks",
    title: "How Morse Code Converts Blinks Into Text",
    metaTitle: "Morse Code Eye-Blink Communication Guide | BlinkVaani AI",
    description:
      "See how ITU Morse code dots, dashes, letter pauses and word spaces combine with blink timing and predictive keyboards.",
    kicker: "Morse Timing Design",
    readMinutes: 4,
    publishedAt: "2026-12-15",
    updatedAt: "2026-12-15",
    author: "BlinkVaani AI Project Team",
    primaryKeyword: "Morse code communication using a webcam",
    summary:
      "Mapping short and long intentional closures to ITU Morse characters, letter pauses, word spaces, and hands-free scan controls.",
    sections: [
      {
        heading: "Understanding Short, Long and Natural Eye Blinks",
        paragraphs: [
          "A typical reflex blink passes quickly and stays below the calibrated short threshold, so BlinkVaani discards it cleanly as natural noise. Holding an eye closure past the short threshold registers a Dot (•), while a distinctly longer hold registers a Dash (━).",
          "Sustained closures beyond the command threshold toggle row-column scanning on the virtual keyboard, letting users pick predicted words, quick phrases, Speak, Copy, or Clear without spelling every letter.",
        ],
      },
      {
        heading: "Letter Pauses & Calibration Tuning",
        paragraphs: [
          "After finishing the dots and dashes for a letter, simply keeping eyes open past the personal letter-gap interval commits the character. Continuing to keep eyes open reaches the word-space pause automatically.",
          "Every individual blinks at a different comfortable pace, which is why the 4-step calibration wizard stores personalized open, short, long, command, letter-gap, and word-gap profiles.",
        ],
      },
    ],
    relatedPaths: [
      { label: "Try Interactive Morse Playground", path: "/" },
      { label: "Check Common Questions", path: "/faq" },
    ],
  },
  {
    slug: "mediapipe-vs-dlib-eye-tracking",
    path: "/resources/mediapipe-vs-dlib-eye-tracking",
    pageKey: "Resource:mediapipe-vs-dlib-eye-tracking",
    title: "MediaPipe vs Dlib for Eye-Blink Detection",
    metaTitle: "MediaPipe vs Dlib Eye-Blink Detection | BlinkVaani AI",
    description:
      "Compare browser-based MediaPipe Face Landmarker with local OpenCV and Dlib 68-landmark detection for hybrid assistive software.",
    kicker: "Architecture Comparison",
    readMinutes: 5,
    publishedAt: "2026-12-15",
    updatedAt: "2026-12-15",
    author: "BlinkVaani AI Project Team",
    primaryKeyword: "MediaPipe eye blink detection",
    summary:
      "Why BlinkVaani uses Dlib 68 landmarks on Windows desktops and WebAssembly MediaPipe Face Landmarker inside web browsers without assuming cross-model equivalence.",
    sections: [
      {
        heading: "Hybrid Desktop + Browser Vision Strategy",
        paragraphs: [
          "Installing C++ build tools and Dlib is ideal for an offline Windows laptop workstation running at consistent frame rates, whereas web visitors expect instant webcam testing directly in Chrome or Edge without downloading Python.",
          "BlinkVaani runs Dlib's 68-landmark predictor locally on localhost alongside OpenCV, and ships MediaPipe Face Landmarker in WebAssembly for browser webcam processing on www.blinkvaani.in.",
        ],
      },
      {
        heading: "Why Desktop Dlib Classifiers Are Validated Separately",
        paragraphs: [
          "Dlib and MediaPipe place eyelid contour vertices slightly differently, changing raw EAR scales and velocity distributions. Applying a scikit-learn classifier trained on Dlib landmarks straight onto MediaPipe frames without re-validation could misclassify blinks.",
          "For safety and scientific rigor, browser MediaPipe mode relies exclusively on calibrated timing rules unless an independent MediaPipe-validated model is explicitly qualified.",
        ],
      },
    ],
    relatedPaths: [
      { label: "Read About Machine Learning Validation", path: "/research" },
      { label: "Privacy in Browser Computer Vision", path: "/resources/privacy-in-browser-computer-vision" },
    ],
  },
  {
    slug: "privacy-in-browser-computer-vision",
    path: "/resources/privacy-in-browser-computer-vision",
    pageKey: "Resource:privacy-in-browser-computer-vision",
    title: "Privacy in Browser-Based Computer Vision",
    metaTitle: "Privacy in Browser Eye-Blink Computer Vision | BlinkVaani AI",
    description:
      "Learn how BlinkVaani AI isolates webcam frames locally, enforces loopback camera rules and protects user communication drafts.",
    kicker: "Security & Privacy",
    readMinutes: 4,
    publishedAt: "2026-12-15",
    updatedAt: "2026-12-15",
    author: "BlinkVaani AI Project Team",
    primaryKeyword: "Computer vision assistive technology",
    summary:
      "Zero video archiving, strict localhost WebSocket guards, Cloudflare API camera blocks, and role-isolated consent controls.",
    sections: [
      {
        heading: "On-Device Video Processing by Design",
        paragraphs: [
          "Webcam frames contain sensitive biometric and household context. When using BlinkVaani online, MediaPipe computes facial landmarks exclusively inside your browser tab via getUserMedia and never transmits raw frames across the internet.",
          "In addition, Cloudflare edge rules explicitly reject remote WebSocket requests to /api/camera, while the FastAPI backend accepts server-side webcam streaming only from localhost loopback addresses.",
        ],
      },
      {
        heading: "Consent Controls for History, Caregivers & Research",
        paragraphs: [
          "Guest communication stays ephemeral in browser memory without creating permanent database records. Registered users choose when to save messages, set retention periods (7, 30, or 90 days), export JSON records, or opt into anonymized numeric trial metrics.",
        ],
      },
    ],
    relatedPaths: [
      { label: "Read Full Privacy & Terms", path: "/privacy" },
      { label: "Explore All Features", path: "/features" },
    ],
  },
];

export const PUBLIC_SEO_PAGES: SeoPageConfig[] = [
  {
    path: "/",
    pageKey: "Home",
    title: "BlinkVaani AI – Eye Blink to Text & Voice Communication",
    description:
      "Convert intentional eye blinks into text and speech with BlinkVaani AI, an accessible communication platform using AI, computer vision and Morse code.",
    heading: "AI-Powered Eye-Blink Communication",
    summary:
      "BlinkVaani AI converts intentional eye blinks into text and speech using computer vision, machine learning and Morse code, helping people explore alternative ways to communicate.",
    primaryKeyword: "Eye blink communication system",
    indexable: true,
    changefreq: "weekly",
    priority: "1.0",
    schemaType: "WebSite",
    ogType: "website",
    lastmod: "2026-12-16",
  },
  {
    path: "/about",
    pageKey: "About",
    title: "About BlinkVaani AI | Eye-Blink Communication Project",
    description:
      "Discover the motivation, objectives and academic research behind BlinkVaani AI, an eye-blink-based assistive communication project.",
    heading: "Decoding of Morse Code from Eye Blinks Using Machine Learning",
    summary:
      "Motivation, problem statement, objectives, and hybrid computer-vision architecture of the BlinkVaani AI Computer Engineering academic project.",
    primaryKeyword: "Decoding of Morse code from eye blinks using machine learning",
    indexable: true,
    changefreq: "monthly",
    priority: "0.85",
    schemaType: "AboutPage",
    ogType: "website",
    breadcrumbLabel: "About Project",
    lastmod: "2026-12-16",
  },
  {
    path: "/features",
    pageKey: "Features",
    title: "Eye-Blink Communication Features | BlinkVaani AI",
    description:
      "Explore eye-to-text communication, speech synthesis, personalized calibration, Morse decoding, virtual keyboards and caregiver support.",
    heading: "Capabilities Designed Around Usability",
    summary:
      "Eye-to-Text Morse decoding, multilingual speech in English/Hindi/Marathi, 4-stage calibration, row-column scanning keyboard, and caregiver alerts.",
    primaryKeyword: "Assistive communication software",
    indexable: true,
    changefreq: "monthly",
    priority: "0.85",
    schemaType: "WebPage",
    ogType: "website",
    breadcrumbLabel: "Features",
    lastmod: "2026-12-16",
  },
  {
    path: "/how-it-works",
    pageKey: "How it works",
    title: "How Eye-Blink Morse Code Communication Works | BlinkVaani AI",
    description:
      "Learn how BlinkVaani AI detects intentional eye blinks, calculates eye aspect ratio and converts Morse code into meaningful text and speech.",
    heading: "How BlinkVaani Works",
    summary:
      "Interactive four-stage pipeline from webcam landmark alignment and Eye Aspect Ratio validation to Morse decoding, word prediction, and voice output.",
    primaryKeyword: "How to convert eye blinks into text",
    indexable: true,
    changefreq: "monthly",
    priority: "0.85",
    schemaType: "WebPage",
    ogType: "website",
    breadcrumbLabel: "How It Works",
    lastmod: "2026-12-16",
  },
  {
    path: "/research",
    pageKey: "Research",
    title: "Machine Learning & Eye-Blink Research | BlinkVaani AI",
    description:
      "Explore BlinkVaani AI's computer vision architecture, blink classification algorithms, research methodology and field trial evaluation.",
    heading: "Machine Learning & Eye-Blink Research Methodology",
    summary:
      "Participant-separated classifier training, 11 extracted EAR and closure-velocity features, confidence gating, rules fallback, and trial evaluation.",
    primaryKeyword: "Eye blink detection using machine learning",
    indexable: true,
    changefreq: "monthly",
    priority: "0.85",
    schemaType: "WebPage",
    ogType: "website",
    breadcrumbLabel: "Research & ML",
    lastmod: "2026-12-16",
  },
  {
    path: "/team",
    pageKey: "Team",
    title: "Meet Our Team & Project Guide | BlinkVaani AI",
    description:
      "Meet the Computer Engineering students and project guide behind the BlinkVaani AI assistive communication research project.",
    heading: "Our Team & Academic Guidance",
    summary:
      "Computer Engineering project team (Bhumika Vilas Chavan, Trupti Vitthal Jadhav) guided by Prof. Dhumal S.N. at SPCOET, Someshwarnagar, Baramati.",
    primaryKeyword: "SPPU Computer Engineering project",
    indexable: true,
    changefreq: "monthly",
    priority: "0.80",
    schemaType: "WebPage",
    ogType: "website",
    breadcrumbLabel: "Our Team",
    lastmod: "2026-12-16",
  },
  {
    path: "/resources",
    pageKey: "Resources",
    title: "Eye-Blink Communication Guides & Resources | BlinkVaani AI",
    description:
      "Read educational technical guides covering Eye Aspect Ratio, eye-blink Morse decoding, MediaPipe vs Dlib tracking and browser webcam privacy.",
    heading: "Educational Guides & Assistive AI Resources",
    summary:
      "Clear engineering guides on blink detection, Eye Aspect Ratio math, Morse code timing, machine learning classification, and privacy.",
    primaryKeyword: "Computer vision assistive technology",
    indexable: true,
    changefreq: "weekly",
    priority: "0.80",
    schemaType: "CollectionPage",
    ogType: "website",
    breadcrumbLabel: "Resources",
    lastmod: "2026-12-15",
  },
  ...RESOURCE_ARTICLES.map(
    (article): SeoPageConfig => ({
      path: article.path,
      pageKey: article.pageKey,
      title: article.metaTitle,
      description: article.description,
      heading: article.title,
      summary: article.summary,
      primaryKeyword: article.primaryKeyword,
      indexable: true,
      changefreq: "monthly",
      priority: "0.75",
      schemaType: "Article",
      ogType: "article",
      breadcrumbLabel: article.title,
      lastmod: article.updatedAt,
      article,
    }),
  ),
  {
    path: "/faq",
    pageKey: "FAQ",
    title: "Eye-Blink Communication FAQ | BlinkVaani AI",
    description:
      "Find answers to common questions about BlinkVaani AI guest demo mode, webcam privacy, Morse decoding, Hindi and Marathi support and calibration.",
    heading: "Frequently Asked Questions",
    summary:
      "Answers covering Guest Mode access, on-device webcam privacy, Dlib vs MediaPipe engines, multilingual voices, caregiver permissions, and scope.",
    primaryKeyword: "Eye blink to speech",
    indexable: true,
    changefreq: "monthly",
    priority: "0.75",
    schemaType: "FAQPage",
    ogType: "website",
    breadcrumbLabel: "FAQ",
    lastmod: "2026-12-15",
  },
  {
    path: "/contact",
    pageKey: "Contact",
    title: "Contact BlinkVaani AI | Feedback & Project Inquiries",
    description:
      "Contact the BlinkVaani AI project team for academic inquiries, accessibility feedback, technical support and research-related questions.",
    heading: "Get in Touch with the BlinkVaani AI Team",
    summary:
      "Send accessibility feedback, academic inquiries, and project questions to the Computer Engineering team at SPCOET, Someshwarnagar, Baramati.",
    primaryKeyword: "BlinkVaani AI contact",
    indexable: true,
    changefreq: "monthly",
    priority: "0.65",
    schemaType: "ContactPage",
    ogType: "website",
    breadcrumbLabel: "Contact",
    lastmod: "2026-12-15",
  },
  {
    path: "/privacy",
    pageKey: "Privacy",
    title: "Privacy Policy, Consent & Terms | BlinkVaani AI",
    description:
      "Understand BlinkVaani AI's local camera frame processing, temporary guest mode, consented caregiver alerts and academic prototype limitations.",
    heading: "Data Protection, Consent & Prototype Terms",
    summary:
      "Privacy-first handling across browser webcam processing, temporary guest mode, registered data exports, caregiver permissions, and prototype limits.",
    primaryKeyword: "BlinkVaani privacy policy",
    indexable: true,
    changefreq: "monthly",
    priority: "0.55",
    schemaType: "WebPage",
    ogType: "website",
    breadcrumbLabel: "Privacy & Terms",
    lastmod: "2026-12-15",
  },
];

export const NONINDEXED_SEO_PAGES: SeoPageConfig[] = [
  {
    path: "/login",
    pageKey: "Sign in",
    title: "Sign in | BlinkVaani AI",
    description: "Sign in to access your registered BlinkVaani AI workspace.",
    heading: "Welcome back",
    summary: "Sign in to access your registered workspace, caregiver inbox, or admin tools.",
    primaryKeyword: "Sign in",
    indexable: false,
    changefreq: "monthly",
    priority: "0.1",
    schemaType: "WebPage",
    ogType: "website",
  },
  {
    path: "/register",
    pageKey: "Register",
    title: "Create Account | BlinkVaani AI",
    description: "Register a BlinkVaani AI communicator or caregiver account.",
    heading: "Create your account",
    summary: "Create a free BlinkVaani AI communicator or caregiver account.",
    primaryKeyword: "Create account",
    indexable: false,
    changefreq: "monthly",
    priority: "0.1",
    schemaType: "WebPage",
    ogType: "website",
  },
  {
    path: "/verify-email",
    pageKey: "Verify email",
    title: "Verify Email | BlinkVaani AI",
    description: "Verify your BlinkVaani AI account email address.",
    heading: "Verify email",
    summary: "Enter the single-use verification code sent to your email address.",
    primaryKeyword: "Verify email",
    indexable: false,
    changefreq: "monthly",
    priority: "0.1",
    schemaType: "WebPage",
    ogType: "website",
  },
  {
    path: "/forgot-password",
    pageKey: "Forgot password",
    title: "Forgot Password | BlinkVaani AI",
    description: "Request a password reset code for your BlinkVaani AI account.",
    heading: "Forgot password",
    summary: "Request a single-use password reset code.",
    primaryKeyword: "Forgot password",
    indexable: false,
    changefreq: "monthly",
    priority: "0.1",
    schemaType: "WebPage",
    ogType: "website",
  },
  {
    path: "/reset-password",
    pageKey: "Reset password",
    title: "Reset Password | BlinkVaani AI",
    description: "Set a new password for your BlinkVaani AI account.",
    heading: "Reset password",
    summary: "Reset your BlinkVaani AI password using your verification code.",
    primaryKeyword: "Reset password",
    indexable: false,
    changefreq: "monthly",
    priority: "0.1",
    schemaType: "WebPage",
    ogType: "website",
  },
  {
    path: "/guest",
    pageKey: "Live demo",
    title: "Try Eye-Blink Communication Online | BlinkVaani AI",
    description:
      "Experience BlinkVaani AI through an interactive guest communication studio. Try Morse code, text generation and supported webcam features.",
    heading: "Guest Communication Studio",
    summary: "Temporary assistive communication workspace without requiring login or registration.",
    primaryKeyword: "Guest studio",
    indexable: false,
    changefreq: "monthly",
    priority: "0.1",
    schemaType: "WebPage",
    ogType: "website",
  },
  {
    path: "/dashboard",
    pageKey: "Dashboard",
    title: "User Workspace | BlinkVaani AI",
    description: "Registered user communication workspace.",
    heading: "Dashboard",
    summary: "Sign in to access your registered BlinkVaani AI user dashboard.",
    primaryKeyword: "User dashboard",
    indexable: false,
    changefreq: "monthly",
    priority: "0.1",
    schemaType: "WebPage",
    ogType: "website",
  },
  {
    path: "/caregiver",
    pageKey: "Caregiver dashboard",
    title: "Caregiver Portal | BlinkVaani AI",
    description: "Caregiver assistance and shared activity portal.",
    heading: "Caregiver dashboard",
    summary: "Sign in to access connected caregiver assistance requests.",
    primaryKeyword: "Caregiver portal",
    indexable: false,
    changefreq: "monthly",
    priority: "0.1",
    schemaType: "WebPage",
    ogType: "website",
  },
  {
    path: "/admin",
    pageKey: "Admin dashboard",
    title: "Administrator Portal | BlinkVaani AI",
    description: "BlinkVaani AI system administration portal.",
    heading: "Admin dashboard",
    summary: "Authorized administrator sign in required.",
    primaryKeyword: "Admin portal",
    indexable: false,
    changefreq: "monthly",
    priority: "0.1",
    schemaType: "WebPage",
    ogType: "website",
  },
];

export const ALL_SEO_PAGES: SeoPageConfig[] = [
  ...PUBLIC_SEO_PAGES,
  ...NONINDEXED_SEO_PAGES,
];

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
        "Browser WebAssembly mode: MediaPipe Face Landmarker runs locally inside the user's browser on www.blinkvaani.in with zero cloud frame uploads.",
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
        `Use the online contact form on www.blinkvaani.in/contact to share accessibility feedback, technical review notes, or academic inquiries with the ${ACADEMIC_INFO.department} team at ${ACADEMIC_INFO.college}, ${ACADEMIC_INFO.collegeLocation}.`,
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
