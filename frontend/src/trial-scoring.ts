export const trialTypes = [
  "Phrase",
  "Idle",
  "Natural",
  "Short",
  "Long",
] as const;
export type Kind = (typeof trialTypes)[number];
export type Conditions = {
  lighting: string;
  glasses: string;
  distance: string;
  head_angle: string;
};
export type Outcome = ReturnType<typeof score>;
export type Run = ReturnType<typeof beginRun>;

export function editDistance(a: ArrayLike<string>, b: ArrayLike<string>) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    const next = [i + 1];
    for (let j = 0; j < b.length; j++)
      next.push(
        Math.min(next[j] + 1, row[j + 1] + 1, row[j] + Number(a[i] !== b[j])),
      );
    row = next;
  }
  return row[b.length];
}
const round = (n: number) => Number(n.toFixed(3));
export function beginRun(
  participant: string,
  type: Kind,
  target: string,
  classifier: string,
  calibration_id: string,
  conditions: Conditions,
  now = performance.now(),
) {
  const iso = new Date().toISOString();
  return {
    participant,
    type,
    target: type === "Phrase" ? target : "",
    classifier,
    calibration_id,
    ...conditions,
    session_id: crypto.randomUUID(),
    consent_at: iso,
    started_at: iso,
    start: now,
    last: now,
    tracked: false,
    startedFrames: false,
    paused: false,
    pauseAt: 0,
    pausedMs: 0,
    trackedMs: 0,
    losses: [] as number[],
    counts: {
      natural: 0,
      short: 0,
      long: 0,
      uncertain: 0,
      command: 0,
      missed: 0,
    },
    symbolAt: null as number | null,
    latencyMs: 0,
    commits: 0,
  };
}
export function elapsed(r: Run, now = performance.now()) {
  return (r.paused ? r.pauseAt : now) - r.start - r.pausedMs;
}
export function observe(
  r: Run,
  tracked: boolean,
  kind?: string,
  now = performance.now(),
) {
  if (r.paused) return;
  const delta = now - r.last;
  if (r.tracked && tracked && delta <= 450) r.trackedMs += delta;
  if (
    r.startedFrames &&
    ((r.tracked && !tracked) || (r.tracked && delta > 450))
  ) {
    r.losses.push(round(elapsed(r, now) / 1000));
    r.symbolAt = null;
  }
  r.startedFrames = true;
  r.tracked = tracked;
  r.last = now;
  if (!tracked || !kind) return;
  if (
    kind === "natural" ||
    kind === "short" ||
    kind === "long" ||
    kind === "uncertain" ||
    kind === "command"
  )
    r.counts[kind]++;
  if (kind === "short" || kind === "long") r.symbolAt = now;
}
export function togglePause(r: Run, now = performance.now()) {
  if (r.paused) {
    r.pausedMs += now - r.pauseAt;
    r.last = now;
    r.startedFrames = false;
    r.tracked = false;
  } else r.pauseAt = now;
  r.paused = !r.paused;
  r.symbolAt = null;
}
export function committed(r: Run, now = performance.now()) {
  if (r.symbolAt !== null && !r.paused && r.type === "Phrase") {
    r.latencyMs += now - r.symbolAt;
    r.commits++;
    r.symbolAt = null;
  }
}
export function score(r: Run, output: string, now = performance.now()) {
  const ms = elapsed(r, now),
    phrase = r.type === "Phrase",
    actual = phrase ? output.trim() : "",
    errors = editDistance(r.target, actual);
  const expectedWords = r.target.split(/\s+/),
    actualWords = actual ? actual.split(/\s+/) : [];
  return {
    participant: r.participant,
    type: r.type,
    started_at: r.started_at,
    classifier: r.classifier,
    target: r.target,
    output: actual,
    seconds: round(ms / 1000),
    tracked_seconds: round(r.trackedMs / 1000),
    tracking_losses: r.losses.length,
    rejected_events: r.counts.uncertain,
    command_events: r.counts.command,
    detected_symbols: r.counts.short + r.counts.long,
    edit_distance: phrase ? errors : "",
    character_error_percent: phrase
      ? round((100 * errors) / r.target.length)
      : "",
    output_characters_per_minute:
      phrase && ms > 0 ? round((actual.length * 60000) / ms) : "",
    idle_symbols_per_tracked_minute:
      r.type === "Idle" && r.trackedMs > 0
        ? round(((r.counts.short + r.counts.long) * 60000) / r.trackedMs)
        : "",
    session_id: r.session_id,
    consent_at: r.consent_at,
    calibration_id: r.calibration_id,
    lighting: r.lighting,
    glasses: r.glasses,
    distance: r.distance,
    head_angle: r.head_angle,
    word_error_percent: phrase
      ? round(
          (100 * editDistance(expectedWords, actualWords)) /
            expectedWords.length,
        )
      : "",
    words_per_minute:
      phrase && ms > 0 ? round((actualWords.length * 60000) / ms) : "",
    tracking_available_percent: ms > 0 ? round((100 * r.trackedMs) / ms) : "",
    mean_commit_latency_ms: r.commits ? round(r.latencyMs / r.commits) : "",
    natural_events: r.counts.natural,
    short_events: r.counts.short,
    long_events: r.counts.long,
    missed_events: r.counts.missed,
    interruptions: r.losses.join(";"),
  };
}
export function classRates(
  records: Outcome[],
  label: "natural" | "short" | "long",
) {
  const classified = records.filter((r) =>
      ["Natural", "Short", "Long"].includes(r.type),
    ),
    own = classified.filter((r) => r.type.toLowerCase() === label);
  const tp = own.reduce(
    (a, r) =>
      a +
      r[
        (label + "_events") as "natural_events" | "short_events" | "long_events"
      ],
    0,
  );
  const predicted = classified.reduce(
    (a, r) =>
      a +
      r[
        (label + "_events") as "natural_events" | "short_events" | "long_events"
      ],
    0,
  );
  const prompted = own.reduce(
    (a, r) =>
      a +
      r.natural_events +
      r.short_events +
      r.long_events +
      r.rejected_events +
      r.command_events +
      r.missed_events,
    0,
  );
  return {
    precision: predicted ? round(tp / predicted) : null,
    recall: prompted ? round(tp / prompted) : null,
    prompted,
  };
}
