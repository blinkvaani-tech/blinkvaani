import type { Cal } from "./shared";

export type CueKind =
  | "dot"
  | "dash"
  | "command"
  | "commit"
  | "erase"
  | "tick_short"
  | "tick_long"
  | "tick_command";

let audioCtx: AudioContext | null = null;

function ensureContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio(): void {
  try {
    ensureContext();
  } catch {
    // Ignore audio initialization denials in headless or restricted contexts.
  }
}

function tone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType = "sine",
  peakGain = 0.06,
): void {
  const start = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peakGain, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.01);
}

export function playCue(kind: CueKind, enabled = true): void {
  if (!enabled) return;
  try {
    const ctx = ensureContext();
    if (!ctx) return;
    switch (kind) {
      case "dot":
      case "tick_short":
        tone(ctx, 587, 0, 0.075, "sine", 0.06);
        break;
      case "dash":
      case "tick_long":
        tone(ctx, 440, 0, 0.16, "triangle", 0.065);
        break;
      case "command":
      case "tick_command":
        tone(ctx, 523, 0, 0.07, "sine", 0.055);
        tone(ctx, 784, 0.085, 0.1, "sine", 0.065);
        break;
      case "commit":
        tone(ctx, 659, 0, 0.06, "sine", 0.05);
        break;
      case "erase":
        tone(ctx, 330, 0, 0.07, "sine", 0.045);
        break;
    }
  } catch {
    // Non-critical feedback must never interrupt communication flows.
  }
}

export type HoldZone = "ready" | "natural" | "short" | "long" | "command";

export function classifyHoldStage(
  holdSeconds: number,
  closed: boolean,
  cal: Cal,
): { stage: number; zone: HoldZone } {
  if (!closed && holdSeconds <= 0) {
    return { stage: 0, zone: "ready" };
  }
  if (holdSeconds >= cal.command) {
    return { stage: 3, zone: "command" };
  }
  if (holdSeconds >= cal.long) {
    return { stage: 2, zone: "long" };
  }
  if (holdSeconds >= cal.short) {
    return { stage: 1, zone: "short" };
  }
  return { stage: 0, zone: "natural" };
}
