import React, { FormEvent, useEffect, useState } from "react";
import { Pending, useResource } from "./admin-accounts";
import { api } from "./shared";
import { ServiceHealth } from "./workspace";

type Period = "day" | "week" | "month";
type Topic = "communication" | "research" | "models" | "system";
type ActivityPoint = {
  label: string;
  users: number;
  caregivers: number;
  sessions: number;
  messages: number;
  requests: number;
};
type OverviewData = {
  users: number;
  caregivers: number;
  active: number;
  sessions: number;
  models: number;
  activity: { series: ActivityPoint[]; undated_registrations: number };
  recent: Array<{ event: string; at: number }>;
};
type ReportSection = {
  title: string;
  columns: string[];
  rows: Array<Array<string | number | null>>;
};
type ReportData = {
  title: string;
  generated_at: string;
  sections: ReportSection[];
  notes: string[];
};
type FeedbackItem = { id: number; body: string; at: number; resolved: number };
type FeedbackPage = { items: FeedbackItem[]; more: boolean };
type BackupItem = { filename: string; size: number; at: number };
type BackupData = { backend: string; backups: BackupItem[]; pending: string | null };
type LangCode = "en-US" | "hi-IN" | "mr-IN";
type SystemSettingsData = {
  default_language: LangCode;
  languages: LangCode[];
  maintenance: boolean;
  mail_mode: "automatic" | "resend" | "smtp" | "local";
  caregiver_mail: boolean;
  audit_days: 0 | 30 | 90 | 365;
  announcement: string;
  smtp_ready: boolean;
  resend_ready?: boolean;
  smtp_relay_ready?: boolean;
  smtp_host: string;
  smtp_sender: string;
  local_mail_available: boolean;
};

const LANGUAGE_LABELS: Record<LangCode, string> = {
  "en-US": "English",
  "hi-IN": "हिन्दी · Hindi",
  "mr-IN": "मराठी · Marathi",
};

const PERIOD_LABELS: Record<Period, string> = {
  day: "Last 24 hours",
  week: "Last 7 days",
  month: "Last 30 days",
};

const TOPIC_LABELS: Record<Topic, string> = {
  communication: "Communication analytics",
  research: "Field trial analytics",
  models: "Model performance",
  system: "System performance",
};

function when(t: number) {
  return new Date(t * 1000).toLocaleString();
}

function cellText(v: string | number | null | undefined) {
  return v === null || v === undefined ? "Not yet measured" : String(v);
}

async function downloadReport(route: string, filename: string) {
  const response = await fetch(route);
  if (!response.ok) {
    throw Error("Export failed (" + response.status + ").");
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ReportSections({ report }: { report: ReportData }) {
  return (
    <>
      {report.sections.map((section) => (
        <section className="card" key={section.title}>
          <h2>{section.title}</h2>
          {!section.rows.length ? (
            <p className="muted">No records available for this section yet.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead>
                  <tr>
                    {section.columns.map((col) => (
                      <th key={col} scope="col">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {section.rows.map((row, idx) => (
                    <tr key={idx}>
                      {row.map((val, cIdx) =>
                        cIdx === 0 ? (
                          <th key={cIdx} scope="row">
                            {cellText(val)}
                          </th>
                        ) : (
                          <td key={cIdx}>{cellText(val)}</td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
      {report.notes.length > 0 && (
        <section className="card">
          {report.notes.map((note) => (
            <p className="muted" key={note}>
              {note}
            </p>
          ))}
        </section>
      )}
    </>
  );
}

function ReportExportBar({
  topic,
  period,
  onError,
}: {
  topic: Topic;
  period: Period;
  onError: (msg: string) => void;
}) {
  const base =
    "/api/admin/analytics/report?topic=" +
    encodeURIComponent(topic) +
    "&period=" +
    encodeURIComponent(period);
  return (
    <div className="buttons">
      <button
        type="button"
        onClick={() =>
          downloadReport(base + "&format=csv", `blinkvaani-${topic}.csv`).catch((e) =>
            onError((e as Error).message),
          )
        }
      >
        Export CSV
      </button>
      <button
        type="button"
        onClick={() =>
          downloadReport(base + "&format=xlsx", `blinkvaani-${topic}.xlsx`).catch((e) =>
            onError((e as Error).message),
          )
        }
      >
        Export Excel
      </button>
      <a
        className="btn"
        href={base + "&format=print"}
        target="_blank"
        rel="noopener noreferrer"
      >
        Print / Save PDF
      </a>
    </div>
  );
}

export function AdminDashboard() {
  const [period, setPeriod] = useState<Period>("week");
  const { data, error } = useResource<OverviewData>(
    "admin/analytics/overview?period=" + period,
    0,
  );
  const health = useResource<{ api: string; database: string }>("health", 0);
  const systemStatus = health.data
    ? "Online"
    : health.error
      ? "Unavailable"
      : "Checking…";
  const series = data?.activity.series || [];
  const maxActivity = Math.max(
    1,
    ...series.map((p) => p.users + p.caregivers + p.sessions),
  );
  return (
    <>
      {!data ? (
        <section className="card">
          <Pending error={error} />
        </section>
      ) : (
        <>
          <div className="grid">
            {[
              ["Total users", data.users],
              ["Total caregivers", data.caregivers],
              ["Active accounts", data.active],
              ["Communication sessions", data.sessions],
              ["ML models", data.models],
              ["System status", systemStatus],
            ].map(([title, value]) => (
              <div className="card metric" key={String(title)}>
                <small>{title}</small>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <section className="card">
            <div className="row">
              <h2>User registration &amp; session activity</h2>
              <label>
                Period
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as Period)}
                >
                  {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
                    <option key={p} value={p}>
                      {PERIOD_LABELS[p]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="weekchart" role="group" aria-label="Activity summary">
              {series.slice(-12).map((point) => {
                const count = point.users + point.caregivers + point.sessions;
                return (
                  <div key={point.label}>
                    <b>{count}</b>
                    <span
                      style={{ height: Math.max(2, (75 * count) / maxActivity) }}
                    />
                    <small>{point.label}</small>
                  </div>
                );
              })}
            </div>
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">UTC interval</th>
                    <th scope="col">Users</th>
                    <th scope="col">Caregivers</th>
                    <th scope="col">Sessions</th>
                    <th scope="col">Saved messages</th>
                    <th scope="col">Help requests</th>
                  </tr>
                </thead>
                <tbody>
                  {series.slice(-7).map((point) => (
                    <tr key={point.label}>
                      <th scope="row">{point.label}</th>
                      <td>{point.users}</td>
                      <td>{point.caregivers}</td>
                      <td>{point.sessions}</td>
                      <td>{point.messages}</td>
                      <td>{point.requests}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.activity.undated_registrations > 0 && (
              <p className="muted">
                {data.activity.undated_registrations} existing accounts were created before registration dates were recorded.
              </p>
            )}
          </section>
          <section className="card">
            <h2>Recent system activity</h2>
            {!data.recent.length ? (
              <p className="muted">No system activity logged yet.</p>
            ) : (
              data.recent.map((item, idx) => (
                <div className="item" key={idx}>
                  <span>{item.event}</span>
                  <small>{when(item.at)}</small>
                </div>
              ))
            )}
          </section>
        </>
      )}
      <ServiceHealth />
      <section className="card">
        <h2>Quick access</h2>
        <div className="buttons">
          <a className="btn" href="#User management">
            User management
          </a>
          <a className="btn" href="#Caregiver management">
            Caregiver management
          </a>
          <a className="btn" href="#Model management">
            Model management
          </a>
          <a className="btn" href="#Reports">
            Reports
          </a>
          <a className="btn" href="#System settings">
            System settings
          </a>
        </div>
      </section>
    </>
  );
}

export function CommunicationAnalytics() {
  const [period, setPeriod] = useState<Period>("week");
  const [errorMsg, setErrorMsg] = useState("");
  const { data, error } = useResource<ReportData>(
    "admin/analytics/report?topic=communication&period=" + period + "&format=json",
    0,
  );
  return (
    <>
      <section className="card">
        <div className="row">
          <label>
            Reporting interval
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as Period)}
            >
              {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
                <option key={p} value={p}>
                  {PERIOD_LABELS[p]}
                </option>
              ))}
            </select>
          </label>
          <ReportExportBar
            topic="communication"
            period={period}
            onError={setErrorMsg}
          />
        </div>
        {errorMsg && <p role="alert">{errorMsg}</p>}
      </section>
      {!data ? (
        <section className="card">
          <Pending error={error} />
        </section>
      ) : (
        <ReportSections report={data} />
      )}
    </>
  );
}

export function FieldTrialAnalytics() {
  const [errorMsg, setErrorMsg] = useState("");
  const { data, error } = useResource<ReportData>(
    "admin/analytics/report?topic=research&format=json",
    0,
  );
  return (
    <>
      <section className="card">
        <h2>Aggregate research measurements</h2>
        <p className="muted">
          Includes only anonymized numerical results whose owners explicitly opted into aggregate reporting.
        </p>
        <div className="buttons">
          <ReportExportBar topic="research" period="week" onError={setErrorMsg} />
          <a className="btn" href="#Field trials">
            Open field trial runner
          </a>
          <a className="btn" href="#Collect blink data">
            Open research collector
          </a>
        </div>
        {errorMsg && <p role="alert">{errorMsg}</p>}
      </section>
      {!data ? (
        <section className="card">
          <Pending error={error} />
        </section>
      ) : (
        <ReportSections report={data} />
      )}
    </>
  );
}

export function AdminReports() {
  const [topic, setTopic] = useState<Topic>("communication");
  const [period, setPeriod] = useState<Period>("week");
  const [errorMsg, setErrorMsg] = useState("");
  const { data, error } = useResource<ReportData>(
    "admin/analytics/report?topic=" + topic + "&period=" + period + "&format=json",
    0,
  );
  return (
    <>
      <section className="card form">
        <h2>Generate system &amp; research reports</h2>
        <label>
          Report topic
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value as Topic)}
          >
            {(Object.keys(TOPIC_LABELS) as Topic[]).map((k) => (
              <option key={k} value={k}>
                {TOPIC_LABELS[k]}
              </option>
            ))}
          </select>
        </label>
        {topic === "communication" && (
          <label>
            Interval
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as Period)}
            >
              {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
                <option key={p} value={p}>
                  {PERIOD_LABELS[p]}
                </option>
              ))}
            </select>
          </label>
        )}
        <ReportExportBar topic={topic} period={period} onError={setErrorMsg} />
        <hr />
        <h3>Security audit workbook</h3>
        <div className="buttons">
          <button
            type="button"
            onClick={() =>
              downloadReport("/api/reports/audit.xlsx", "blinkvaani-audit.xlsx").catch(
                (e) => setErrorMsg((e as Error).message),
              )
            }
          >
            Export full audit Excel
          </button>
          <a className="btn" href="#Security & audit logs">
            Open security log
          </a>
        </div>
        {errorMsg && <p role="alert">{errorMsg}</p>}
      </section>
      {!data ? (
        <section className="card">
          <Pending error={error} />
        </section>
      ) : (
        <ReportSections report={data} />
      )}
    </>
  );
}

export function FeedbackSupport({ refresh }: { refresh?: () => Promise<void> }) {
  const [status, setStatus] = useState<"open" | "resolved" | "all">("open");
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const { data, error } = useResource<FeedbackPage>(
    "admin/analytics/feedback?status=" + status + "&offset=" + offset,
    revision,
  );
  async function resolve(id: number) {
    if (busy) return;
    setBusy(true);
    try {
      await api("action/resolve-feedback", { target: id });
      setMessage("Feedback marked resolved.");
      setRevision((n) => n + 1);
      await refresh?.();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="card">
      <div className="row">
        <h2>Contact feedback &amp; support</h2>
        <label>
          Status
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as "open" | "resolved" | "all");
              setOffset(0);
            }}
          >
            <option value="open">Open</option>
            <option value="resolved">Resolved</option>
            <option value="all">All</option>
          </select>
        </label>
      </div>
      {message && <p role="status">{message}</p>}
      {!data ? (
        <Pending error={error} />
      ) : !data.items.length ? (
        <p className="muted">No matching feedback items.</p>
      ) : (
        <>
          {data.items.map((item) => (
            <div className="item" key={item.id}>
              <div>
                <b>{item.body}</b>
                <small>
                  {when(item.at)} · {item.resolved ? "Resolved" : "Open"}
                </small>
              </div>
              {!item.resolved && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => resolve(item.id)}
                >
                  Mark resolved
                </button>
              )}
            </div>
          ))}
          <div className="buttons">
            <button
              type="button"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - 25))}
            >
              Previous
            </button>
            <button
              type="button"
              disabled={!data.more}
              onClick={() => setOffset(offset + 25)}
            >
              Next
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export function BackupRestore() {
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const { data, error } = useResource<BackupData>(
    "admin/system/backups",
    revision,
  );
  const effectiveChoice = selected || data?.backups[0]?.filename || "";

  async function createBackup() {
    if (busy) return;
    setBusy(true);
    try {
      const r = await api("admin/backup", {});
      setMessage("Created backup " + r.filename);
      setRevision((n) => n + 1);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function scheduleRestore(e: FormEvent) {
    e.preventDefault();
    if (busy || !effectiveChoice) return;
    setBusy(true);
    try {
      await api("admin/system/restore", {
        filename: effectiveChoice,
        confirmation,
        password,
      });
      setConfirmation("");
      setPassword("");
      setMessage(
        "Restore scheduled for " +
          effectiveChoice +
          ". Restart the BlinkVaani service to apply it.",
      );
      setRevision((n) => n + 1);
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function cancelRestore() {
    if (busy) return;
    setBusy(true);
    try {
      await api("admin/system/restore/cancel", {});
      setMessage("Scheduled database restore cancelled.");
      setRevision((n) => n + 1);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="card form">
        <h2>Database snapshots</h2>
        <p className="muted">
          Create a local snapshot under runtime/backups. Scheduled restores are verified and applied before any browser requests on next service start.
        </p>
        {!data ? (
          <Pending error={error} />
        ) : (
          <>
            <p>Active storage backend: {data.backend}</p>
            <button
              type="button"
              className="primary"
              disabled={busy || data.backend !== "SQLite"}
              onClick={createBackup}
            >
              Back up database
            </button>
            {data.pending && (
              <div className="banner">
                <p>
                  Pending restore on next restart: <b>{data.pending}</b>
                </p>
                <button type="button" disabled={busy} onClick={cancelRestore}>
                  Cancel scheduled restore
                </button>
              </div>
            )}
          </>
        )}
        {message && <p role="status">{message}</p>}
      </section>
      {data && data.backend === "SQLite" && (
        <section className="card form">
          <h2>Restore from snapshot</h2>
          {!data.backups.length ? (
            <p className="muted">No local snapshots saved yet.</p>
          ) : (
            <form onSubmit={scheduleRestore}>
              <label>
                Snapshot file
                <select
                  value={effectiveChoice}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {data.backups.map((b) => (
                    <option key={b.filename} value={b.filename}>
                      {b.filename} · {(b.size / 1024).toFixed(1)} KB · {when(b.at)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Type RESTORE to confirm
                <input
                  required
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                  placeholder="RESTORE"
                />
              </label>
              <label>
                Administrator password
                <input
                  required
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <button type="submit" disabled={busy || Boolean(data.pending)}>
                Schedule database restore
              </button>
            </form>
          )}
        </section>
      )}
    </>
  );
}

export function AdminSystemSettings({
  onInfoRefresh,
}: {
  onInfoRefresh: () => Promise<void>;
}) {
  const [revision, setRevision] = useState(0);
  const [form, setForm] = useState<SystemSettingsData | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const { data, error } = useResource<SystemSettingsData>(
    "admin/system/settings",
    revision,
  );

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  if (!form) {
    return (
      <section className="card">
        <Pending error={error} />
      </section>
    );
  }

  function toggleLanguage(code: LangCode, enabled: boolean) {
    setForm((prev) => {
      if (!prev) return prev;
      const next = enabled
        ? Array.from(new Set([...prev.languages, code]))
        : prev.languages.filter((l) => l !== code);
      return { ...prev, languages: next.length ? next : [prev.default_language] };
    });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form || busy) return;
    if (
      form.audit_days > 0 &&
      !window.confirm(
        "Saving audit retention will remove audit log entries older than " +
          form.audit_days +
          " days. Continue?",
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await api("admin/system/settings", {
        default_language: form.default_language,
        languages: form.languages,
        maintenance: form.maintenance,
        mail_mode: form.mail_mode,
        caregiver_mail: form.caregiver_mail,
        audit_days: form.audit_days,
        announcement: form.announcement,
      });
      await onInfoRefresh();
      setMessage("System configuration saved.");
      setRevision((n) => n + 1);
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form" onSubmit={save}>
      <h2>Application &amp; language settings</h2>
      <label>
        Default interface language
        <select
          value={form.default_language}
          onChange={(e) => {
            const lang = e.target.value as LangCode;
            setForm({
              ...form,
              default_language: lang,
              languages: Array.from(new Set([...form.languages, lang])),
            });
          }}
        >
          {(Object.keys(LANGUAGE_LABELS) as LangCode[]).map((code) => (
            <option key={code} value={code}>
              {LANGUAGE_LABELS[code]}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>Supported languages</legend>
        {(Object.keys(LANGUAGE_LABELS) as LangCode[]).map((code) => (
          <label key={code}>
            <input
              type="checkbox"
              checked={form.languages.includes(code)}
              disabled={code === form.default_language}
              onChange={(e) => toggleLanguage(code, e.target.checked)}
            />
            {LANGUAGE_LABELS[code]}
          </label>
        ))}
      </fieldset>
      <h2>Email &amp; security retention</h2>
      <label>
        Email delivery mode
        <select
          value={form.mail_mode}
          onChange={(e) =>
            setForm({
              ...form,
              mail_mode: e.target.value as
                | "automatic"
                | "resend"
                | "smtp"
                | "local",
            })
          }
        >
          <option value="automatic">
            Automatic (Resend or SMTP when configured, otherwise local demo)
          </option>
          <option value="resend" disabled={!form.resend_ready}>
            Resend HTTPS API{" "}
            {form.resend_ready
              ? form.smtp_sender
                ? `(${form.smtp_sender})`
                : "(configured)"
              : "(not configured)"}
          </option>
          <option
            value="smtp"
            disabled={!(form.smtp_relay_ready ?? form.smtp_ready)}
          >
            Configured SMTP relay{" "}
            {(form.smtp_relay_ready ?? form.smtp_ready)
              ? form.smtp_host
                ? `(${form.smtp_host})`
                : "(configured)"
              : "(not configured)"}
          </option>
          <option value="local" disabled={!form.local_mail_available}>
            Local demonstration terminal{" "}
            {form.local_mail_available ? "" : "(unavailable)"}
          </option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={form.caregiver_mail}
          onChange={(e) => setForm({ ...form, caregiver_mail: e.target.checked })}
        />
        Allow caregiver email notifications for assistance requests
      </label>
      <label>
        Audit log retention
        <select
          value={form.audit_days}
          onChange={(e) =>
            setForm({
              ...form,
              audit_days: Number(e.target.value) as 0 | 30 | 90 | 365,
            })
          }
        >
          <option value={0}>Keep all audit entries</option>
          <option value={30}>Keep last 30 days</option>
          <option value={90}>Keep last 90 days</option>
          <option value={365}>Keep last 365 days</option>
        </select>
      </label>
      <h2>Maintenance &amp; announcement</h2>
      <label>
        <input
          type="checkbox"
          checked={form.maintenance}
          onChange={(e) => setForm({ ...form, maintenance: e.target.checked })}
        />
        Enable maintenance mode (pauses new registrations, feedback, and saved trials)
      </label>
      <label>
        Workspace announcement
        <textarea
          maxLength={400}
          value={form.announcement}
          onChange={(e) => setForm({ ...form, announcement: e.target.value })}
        />
      </label>
      <div className="buttons">
        <button type="submit" className="primary" disabled={busy}>
          {busy ? "Saving…" : "Save system settings"}
        </button>
        <a className="btn" href="#Backup & restore">
          Open backup &amp; restore
        </a>
      </div>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
