export type Cal = {
  closed: number;
  short: number;
  long: number;
  command: number;
  gap: number;
  word: number;
};
export const defaults: Cal = {
  closed: 0.21,
  short: 0.22,
  long: 0.65,
  command: 1.65,
  gap: 1.05,
  word: 3,
};
export type Prefs = {
  historyRetention?: number;
  emailAlerts?:boolean;
  uiLanguage?: string;
  dark?: boolean;
  reduceMotion?: boolean;
  calibrationProfiles?: Record<string, Cal>;
  calibrationName?: string;
  resolution?: number;
  voice?: string;
  rate?: number;
  volume?: number;
  favoritePhrases?: string[];
  rowScan?: boolean;
  language?: string;
  contrast?: boolean;
  large?: boolean;
  model?: boolean;
  index?: number;
  scan?: number;
  calibration?: Cal;
  phrases?: string[];
};
export type Account = {
  id: number;
  email: string;
  name: string;
  role: string;
  prefs: Prefs;
};
export type Link = {
  id: number;
  name: string;
  email: string;
  accepted: number;
  allow_messages: number;
  allow_help: number;
};
export type Delivery = {
  id: number;
  kind: string;
  body: string;
  ack: number;
  acknowledged_at?: number;
  name: string;
  at: number;
};
export type Saved = { id: number; body: string; at: number; favorite?: number };
export type Attempt = {
  id: number;
  target: string;
  answer: string;
  seconds: number;
  at: number;
};
export type Portal = {
  me: Account;
  versions?: string[];
  sessions?: Array<{ started: number }>;
  model?: string;
  links?: Link[];
  deliveries?: Delivery[];
  messages?: Saved[];
  practice?: Attempt[];
  accounts?: Array<Account & { active: number; verified: number }>;
  audit?: Array<{ event: string; at: number }>;
  metrics?: {
    selected: string;
    events: number;
    participants: number;
    models: Record<string, { macro_f1: number }>;
  };
  totals?: Record<string, number>;
  feedback?: Array<{ id: number; resolved: number; body: string; at: number }>;
  settings?: Record<string, string>;
};
export const phrases: Record<string, string[]> = {
  "en-US": [
    "I need water",
    "I need food",
    "I need rest",
    "Call my family",
    "Yes",
    "No",
    "I need assistance",
    "I feel uncomfortable",
    "I am in pain",
    "Please call my caregiver",
    "Please help me change my position",
    "Good morning",
    "Thank you",
    "Please wait",
    "I want to talk",
    "I am feeling better",
  ],
  "hi-IN": [
    "मुझे पानी चाहिए",
    "मुझे खाना चाहिए",
    "मुझे आराम चाहिए",
    "मेरे परिवार को बुलाइए",
    "हाँ",
    "नहीं",
    "मुझे सहायता चाहिए",
    "मुझे असहज लग रहा है",
    "मुझे दर्द हो रहा है",
    "कृपया मेरे देखभालकर्ता को बुलाइए",
    "कृपया मेरी स्थिति बदलने में मदद कीजिए",
    "सुप्रभात",
    "धन्यवाद",
    "कृपया प्रतीक्षा कीजिए",
    "मैं बात करना चाहता हूँ",
    "मुझे अब बेहतर लग रहा है",
  ],
  "mr-IN": [
    "मला पाणी हवे आहे",
    "मला जेवण हवे आहे",
    "मला विश्रांती हवी आहे",
    "माझ्या कुटुंबाला बोलवा",
    "हो",
    "नाही",
    "मला मदत हवी आहे",
    "मला अस्वस्थ वाटत आहे",
    "मला वेदना होत आहेत",
    "कृपया माझ्या काळजीवाहकाला बोलवा",
    "कृपया माझी स्थिती बदलायला मदत करा",
    "शुभ प्रभात",
    "धन्यवाद",
    "कृपया थांबा",
    "मला बोलायचे आहे",
    "मला आता बरे वाटत आहे",
  ],
};
export const words =
  "HELLO HELP HERE HOME HOW WATER WANT WARM PLEASE PAIN FAMILY FOOD FINE FEEL TIRED THANK THANKS TODAY YES YOU YOUR NEED REST CALL CAN COLD DOCTOR DRINK GOOD MORNING NIGHT".split(
    " ",
  );
export async function api(path: string, data?: unknown) {
  const r = await fetch(
    "/api/" + path,
    data === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-BlinkVaani": "1" },
          body: JSON.stringify(data),
        },
  );
  if (!r.ok) {
    let d;
    try {
      d = await r.json();
    } catch {}
    throw Error(
      typeof d?.detail === "string"
        ? d.detail
        : "Request failed (" + r.status + ")",
    );
  }
  return r.json();
}
export function download(
  name: string,
  content: string,
  type = "text/csv;charset=utf-8",
) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
export function csv(values: (string | number)[][]) {
  return values
    .map((row) =>
      row
        .map((v) => {
          const value =
            typeof v === "string" && /^[\s\uFEFF]*[=+@-]/u.test(v)
              ? "'" + v
              : String(v);
          return '"' + value.replace(/"/g, '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
}
export function speak(
  text: string,
  language: string,
  prefs: Prefs = {},
  onError?: (s: string) => void,
) {
  if (!text.trim()) throw Error("Compose a message first.");
  if (!window.speechSynthesis)
    throw Error("Speech is unavailable in this browser.");
  const voices = speechSynthesis.getVoices();
  const compatible = voices.filter(
    (v) => v.localService && v.lang.split("-")[0] === language.split("-")[0],
  );
  const voice =
    compatible.find((v) => v.voiceURI === prefs.voice) || compatible[0];
  if (!voice)
    throw Error(
      "Install a local voice for this language in Windows speech settings.",
    );
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = language;
  utterance.rate = Math.min(2, Math.max(0.5, prefs.rate ?? 1));
  utterance.volume = Math.min(1, Math.max(0, prefs.volume ?? 1));
  utterance.onerror = (e) => {
    if (!["canceled", "interrupted"].includes(e.error))
      onError?.("Speech failed: " + e.error);
  };
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}
export const PATH_TO_PAGE: Record<string, string> = {
  "/": "Home",
  "/about": "About",
  "/features": "Features",
  "/how-it-works": "How it works",
  "/research": "Research",
  "/resources": "Resources",
  "/faq": "FAQ",
  "/team": "Team",
  "/contact": "Contact",
  "/privacy": "Privacy",
  "/login": "Sign in",
  "/register": "Register",
  "/verify-email": "Verify email",
  "/forgot-password": "Forgot password",
  "/reset-password": "Reset password",
  "/guest": "Live demo",
  "/dashboard": "Dashboard",
  "/caregiver": "Caregiver dashboard",
  "/admin": "Admin dashboard",
};

const CLEAN_PATHS_EXCLUDED_FROM_PUSH = new Set(["/guest", "/dashboard", "/caregiver", "/admin"]);

export const PAGE_TO_PATH: Record<string, string> = Object.fromEntries(
  Object.entries(PATH_TO_PAGE)
    .filter(([path]) => !CLEAN_PATHS_EXCLUDED_FROM_PUSH.has(path))
    .map(([path, name]) => [name, path]),
);

export function currentPage(): string {
  try {
    const hash = decodeURIComponent(location.hash.slice(1));
    if (hash) return hash;
  } catch {}
  const clean = location.pathname.replace(/\/+$/, "") || "/";
  if (clean.startsWith("/resources/")) {
    return "Resource:" + clean.slice("/resources/".length);
  }
  return PATH_TO_PAGE[clean] || "Home";
}

export function isGuestPath(): boolean {
  return (location.pathname.replace(/\/+$/, "") || "/") === "/guest" && !location.hash;
}

export function go(page: string, useGuestRoute = false) {
  if (useGuestRoute && page === "Live demo") {
    history.pushState({ page }, "", "/guest");
    window.dispatchEvent(new Event("popstate"));
    return;
  }
  if (page.startsWith("Resource:")) {
    const slug = page.slice("Resource:".length);
    history.pushState({ page }, "", "/resources/" + slug);
    window.dispatchEvent(new Event("popstate"));
    return;
  }
  const cleanPath = PAGE_TO_PATH[page];
  if (cleanPath) {
    history.pushState({ page }, "", cleanPath);
    window.dispatchEvent(new Event("popstate"));
  } else {
    history.pushState({ page }, "", "/#" + encodeURIComponent(page));
    window.dispatchEvent(new Event("hashchange"));
  }
}

export const FALLBACK_MORSE: Record<string, string> = {
  A: ".-",
  B: "-...",
  C: "-.-.",
  D: "-..",
  E: ".",
  F: "..-.",
  G: "--.",
  H: "....",
  I: "..",
  J: ".---",
  K: "-.-",
  L: ".-..",
  M: "--",
  N: "-.",
  O: "---",
  P: ".--.",
  Q: "--.-",
  R: ".-.",
  S: "...",
  T: "-",
  U: "..-",
  V: "...-",
  W: ".--",
  X: "-..-",
  Y: "-.--",
  Z: "--..",
  "0": "-----",
  "1": ".----",
  "2": "..---",
  "3": "...--",
  "4": "....-",
  "5": ".....",
  "6": "-....",
  "7": "--...",
  "8": "---..",
  "9": "----.",
  ".": ".-.-.-",
  ",": "--..--",
  "?": "..--..",
  "'": ".----.",
  "/": "-..-.",
  "(": "-.--.",
  ")": "-.--.-",
  ":": "---...",
  "=": "-...-",
  "+": ".-.-.",
  "-": "-....-",
  '"': ".-..-.",
  "@": ".--.-.",
};

export type BackendStatus = "connecting" | "waking" | "online" | "offline";

export function isHostedRemote(): boolean {
  return !["localhost", "127.0.0.1", "::1"].includes(location.hostname);
}

export type TeamAssetMap = {
  bhagyashree?: boolean;
  bhumika?: boolean;
  trupti?: boolean;
  guide?: boolean;
  collegeLogo?: boolean;
};

export type StudioProps = {
  prefs: Prefs;
  savePrefs: (p: Prefs) => Promise<boolean>;
  portal: Portal | null;
  morse: Record<string, string>;
  notice: (s: string) => void;
  refresh: () => Promise<void>;
};
