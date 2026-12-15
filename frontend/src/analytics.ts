const CONSENT_KEY = "blinkvaani-analytics-consent";

export type AnalyticsConfig = {
  cloudflareToken?: string;
  ga4Id?: string;
};

let initializedKey = "";

export function getAnalyticsConsent(): "granted" | "denied" | "unset" {
  try {
    const stored = localStorage.getItem(CONSENT_KEY);
    if (stored === "granted" || stored === "denied") return stored;
  } catch {}
  return "unset";
}

export function setAnalyticsConsent(decision: "granted" | "denied") {
  try {
    localStorage.setItem(CONSENT_KEY, decision);
  } catch {}
}

export function analyticsConfigured(cfg: AnalyticsConfig): boolean {
  return Boolean((cfg.cloudflareToken || "").trim() || (cfg.ga4Id || "").trim());
}

export function initPublicAnalytics(cfg: AnalyticsConfig) {
  if (!analyticsConfigured(cfg) || getAnalyticsConsent() !== "granted") return;

  const cfToken = (cfg.cloudflareToken || "").trim();
  const gaId = (cfg.ga4Id || "").trim();
  const key = `${cfToken}:${gaId}`;
  if (initializedKey === key) return;
  initializedKey = key;

  if (
    cfToken &&
    /^[A-Za-z0-9]{16,64}$/.test(cfToken) &&
    !document.querySelector('script[data-bv-analytics="cf"]')
  ) {
    const s = document.createElement("script");
    s.defer = true;
    s.src = "https://static.cloudflareinsights.com/beacon.min.js";
    s.dataset.bvAnalytics = "cf";
    s.setAttribute("data-cf-beacon", JSON.stringify({ token: cfToken }));
    document.head.appendChild(s);
  }

  if (
    gaId &&
    /^G-[A-Z0-9]+$/i.test(gaId) &&
    !document.querySelector('script[data-bv-analytics="ga4"]')
  ) {
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
    s.dataset.bvAnalytics = "ga4";
    document.head.appendChild(s);

    const w = window as unknown as {
      dataLayer?: unknown[];
      gtag?: (...args: unknown[]) => void;
    };
    w.dataLayer = w.dataLayer || [];
    w.gtag =
      w.gtag ||
      function gtag(...args: unknown[]) {
        w.dataLayer?.push(args);
      };
    w.gtag("js", new Date());
    w.gtag("config", gaId, { anonymize_ip: true, send_page_view: false });
  }
}

/**
 * Tracks strictly non-sensitive public UI interactions when analytics is configured and consented.
 * Never transmits camera frames, eye metrics, messages, emails, or account tokens.
 */
export function trackPublicEvent(
  eventName:
    | "public_page_view"
    | "cta_lets_start"
    | "cta_try_guest"
    | "cta_register"
    | "resource_article_view",
  path: string,
  cfg: AnalyticsConfig,
) {
  if (!analyticsConfigured(cfg) || getAnalyticsConsent() !== "granted") return;
  const gaId = (cfg.ga4Id || "").trim();
  const w = window as unknown as { gtag?: (...args: unknown[]) => void };
  if (gaId && typeof w.gtag === "function") {
    w.gtag("event", eventName, { page_path: path });
  }
}
