import React, { lazy, Suspense } from "react";
import { api, BackendStatus, go, PAGE_TO_PATH, Portal, Prefs, StudioProps } from "./shared";
import {
  adminGroups,
  adminNav,
  authNav,
  caregiverNav,
  guestNav,
  publicNav,
  userNav,
} from "./workspace-nav";
import { UILanguage } from "./ui-language";
import { localCopy, WorkspaceHeading } from "./localized";

type StudioComponent = React.ComponentType<StudioProps & { page: string }>;
let loadedStudio: StudioComponent | null = null;
let studioPromise: Promise<{ default: StudioComponent }> | null = null;
function preloadStudio() {
  if (!studioPromise) {
    studioPromise = import("./studio").then((m) => {
      loadedStudio = m.Studio;
      return { default: m.Studio };
    });
  }
  return studioPromise;
}

type PortalComponent = React.ComponentType<
  StudioProps & {
    page: string;
    enabledLanguages: string[];
    onInfoRefresh: () => Promise<void>;
  }
>;
let loadedPortal: PortalComponent | null = null;
let portalPromise: Promise<{ default: PortalComponent }> | null = null;
function preloadPortalPages() {
  if (!portalPromise) {
    portalPromise = import("./portal-pages").then((m) => {
      loadedPortal = m.PortalPage;
      return { default: m.PortalPage };
    });
  }
  return portalPromise;
}

const Studio = lazy(preloadStudio);
const PortalPage = lazy(preloadPortalPages);

export const STUDIO_PAGES = [
  "Live demo",
  "Calibration",
  "Practice",
  "Live communication",
  "Collect blink data",
  "Field trials",
  "Virtual keyboard",
];

export function preloadWorkspaceView(initialPage: string) {
  if (STUDIO_PAGES.includes(initialPage)) return preloadStudio();
  if (initialPage !== "Help") return preloadPortalPages();
  return Promise.resolve();
}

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

const NAV_ICONS: Record<string, string> = {
  Home: "⌂",
  "Live demo": "◉",
  Dashboard: "⌂",
  "Live communication": "◉",
  "Field trials": "◎",
  Calibration: "≋",
  "Word assistant": "▦",
  "Virtual keyboard": "▤",
  "Quick messages": "⊞",
  "Morse guide": "▷",
  Practice: "◷",
  History: "▥",
  Analytics: "♧",
  "My caregivers": "◇",
  Notifications: "⚑",
  Profile: "○",
  Settings: "⚙",
  Help: "?",
  "Caregiver dashboard": "⌂",
  "Connected users": "◇",
  Inbox: "▤",
  "Assistance requests": "▷",
  "Shared activity": "◷",
  "Caregiver settings": "⚙",
};

export type WorkspaceShellProps = StudioProps & {
  page: string;
  guestPath: boolean;
  ready: boolean;
  guestResetKey: number;
  dismissGuestBanner: boolean;
  setDismissGuestBanner: (v: boolean) => void;
  setPortal: (p: Portal | null) => void;
  clearGuestSession: () => void;
  loadInfo: () => Promise<unknown>;
  backendStatus: BackendStatus;
  maintenance: boolean;
  announcement: string;
  msg: string;
  enabledLanguages: string[];
  themeClasses: string;
};

export function WorkspaceShell(wsProps: WorkspaceShellProps) {
  const {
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
  } = wsProps;

  const language = React.useContext(UILanguage);
  const t = (s: string) => localCopy(s, language);
  const props: StudioProps = { prefs, portal, morse, notice, refresh, savePrefs };
  const role = portal?.me.role;
  const nav =
    role === "admin"
      ? adminNav
      : role === "caregiver"
        ? caregiverNav
        : role === "user"
          ? userNav
          : guestNav;
  const isResourceArticle = page.startsWith("Resource:");
  const isPublicIndexable = publicNav.includes(page) || isResourceArticle;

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
              {nav.map((n) => (
                <a
                  key={n}
                  href={
                    n === "Home"
                      ? "/"
                      : n === "Live demo" && guestPath
                        ? "/guest"
                        : "#" + n
                  }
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
                    {NAV_ICONS[n] || "•"}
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
                  role === "admin"
                    ? "Security & audit logs"
                    : "Notifications",
                )}
              </a>
            )}
            <details className="profile-menu">
              <summary>{portal?.me.name || t("Workspace")}</summary>
              <div
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("a, button")) {
                    const details = e.currentTarget.closest("details");
                    if (details) details.open = false;
                  }
                }}
              >
                <a
                  href={
                    role === "admin"
                      ? "#System settings"
                      : role === "caregiver"
                        ? "#Caregiver settings"
                        : "#Profile"
                  }
                >
                  {t(role === "user" ? "Profile" : "Settings")}
                </a>
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    go("Home");
                  }}
                >
                  Public site
                </a>
                <a href="#Help">{t("Help")}</a>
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
            <div
              className="guest-banner"
              role="region"
              aria-label="Guest mode notice"
            >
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
              <WorkspaceHeading title="Page unavailable" />
              <a href={"#" + nav[0]}>{t("Open your workspace")}</a>
            </>
          ) : STUDIO_PAGES.includes(page) ? (
            loadedStudio ? (
              React.createElement(loadedStudio, {
                key: page + ":" + guestResetKey,
                page,
                ...props,
              })
            ) : (
              <Suspense
                fallback={
                  <div role="status" className="skeleton">
                    {t("Opening workspace…")}
                  </div>
                }
              >
                <Studio
                  key={page + ":" + guestResetKey}
                  page={page}
                  {...props}
                />
              </Suspense>
            )
          ) : page === "Help" ? (
            <>
              <WorkspaceHeading title="Help" />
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
          ) : loadedPortal ? (
            React.createElement(loadedPortal, {
              key: page,
              page,
              enabledLanguages,
              onInfoRefresh: async () => {
                await loadInfo();
              },
              ...props,
            })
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
                onInfoRefresh={async () => {
                  await loadInfo();
                }}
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
  );
}
