import React, { FormEvent, useEffect, useMemo, useState } from "react";
import { Pending, useResource } from "./admin-accounts";
import {
  DonutBreakdown,
  HorizontalBars,
  KpiCard,
  MultiSeriesChart,
  PbiBucket,
} from "./bi-charts";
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

type HealthData = {
  api: string;
  database: string;
  database_backend?: string;
  email?: string;
};
type AuditFilter = "all" | "auth" | "ml" | "care";

export function AdminDashboard() {
  const [period, setPeriod] = useState<Period>("week");
  const [revision, setRevision] = useState(0);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [seriesFilter, setSeriesFilter] = useState<string[] | undefined>(
    undefined,
  );
  const [roleSlice, setRoleSlice] = useState<string | null>(null);
  const [auditFilter, setAuditFilter] = useState<AuditFilter>("all");

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => setRevision((n) => n + 1), 15000);
    return () => clearInterval(id);
  }, [autoRefresh]);

  const { data, error } = useResource<OverviewData>(
    "admin/analytics/overview?period=" + period,
    revision,
  );
  const health = useResource<HealthData>("health", revision);
  const systemStatus = health.data
    ? "Online"
    : health.error
      ? "Unavailable"
      : "Checking…";

  const series = useMemo(() => data?.activity.series || [], [data]);
  const buckets: PbiBucket[] = useMemo(
    () =>
      series.map((p) => ({
        label: p.label,
        values: {
          users: p.users,
          caregivers: p.caregivers,
          sessions: p.sessions,
          messages: p.messages,
          requests: p.requests,
        },
      })),
    [series],
  );

  const totalAccounts = (data?.users || 0) + (data?.caregivers || 0);
  const activePct = totalAccounts
    ? Math.round(((data?.active || 0) * 100) / totalAccounts)
    : 100;
  const periodMessages = series.reduce((a, p) => a + p.messages, 0);
  const periodRequests = series.reduce((a, p) => a + p.requests, 0);
  const periodUsers = series.reduce((a, p) => a + p.users, 0);
  const periodCare = series.reduce((a, p) => a + p.caregivers, 0);

  const visibleSeriesKeys =
    roleSlice === "users"
      ? ["users", "sessions", "messages"]
      : roleSlice === "caregivers"
        ? ["caregivers", "requests"]
        : seriesFilter;

  const recentAudit = useMemo(() => data?.recent || [], [data]);
  const filteredAudit = useMemo(
    () =>
      recentAudit.filter((item) => {
        const ev = item.event.toLowerCase();
        if (auditFilter === "auth") {
          return (
            ev.includes("sign-in") ||
            ev.includes("password") ||
            ev.includes("verification") ||
            ev.includes("google") ||
            ev.includes("admin")
          );
        }
        if (auditFilter === "ml") {
          return (
            ev.includes("dataset") ||
            ev.includes("model") ||
            ev.includes("evaluation") ||
            ev.includes("restore") ||
            ev.includes("configuration")
          );
        }
        if (auditFilter === "care") {
          return (
            ev.includes("caregiver") ||
            ev.includes("connection") ||
            ev.includes("feedback")
          );
        }
        return true;
      }),
    [recentAudit, auditFilter],
  );

  return (
    <>
      <section className="card pbi-toolbar" role="region" aria-label="Admin analytics controls">
        <div className="pbi-slicers">
          <span className="pbi-slicer-label">Reporting period</span>
          <div className="pbi-pills">
            {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={period === p}
                className={period === p ? "active" : ""}
                onClick={() => setPeriod(p)}
              >
                {PERIOD_LABELS[p]}
              </button>
            ))}
          </div>
        </div>
        <div className="buttons">
          <button
            type="button"
            aria-pressed={autoRefresh}
            className={autoRefresh ? "primary" : ""}
            onClick={() => setAutoRefresh((v) => !v)}
          >
            {autoRefresh ? "Live 15s: On" : "Auto-refresh"}
          </button>
          <button
            type="button"
            onClick={() => setRevision((n) => n + 1)}
          >
            Refresh data
          </button>
        </div>
      </section>

      {!data ? (
        <section className="card">
          <Pending error={error} />
        </section>
      ) : (
        <>
          <div className="pbi-kpi-grid">
            <KpiCard
              title="Total users"
              value={data.users}
              subtitle={`+${periodUsers} in ${PERIOD_LABELS[period].toLowerCase()}`}
              tone="sky"
              spark={series.map((p) => p.users)}
              active={seriesFilter?.length === 1 && seriesFilter[0] === "users"}
              onSelect={() => {
                setRoleSlice(null);
                setSeriesFilter((cur) =>
                  cur?.length === 1 && cur[0] === "users" ? undefined : ["users"],
                );
              }}
            />
            <KpiCard
              title="Total caregivers"
              value={data.caregivers}
              subtitle={`+${periodCare} in ${PERIOD_LABELS[period].toLowerCase()}`}
              tone="indigo"
              spark={series.map((p) => p.caregivers)}
              active={seriesFilter?.length === 1 && seriesFilter[0] === "caregivers"}
              onSelect={() => {
                setRoleSlice(null);
                setSeriesFilter((cur) =>
                  cur?.length === 1 && cur[0] === "caregivers"
                    ? undefined
                    : ["caregivers"],
                );
              }}
            />
            <KpiCard
              title="Active accounts"
              value={data.active}
              subtitle={`${activePct}% active across ${totalAccounts} registered`}
              tone="emerald"
            />
            <KpiCard
              title="Communication sessions"
              value={data.sessions}
              subtitle={`${periodMessages} saved messages · ${periodRequests} help alerts`}
              tone="teal"
              spark={series.map((p) => p.sessions)}
              active={seriesFilter?.length === 1 && seriesFilter[0] === "sessions"}
              onSelect={() => {
                setRoleSlice(null);
                setSeriesFilter((cur) =>
                  cur?.length === 1 && cur[0] === "sessions"
                    ? undefined
                    : ["sessions"],
                );
              }}
            />
            <KpiCard
              title="ML models"
              value={data.models}
              subtitle="Trained & stored versions"
              tone="amber"
            />
            <KpiCard
              title="System status"
              value={systemStatus}
              subtitle={
                health.data?.database_backend
                  ? `${health.data.database_backend} · ${health.data.email || "mail"}`
                  : "Checking backend"
              }
              tone="emerald"
            />
          </div>

          <div className="pbi-grid-2-1">
            <MultiSeriesChart
              title="User registration & session activity"
              subtitle="Click legend chips or KPI cards to slice telemetry; switch columns, trend area, or data table."
              series={[
                { key: "users", label: "Users", color: "#0284c7" },
                { key: "caregivers", label: "Caregivers", color: "#4f46e5" },
                { key: "sessions", label: "Sessions", color: "#0d9488" },
                { key: "messages", label: "Saved messages", color: "#16a34a" },
                { key: "requests", label: "Help requests", color: "#d97706" },
              ]}
              buckets={buckets}
              activeKeys={visibleSeriesKeys}
              onClearFilter={() => {
                setRoleSlice(null);
                setSeriesFilter(undefined);
              }}
              onToggleKey={(key) => {
                setRoleSlice(null);
                setSeriesFilter((prev) => {
                  const base = prev || [
                    "users",
                    "caregivers",
                    "sessions",
                    "messages",
                    "requests",
                  ];
                  if (base.includes(key)) {
                    return base.length > 1 ? base.filter((k) => k !== key) : base;
                  }
                  return [...base, key];
                });
              }}
            />

            <DonutBreakdown
              title="Registered role mix"
              subtitle="Click a slice to cross-filter the activity chart."
              centerValue={totalAccounts}
              centerLabel="Accounts"
              selectedKey={roleSlice}
              onSelectSlice={(key) => {
                setSeriesFilter(undefined);
                setRoleSlice((cur) => (cur === key ? null : key));
              }}
              slices={[
                {
                  key: "users",
                  label: "Communicators",
                  value: data.users,
                  color: "#0284c7",
                },
                {
                  key: "caregivers",
                  label: "Caregivers",
                  value: data.caregivers,
                  color: "#4f46e5",
                },
              ]}
            />
          </div>

          {data.activity.undated_registrations > 0 && (
            <p className="muted">
              {data.activity.undated_registrations} existing accounts were created before registration dates were recorded.
            </p>
          )}

          <div className="pbi-grid-2">
            <section className="card pbi-panel">
              <div className="pbi-panel-head">
                <div>
                  <h2>Recent system activity</h2>
                  <p className="pbi-sub">Filter recent security &amp; operational events</p>
                </div>
                <div className="pbi-pills">
                  {(
                    [
                      ["all", "All"],
                      ["auth", "Auth"],
                      ["ml", "ML & Sys"],
                      ["care", "Care"],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={auditFilter === k}
                      className={auditFilter === k ? "active" : ""}
                      onClick={() => setAuditFilter(k)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              {!filteredAudit.length ? (
                <p className="muted">No system activity logged for this filter yet.</p>
              ) : (
                filteredAudit.map((item, idx) => (
                  <div className="item" key={idx}>
                    <span>{item.event}</span>
                    <small>{when(item.at)}</small>
                  </div>
                ))
              )}
            </section>

            <HorizontalBars
              title={`${PERIOD_LABELS[period]} volume breakdown`}
              subtitle="Totals recorded within the active reporting period"
              items={[
                {
                  label: "Communication sessions",
                  value: series.reduce((a, p) => a + p.sessions, 0),
                  display: String(series.reduce((a, p) => a + p.sessions, 0)),
                  color: "#0d9488",
                },
                {
                  label: "Saved messages",
                  value: periodMessages,
                  display: String(periodMessages),
                  color: "#16a34a",
                },
                {
                  label: "Assistance requests",
                  value: periodRequests,
                  display: String(periodRequests),
                  color: "#d97706",
                },
                {
                  label: "New registrations",
                  value: periodUsers + periodCare,
                  display: String(periodUsers + periodCare),
                  color: "#0284c7",
                },
              ]}
            />
          </div>
        </>
      )}
      <ServiceHealth
        healthState={{
          data: health.data,
          error: health.error,
          loading: !health.data && !health.error,
          onRecheck: () => setRevision((n) => n + 1),
        }}
      />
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
  const buckets: PbiBucket[] = (data?.sections[0]?.rows || []).map((r) => ({
    label: String(r[0] ?? ""),
    values: {
      users: Number(r[1] || 0),
      caregivers: Number(r[2] || 0),
      sessions: Number(r[3] || 0),
      messages: Number(r[4] || 0),
      requests: Number(r[5] || 0),
    },
  }));
  return (
    <>
      <section className="card pbi-toolbar" role="region" aria-label="Communication analytics controls">
        <label className="pbi-inline-select">
          <span>Reporting interval</span>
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
        {errorMsg && <p role="alert">{errorMsg}</p>}
      </section>
      {!data ? (
        <section className="card">
          <Pending error={error} />
        </section>
      ) : (
        <>
          <MultiSeriesChart
            title={`Communication analytics (${PERIOD_LABELS[period]})`}
            subtitle="Interactive time-series view of registrations, sessions, messages, and help alerts."
            series={[
              { key: "sessions", label: "Sessions", color: "#0d9488" },
              { key: "messages", label: "Saved messages", color: "#16a34a" },
              { key: "requests", label: "Help requests", color: "#d97706" },
              { key: "users", label: "Users", color: "#0284c7" },
              { key: "caregivers", label: "Caregivers", color: "#4f46e5" },
            ]}
            buckets={buckets}
          />
          <ReportSections report={data} />
        </>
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
  const summaryRows = data?.sections[0]?.rows || [];
  const metricVal = (label: string) => {
    const found = summaryRows.find((r) => r[0] === label);
    return found ? cellText(found[1]) : "—";
  };
  const acc = metricVal("Prompted blink accuracy (%)");
  const accDisplay =
    acc === "Not yet measured" || acc === "—" ? acc : `${acc}%`;
  const classBars = (data?.sections[1]?.rows || []).map((r) => ({
    label: `${r[0]} (n=${r[1] ?? 0})`,
    value: typeof r[4] === "number" ? r[4] : 0,
    display:
      typeof r[4] === "number" ? `${r[4]}% recall` : "Not yet measured",
    color: "#0284c7",
  }));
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
        <>
          <div className="pbi-kpi-grid">
            <KpiCard title="Included trials" value={metricVal("Included trials")} tone="indigo" />
            <KpiCard
              title="Prompted accuracy"
              value={accDisplay}
              tone="emerald"
            />
            <KpiCard title="Words / min" value={metricVal("Words per minute")} tone="sky" />
            <KpiCard
              title="False activations / min"
              value={metricVal("False activations per tracked idle minute")}
              tone="amber"
            />
          </div>
          <HorizontalBars
            title="Blink class recall (%)"
            subtitle="Opted-in aggregate observations per prompted blink category"
            items={classBars}
          />
          <ReportSections report={data} />
        </>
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
      <section className="card pbi-panel">
        <div className="pbi-panel-head">
          <div>
            <h2>Generate system &amp; research reports</h2>
            <p className="pbi-sub">
              Select a reporting domain and interval to export or print.
            </p>
          </div>
          <ReportExportBar topic={topic} period={period} onError={setErrorMsg} />
        </div>
        <div className="pbi-toolbar-row">
          <label className="pbi-inline-select">
            <span>Report topic</span>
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
            <label className="pbi-inline-select">
              <span>Interval</span>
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
        </div>
        <hr />
        <div className="pbi-panel-head">
          <div>
            <h3>Security audit workbook</h3>
            <p className="pbi-sub">
              Export the full security audit trail or inspect recent logs.
            </p>
          </div>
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
  useEffect(() => {
    if (data && !data.items.length && offset > 0) {
      setOffset(Math.max(0, offset - 25));
    }
  }, [data, offset]);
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
    <section className="card pbi-panel">
      <div className="pbi-panel-head">
        <div>
          <h2>Contact feedback &amp; support</h2>
          <p className="pbi-sub">Review user inquiries and mark resolved items.</p>
        </div>
        <label className="pbi-inline-select">
          <span>Status</span>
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
      ) : (
        <>
          {!data.items.length ? (
            <p className="muted">No matching feedback items.</p>
          ) : (
            data.items.map((item) => (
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
            ))
          )}
          {(offset > 0 || data.more) && (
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
          )}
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
