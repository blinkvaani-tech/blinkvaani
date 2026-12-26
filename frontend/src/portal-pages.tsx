import React, { lazy, Suspense, useEffect, useState } from "react";
import { api, go, Prefs, StudioProps } from "./shared";
import { GoogleLogin } from "./google-login";
import { UILanguage, label } from "./ui-language";
import { localCopy, WorkspaceHeading } from "./localized";

const CaregiverDashboard = lazy(() =>
  import("./role-dashboards").then((m) => ({ default: m.CaregiverDashboard })),
);
const UserDashboard = lazy(() =>
  import("./role-dashboards").then((m) => ({ default: m.UserDashboard })),
);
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
  import("./admin-portal").then((m) => ({
    default: m.CommunicationAnalytics,
  })),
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
const QuickMessages = lazy(() =>
  import("./communication-tools").then((m) => ({ default: m.QuickMessages })),
);
const WordAssistant = lazy(() =>
  import("./communication-tools").then((m) => ({ default: m.WordAssistant })),
);
const SpeechSettings = lazy(() =>
  import("./communication-tools").then((m) => ({ default: m.SpeechSettings })),
);

function when(t: number) {
  return new Date(t * 1000).toLocaleString();
}

export function PortalPage({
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
  useEffect(() => {
    settingsSet({ ...prefs });
    setName(p?.me.name || "");
  }, [page]);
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

  async function run(action: string, data: unknown): Promise<boolean> {
    try {
      await api("action/" + action, data);
      await refresh();
      notice("Saved.");
      setValue("");
      return true;
    } catch (e) {
      notice((e as Error).message);
      return false;
    }
  }

  const links = p?.links || [],
    delivery = p?.deliveries || [];
  const heading = <WorkspaceHeading title={page} />,
    result = (content: React.ReactNode) => (
      <>
        {heading}
        <Suspense
          fallback={
            <div role="status" className="skeleton">
              {t("Opening workspace…")}
            </div>
          }
        >
          {content}
        </Suspense>
      </>
    ),
    empty = (s: string) => <p className="muted">{s}</p>;

  if (page === "Admin dashboard" && p?.me.role === "admin") {
    return result(<AdminDashboard />);
  }
  if (["Dashboard", "Caregiver dashboard", "Analytics"].includes(page)) {
    const care = p?.me.role === "caregiver";
    return result(
      care ? (
        <CaregiverDashboard
          portal={p}
          language={language}
          refresh={refresh}
          notice={notice}
        />
      ) : (
        <UserDashboard
          page={page}
          portal={p}
          prefs={prefs}
          language={language}
          guestPending={guestPending}
          transferGuestData={transferGuestData}
          discardGuestData={discardGuestData}
        />
      ),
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
          <label>
            <input
              type="checkbox"
              checked={settings.audioCues !== false}
              onChange={(e) =>
                settingsSet({ ...settings, audioCues: e.target.checked })
              }
            />
            {t("Blink audio cues (dot / dash / hold chimes)")}
          </label>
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
                    if (await run("logout-all", {})) go("Home");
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
                        disabled={
                          value.trim().toLowerCase() !==
                          p.me.email.toLowerCase()
                        }
                        onClick={async () => {
                          if (await run("delete-account", { value })) go("Home");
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
  return result(<WorkspaceHeading title="Page unavailable" />);
}
