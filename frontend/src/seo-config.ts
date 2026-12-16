import { ACADEMIC_INFO, PROJECT_GUIDE, TEAM_MEMBERS } from "./team-config";

export type SchemaKind =
  | "WebSite"
  | "AboutPage"
  | "ContactPage"
  | "CollectionPage"
  | "FAQPage"
  | "Article"
  | "WebPage";

export type ResourceArticle = {
  slug: string;
  path: string;
  pageKey: string;
  title: string;
  metaTitle: string;
  description: string;
  kicker: string;
  readMinutes: number;
  wordCount: number;
  publishedAt: string;
  updatedAt: string;
  author: string;
  primaryKeyword: string;
  summary: string;
  sections?: Array<{ heading: string; paragraphs: string[] }>;
  relatedPaths?: Array<{ label: string; path: string }>;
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

export const CANONICAL_ORIGIN = "https://blinkvaani.in";
export const WWW_ORIGIN = "https://www.blinkvaani.in";
export const SOCIAL_IMAGE_PATH = "/og-image.png";
export const SOCIAL_IMAGE_ALT =
  "BlinkVaani AI – Your Eyes. Your Voice. AI-Powered Assistive Communication on blinkvaani.in";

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
    wordCount: 185,
    publishedAt: "2026-12-15",
    updatedAt: "2026-12-15",
    author: "BlinkVaani AI Project Team",
    primaryKeyword: "How to communicate using eye blinks",
    summary:
      "A step-by-step walkthrough of turning deliberate eyelid closures into hands-free text, word suggestions, and spoken speech on a standard webcam.",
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
    wordCount: 175,
    publishedAt: "2026-12-15",
    updatedAt: "2026-12-15",
    author: "BlinkVaani AI Project Team",
    primaryKeyword: "Eye aspect ratio detection",
    summary:
      "Why computing vertical eyelid separation relative to horizontal eye width yields a scale-invariant signal for blink detection.",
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
    wordCount: 175,
    publishedAt: "2026-12-15",
    updatedAt: "2026-12-15",
    author: "BlinkVaani AI Project Team",
    primaryKeyword: "Morse code communication using a webcam",
    summary:
      "Mapping short and long intentional closures to ITU Morse characters, letter pauses, word spaces, and hands-free scan controls.",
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
    wordCount: 195,
    publishedAt: "2026-12-15",
    updatedAt: "2026-12-15",
    author: "BlinkVaani AI Project Team",
    primaryKeyword: "MediaPipe eye blink detection",
    summary:
      "Why BlinkVaani uses Dlib 68 landmarks on Windows desktops and WebAssembly MediaPipe Face Landmarker inside web browsers without assuming cross-model equivalence.",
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
    wordCount: 145,
    publishedAt: "2026-12-15",
    updatedAt: "2026-12-15",
    author: "BlinkVaani AI Project Team",
    primaryKeyword: "Computer vision assistive technology",
    summary:
      "Zero video archiving, strict localhost WebSocket guards, Cloudflare API camera blocks, and role-isolated consent controls.",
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
