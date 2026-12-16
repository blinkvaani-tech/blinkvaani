import React, { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  api,
  BackendStatus,
  currentPage,
  FALLBACK_MORSE,
  isGuestPath,
  PAGE_TO_PATH,
  Portal,
  Prefs,
  StudioProps,
  TeamAssetMap,
} from "./shared";
import {
  preloadPublicSubpage,
  PublicFooter,
  PublicNavbar,
  PublicPageView,
} from "./public-site";
import { UILanguage } from "./ui-language";
import { ensureTranslations, localCopy } from "./localized";
import { SeoHead } from "./seo-component";
import {
  analyticsConfigured,
  AnalyticsConfig,
  getAnalyticsConsent,
  initPublicAnalytics,
  setAnalyticsConsent,
  trackPublicEvent,
} from "./analytics";
import type { WorkspaceShellProps } from "./workspace-shell";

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

type AuthComponent = React.ComponentType<StudioProps & { page: string }>;
let loadedAuth: AuthComponent | null = null;
let authPromise: Promise<{ default: AuthComponent }> | null = null;
function preloadAuthPages() {
  if (!authPromise) {
    authPromise = import("./auth-pages").then((m) => {
      loadedAuth = m.Auth;
      return { default: m.Auth };
    });
  }
  return authPromise;
}

type WsShellComponent = React.ComponentType<WorkspaceShellProps>;
let loadedWsShell: WsShellComponent | null = null;
let wsShellPromise: Promise<{ default: WsShellComponent }> | null = null;
function preloadWorkspaceShell(page?: string) {
  if (!wsShellPromise) {
    wsShellPromise = import("./workspace-shell").then(async (m) => {
      if (page) await m.preloadWorkspaceView(page);
      loadedWsShell = m.WorkspaceShell;
      return { default: m.WorkspaceShell };
    });
  }
  return wsShellPromise;
}

const Auth = lazy(preloadAuthPages);
const WorkspaceShell = lazy(() => preloadWorkspaceShell());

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
      return d as { signed_in?: boolean };
    } catch (e) {
      const message = (e as Error).message || "";
      setBackendStatus(
        message.includes("503") || message.includes("starting up")
          ? "waking"
          : "offline",
      );
      return null;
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
    void (async () => {
      try {
        const infoData = await loadInfo();
        if (
          infoData &&
          (infoData.signed_in === true || infoData.signed_in === undefined)
        ) {
          await refresh();
        } else {
          setPortal(null);
        }
      } finally {
        setReady(true);
      }
    })();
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

  const role = portal?.me.role;
  const language =
    prefs.uiLanguage && enabledLanguages.includes(prefs.uiLanguage)
      ? prefs.uiLanguage
      : defaultLang;
  const [, setI18nRev] = useState(0);
  useEffect(() => {
    const p = ensureTranslations(language);
    if (p) void p.then(() => setI18nRev((v) => v + 1));
  }, [language]);
  const t = (s: string) => localCopy(s, language);

  const props = { prefs, portal, morse, notice, refresh, savePrefs };
  const isResourceArticle = page.startsWith("Resource:");
  const isPublicIndexable = publicNav.includes(page) || isResourceArticle;
  const isPublicLayout =
    (isPublicIndexable ||
      (authNav.includes(page) && page !== "Onboarding")) &&
    !(role && page === "Live demo");

  useEffect(() => {
    if (isPublicLayout) return;
    const wsHref = document
      .querySelector<HTMLMetaElement>('meta[name="blinkvaani-workspace-css"]')
      ?.getAttribute("content");
    if (wsHref) {
      if (
        !document.head.querySelector(`link[rel="stylesheet"][href="${wsHref}"]`)
      ) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = wsHref;
        document.head.appendChild(link);
      }
    } else if (
      !document.head.querySelector('link[rel="stylesheet"][href="/style.css"]')
    ) {
      for (const href of ["/style.css", "/workspace.css", "/public.css"]) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = href;
        document.head.appendChild(link);
      }
    }
  }, [isPublicLayout]);

  useEffect(() => {
    if (!isPublicIndexable || analyticsConsent !== "granted") return;
    initPublicAnalytics(analyticsCfg);
    trackPublicEvent(
      isResourceArticle ? "resource_article_view" : "public_page_view",
      PAGE_TO_PATH[page] ||
        (page.startsWith("Resource:")
          ? "/resources/" + page.slice("Resource:".length)
          : location.pathname),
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
                <div
                  className="guest-banner"
                  role="region"
                  aria-label="Optional privacy analytics"
                >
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
              loadedAuth ? (
                React.createElement(loadedAuth, { key: page, page, ...props })
              ) : (
                <Suspense
                  fallback={
                    <div className="auth-shell">
                      <div className="card">Loading…</div>
                    </div>
                  }
                >
                  <Auth key={page} page={page} {...props} />
                </Suspense>
              )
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

  const wsShellProps: WorkspaceShellProps = {
    page,
    guestPath,
    ready,
    guestResetKey,
    dismissGuestBanner,
    setDismissGuestBanner,
    portal,
    setPortal,
    prefs,
    morse,
    notice,
    refresh,
    savePrefs,
    clearGuestSession,
    loadInfo,
    backendStatus,
    maintenance,
    announcement,
    msg,
    enabledLanguages,
    themeClasses,
  };

  return (
    <UILanguage.Provider value={language}>
      <SeoHead
        pageKey={page}
        pathname={location.pathname}
        siteUrl={siteUrl}
        uiLanguage={language}
      />
      {loadedWsShell ? (
        React.createElement(loadedWsShell, wsShellProps)
      ) : (
        <Suspense
          fallback={
            <div role="status" className="skeleton">
              {t("Opening workspace…")}
            </div>
          }
        >
          <WorkspaceShell {...wsShellProps} />
        </Suspense>
      )}
    </UILanguage.Provider>
  );
}

function mountApp() {
  createRoot(document.getElementById("root")!).render(<App />);
}

const initialPage = currentPage();
if (
  initialPage.startsWith("Resource:") ||
  (publicNav.includes(initialPage) && initialPage !== "Home")
) {
  preloadPublicSubpage().then(mountApp, mountApp);
} else if (authNav.includes(initialPage) && initialPage !== "Onboarding") {
  preloadAuthPages().then(mountApp, mountApp);
} else if (initialPage !== "Home") {
  preloadWorkspaceShell(initialPage).then(mountApp, mountApp);
} else {
  mountApp();
}
