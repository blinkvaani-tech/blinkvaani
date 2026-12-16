import { RESOURCE_ARTICLES, ResourceArticle } from "./seo-config";

export type ArticleSection = { heading: string; paragraphs: string[] };

export type FullResourceArticle = ResourceArticle & {
  sections: ArticleSection[];
  relatedPaths: Array<{ label: string; path: string }>;
};

const ARTICLE_DETAILS: Record<
  string,
  {
    sections: ArticleSection[];
    relatedPaths: Array<{ label: string; path: string }>;
  }
> = {
  "how-eye-blink-communication-works": {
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
  "eye-aspect-ratio-explained": {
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
  "morse-code-for-eye-blinks": {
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
  "mediapipe-vs-dlib-eye-tracking": {
    sections: [
      {
        heading: "Hybrid Desktop + Browser Vision Strategy",
        paragraphs: [
          "Installing C++ build tools and Dlib is ideal for an offline Windows laptop workstation running at consistent frame rates, whereas web visitors expect instant webcam testing directly in Chrome or Edge without downloading Python.",
          "BlinkVaani runs Dlib's 68-landmark predictor locally on localhost alongside OpenCV, and ships MediaPipe Face Landmarker in WebAssembly for browser webcam processing on blinkvaani.in.",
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
  "privacy-in-browser-computer-vision": {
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
};

export const FULL_RESOURCE_ARTICLES: FullResourceArticle[] = RESOURCE_ARTICLES.map(
  (art) => {
    const extra = ARTICLE_DETAILS[art.slug] || { sections: [], relatedPaths: [] };
    return {
      ...art,
      sections: extra.sections,
      relatedPaths: extra.relatedPaths,
    };
  },
);
