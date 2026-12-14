import React, { useEffect, useRef, useState } from "react";
import { api, csv, download } from "./shared";
import {
  Kind,
  Run,
  Outcome,
  Conditions,
  trialTypes,
  beginRun,
  observe,
  togglePause,
  elapsed,
  score,
  classRates,
  committed,
} from "./trial-scoring";

export function useTrial() {
  const run = useRef<Run | null>(null);
  const [running, setRunning] = useState(false),
    [results, setResults] = useState<Outcome[]>([]),
    [attempts, setAttempts] = useState(0),
    [paused, setPaused] = useState(false);
  function begin(
    participant: string,
    type: Kind,
    target: string,
    classifier: string,
    id: string,
    conditions: Conditions,
  ) {
    if (run.current) return;
    run.current = beginRun(
      participant,
      type,
      target,
      classifier,
      id,
      conditions,
    );
    setAttempts((n) => n + 1);
    setRunning(true);
    setPaused(false);
  }
  function abort() {
    run.current = null;
    setRunning(false);
    setPaused(false);
  }
  function finish(output: string) {
    if (!run.current) return;
    const result = score(run.current, output);
    setResults((prev) => [...prev, result]);
    abort();
  }
  return {
    run,
    running,
    results,
    attempts,
    paused,
    begin,
    finish,
    abort,
    frame: (tracked: boolean, kind?: string) => {
      if (run.current) observe(run.current, tracked, kind);
    },
    committed: () => {
      if (run.current) committed(run.current);
    },
    pause: () => {
      if (run.current) {
        togglePause(run.current);
        setPaused(run.current.paused);
      }
    },
    miss: () => {
      if (run.current && !run.current.paused) run.current.counts.missed++;
    },
  };
}
type Props = {
  trial: ReturnType<typeof useTrial>;
  ready: boolean;
  classifier: string;
  calibrationId?: string;
  signedIn?: boolean;
  onPauseChange?: () => void;
  draft: string;
  symbols: string;
  onBegin: () => void;
  onFinish: () => void;
};
const choices: Record<keyof Conditions, string[]> = {
  lighting: ["Unrecorded", "Daylight", "Indoor", "Dim"],
  glasses: ["Unrecorded", "With glasses", "Without glasses"],
  distance: ["Unrecorded", "Under 40 cm", "40–70 cm", "Over 70 cm"],
  head_angle: ["Unrecorded", "Frontal", "Left", "Right", "Tilted"],
};
async function excel(records: Outcome[]) {
  const r = await fetch("/api/research/workbook", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-BlinkVaani": "1" },
    body: JSON.stringify({ trials: records }),
  });
  if (!r.ok) throw Error("Workbook export failed (" + r.status + ").");
  const url = URL.createObjectURL(await r.blob()),
    a = document.createElement("a");
  a.href = url;
  a.download = "blinkvaani-trials.xlsx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function printable(rows: Outcome[]) {
  const w = window.open("", "_blank");
  if (!w) throw Error("Allow the print window to open.");
  w.opener = null;
  const d = w.document;
  d.title = "BlinkVaani field trial report";
  const style = d.createElement("style");
  style.textContent =
    "body{font:15px system-ui;margin:2em;color:#16382b}table{border-collapse:collapse}th,td{border:1px solid #adbfb3;padding:.4em}tr{break-inside:avoid}@page{size:landscape;margin:12mm}";
  d.head.append(style);
  const h = d.createElement("h1");
  h.textContent = d.title;
  d.body.append(h);
  const p = d.createElement("p");
  p.textContent =
    "Observer-recorded trials. CPM counts output characters per active minute. Idle rate uses tracked time. Blank values indicate an inapplicable or unmeasured metric.";
  d.body.append(p);
  const table = d.createElement("table");
  d.body.append(table);
  const cells = (values: (string | number)[], header = false) => {
    const tr = table.insertRow();
    for (const v of values) {
      const c = d.createElement(header ? "th" : "td");
      c.textContent = String(v);
      tr.append(c);
    }
  };
  cells(
    [
      "Participant",
      "Type",
      "Session",
      "Classifier",
      "Active s",
      "Tracked %",
      "Target",
      "Output",
      "CER %",
      "WER %",
      "CPM",
      "Idle rate",
    ],
    true,
  );
  for (const r of rows)
    cells([
      r.participant,
      r.type,
      r.session_id.slice(0, 8),
      r.classifier,
      r.seconds,
      r.tracking_available_percent,
      r.target,
      r.output,
      r.character_error_percent,
      r.word_error_percent,
      r.output_characters_per_minute,
      r.idle_symbols_per_tracked_minute,
    ]);
  w.focus();
  w.print();
}
export function TrialPanel({
  trial,
  ready,
  classifier,
  calibrationId = "Default calibration",
  signedIn = false,
  onPauseChange,
  draft,
  symbols,
  onBegin,
  onFinish,
}: Props) {
  const [id, setId] = useState(""),
    [consent, setConsent] = useState(false),
    [type, setType] = useState<Kind>("Phrase"),
    [target, setTarget] = useState("HI");
  const [conditions, setConditions] = useState<Conditions>({
    lighting: "Unrecorded",
    glasses: "Unrecorded",
    distance: "Unrecorded",
    head_angle: "Unrecorded",
  });
  const [time, setTime] = useState(0),
    [message, setMessage] = useState(""),
    [saved, setSaved] = useState<Outcome[]>([]),
    [sharedIds, setSharedIds] = useState<string[]>([]),
    [offset, setOffset] = useState(0),
    [more, setMore] = useState(false),
    [deleteId, setDeleteId] = useState("");
  const valid =
    /^[a-z0-9][a-z0-9_-]{0,39}$/i.test(id.trim()) &&
    (type !== "Phrase" || /^[A-Z0-9 ]{1,120}$/.test(target.trim()));
  useEffect(() => {
    setTime(0);
    if (!trial.running) return;
    const t = setInterval(() => {
      if (trial.run.current)
        setTime(Math.floor(elapsed(trial.run.current) / 1000));
    }, 250);
    return () => clearInterval(t);
  }, [trial.running, trial.run]);
  const last = trial.results.at(-1),
    classification = type !== "Idle" && type !== "Phrase";
  const all = Array.from(
    new Map(
      [...saved, ...trial.results].map((r) => [r.session_id, r]),
    ).values(),
  );
  const groups = [...new Set(all.map((r) => r.classifier))];
  async function doAction(fn: () => void | Promise<void>) {
    try {
      setMessage("");
      await fn();
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  async function loadSaved(n: number) {
    const d = await api("research/saved?offset=" + n);
    setSaved(n ? [...saved, ...d.trials] : d.trials);
    setSharedIds(n ? [...sharedIds, ...d.shared_ids] : d.shared_ids);
    setOffset(n + d.trials.length);
    setMore(d.more);
  }
  return (
    <>
      <h2>Participant trial</h2>
      <fieldset disabled={trial.running}>
        <label>
          Participant code
          <input
            value={id}
            maxLength={40}
            placeholder="P01"
            onChange={(e) => {
              setId(e.target.value);
              setConsent(false);
            }}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />{" "}
          Participant agreed to this trial
        </label>
        <label>
          Trial type
          <select
            value={type}
            onChange={(e) => setType(e.target.value as Kind)}
          >
            {trialTypes.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        {type === "Phrase" && (
          <label>
            Target phrase
            <input
              value={target}
              maxLength={120}
              onChange={(e) => setTarget(e.target.value.toUpperCase())}
            />
          </label>
        )}
        <details>
          <summary>Observation conditions</summary>
          {(Object.keys(choices) as (keyof Conditions)[]).map((k) => (
            <label key={k}>
              {
                {
                  lighting: "Lighting",
                  glasses: "Glasses",
                  distance: "Camera distance",
                  head_angle: "Head angle",
                }[k]
              }
              <select
                value={conditions[k]}
                onChange={(e) =>
                  setConditions({ ...conditions, [k]: e.target.value })
                }
              >
                {choices[k].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
        </details>
      </fieldset>
      <p>
        {classification
          ? "Observe one blink of the selected class at a time. Mark a missed blink only if the participant performed it and no event was detected."
          : type === "Phrase"
            ? "Copy the target using Morse blinks and pauses. The observer finishes after the last blink."
            : "Look ahead and blink naturally during the observer-timed interval."}
      </p>
      <p>{classifier || "Start the camera and face it to enable a trial."}</p>
      {trial.running ? (
        <>
          <p>
            {trial.paused ? "Paused" : "Trial in progress"} ·{" "}
            <span role="timer">{time} s</span>
          </p>
          {type === "Phrase" && (
            <p>
              Decoded text <strong>{draft || "—"}</strong> · Current Morse{" "}
              <code>{symbols || "—"}</code>
            </p>
          )}
          {classification && (
            <>
              <p>
                {Object.entries(trial.run.current?.counts || {})
                  .map(([k, n]) => k + " " + n)
                  .join(" · ")}
              </p>
              <button disabled={trial.paused} onClick={trial.miss}>
                Record missed blink
              </button>
            </>
          )}
          <button
            className="primary"
            disabled={trial.paused}
            onClick={onFinish}
          >
            Finish trial
          </button>{" "}
          <button
            disabled={trial.paused && !ready}
            onClick={() => {
              onPauseChange?.();
              trial.pause();
            }}
          >
            {trial.paused ? "Resume trial" : "Pause trial"}
          </button>{" "}
          <button onClick={trial.abort}>Discard trial</button>
        </>
      ) : (
        <button
          className="primary"
          disabled={!ready || !valid || !consent || !classifier}
          onClick={() => {
            onBegin();
            trial.begin(
              id.trim(),
              type,
              target.trim().replace(/\s+/g, " "),
              classifier,
              calibrationId,
              conditions,
            );
          }}
        >
          Begin trial
        </button>
      )}
      {last && (
        <section>
          <h3>Last completed trial</h3>
          <p>
            {last.type === "Phrase"
              ? last.edit_distance +
                " character edits · " +
                last.character_error_percent +
                "% error · " +
                last.output_characters_per_minute +
                " output characters/min"
              : last.type === "Idle"
                ? last.detected_symbols +
                  " unintended symbols · " +
                  (last.idle_symbols_per_tracked_minute === ""
                    ? "insufficient tracked time"
                    : last.idle_symbols_per_tracked_minute +
                      " per tracked minute")
                : last.type + " blink exercise"}
          </p>
          <p>
            {last.seconds} s elapsed · {last.tracked_seconds} s tracked ·{" "}
            {last.tracking_losses} tracking interruptions
          </p>
        </section>
      )}
      {trial.attempts > 0 && (
        <p>
          Completed in this visit: {trial.results.length} / {trial.attempts}{" "}
          started ({Math.round((100 * trial.results.length) / trial.attempts)}
          %).
        </p>
      )}
      {all.length > 0 && (
        <section>
          <h3>Research results</h3>
          <p>
            Excel sends the displayed trials to this BlinkVaani server to
            generate your file. CSV and printing run in this browser.
          </p>
          {groups.map((g) => {
            const group = all.filter((r) => r.classifier === g);
            return (
              <details key={g}>
                <summary>
                  {g} · {group.length} trials
                </summary>
                {(["natural", "short", "long"] as const).map((k) => {
                  const m = classRates(group, k);
                  return (
                    <p key={k}>
                      {k} · precision {m.precision ?? "—"} · recall{" "}
                      {m.recall ?? "—"} · {m.prompted} observed
                    </p>
                  );
                })}
              </details>
            );
          })}
          <div className="buttons">
            <button
              onClick={() =>
                download(
                  "blinkvaani-field-trials.csv",
                  csv([
                    Object.keys(all[0]),
                    ...all.map((r) =>
                      Object.keys(all[0]).map((k) => r[k as keyof Outcome]),
                    ),
                  ]),
                )
              }
            >
              Export {all.length} completed{" "}
              {all.length === 1 ? "trial" : "trials"}
            </button>
            <button onClick={() => doAction(() => excel(all))}>
              Export Excel
            </button>
            <button onClick={() => doAction(() => printable(all))}>
              Print / Save PDF
            </button>
          </div>
        </section>
      )}
      {signedIn && (
        <section>
          <h3>Private research archive</h3>
          <p>
            Save only trials the participant agreed to retain. Saving associates
            these measurements with your account.
          </p>
          <div className="buttons">
            <button
              disabled={!trial.results.length}
              onClick={() =>
                doAction(async () => {
                  await api("research/save", { trials: trial.results });
                  setMessage("Trials saved to your account.");
                })
              }
            >
              Save this visit to my account
            </button>
            <button onClick={() => doAction(() => loadSaved(0))}>
              Load my saved trials
            </button>
            {more && (
              <button onClick={() => doAction(() => loadSaved(offset))}>
                Load next page
              </button>
            )}
          </div>
          {saved.map((r) => (
            <p key={r.session_id}>
              {r.participant} · {r.type} · {r.started_at}{" "}
              <button onClick={() => doAction(async () => {
                const granted = !sharedIds.includes(r.session_id);
                if (granted && !window.confirm("Has the participant agreed to include this trial’s numerical results in administrator dashboards and exported research reports?")) return;
                await api("research/aggregate-consent/" + r.session_id, { granted });
                setSharedIds(ids => granted ? [...new Set([...ids, r.session_id])] : ids.filter(id => id !== r.session_id));
                setMessage(granted ? "Included in aggregate reports." : "Withdrawn from future aggregate reports.");
              })}>
                {sharedIds.includes(r.session_id) ? "Withdraw from aggregate reports" : "Include in aggregate reports"}
              </button>{" "}
              <button onClick={() => setDeleteId(r.session_id)}>
                Remove saved trial
              </button>
              {deleteId === r.session_id && (
                <button
                  onClick={() =>
                    doAction(async () => {
                      await api("research/delete/" + r.session_id, {});
                      setDeleteId("");
                      await loadSaved(0);
                    })
                  }
                >
                  Confirm removal
                </button>
              )}
            </p>
          ))}
        </section>
      )}
      <p className="muted">
        Export or explicitly save before leaving this page.
      </p>
      {message && <p role="status">{message}</p>}
    </>
  );
}
