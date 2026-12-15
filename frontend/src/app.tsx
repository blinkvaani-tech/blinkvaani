import React, { FormEvent, lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  api,
  BackendStatus,
  currentPage,
  FALLBACK_MORSE,
  go,
  isGuestPath,
  PAGE_TO_PATH,
  Portal,
  Prefs,
  StudioProps,
  TeamAssetMap,
} from "./shared";
import { Studio } from "./studio";
import { GoogleLogin } from "./google-login";
import {
  BrandLogoMark,
  PublicFooter,
  PublicNavbar,
  PublicPageView,
} from "./public-site";
import { UILanguage, label } from "./ui-language";
import { localCopy } from "./localized";
import { SeoHead } from "./seo-component";
import {
  analyticsConfigured,
  AnalyticsConfig,
  getAnalyticsConsent,
  initPublicAnalytics,
  setAnalyticsConsent,
  trackPublicEvent,
} from "./analytics";

const AdminAccounts = lazy(() =>
  import("./admin-accounts").then((m) => ({ default: m.AdminAccounts })),
);
const DeletionConsent = lazy(() =>
  import("./admin-accounts").then((m) => ({ default: m.DeletionConsent })),
);
const AdminML = lazy(() =>
  import("./admin-ml").then((m) => ({ default: m.AdminML })),
);
const AdminDashboard = lazy(() =>
  import("./admin-portal").then((m) => ({ default: m.AdminDashboard })),
);
const AdminReports = lazy(() =>
  import("./admin-portal").then((m) => ({ default: m.AdminReports })),
);
const AdminSystemSettings = lazy(() =>
  import("./admin-portal").then((m) => ({ default: m.AdminSystemSettings })),
);
const BackupRestore = lazy(() =>
  import("./admin-portal").then((m) => ({ default: m.BackupRestore })),
);
const CommunicationAnalytics = lazy(() =>
  import("./admin-portal").then((m) => ({ default: m.CommunicationAnalytics })),
);
const FeedbackSupport = lazy(() =>
  import("./admin-portal").then((m) => ({ default: m.FeedbackSupport })),
);
const FieldTrialAnalytics = lazy(() =>
  import("./admin-portal").then((m) => ({ default: m.FieldTrialAnalytics })),
);
const HistoryPanel = lazy(() =>
  import("./workspace").then((m) => ({ default: m.HistoryPanel })),
);
const WeeklyActivity = lazy(() =>
  import("./workspace").then((m) => ({ default: m.WeeklyActivity })),
);
const QuickMessages = lazy(() =>
  import("./communication-tools").then((m) => ({ default: m.QuickMessages })),
);
const WordAssistant = lazy(() =>
  import("./communication-tools").then((m) => ({ default: m.WordAssistant })),
);
const SpeechSettings = lazy(() =>
  import("./communication-tools").then((m) => ({ default: m.SpeechSettings })),
);

const guestNav = [
  "Home",
  "Live demo",
  "Field trials",
  "Calibration",
  "Morse guide",
  "Practice",
  "Quick messages",
  "Settings",
  "Help",
];
const userNav = [
  "Dashboard",
  "Live communication",
  "Field trials",
  "Calibration",
  "Word assistant",
  "Virtual keyboard",
  "Quick messages",
  "Morse guide",
  "Practice",
  "History",
  "Analytics",
  "My caregivers",
  "Notifications",
  "Profile",
  "Settings",
  "Help",
];
const caregiverNav = [
  "Caregiver dashboard",
  "Connected users",
  "Inbox",
  "Assistance requests",
  "Shared activity",
  "Caregiver settings",
];
const adminGroups: Array<{
  label: string;
  items: Array<{ page: string; title: string; icon: string }>;
}> = [
  {
    label: "Overview",
    items: [{ page: "Admin dashboard", title: "Dashboard", icon: "⌂" }],
  },
  {
    label: "Account management",
    items: [
      { page: "User management", title: "Users", icon: "○" },
      { page: "Caregiver management", title: "Caregivers", icon: "◇" },
      { page: "Connection management", title: "Connections", icon: "⇄" },
      { page: "Roles & permissions", title: "Roles & permissions", icon: "⚑" },
    ],
  },
  {
    label: "Artificial intelligence",
    items: [
      { page: "Model management", title: "ML models", icon: "⚙" },
      { page: "Dataset management", title: "Datasets", icon: "▤" },
      { page: "Model training", title: "Model training", icon: "◎" },
      { page: "Field trial analytics", title: "Field trials", icon: "≋" },
    ],
  },
  {
    label: "Analytics & support",
    items: [
      {
        page: "Communication analytics",
        title: "Communication analytics",
        icon: "▥",
      },
      { page: "Reports", title: "Reports", icon: "▦" },
      { page: "Feedback & support", title: "Feedback & support", icon: "▷" },
    ],
  },
  {
    label: "System management",
    items: [
      {
        page: "Security & audit logs",
        title: "Security & audit logs",
        icon: "◷",
      },
      { page: "Backup & restore", title: "Backup & restore", icon: "⊞" },
      { page: "System settings", title: "System settings", icon: "⚙" },
    ],
  },
];
const adminNav = adminGroups.flatMap((g) => g.items.map((i) => i.page));
const publicNav = [
  "Home",
  "About",
  "Features",
  "How it works",
  "Research",
  "Resources",
  "FAQ",
  "Team",
  "Contact",
  "Privacy",
];
const authNav = [
  "Sign in",
  "Register",
  "Verify email",
  "Forgot password",
  "Reset password",
  "Onboarding",
];
const helpCards = [
  [
    "Camera unavailable",
    "Use the camera laptop, allow Windows desktop apps to access the camera, and close other camera apps. Try another device index in Settings.",
  ],
  [
    "Unexpected letters",
    "Recalibrate in even light. Increase the minimum dot duration if relaxed blinks become symbols.",
  ],
  [
    "No speech",
    "Install a Windows voice for the selected language, restart your browser and try a quick message.",
  ],
  [
    "Assistance delivery",
    "The caregiver needs access to this same server and an accepted connection. Acknowledgment appears when the caregiver responds. Use your established emergency contact method for urgent help.",
  ],
];

function when(t: number) {
  return new Date(t * 1000).toLocaleString();
}

function Heading({ title }: { title: string }) {
  const language = React.useContext(UILanguage);
  return (
    <header className="pagehead">
      <div>
        <small>BLINKVAANI / WORKSPACE</small>
        <h1>{localCopy(title, language)}</h1>
      </div>
    </header>
  );
}

function App() {
  const [page, setPage] = useState(currentPage),
    [guestPath, setGuestPath] = useState(isGuestPath),
    [portal, setPortal] = useState<Portal | null>(null),
    [ready, setReady] = useState(false),
    [guestResetKey, setGuestResetKey] = useState(0),
    [dismissGuestBanner, setDismissGuestBanner] = useState(false);
  const [guest, setGuest] = useState<Prefs>(() => {
    try {
      return JSON.parse(localStorage.getItem("blink-prefs") || "{}");
    } catch {
      return {};
    }
  });
  const [morse, setMorse] = useState<Record<string, string>>(FALLBACK_MORSE),
    [backendStatus, setBackendStatus] = useState<BackendStatus>("connecting"),
    [teamAssets, setTeamAssets] = useState<TeamAssetMap>({}),
    [siteUrl, setSiteUrl] = useState<string>(""),
    [analyticsCfg, setAnalyticsCfg] = useState<AnalyticsConfig>({}),
    [analyticsConsent, setAnalyticsConsentState] = useState(getAnalyticsConsent),
    [announcement, setAnnouncement] = useState(""),
    [maintenance, setMaintenance] = useState(false),
    [defaultLang, setDefaultLang] = useState("en-US"),
    [enabledLanguages, setEnabledLanguages] = useState<string[]>([
      "en-US",
      "hi-IN",
      "mr-IN",
    ]),
    [msg, notice] = useState("");

  async function loadInfo() {
    try {
      const d = await api("info");
      if (d.morse) setMorse(d.morse);
      setTeamAssets(d.team_assets || {});
      if (d.site_url) setSiteUrl(d.site_url);
      if (d.analytics) {
        setAnalyticsCfg({
          cloudflareToken: d.analytics.cloudflare_token || "",
          ga4Id: d.analytics.ga4_id || "",
        });
      }
      setAnnouncement(d.announcement || "");
      setMaintenance(Boolean(d.maintenance));
      if (d.default_language) setDefaultLang(d.default_language);
      if (Array.isArray(d.languages) && d.languages.length) {
        setEnabledLanguages(d.languages);
      }
      setBackendStatus("online");
    } catch (e) {
      const message = (e as Error).message || "";
      setBackendStatus(
        message.includes("503") || message.includes("starting up")
          ? "waking"
          : "offline",
      );
    }
  }

  async function refresh() {
    try {
      const p = await api("portal");
      setPortal(p);
      setBackendStatus("online");
    } catch (e) {
      const message = (e as Error).message || "";
      if (message === "Sign in to continue.") setPortal(null);
      else if (message.includes("503") || message.includes("starting up")) {
        setPortal(null);
        setBackendStatus("waking");
      } else {
        notice(message);
      }
    }
  }

  useEffect(() => {
    void loadInfo();
    refresh().finally(() => setReady(true));
    const change = () => {
      setPage(currentPage());
      setGuestPath(isGuestPath());
      notice("");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    window.addEventListener("popstate", change);
    return () => {
      window.removeEventListener("hashchange", change);
      window.removeEventListener("popstate", change);
    };
  }, []);

  useEffect(() => {
    if (
      !portal ||
      ![
        "Assistance requests",
        "Notifications",
        "Inbox",
        "Caregiver dashboard",
        "Shared activity",
      ].includes(page)
    )
      return;
    const id = setInterval(refresh, 5000);
    return () => clearInterval(id);
  }, [page, portal?.me.id]);

  const prefs = portal?.me.prefs || guest;

  async function savePrefs(p: Prefs) {
    try {
      if (portal) {
        await api("action/preferences", { prefs: p });
        await refresh();
      } else {
        localStorage.setItem("blink-prefs", JSON.stringify(p));
        setGuest(p);
      }
      notice("Preferences saved.");
      return true;
    } catch (e) {
      notice((e as Error).message);
      return false;
    }
  }

  function clearGuestSession() {
    localStorage.removeItem("blink-prefs");
    sessionStorage.removeItem("blink-guest-draft");
    setGuest({});
    setGuestResetKey((k) => k + 1);
    notice("Temporary guest session cleared.");
  }

  const role = portal?.me.role,
    nav =
      role === "admin"
        ? adminNav
        : role === "caregiver"
          ? caregiverNav
          : role === "user"
            ? userNav
            : guestNav;
  const language =
    prefs.uiLanguage && enabledLanguages.includes(prefs.uiLanguage)
      ? prefs.uiLanguage
      : defaultLang;
  const t = (s: string) => localCopy(s, language);

  const props = { prefs, portal, morse, notice, refresh, savePrefs };
  const isResourceArticle = page.startsWith("Resource:");
  const isPublicIndexable = publicNav.includes(page) || isResourceArticle;
  const isPublicLayout =
    (isPublicIndexable ||
      (authNav.includes(page) && page !== "Onboarding")) &&
    !(role && page === "Live demo");

  useEffect(() => {
    if (!isPublicIndexable || analyticsConsent !== "granted") return;
    initPublicAnalytics(analyticsCfg);
    trackPublicEvent(
      isResourceArticle ? "resource_article_view" : "public_page_view",
      location.pathname,
      analyticsCfg,
    );
  }, [page, isPublicIndexable, isResourceArticle, analyticsConsent, analyticsCfg]);

  const themeClasses =
    (prefs.dark ? " dark" : "") +
    (prefs.reduceMotion ? " reduce-motion" : "") +
    (prefs.contrast ? " contrast" : "") +
    (prefs.large ? " large" : "");

  if (isPublicLayout) {
    return (
      <UILanguage.Provider value={language}>
        <SeoHead
          pageKey={page}
          pathname={location.pathname}
          siteUrl={siteUrl}
          uiLanguage={language}
        />
        <div className={"site" + themeClasses}>
          <a href="#main-content" className="skip-link">
            Skip to main content
          </a>
          <PublicNavbar
            page={page}
            portal={portal}
            prefs={prefs}
            savePrefs={savePrefs}
          />
          <main id="main-content" className="pub-main">
            {backendStatus === "waking" && (
              <div className="guest-banner" role="status">
                <span>
                  Cloud backend is waking up from free-tier standby (can take up
                  to 50s). Guest communication tools remain ready locally.
                </span>
                <button type="button" onClick={() => void loadInfo()}>
                  Retry backend
                </button>
              </div>
            )}
            {maintenance && (
              <p className="banner" role="status">
                Maintenance mode is active. New registrations, contact feedback,
                and saved trials are temporarily paused.
              </p>
            )}
            {announcement && <p className="banner">{announcement}</p>}
            {msg && (
              <div className="toast" role="status">
                {msg}
                <button onClick={() => notice("")} aria-label={t("Dismiss")}>
                  ×
                </button>
              </div>
            )}
            {isPublicIndexable &&
              analyticsConfigured(analyticsCfg) &&
              analyticsConsent === "unset" && (
                <div className="guest-banner" role="region" aria-label="Optional privacy analytics">
                  <span>
                    Allow anonymous public page analytics (camera frames, eye
                    metrics, and private messages are never collected)?
                  </span>
                  <div className="buttons">
                    <button
                      type="button"
                      className="primary"
                      onClick={() => {
                        setAnalyticsConsent("granted");
                        setAnalyticsConsentState("granted");
                      }}
                    >
                      Allow anonymous stats
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAnalyticsConsent("denied");
                        setAnalyticsConsentState("denied");
                      }}
                    >
                      Keep disabled
                    </button>
                  </div>
                </div>
              )}
            {authNav.includes(page) ? (
              <Auth key={page} page={page} {...props} />
            ) : (
              <PublicPageView
                page={page}
                portal={portal}
                prefs={prefs}
                morse={morse}
                teamAssets={teamAssets}
                enabledLanguages={enabledLanguages}
                savePrefs={savePrefs}
                notice={notice}
                onPublicCta={(eventName, path) => {
                  if (analyticsConsent === "granted") {
                    trackPublicEvent(eventName, path, analyticsCfg);
                  }
                }}
              />
            )}
          </main>
          <PublicFooter />
        </div>
      </UILanguage.Provider>
    );
  }

  const allowed =
    nav.includes(page) ||
    (role === "admin" && page === "Logs and reports") ||
    isPublicIndexable ||
    (authNav.includes(page) && (page !== "Onboarding" || role === "user")) ||
    page === "Help" ||
    page === "Collect blink data" ||
    page === "Field trials" ||
    ([
      "Live demo",
      "Calibration",
      "Practice",
      "Quick messages",
      "Morse guide",
      "Virtual keyboard",
      "Settings",
    ].includes(page) &&
      (!role || role === "user"));

  return (
    <UILanguage.Provider value={language}>
      <SeoHead
        pageKey={page}
        pathname={location.pathname}
        siteUrl={siteUrl}
        uiLanguage={language}
      />
      <div className={"shell" + themeClasses}>
        <aside>
          <a
            href="/"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              go("Home");
            }}
          >
            <span className="brandmark">◉</span>BlinkVaani <em>AI</em>
          </a>
          {role === "admin" ? (
            <nav aria-label="Administration">
              {adminGroups.map((group) => (
                <React.Fragment key={group.label}>
                  <div className="navgroup">{group.label}</div>
                  {group.items.map((item) => (
                    <a
                      key={item.page}
                      href={"#" + item.page}
                      aria-current={item.page === page ? "page" : undefined}
                    >
                      <span className="navicon" aria-hidden>
                        {item.icon}
                      </span>
                      {item.title}
                    </a>
                  ))}
                </React.Fragment>
              ))}
            </nav>
          ) : (
            <>
              <div className="navgroup">
                {t(portal ? "Workspace" : "Guest workspace")}
              </div>
              <nav>
                {nav.map((n, i) => (
                  <a
                    key={n}
                    href={n === "Home" ? "/" : n === "Live demo" && guestPath ? "/guest" : "#" + n}
                    onClick={
                      n === "Home"
                        ? (e) => {
                            e.preventDefault();
                            go("Home");
                          }
                        : undefined
                    }
                    aria-current={n === page ? "page" : undefined}
                  >
                    <span className="navicon" aria-hidden>
                      {
                        [
                          "⌂",
                          "◉",
                          "◎",
                          "≋",
                          "▦",
                          "▤",
                          "⊞",
                          "▷",
                          "◷",
                          "▥",
                          "♧",
                          "◇",
                          "○",
                          "⚙",
                          "?",
                        ][i]
                      }
                    </span>
                    {t(n)}
                  </a>
                ))}
              </nav>
            </>
          )}
          <footer>
            {portal ? (
              <>
                <b>{portal.me.name}</b>
                <small>{role}</small>
                <button
                  onClick={async () => {
                    try {
                      await api("logout", {});
                      setPortal(null);
                      go("Home");
                    } catch (e) {
                      notice((e as Error).message);
                    }
                  }}
                >
                  {t("Sign out")}
                </button>
              </>
            ) : (
              <>
                <span>{t("Guest workspace")}</span>
                <a
                  href="/login"
                  onClick={(e) => {
                    e.preventDefault();
                    go("Sign in");
                  }}
                >
                  {t("Sign in")} →
                </a>
              </>
            )}
          </footer>
        </aside>
        <div className="body">
          <header className="top">
            <span>{t("Assistive communication")}</span>
            <div className="buttons">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  go("Home");
                }}
              >
                {t("Home")}
              </a>
              {portal && (
                <a
                  href={
                    role === "caregiver"
                      ? "#Assistance requests"
                      : role === "admin"
                        ? "#Security & audit logs"
                        : "#Notifications"
                  }
                >
                  {t(
                    role === "admin" ? "Security & audit logs" : "Notifications",
                  )}
                </a>
              )}
              <details className="profile-menu">
                <summary>{portal?.me.name || t("Workspace")}</summary>
                <div>
                  <a
                    href={
                      role === "admin"
                        ? "#System settings"
                        : role === "caregiver"
                          ? "#Caregiver settings"
                          : portal
                            ? "#Profile"
                            : "#Settings"
                    }
                  >
                    {t(portal && role === "user" ? "Profile" : "Settings")}
                  </a>
                  <a href="#Help">{t("Help & support")}</a>
                  {!portal && (
                    <a
                      href="/login"
                      onClick={(e) => {
                        e.preventDefault();
                        go("Sign in");
                      }}
                    >
                      {t("Sign in")}
                    </a>
                  )}
                </div>
              </details>
            </div>
          </header>
          <article id="main-content">
            {backendStatus === "waking" && (
              <div className="guest-banner" role="status">
                <span>
                  Cloud backend is waking up from free-tier standby (can take up
                  to 50s). Guest tools and browser communication remain active.
                </span>
                <button type="button" onClick={() => void loadInfo()}>
                  Retry backend
                </button>
              </div>
            )}
            {maintenance && (
              <p className="banner" role="status">
                Maintenance mode is active. New registrations, contact feedback,
                and saved trials are temporarily paused.
              </p>
            )}
            {announcement && <p className="banner">{announcement}</p>}
            {!portal && !dismissGuestBanner && (
              <div className="guest-banner" role="region" aria-label="Guest mode notice">
                <span>
                  You are using guest mode. Create a free account to save your
                  calibration, communication history and preferences.
                </span>
                <div className="buttons">
                  <a
                    className="btn primary"
                    href="/register"
                    onClick={(e) => {
                      e.preventDefault();
                      go("Register");
                    }}
                  >
                    Create account
                  </a>
                  <button type="button" onClick={clearGuestSession}>
                    Clear guest session
                  </button>
                  <button
                    type="button"
                    onClick={() => setDismissGuestBanner(true)}
                  >
                    {t("Dismiss")}
                  </button>
                </div>
              </div>
            )}
            {msg && (
              <div className="toast" role="status">
                {msg}
                <button onClick={() => notice("")} aria-label={t("Dismiss")}>
                  ×
                </button>
              </div>
            )}
            {!ready ? (
              <div role="status" className="skeleton">
                {t("Opening workspace…")}
              </div>
            ) : !allowed ? (
              <>
                <Heading title="Page unavailable" />
                <a href={"#" + nav[0]}>{t("Open your workspace")}</a>
              </>
            ) : [
                "Live demo",
                "Calibration",
                "Practice",
                "Live communication",
                "Collect blink data",
                "Field trials",
                "Virtual keyboard",
              ].includes(page) ? (
              <Studio key={page + ":" + guestResetKey} page={page} {...props} />
            ) : page === "Help" ? (
              <>
                <Heading title="Help" />
                {helpCards.map(([title, description]) => (
                  <section className="card" key={title}>
                    <h2>{t(title)}</h2>
                    <p>{t(description)}</p>
                  </section>
                ))}
                <section className="card">
                  <h2>{t("Contact")}</h2>
                  <p>
                    <a
                      href="/contact"
                      onClick={(e) => {
                        e.preventDefault();
                        go("Contact");
                      }}
                    >
                      Open contact & feedback form →
                    </a>
                  </p>
                </section>
              </>
            ) : (
              <Suspense
                fallback={
                  <div role="status" className="skeleton">
                    {t("Opening workspace…")}
                  </div>
                }
              >
                <PortalPage
                  key={page}
                  page={page}
                  enabledLanguages={enabledLanguages}
                  onInfoRefresh={loadInfo}
                  {...props}
                />
              </Suspense>
            )}
            <p className="prototype-note">
              {t(
                "Academic assistive prototype · For emergencies, use your established emergency contact.",
              )}
            </p>
            <div className="bottom">
              {publicNav
                .filter((n) => n !== "Home")
                .map((n) => (
                  <a
                    key={n}
                    href={PAGE_TO_PATH[n] || "/"}
                    onClick={(e) => {
                      e.preventDefault();
                      go(n);
                    }}
                  >
                    {t(n)}
                  </a>
                ))}
            </div>
          </article>
        </div>
      </div>
    </UILanguage.Provider>
  );
}

function Auth({ page, notice, refresh }: StudioProps & { page: string }) {
  const language = React.useContext(UILanguage);
  const t = (s: string) => localCopy(s, language);
  const [email, setEmail] = useState(
      () => sessionStorage.getItem("blink-email") || "",
    ),
    [remember, setRemember] = useState(false),
    [assisted, setAssisted] = useState(false),
    [otp, setOtp] = useState(false),
    [showPw, setShowPw] = useState(false),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [role, setRole] = useState("user"),
    [code, setCode] = useState(""),
    [busy, setBusy] = useState(false),
    [feedback, setFeedback] = useState("");
  const actions: Record<string, string> = {
    "Sign in": "login",
    Register: "register",
    "Verify email": "verify",
    "Forgot password": "forgot",
    "Reset password": "reset",
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      sessionStorage.setItem("blink-email", email);
      const d = await api("auth/" + actions[page], {
        email,
        password,
        remember,
        assisted,
        name,
        role,
        code,
      });
      if (page === "Sign in") {
        await refresh();
        go(
          d.role === "admin"
            ? "Admin dashboard"
            : d.role === "caregiver"
              ? "Caregiver dashboard"
              : Object.keys(d.prefs).length
                ? "Dashboard"
                : "Onboarding",
        );
      } else {
        go(
          page === "Register"
            ? "Verify email"
            : page === "Forgot password"
              ? "Reset password"
              : "Sign in",
        );
        setTimeout(() => notice(t(d.notice)), 50);
      }
    } catch (e) {
      setFeedback((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <form className="card form" onSubmit={submit}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 32, height: 32, display: "inline-flex" }}>
            <BrandLogoMark />
          </span>
          <strong>BlinkVaani AI</strong>
        </div>
        {page === "Sign in" ? (
          <>
            <h1>Welcome back</h1>
            <h2 className="pub-hero-note" style={{ fontSize: 16, fontWeight: 500 }}>
              Sign in to access your personalized workspace.
            </h2>
          </>
        ) : (
          <h1>{t(page)}</h1>
        )}
        {page === "Register" && (
          <>
            <label>
              {t("Name")}
              <input
                required
                value={name}
                placeholder="Enter your full name"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              {t("Account type")}
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="user">{t("User")}</option>
                <option value="caregiver">{t("Caregiver")}</option>
              </select>
            </label>
          </>
        )}
        <label>
          {t("Email")}
          <input
            required
            type="email"
            autoComplete="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {["Sign in", "Register", "Reset password"].includes(page) && (
          <div>
            <label htmlFor="auth-password">{t("Password")}</label>
            <div className="password-row">
              <input
                id="auth-password"
                type={showPw ? "text" : "password"}
                required
                minLength={page === "Sign in" ? 1 : 10}
                placeholder={
                  page === "Sign in"
                    ? "Enter your password"
                    : "Minimum 10 characters"
                }
                autoComplete={
                  page === "Sign in" ? "current-password" : "new-password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                aria-pressed={showPw}
                aria-label={showPw ? "Hide password" : "Show password"}
                onClick={() => setShowPw((v) => !v)}
              >
                {showPw ? "Hide" : "Show"}
              </button>
            </div>
          </div>
        )}
        {page === "Register" && (
          <label>
            <input
              type="checkbox"
              checked={assisted}
              onChange={(e) => setAssisted(e.target.checked)}
            />{" "}
            {t("A caregiver is helping me set up this account")}
          </label>
        )}
        {page === "Sign in" && (
          <>
            <label>
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />{" "}
              {t("Remember me on this device for 30 days")}
            </label>
            <label>
              <input
                type="checkbox"
                checked={otp}
                onChange={(e) => setOtp(e.target.checked)}
              />{" "}
              {t("Use administrator authenticator")}
            </label>
            {otp && (
              <label>
                {t("Authenticator code")}
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </label>
            )}
          </>
        )}
        {["Verify email", "Reset password"].includes(page) && (
          <label>
            {t("Email code")}
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
        )}
        <button className="primary" disabled={busy}>
          {t(page)}
        </button>
        {feedback && <p role="alert">{t(feedback)}</p>}
        {page === "Sign in" && <GoogleLogin />}
        <div className="buttons">
          {["Sign in", "Register", "Forgot password", "Verify email"]
            .filter((n) => n !== page)
            .map((n) => (
              <a
                href={
                  n === "Sign in"
                    ? "/login"
                    : "/" + n.toLowerCase().replaceAll(" ", "-")
                }
                key={n}
                onClick={(e) => {
                  e.preventDefault();
                  go(n);
                }}
              >
                {n === "Register" ? "Create account" : t(n)}
              </a>
            ))}
        </div>
        {page === "Verify email" && (
          <button
            type="button"
            onClick={() =>
              api("auth/resend", { email })
                .then((d) => setFeedback(d.notice))
                .catch((e) => setFeedback(e.message))
            }
          >
            {t("Resend code")}
          </button>
        )}
        <div className="buttons">
          <a
            className="btn"
            href="/guest"
            onClick={(e) => {
              e.preventDefault();
              go("Live demo", true);
            }}
          >
            {t("Continue as guest")}
          </a>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              go("Home");
            }}
          >
            Back to homepage
          </a>
        </div>
      </form>
    </div>
  );
}

function PortalPage({
  page,
  prefs,
  portal: p,
  morse,
  notice,
  refresh,
  savePrefs,
  enabledLanguages,
  onInfoRefresh,
}: StudioProps & {
  page: string;
  enabledLanguages: string[];
  onInfoRefresh: () => Promise<void>;
}) {
  const language = React.useContext(UILanguage);
  const t = (s: string) => localCopy(s, language);
  const [eraseAccount, setEraseAccount] = useState(false);
  const [value, setValue] = useState(""),
    [filter, setFilter] = useState(""),
    [settings, settingsSet] = useState<Prefs>({ ...prefs }),
    [name, setName] = useState(p?.me.name || "");
  const [guestPending, setGuestPending] = useState<{
    draft: string;
    hasPrefs: boolean;
  } | null>(() => {
    const draft = (sessionStorage.getItem("blink-guest-draft") || "").trim();
    let hasPrefs = false;
    try {
      const raw = JSON.parse(localStorage.getItem("blink-prefs") || "{}");
      hasPrefs = Boolean(
        raw && typeof raw === "object" && Object.keys(raw).length > 0,
      );
    } catch {}
    return draft || hasPrefs ? { draft, hasPrefs } : null;
  });

  async function transferGuestData() {
    if (!guestPending) return;
    try {
      if (guestPending.draft) {
        await api("action/save", { text: guestPending.draft });
      }
      if (guestPending.hasPrefs) {
        const raw = JSON.parse(localStorage.getItem("blink-prefs") || "{}");
        await api("action/preferences", { prefs: { ...raw, ...prefs } });
      }
      sessionStorage.removeItem("blink-guest-draft");
      localStorage.removeItem("blink-prefs");
      setGuestPending(null);
      await refresh();
      notice("Guest session transferred to your account.");
    } catch (e) {
      notice((e as Error).message);
    }
  }

  function discardGuestData() {
    sessionStorage.removeItem("blink-guest-draft");
    localStorage.removeItem("blink-prefs");
    setGuestPending(null);
    notice("Temporary guest data discarded.");
  }

  async function downloadPersonalExport() {
    try {
      const r = await fetch("/api/account/export");
      if (!r.ok) throw Error("Could not export account data.");
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = "blinkvaani-personal-data.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notice("Personal data exported.");
    } catch (e) {
      notice((e as Error).message);
    }
  }

  async function run(action: string, data: unknown) {
    try {
      await api("action/" + action, data);
      await refresh();
      notice("Saved.");
      setValue("");
    } catch (e) {
      notice((e as Error).message);
    }
  }

  const links = p?.links || [],
    delivery = p?.deliveries || [],
    history = p?.messages || [],
    attempts = p?.practice || [];
  const heading = <Heading title={page} />,
    result = (content: React.ReactNode) => (
      <>
        {heading}
        {content}
      </>
    ),
    empty = (s: string) => <p className="muted">{s}</p>;
  const stat = (title: string, n: string | number) => (
    <div className="card metric" key={title}>
      <small>{title}</small>
      <strong>{n}</strong>
    </div>
  );
  const totalTime = attempts.reduce((a, r) => a + r.seconds, 0),
    correct = attempts.filter(
      (r) => r.target === r.answer.trim().toUpperCase(),
    ).length;

  if (page === "Admin dashboard" && p?.me.role === "admin") {
    return result(<AdminDashboard />);
  }
  if (["Dashboard", "Caregiver dashboard", "Analytics"].includes(page)) {
    const care = p?.me.role === "caregiver";
    return result(
      <>
        {!care && guestPending && page === "Dashboard" && (
          <section className="banner" role="region" aria-label="Guest data transfer">
            <p>
              Temporary data from your recent Guest session is still in this
              browser. Would you like to save it to your account?
            </p>
            <div className="buttons">
              <button type="button" className="primary" onClick={transferGuestData}>
                Transfer guest session to my account
              </button>
              <button type="button" onClick={discardGuestData}>
                Discard guest data
              </button>
            </div>
          </section>
        )}
        {!care && (
          <section className="hero">
            <h2>Welcome, {p?.me.name}</h2>
            <p>
              {prefs.calibration
                ? "Personal calibration saved"
                : "Calibration uses default thresholds"}{" "}
              · {prefs.model && p?.model ? p.model : "Calibrated timing rules"}
            </p>
            <a className="primary btn" href="#Live communication">
              Start communication
            </a>
          </section>
        )}
        <div className="grid">
          {care
            ? [
                stat(
                  "Connected users",
                  links.filter((l) => l.accepted).length,
                ),
                stat(
                  "Shared messages",
                  delivery.filter((d) => d.kind === "share").length,
                ),
                stat(
                  "Acknowledged requests",
                  delivery.filter((d) => d.kind === "help" && d.ack).length,
                ),
                stat(
                  "Pending requests",
                  delivery.filter((d) => d.kind === "help" && !d.ack).length,
                ),
              ]
            : [
                stat("Communication sessions", p?.totals?.sessions || 0),
                stat(
                  "Connected caregivers",
                  links.filter((l) => l.accepted).length,
                ),
                stat("Saved messages", history.length),
                stat("Practice attempts", attempts.length),
                stat(
                  "Exact phrase matches",
                  attempts.length
                    ? correct + " / " + attempts.length
                    : "Not yet measured",
                ),
              ]}
        </div>
        {p && !care && (
          <>
            <WeeklyActivity portal={p} />
            <section className="card">
              <h2>Recent messages</h2>
              {history.length
                ? history.slice(0, 3).map((m) => <p key={m.id}>{m.body}</p>)
                : empty("No saved messages yet.")}
              <h3>Latest practice</h3>
              {attempts.length
                ? attempts.slice(0, 3).map((r) => (
                    <p key={r.id}>
                      {r.target} · {r.seconds.toFixed(1)} s ·{" "}
                      {r.target === r.answer ? "Matched" : "Retry"}
                    </p>
                  ))
                : empty("Not yet measured")}
            </section>
          </>
        )}
        {care && (
          <section className="card">
            <h2>Recent shared activity</h2>
            {delivery.length
              ? delivery.slice(0, 5).map((d) => (
                  <p key={d.id}>
                    {d.name} · {d.body} · {when(d.at)}
                  </p>
                ))
              : empty("No shared activity yet.")}
          </section>
        )}
        <section className="card">
          <h2>
            {page === "Analytics" ? "Practice performance" : "Quick access"}
          </h2>
          {page === "Analytics" ? (
            <p>
              Total timed practice {(totalTime / 60).toFixed(1)} minutes.
              Correctly completed characters per minute{" "}
              {totalTime
                ? (
                    (attempts
                      .filter((r) => r.target === r.answer.trim().toUpperCase())
                      .reduce((a, r) => a + r.target.length, 0) *
                      60) /
                    totalTime
                  ).toFixed(1)
                : "—"}
              .
            </p>
          ) : (
            <div className="buttons">
              {(care ? caregiverNav : userNav)
                .slice(1, 6)
                .map((n) => (
                  <a className="btn" key={n} href={"#" + n}>
                    {t(n)}
                  </a>
                ))}
            </div>
          )}
        </section>
      </>,
    );
  }
  if (["Settings", "Caregiver settings", "Onboarding"].includes(page))
    return result(
      <>
        <section className="card form">
          {page === "Caregiver settings" && (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={!!settings.emailAlerts}
                  onChange={(e) =>
                    settingsSet({ ...settings, emailAlerts: e.target.checked })
                  }
                />{" "}
                Email me when assistance is requested (requires configured mail)
              </label>
              <label>
                {t("Display name")}
                <input value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <button onClick={() => run("profile", { text: name })}>
                {t("Save display name")}
              </button>
            </>
          )}
          <label>
            {t("Interface language")}
            <select
              value={settings.uiLanguage || language}
              onChange={(e) =>
                settingsSet({ ...settings, uiLanguage: e.target.value })
              }
            >
              {(
                [
                  ["en-US", "English"],
                  ["hi-IN", "हिन्दी"],
                  ["mr-IN", "मराठी"],
                ] as const
              )
                .filter(
                  ([code]) =>
                    enabledLanguages.includes(code) ||
                    code === (settings.uiLanguage || language),
                )
                .map(([code, labelText]) => (
                  <option key={code} value={code}>
                    {labelText}
                  </option>
                ))}
            </select>
          </label>
          <SpeechSettings settings={settings} onChange={settingsSet} />
          {p?.me.role === "user" && (
            <label>
              {t("Private history retention")}
              <select
                value={settings.historyRetention || 0}
                onChange={(e) =>
                  settingsSet({
                    ...settings,
                    historyRetention: Number(e.target.value),
                  })
                }
              >
                <option value={0}>{t("Keep until I delete")}</option>
                {[7, 30, 90].map((n) => (
                  <option value={n} key={n}>
                    {n} {t("days")}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            {t("Speech and quick phrase language")}
            <select
              value={settings.language || "en-US"}
              onChange={(e) =>
                settingsSet({ ...settings, language: e.target.value })
              }
            >
              {Object.entries({
                "en-US": "English",
                "hi-IN": "हिन्दी · Hindi",
                "mr-IN": "मराठी · Marathi",
              }).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Camera index")}
            <input
              type="number"
              min="0"
              max="8"
              value={settings.index || 0}
              onChange={(e) =>
                settingsSet({ ...settings, index: Number(e.target.value) })
              }
            />
          </label>
          <label>
            {t("Scanning interval (seconds)")}
            <input
              type="number"
              min=".5"
              max="8"
              step=".1"
              value={settings.scan || 1.5}
              onChange={(e) =>
                settingsSet({ ...settings, scan: Number(e.target.value) })
              }
            />
          </label>
          {p && p.me.role !== "admin" && <GoogleLogin link />}
          {(
            ["contrast", "large", "model", "dark", "reduceMotion"] as const
          ).map((k, i) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={!!settings[k]}
                onChange={(e) =>
                  settingsSet({ ...settings, [k]: e.target.checked })
                }
              />
              {t(
                [
                  "High contrast",
                  "Large text",
                  "Use trained classifier when installed",
                  "Dark mode",
                  "Reduce motion",
                ][i],
              )}
            </label>
          ))}
          <button
            className="primary"
            onClick={async () => {
              if (
                (settings.scan !== undefined &&
                  (settings.scan < 0.5 || settings.scan > 8)) ||
                (settings.index !== undefined &&
                  (!Number.isInteger(settings.index) ||
                    settings.index < 0 ||
                    settings.index > 8))
              ) {
                notice("Check the camera and scan ranges.");
                return;
              }
              if (
                settings.historyRetention &&
                settings.historyRetention !== prefs.historyRetention &&
                !window.confirm(
                  "Saving this setting permanently deletes private messages older than " +
                    settings.historyRetention +
                    " days when your workspace opens. Continue?",
                )
              )
                return;
              const saved = await savePrefs({
                ...settings,
                language: settings.language || "en-US",
              });
              if (saved && page === "Onboarding") go("Dashboard");
            }}
          >
            {label("Save preferences", language)}
          </button>
          {p && (
            <>
              <hr />
              <div className="buttons">
                <button
                  onClick={async () => {
                    await run("logout-all", {});
                    go("Home");
                  }}
                >
                  {t("Sign out all devices")}
                </button>
                {p.me.role !== "admin" && (
                  <button type="button" onClick={downloadPersonalExport}>
                    Export my account data (JSON)
                  </button>
                )}
              </div>
              {p.me.role !== "admin" && (
                <>
                  <button onClick={() => setEraseAccount(!eraseAccount)}>
                    {t("Delete my account…")}
                  </button>
                  {eraseAccount && (
                    <>
                      <label>
                        {t("Confirm permanent deletion by typing your email")}
                        <input
                          value={value}
                          onChange={(e) => setValue(e.target.value)}
                        />
                      </label>
                      <button
                        disabled={value !== p.me.email}
                        onClick={async () => {
                          await run("delete-account", { value });
                          go("Home");
                        }}
                      >
                        {t("Permanently delete my data")}
                      </button>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </section>
        {p && p.me.role !== "admin" && page !== "Onboarding" && (
          <DeletionConsent />
        )}
      </>,
    );
  if (page === "Morse guide")
    return result(
      <div className="alphabet">
        {Object.entries(morse)
          .sort()
          .map(([c, s]) => (
            <div className="card" key={c}>
              <b>{c}</b>
              <code>{s.replaceAll(".", "•").replaceAll("-", "━")}</code>
            </div>
          ))}
      </div>,
    );
  if (page === "Quick messages")
    return result(
      <QuickMessages prefs={prefs} savePrefs={savePrefs} notice={notice} />,
    );
  if (page === "Word assistant")
    return result(<WordAssistant portal={p} prefs={prefs} />);
  if (page === "History")
    return result(
      <HistoryPanel
        portal={p}
        prefs={prefs}
        morse={morse}
        savePrefs={savePrefs}
        notice={notice}
        refresh={refresh}
      />,
    );
  if (["My caregivers", "Connected users"].includes(page))
    return result(
      <section className="card">
        {page === "My caregivers" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run("invite", { value });
            }}
          >
            <label>
              Caregiver email
              <input
                required
                type="email"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </label>
            <button>Invite caregiver</button>
          </form>
        )}
        {!links.length && empty("No connections yet.")}
        {links.map((l) => (
          <div className="item" key={l.id}>
            <div>
              <b>{l.name}</b>
              <small>
                {l.email} · {l.accepted ? "Connected" : "Pending"}
              </small>
            </div>
            <div>
              {page === "My caregivers" &&
                (["allow_messages", "allow_help"] as const).map((k) => (
                  <label key={k}>
                    <input
                      type="checkbox"
                      checked={!!l[k]}
                      onChange={(e) =>
                        run("permission", {
                          target: l.id,
                          value: k,
                          text: e.target.checked ? "on" : "off",
                        })
                      }
                    />
                    {k === "allow_help"
                      ? "Allow assistance requests"
                      : "Allow message sharing"}
                  </label>
                ))}
              {!l.accepted && page === "Connected users" && (
                <button onClick={() => run("accept", { target: l.id })}>
                  Accept
                </button>
              )}{" "}
              <button onClick={() => run("remove-link", { target: l.id })}>
                Remove
              </button>
            </div>
          </div>
        ))}
      </section>,
    );
  if (
    [
      "Inbox",
      "Assistance requests",
      "Shared activity",
      "Notifications",
    ].includes(page)
  ) {
    const items = delivery
      .filter((d) =>
        (d.name + " " + d.body).toLowerCase().includes(filter.toLowerCase()),
      )
      .filter((d) =>
        page === "Inbox"
          ? d.kind === "share"
          : page === "Assistance requests"
            ? d.kind === "help"
            : true,
      );
    return result(
      <section className="card">
        <label>
          Search shared activity
          <input value={filter} onChange={(e) => setFilter(e.target.value)} />
        </label>
        {page === "Shared activity" && (
          <button onClick={() => window.print()}>
            Print authorized activity / PDF
          </button>
        )}
        {!items.length && empty("No shared activity yet.")}
        {items.map((d) => (
          <div className="item" key={d.id}>
            <div>
              <b>{d.body}</b>
              <small>
                {d.name} · {when(d.at)} ·{" "}
                {d.kind === "help"
                  ? d.ack
                    ? "Acknowledged"
                    : "Pending"
                  : "Shared"}
                {d.acknowledged_at ? " · " + when(d.acknowledged_at) : ""}
              </small>
            </div>
            {d.kind === "help" && !d.ack && p?.me.role === "caregiver" && (
              <button onClick={() => run("ack", { target: d.id })}>
                Acknowledge
              </button>
            )}
          </div>
        ))}
      </section>,
    );
  }
  if (page === "Profile")
    return result(
      <section className="card form">
        <label>
          {t("Display name")}
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <p>{p?.me.email}</p>
        <div className="buttons">
          <button onClick={() => run("profile", { text: name })}>
            Save profile
          </button>
          {p && p.me.role !== "admin" && (
            <button type="button" onClick={downloadPersonalExport}>
              Export my account data (JSON)
            </button>
          )}
        </div>
      </section>,
    );
  if (
    [
      "User management",
      "Caregiver management",
      "Connection management",
      "Roles & permissions",
      "Security & audit logs",
    ].includes(page) &&
    p?.me.role === "admin"
  ) {
    return result(<AdminAccounts page={page} refresh={refresh} />);
  }
  if (
    ["Model management", "Dataset management", "Model training"].includes(
      page,
    ) &&
    p?.me.role === "admin"
  ) {
    return result(<AdminML page={page} />);
  }
  if (page === "Field trial analytics" && p?.me.role === "admin") {
    return result(<FieldTrialAnalytics />);
  }
  if (page === "Communication analytics" && p?.me.role === "admin") {
    return result(<CommunicationAnalytics />);
  }
  if (page === "Reports" && p?.me.role === "admin") {
    return result(<AdminReports />);
  }
  if (page === "Feedback & support" && p?.me.role === "admin") {
    return result(<FeedbackSupport refresh={refresh} />);
  }
  if (page === "Backup & restore" && p?.me.role === "admin") {
    return result(<BackupRestore />);
  }
  if (page === "System settings" && p?.me.role === "admin") {
    return result(<AdminSystemSettings onInfoRefresh={onInfoRefresh} />);
  }
  if (page === "Logs and reports" && p?.me.role === "admin") {
    return result(
      <>
        <AdminAccounts page="Security & audit logs" refresh={refresh} />
        <FeedbackSupport refresh={refresh} />
      </>,
    );
  }
  return result(<Heading title="Page unavailable" />);
}

createRoot(document.getElementById("root")!).render(<App />);
