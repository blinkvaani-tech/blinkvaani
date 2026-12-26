import React, { useMemo, useState } from "react";
import {
  DonutBreakdown,
  HorizontalBars,
  KpiCard,
  MultiSeriesChart,
  PbiBucket,
} from "./bi-charts";
import { api, Portal, Prefs } from "./shared";
import { caregiverNav, userNav } from "./workspace-nav";
import { localCopy } from "./localized";

type DayRange = 7 | 14 | 30;
type CareWindow = "all" | "7" | "30";
type DeliveryFilter = "all" | "help" | "acked" | "pending" | "share";

function when(t: number) {
  return new Date(t * 1000).toLocaleString();
}

function buildDailyBuckets(
  numDays: number,
  seriesTimestamps: Record<string, number[]>,
): PbiBucket[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const days: Array<{ startMs: number; endMs: number; label: string }> = [];
  for (let i = numDays - 1; i >= 0; i--) {
    const start = new Date(today);
    start.setDate(today.getDate() - i);
    const end = new Date(start);
    end.setDate(start.getDate() + 1);
    days.push({
      startMs: +start,
      endMs: +end,
      label: start.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
    });
  }

  const firstStart = days[0].startMs;
  const lastEnd = days[numDays - 1].endMs;
  const countsBySeries: Record<string, number[]> = {};

  for (const [k, list] of Object.entries(seriesTimestamps)) {
    const counts = new Array<number>(numDays).fill(0);
    for (const t of list) {
      const ms = t * 1000;
      if (ms < firstStart || ms >= lastEnd) continue;
      let idx = Math.min(
        numDays - 1,
        Math.max(0, Math.floor((ms - firstStart) / 86400000)),
      );
      while (idx > 0 && ms < days[idx].startMs) idx--;
      while (idx < numDays - 1 && ms >= days[idx].endMs) idx++;
      if (ms >= days[idx].startMs && ms < days[idx].endMs) {
        counts[idx]++;
      }
    }
    countsBySeries[k] = counts;
  }

  const keys = Object.keys(seriesTimestamps);
  return days.map((day, idx) => {
    const values: Record<string, number> = {};
    for (const k of keys) {
      values[k] = countsBySeries[k][idx];
    }
    return { label: day.label, values };
  });
}

export function UserDashboard({
  page,
  portal: p,
  prefs,
  language,
  guestPending,
  transferGuestData,
  discardGuestData,
}: {
  page: string;
  portal: Portal | null;
  prefs: Prefs;
  language: string;
  guestPending: { draft: string; hasPrefs: boolean } | null;
  transferGuestData: () => Promise<void>;
  discardGuestData: () => void;
}) {
  const t = (s: string) => localCopy(s, language);
  const [days, setDays] = useState<DayRange>(7);
  const [metricFocus, setMetricFocus] = useState<string[] | undefined>(undefined);
  const [outcomeFilter, setOutcomeFilter] = useState<string | null>(null);

  const links = p?.links || [];
  const history = p?.messages || [];
  const attempts = p?.practice || [];
  const sessions = p?.sessions || [];
  const sessionsLast7Days = useMemo(() => {
    const cutoff = Date.now() / 1000 - 604800;
    return sessions.filter((s) => s.started >= cutoff).length;
  }, [sessions]);

  const totalTime = attempts.reduce((a, r) => a + r.seconds, 0);
  const matchedAttempts = attempts.filter(
    (r) => r.target === r.answer.trim().toUpperCase(),
  );
  const correct = matchedAttempts.length;
  const accuracyPct = attempts.length
    ? Math.round((correct * 100) / attempts.length)
    : null;
  const cpm = totalTime
    ? (
        (matchedAttempts.reduce((a, r) => a + r.target.length, 0) * 60) /
        totalTime
      ).toFixed(1)
    : "—";

  const buckets = useMemo(
    () =>
      buildDailyBuckets(days, {
        practice: attempts.map((r) => r.at),
        sessions: sessions.map((r) => r.started),
        messages: history.map((r) => r.at),
      }),
    [days, attempts, sessions, history],
  );

  const shownAttempts = useMemo(() => {
    if (outcomeFilter === "matched") {
      return attempts.filter((r) => r.target === r.answer.trim().toUpperCase());
    }
    if (outcomeFilter === "retry") {
      return attempts.filter((r) => r.target !== r.answer.trim().toUpperCase());
    }
    return attempts;
  }, [attempts, outcomeFilter]);

  const recentSpeedBars = useMemo(() => {
    return shownAttempts.slice(0, 6).map((r) => {
      const ok = r.target === r.answer.trim().toUpperCase();
      return {
        label: `${r.target} (${ok ? "Matched" : "Retry"})`,
        value: Number(r.seconds.toFixed(1)),
        display: `${r.seconds.toFixed(1)} s`,
        color: ok ? "#0d9488" : "#d97706",
      };
    });
  }, [shownAttempts]);

  const favoritesCount = history.filter((m) => m.favorite).length;
  const acceptedCaregivers = links.filter((l) => l.accepted).length;
  const pendingCaregivers = links.filter((l) => !l.accepted).length;

  return (
    <>
      {guestPending && page === "Dashboard" && (
        <section
          className="banner"
          role="region"
          aria-label="Guest data transfer"
        >
          <p>
            Temporary data from your recent Guest session is still in this
            browser. Would you like to save it to your account?
          </p>
          <div className="buttons">
            <button
              type="button"
              className="primary"
              onClick={() => void transferGuestData()}
            >
              Transfer guest session to my account
            </button>
            <button type="button" onClick={discardGuestData}>
              Discard guest data
            </button>
          </div>
        </section>
      )}

      <section className="hero pbi-hero-row">
        <div>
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
        </div>
        <div className="pbi-slicers" role="group" aria-label="Dashboard timeframe">
          <span className="pbi-slicer-label">Date window</span>
          <div className="pbi-pills">
            {([7, 14, 30] as DayRange[]).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={days === d}
                className={days === d ? "active" : ""}
                onClick={() => setDays(d)}
              >
                {d} Days
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="pbi-kpi-grid">
        <KpiCard
          title="Communication sessions"
          value={p?.totals?.sessions || 0}
          subtitle={`${sessionsLast7Days} in last 7 days`}
          tone="sky"
          spark={buckets.map((b) => b.values.sessions)}
          active={metricFocus?.length === 1 && metricFocus[0] === "sessions"}
          onSelect={() =>
            setMetricFocus((cur) =>
              cur?.length === 1 && cur[0] === "sessions" ? undefined : ["sessions"],
            )
          }
        />
        <KpiCard
          title="Connected caregivers"
          value={acceptedCaregivers}
          subtitle={
            pendingCaregivers ? `${pendingCaregivers} invitation pending` : "Active links"
          }
          tone="indigo"
        />
        <KpiCard
          title="Saved messages"
          value={history.length}
          subtitle={`${favoritesCount} starred favorites`}
          tone="teal"
          spark={buckets.map((b) => b.values.messages)}
          active={metricFocus?.length === 1 && metricFocus[0] === "messages"}
          onSelect={() =>
            setMetricFocus((cur) =>
              cur?.length === 1 && cur[0] === "messages" ? undefined : ["messages"],
            )
          }
        />
        <KpiCard
          title="Practice attempts"
          value={attempts.length}
          subtitle={`${(totalTime / 60).toFixed(1)} min · ${cpm} CPM`}
          tone="amber"
          spark={buckets.map((b) => b.values.practice)}
          active={metricFocus?.length === 1 && metricFocus[0] === "practice"}
          onSelect={() =>
            setMetricFocus((cur) =>
              cur?.length === 1 && cur[0] === "practice" ? undefined : ["practice"],
            )
          }
        />
        <KpiCard
          title="Exact phrase matches"
          value={attempts.length ? `${correct} / ${attempts.length}` : "Not yet measured"}
          subtitle={
            accuracyPct !== null ? `${accuracyPct}% exact accuracy` : "Run a practice round"
          }
          tone="emerald"
        />
      </div>

      <div className="pbi-grid-2-1">
        <MultiSeriesChart
          title={
            page === "Analytics"
              ? "Practice & communication telemetry"
              : `Last ${days} days activity trend`
          }
          subtitle="Click legend chips or KPI cards to isolate metrics; switch between columns, trend line, and table."
          series={[
            { key: "practice", label: "Practice attempts", color: "#d97706" },
            { key: "sessions", label: "Communication sessions", color: "#0284c7" },
            { key: "messages", label: "Saved messages", color: "#0d9488" },
          ]}
          buckets={buckets}
          activeKeys={metricFocus}
          onClearFilter={() => setMetricFocus(undefined)}
          onToggleKey={(key) =>
            setMetricFocus((prev) => {
              const base = prev || ["practice", "sessions", "messages"];
              if (base.includes(key)) {
                return base.length > 1 ? base.filter((k) => k !== key) : base;
              }
              return [...base, key];
            })
          }
          defaultMode={page === "Analytics" ? "line" : "bar"}
        />

        <DonutBreakdown
          title="Practice accuracy"
          subtitle="Click Matched or Retry to filter phrase timings below."
          centerValue={accuracyPct !== null ? `${accuracyPct}%` : "—"}
          centerLabel="Match rate"
          selectedKey={outcomeFilter}
          onSelectSlice={(key) =>
            setOutcomeFilter((cur) => (cur === key ? null : key))
          }
          slices={[
            {
              key: "matched",
              label: "Exact matches",
              value: correct,
              color: "#0d9488",
            },
            {
              key: "retry",
              label: "Needs retry",
              value: Math.max(0, attempts.length - correct),
              color: "#d97706",
            },
          ]}
        />
      </div>

      <div className="pbi-grid-2">
        <HorizontalBars
          title={
            outcomeFilter
              ? `Filtered practice duration (${outcomeFilter})`
              : "Latest practice duration"
          }
          subtitle="Lower seconds indicate faster Morse entry."
          items={recentSpeedBars}
        />

        <section className="card pbi-panel">
          <div className="pbi-panel-head">
            <div>
              <h2>Recent messages</h2>
              <p className="pbi-sub">Latest saved communication items</p>
            </div>
            <a className="btn" href="#History">
              Open history
            </a>
          </div>
          {history.length ? (
            history.slice(0, 3).map((m) => (
              <div className="item" key={m.id}>
                <b>{m.body}</b>
                <small>{when(m.at)}</small>
              </div>
            ))
          ) : (
            <p className="muted">No saved messages yet.</p>
          )}
          <h3 style={{ marginTop: 14 }}>Latest practice</h3>
          {attempts.length ? (
            attempts.slice(0, 3).map((r) => (
              <div className="item" key={r.id}>
                <span>
                  <b>{r.target}</b> · {r.seconds.toFixed(1)} s
                </span>
                <small>
                  {r.target === r.answer.trim().toUpperCase() ? "Matched" : "Retry"}
                </small>
              </div>
            ))
          ) : (
            <p className="muted">Not yet measured</p>
          )}
        </section>
      </div>

      <section className="card">
        <h2>{page === "Analytics" ? "Practice performance" : "Quick access"}</h2>
        {page === "Analytics" ? (
          <p>
            Total timed practice {(totalTime / 60).toFixed(1)} minutes. Correctly
            completed characters per minute {cpm}.
          </p>
        ) : (
          <div className="buttons">
            {userNav.slice(1, 6).map((n) => (
              <a className="btn" key={n} href={"#" + n}>
                {t(n)}
              </a>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export function CaregiverDashboard({
  portal: p,
  language,
  refresh,
  notice,
}: {
  portal: Portal | null;
  language: string;
  refresh: () => Promise<void>;
  notice: (s: string) => void;
}) {
  const t = (s: string) => localCopy(s, language);
  const [windowFilter, setWindowFilter] = useState<CareWindow>("all");
  const [selectedPerson, setSelectedPerson] = useState<string>("all");
  const [feedFilter, setFeedFilter] = useState<DeliveryFilter>("all");
  const [ackBusy, setAckBusy] = useState<number | null>(null);

  const links = p?.links || [];
  const allDelivery = p?.deliveries || [];

  const filteredDeliveries = useMemo(() => {
    const nowSec = Date.now() / 1000;
    const cutoff =
      windowFilter === "all" ? 0 : nowSec - Number(windowFilter) * 86400;
    return allDelivery.filter((d) => {
      if (d.at < cutoff) return false;
      if (selectedPerson !== "all" && d.name !== selectedPerson) return false;
      return true;
    });
  }, [allDelivery, windowFilter, selectedPerson]);

  const acceptedUsers = links.filter((l) => l.accepted);
  const pendingInvites = links.filter((l) => !l.accepted).length;
  const sharedCount = filteredDeliveries.filter((d) => d.kind === "share").length;
  const helpItems = filteredDeliveries.filter((d) => d.kind === "help");
  const ackedHelp = helpItems.filter((d) => d.ack).length;
  const pendingHelp = helpItems.filter((d) => !d.ack).length;
  const resolutionPct = helpItems.length
    ? Math.round((ackedHelp * 100) / helpItems.length)
    : 100;

  const chartDays = windowFilter === "30" ? 30 : 7;
  const buckets = useMemo(
    () =>
      buildDailyBuckets(chartDays, {
        help: helpItems.map((d) => d.at),
        share: filteredDeliveries
          .filter((d) => d.kind === "share")
          .map((d) => d.at),
      }),
    [chartDays, helpItems, filteredDeliveries],
  );

  const byPersonBars = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of filteredDeliveries) {
      counts.set(d.name, (counts.get(d.name) || 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, cnt]) => ({
        label: name,
        value: cnt,
        display: `${cnt} item${cnt === 1 ? "" : "s"}`,
        color: "#4f46e5",
      }));
  }, [filteredDeliveries]);

  const shownFeed = useMemo(() => {
    return filteredDeliveries.filter((d) => {
      if (feedFilter === "share") return d.kind === "share";
      if (feedFilter === "help") return d.kind === "help";
      if (feedFilter === "acked") return d.kind === "help" && Boolean(d.ack);
      if (feedFilter === "pending") return d.kind === "help" && !d.ack;
      return true;
    });
  }, [filteredDeliveries, feedFilter]);

  async function acknowledge(id: number) {
    if (ackBusy !== null) return;
    setAckBusy(id);
    try {
      await api("action/ack", { target: id });
      await refresh();
      notice("Assistance request acknowledged.");
    } catch (e) {
      notice((e as Error).message);
    } finally {
      setAckBusy(null);
    }
  }

  return (
    <>
      <section className="card pbi-toolbar" role="region" aria-label="Caregiver filters">
        <div className="pbi-slicers">
          <span className="pbi-slicer-label">Period</span>
          <div className="pbi-pills">
            {(
              [
                ["all", "All Time"],
                ["7", "7 Days"],
                ["30", "30 Days"],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                aria-pressed={windowFilter === k}
                className={windowFilter === k ? "active" : ""}
                onClick={() => setWindowFilter(k)}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
        <label className="pbi-inline-select">
          <span>Connected user</span>
          <select
            value={selectedPerson}
            onChange={(e) => setSelectedPerson(e.target.value)}
          >
            <option value="all">All connected users</option>
            {acceptedUsers.map((u) => (
              <option key={u.id} value={u.name}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
      </section>

      <div className="pbi-kpi-grid">
        <KpiCard
          title="Connected users"
          value={acceptedUsers.length}
          subtitle={
            pendingInvites ? `${pendingInvites} pending invitation(s)` : "Verified links"
          }
          tone="indigo"
        />
        <KpiCard
          title="Shared messages"
          value={sharedCount}
          subtitle="User-authorized deliveries"
          tone="sky"
          spark={buckets.map((b) => b.values.share)}
        />
        <KpiCard
          title="Acknowledged requests"
          value={ackedHelp}
          subtitle={`${resolutionPct}% resolution rate`}
          tone="emerald"
        />
        <KpiCard
          title="Pending requests"
          value={pendingHelp}
          subtitle={pendingHelp ? "Needs acknowledgment" : "All caught up"}
          tone="amber"
          active={feedFilter === "pending"}
          onSelect={() =>
            setFeedFilter((f) => (f === "pending" ? "all" : "pending"))
          }
        />
      </div>

      <div className="pbi-grid-2-1">
        <MultiSeriesChart
          title="Caregiver delivery & alert timeline"
          subtitle="Track daily assistance requests alongside shared messages."
          series={[
            { key: "help", label: "Help requests", color: "#d97706" },
            { key: "share", label: "Shared messages", color: "#0284c7" },
          ]}
          buckets={buckets}
        />

        <DonutBreakdown
          title="Help request resolution"
          subtitle="Click a status slice to filter the activity feed below."
          centerValue={helpItems.length ? `${resolutionPct}%` : "0"}
          centerLabel={helpItems.length ? "Resolved" : "No alerts"}
          selectedKey={
            feedFilter === "pending" ? "pending" : feedFilter === "acked" ? "acked" : null
          }
          onSelectSlice={(key) => {
            if (key === "pending") {
              setFeedFilter((f) => (f === "pending" ? "all" : "pending"));
            } else {
              setFeedFilter((f) => (f === "acked" ? "all" : "acked"));
            }
          }}
          slices={[
            {
              key: "acked",
              label: "Acknowledged",
              value: ackedHelp,
              color: "#16a34a",
            },
            {
              key: "pending",
              label: "Pending review",
              value: pendingHelp,
              color: "#d97706",
            },
          ]}
        />
      </div>

      <div className="pbi-grid-2">
        <HorizontalBars
          title="Activity by connected user"
          subtitle="Total shared messages & help requests"
          items={byPersonBars}
        />

        <section className="card pbi-panel">
          <div className="pbi-panel-head">
            <div>
              <h2>Recent shared activity</h2>
              <p className="pbi-sub">Acknowledge active assistance alerts directly</p>
            </div>
            <div className="pbi-pills">
              {(
                [
                  ["all", "All"],
                  ["pending", "Pending"],
                  ["help", "Help"],
                  ["share", "Messages"],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={feedFilter === k}
                  className={feedFilter === k ? "active" : ""}
                  onClick={() => setFeedFilter(k)}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          {shownFeed.length ? (
            shownFeed.slice(0, 6).map((d) => (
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
                  </small>
                </div>
                {d.kind === "help" && !d.ack && (
                  <button
                    type="button"
                    className="primary"
                    disabled={ackBusy === d.id}
                    onClick={() => void acknowledge(d.id)}
                  >
                    {ackBusy === d.id ? "Saving…" : "Acknowledge"}
                  </button>
                )}
              </div>
            ))
          ) : (
            <p className="muted">No shared activity yet.</p>
          )}
        </section>
      </div>

      <section className="card">
        <h2>Quick access</h2>
        <div className="buttons">
          {caregiverNav.slice(1, 6).map((n) => (
            <a className="btn" key={n} href={"#" + n}>
              {t(n)}
            </a>
          ))}
        </div>
      </section>
    </>
  );
}
