import React, { useEffect, useRef, useState } from "react";
import { api, csv, download, Portal, StudioProps } from "./shared";

export function HistoryPanel({ portal, notice, refresh }: StudioProps) {
  const items = portal?.messages || [],
    [query, q] = useState(""),
    [date, d] = useState(""),
    [only, fav] = useState(false),
    [newest, sort] = useState(true),
    [selected, sel] = useState<number[]>([]),
    [pending, confirm] = useState(""),
    [page, setPage] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (pending) dialog.current?.showModal();
    else dialog.current?.close();
  }, [pending]);
  const filtered = items.filter(
    (m) =>
      m.body.toLowerCase().includes(query.toLowerCase()) &&
      (!only || m.favorite) &&
      (!date || new Date(m.at * 1000).toLocaleDateString("en-CA") === date),
  );
  if (!newest) filtered.reverse();
  const chosen = items.filter((m) => selected.includes(m.id));
  async function act() {
    try {
      if (pending === "Delete all history")
        await api("action/erase-history", { value: "DELETE" });
      else if (pending.startsWith("Delete message "))
        await api("action/delete", {
          target: Number(pending.split(" ").pop()),
        });
      else if (pending === "Export Excel") {
        const r = await fetch("/api/history/workbook", {
          method: "POST",
          headers: { "X-BlinkVaani": "1", "Content-Type": "application/json" },
          body: JSON.stringify({
            ids: chosen.map((m) => m.id),
            confirmed: true,
          }),
        });
        if (!r.ok) throw Error("Export failed. Refresh your selection.");
        const url = URL.createObjectURL(await r.blob());
        const a = document.createElement("a");
        a.href = url;
        a.download = "selected-messages.xlsx";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else if (pending === "Export CSV") {
        download(
          "selected-messages.csv",
          csv([
            ["UTC time", "Message"],
            ...chosen.map((m) => [
              new Date(m.at * 1000).toISOString(),
              /^[\s]*[=+@-]/.test(m.body) ? "'" + m.body : m.body,
            ]),
          ]),
        );
      } else {
        dialog.current?.close();
        window.print();
      }
      await refresh();
      confirm("");
      sel([]);
    } catch (e) {
      notice((e as Error).message);
      confirm("");
    }
  }
  const current = Math.min(
    page,
    Math.max(0, Math.ceil(filtered.length / 20) - 1),
  );
  return (
    <>
      <section className="card history-screen">
        <label>
          Search history
          <input
            value={query}
            onChange={(e) => {
              q(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <div className="buttons">
          <label>
            Saved on
            <input
              type="date"
              value={date}
              onChange={(e) => d(e.target.value)}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={only}
              onChange={(e) => fav(e.target.checked)}
            />{" "}
            Favorites only
          </label>
          <button onClick={() => sort(!newest)}>
            {newest ? "Newest first" : "Oldest first"}
          </button>
        </div>
        {!filtered.length && <p>No saved messages match.</p>}
        {filtered.slice(current * 20, current * 20 + 20).map((m) => (
          <div className="item" key={m.id}>
            <label>
              <input
                type="checkbox"
                checked={selected.includes(m.id)}
                onChange={(e) =>
                  sel(
                    e.target.checked
                      ? [...selected, m.id]
                      : selected.filter((i) => i !== m.id),
                  )
                }
              />
              <b>{m.body}</b>
              <small>{new Date(m.at * 1000).toLocaleString()}</small>
            </label>
            <div>
              <button
                aria-pressed={!!m.favorite}
                onClick={async () => {
                  try {
                    await api("action/favorite", {
                      target: m.id,
                      value: m.favorite ? "off" : "on",
                    });
                    await refresh();
                  } catch (e) {
                    notice((e as Error).message);
                  }
                }}
              >
                {m.favorite ? "Unfavorite" : "Favorite"}
              </button>{" "}
              <button onClick={() => confirm("Delete message " + m.id)}>
                Delete
              </button>
            </div>
          </div>
        ))}
        {filtered.length > 20 && (
          <div className="buttons">
            <button disabled={!current} onClick={() => setPage(current - 1)}>
              Previous
            </button>
            <span>Page {current + 1}</span>
            <button
              disabled={(current + 1) * 20 >= filtered.length}
              onClick={() => setPage(current + 1)}
            >
              Next
            </button>
          </div>
        )}
        <div className="buttons">
          {["Export CSV", "Export Excel", "Print selected / PDF"].map((v) => (
            <button
              key={v}
              disabled={!chosen.length}
              onClick={() => confirm(v)}
            >
              {v}
            </button>
          ))}
          <button
            disabled={!items.length}
            onClick={() => confirm("Delete all history")}
          >
            Delete all history
          </button>
        </div>
        <dialog
          ref={dialog}
          onCancel={() => confirm("")}
          aria-labelledby="history-dialog-title"
        >
          <h2 id="history-dialog-title">{pending}?</h2>
          <p>
            {pending.startsWith("Delete")
              ? "This permanently removes the specified private history."
              : chosen.length + " selected private messages will be included."}
          </p>
          <button onClick={() => confirm("")} autoFocus>
            Cancel
          </button>{" "}
          <button onClick={act}>Confirm</button>
        </dialog>
      </section>
      <section className="print-selection">
        <h2>Selected messages</h2>
        {chosen.map((m) => (
          <p key={m.id}>
            {new Date(m.at * 1000).toLocaleString()} — {m.body}
          </p>
        ))}
      </section>
    </>
  );
}

export function WeeklyActivity({ portal: p }: { portal: Portal }) {
  const [series, setSeries] = useState("Practice attempts");
  const timestamps =
    series === "Practice attempts"
      ? (p.practice || []).map((r) => r.at)
      : series === "Communication sessions"
        ? (p.sessions || []).map((r) => r.started)
        : (p.messages || []).map((r) => r.at);
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - 6 + i);
    const end = new Date(day);
    end.setDate(day.getDate() + 1);
    return {
      name: day.toLocaleDateString(undefined, { weekday: "short" }),
      count: timestamps.filter((t) => t * 1000 >= +day && t * 1000 < +end)
        .length,
    };
  });
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <section className="card">
      <div className="row">
        <h2>Last seven days</h2>
        <label>
          Measure
          <select value={series} onChange={(e) => setSeries(e.target.value)}>
            {[
              "Practice attempts",
              "Communication sessions",
              "Saved messages",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="weekchart" role="group" aria-label={series}>
        {days.map((day) => (
          <div key={day.name}>
            <b>{day.count}</b>
            <span style={{ height: Math.max(2, (75 * day.count) / max) }} />
            <small>{day.name}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

export type HealthState = {
  data?: { api: string; database: string };
  error?: string;
  loading?: boolean;
  onRecheck?: () => void;
};

export function ServiceHealth({ healthState }: { healthState?: HealthState } = {}) {
  const [message, setMessage] = useState("Checking local services…");
  async function check() {
    if (healthState?.onRecheck) {
      healthState.onRecheck();
      return;
    }
    try {
      const r = await api("health");
      setMessage("API " + r.api + " · Database " + r.database);
    } catch {
      setMessage("Service check failed");
    }
  }
  const managed = Boolean(healthState);
  useEffect(() => {
    if (managed) return;
    void check();
  }, [managed]);

  const statusMessage = healthState
    ? healthState.data
      ? "API " + healthState.data.api + " · Database " + healthState.data.database
      : healthState.error
        ? "Service check failed"
        : "Checking local services…"
    : message;

  return (
    <section className="card">
      <h2>Service health</h2>
      <p role="status">{statusMessage}</p>
      <button onClick={() => void check()}>Check again</button>
    </section>
  );
}
