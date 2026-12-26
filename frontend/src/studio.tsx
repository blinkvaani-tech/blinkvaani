import React, { useEffect, useRef, useState } from "react";
import {
  api,
  Cal,
  csv,
  defaults,
  download,
  isHostedRemote,
  phrases,
  speak,
  StudioProps,
  words,
} from "./shared";
import {
  formatBrowserCameraError,
  type Point2D,
  startBrowserMediaPipeCamera,
} from "./browser-vision";
import { classifyHoldStage, playCue, unlockAudio } from "./audio-cues";
import { complete, predict, sentences, translatePhrase } from "./language";
import { TrialPanel, useTrial } from "./trials";
import { label } from "./ui-language";
type EventData = {
  [feature: string]: string | number;
  kind: string;
  duration: number;
  min_ratio: number;
  mean_ratio: number;
};
type Frame = {
  quality?: string;
  warning?: string;
  fps?: number | null;
  blink_count?: number;
  blink_rate?: number | null;
  left?: number | null;
  right?: number | null;
  classifier?: string;
  eye: number | null;
  closed: boolean;
  hold_seconds?: number;
  landmarks?: { left: Point2D[]; right: Point2D[] };
  event?: EventData;
  preview: string;
  error?: string;
};
type Props = StudioProps & { page: string };
const extended = [
  "max_ratio",
  "std_ratio",
  "left_ratio",
  "right_ratio",
  "symmetry",
  "closure_speed",
  "reopening_speed",
  "samples",
];
const lessons: Record<string, string[]> = {
  Beginner: ["HI", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"],
  Numbers: "0123456789".split(""),
  Intermediate: ["HELLO", "WATER", "FAMILY", "THANK YOU"],
  Advanced: ["PLEASE CALL MY FAMILY", "I NEED WATER", "HELLO, HOW ARE YOU?"],
};
export function Studio({
  prefs,
  savePrefs,
  portal,
  morse,
  notice,
  refresh,
  page,
}: Props) {
  const t = (value: string) => label(value, prefs.uiLanguage || "en-US");
  const fieldTrial = page === "Field trials",
    trial = useTrial();
  const [classifier, setClassifier] = useState("");
  const [profileName, setProfileName] = useState(
      prefs.calibrationName || "Default",
    ),
    [lesson, setLesson] = useState("Beginner");
  const [trace, setTrace] = useState<(number | null)[]>([]),
    [signal, setSignal] = useState<Partial<Frame>>({});
  const sessionLogged = useRef(false),
    spoken = useRef("");
  const calibrating = page === "Calibration",
    training = page === "Collect blink data",
    practice = page === "Practice";
  const hostedRemote = isHostedRemote();
  const [cameraEngine, setCameraEngine] = useState<"local" | "browser">(() =>
    hostedRemote ? "browser" : "local",
  );
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const browserStopRef = useRef<(() => void) | null>(null);
  const browserSeqRef = useRef(0);
  const holdStageRef = useRef(0);
  const audioEnabled = prefs.audioCues !== false;
  const isGuestDraftPage =
    !portal && (page === "Live demo" || page === "Virtual keyboard");
  const [cal, setCal] = useState<Cal>({ ...defaults, ...prefs.calibration });
  const [active, setActive] = useState(false),
    [preview, setPreview] = useState(""),
    [eye, setEye] = useState<number | null>(null),
    [holdSeconds, setHoldSeconds] = useState(0),
    [holdClosed, setHoldClosed] = useState(false),
    [status, setStatus] = useState("Camera off");
  const initialDraft = "";
  const [draft, setDraft] = useState(initialDraft),
    [symbols, setSymbols] = useState(""),
    [mode, setMode] = useState(
      page === "Virtual keyboard" ? "scan" : "compose",
    ),
    [selection, setSelection] = useState(0);
  const [last, setLast] = useState("Waiting"),
    [stage, setStage] = useState("open"),
    [participant, setParticipant] = useState(""),
    [consent, setConsent] = useState(false);
  const [samples, setSamples] = useState<Record<string, number[]>>({
    open: [],
    natural: [],
    short: [],
    long: [],
  });
  const [records, setRecords] = useState<(string | number)[][]>([]),
    [recipient, setRecipient] = useState(0),
    [target, setTarget] = useState("HI");
  const [confirm, setConfirm] = useState(""),
    [pending, setPending] = useState(false);
  const socket = useRef<WebSocket | null>(null),
    timing = useRef({ symbolAt: 0, wordAt: 0 }),
    started = useRef(performance.now()),
    draftRef = useRef(initialDraft),
    symbolsRef = useRef("");
  const modeRef = useRef(mode),
    scanRef = useRef(0),
    busy = useRef(false),
    freezeScan = useRef(false);
  const process = useRef<(frame: Frame) => void>(() => {}),
    lang = prefs.language || "en-US";
  const choices = [
    ...new Set([
      ...(prefs.favoritePhrases || []),
      ...(prefs.phrases || []),
      ...(phrases[lang] || phrases["en-US"]),
    ]),
  ];
  const acceptedLinks = (portal?.links || []).filter((l) => l.accepted);
  const allowShare =
    portal?.me.role === "user" && acceptedLinks.length > 0;
  const selectedRecipient =
    acceptedLinks.find((l) => l.id === recipient)?.id ||
    acceptedLinks[0]?.id ||
    0;
  const undo = useRef<string[]>([]),
    redo = useRef<string[]>([]);
  function syncGuestDraft(value: string) {
    if (!isGuestDraftPage) return;
    if (value) sessionStorage.setItem("blink-guest-draft", value);
    else sessionStorage.removeItem("blink-guest-draft");
  }
  function text(value: string) {
    value = value.slice(0, 2000);
    if (draftRef.current === value) return;
    undo.current.push(draftRef.current);
    if (undo.current.length > 80) undo.current.shift();
    redo.current = [];
    draftRef.current = value;
    setDraft(value);
    syncGuestDraft(value);
  }
  function code(value: string) {
    symbolsRef.current = value;
    setSymbols(value);
  }
  function switchMode(value: string) {
    modeRef.current = value;
    setMode(value);
    scanRef.current = 0;
    setSelection(0);
    timing.current = { symbolAt: 0, wordAt: 0 };
  }
  function finish() {
    const seq = symbolsRef.current;
    if (!seq) return;
    const letter = Object.keys(morse).find((k) => morse[k] === seq);
    if (letter) {
      if (fieldTrial) trial.committed();
      text(draftRef.current + letter);
      setLast(letter + " · " + seq);
      playCue("commit", audioEnabled);
    } else {
      setLast("Unknown sequence " + seq + " — try again");
    }
    code("");
    timing.current.symbolAt = 0;
  }
  function input(symbol: string, manual = true) {
    if (symbolsRef.current.length >= 6) {
      setLast("Finish or delete the current letter");
      return;
    }
    code(symbolsRef.current + symbol);
    timing.current = { symbolAt: performance.now(), wordAt: performance.now() };
    setLast(symbol === "." ? "Short blink" : "Long blink");
    if (manual || holdStageRef.current === 0) {
      playCue(symbol === "." ? "dot" : "dash", audioEnabled);
    }
  }
  function erase() {
    playCue("erase", audioEnabled);
    if (symbolsRef.current) code(symbolsRef.current.slice(0, -1));
    else text(draftRef.current.slice(0, -1));
  }
  function drawEyeOverlay(landmarks?: { left: Point2D[]; right: Point2D[] }) {
    const canvas = overlayRef.current;
    if (!canvas) return;
    const video = videoRef.current;
    const w = video?.videoWidth || 640;
    const h = video?.videoHeight || 480;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    if (!landmarks) return;
    ctx.strokeStyle = "#14B8A6";
    ctx.fillStyle = "rgba(20, 184, 166, 0.16)";
    ctx.lineWidth = Math.max(1.5, w / 260);
    for (const pts of [landmarks.left, landmarks.right]) {
      if (!pts.length) continue;
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const px = p.x * w;
        const py = p.y * h;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  function close() {
    browserSeqRef.current += 1;
    holdStageRef.current = 0;
    setHoldSeconds(0);
    setHoldClosed(false);
    drawEyeOverlay(undefined);
    code("");
    setSignal({});
    setTrace([]);
    sessionLogged.current = false;
    if (trial.run.current) {
      trial.abort();
      notice("Trial discarded because the camera disconnected.");
    }
    setClassifier("");
    freezeScan.current = false;
    const s = socket.current;
    socket.current = null;
    if (s && s.readyState < 2) s.close();
    const stopBrowser = browserStopRef.current;
    browserStopRef.current = null;
    if (stopBrowser) stopBrowser();
    setActive(false);
    setPreview("");
    setEye(null);
    setStatus("Camera off");
    timing.current = { symbolAt: 0, wordAt: 0 };
  }
  async function start() {
    if (active || socket.current || browserStopRef.current) return;
    if (audioEnabled) unlockAudio();
    if (cameraEngine === "browser" || hostedRemote) {
      if (!videoRef.current) return;
      const seq = ++browserSeqRef.current;
      setStatus("Requesting browser camera…");
      setActive(true);
      try {
        const stopFn = await startBrowserMediaPipeCamera({
          videoElement: videoRef.current,
          calibration: cal,
          resolution: prefs.resolution || 640,
          useModelRequested: !training && !calibrating && prefs.model === true,
          onStatus: (message) => {
            if (browserSeqRef.current === seq) setStatus(message);
          },
          onFrame: (bf) => {
            if (browserSeqRef.current === seq) {
              process.current({ ...bf, preview: "" });
            }
          },
          onError: (message) => {
            if (browserSeqRef.current !== seq) return;
            close();
            setStatus(message);
          },
        });
        if (browserSeqRef.current !== seq) {
          stopFn();
          return;
        }
        browserStopRef.current = stopFn;
      } catch (err) {
        if (browserSeqRef.current !== seq) return;
        close();
        setStatus(formatBrowserCameraError(err));
      }
      return;
    }
    const s = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/api/camera",
    );
    socket.current = s;
    setStatus("Opening camera…");
    s.onopen = () => {
      s.send(
        JSON.stringify({
          calibration: cal,
          index: prefs.index || 0,
          resolution: prefs.resolution || 640,
          model: !training && !calibrating && prefs.model === true,
        }),
      );
      setActive(true);
    };
    s.onmessage = (e) => {
      if (socket.current !== s) return;
      const f: Frame = JSON.parse(e.data);
      if (f.error) {
        close();
        setStatus(f.error);
        return;
      }
      process.current(f);
    };
    s.onerror = () => {
      if (socket.current === s) {
        close();
        setStatus(
          "Camera service unavailable. Open the app on the camera laptop.",
        );
      }
    };
    s.onclose = () => {
      if (socket.current === s) {
        close();
        setStatus("Camera disconnected");
      }
    };
  }
  useEffect(() => {
    window.speechSynthesis?.getVoices();
    return () => {
      const s = socket.current;
      socket.current = null;
      s?.close();
      const stopBrowser = browserStopRef.current;
      browserStopRef.current = null;
      stopBrowser?.();
    };
  }, []);
  const [keyboard, setKeyboard] = useState(page === "Virtual keyboard");
  const personal = [
    ...(prefs.phrases || []),
    ...(portal?.messages || []).slice(0, 30).map((m) => m.body),
  ];
  const suggestions = predict(draft, personal, lang);
  const completions = sentences(draft, personal, lang);
  const [row, setRow] = useState<number | null>(null);
  function nextLesson() {
    const list = lessons[lesson];
    setTarget(list[(list.indexOf(target) + 1) % list.length]);
    text("");
    code("");
    started.current = performance.now();
  }
  async function action(id: string) {
    if (busy.current) return;
    try {
      if (id === "Cancel") {
        setConfirm("");
        return;
      }
      if (id === "Confirm") {
        if (!confirm) return;
        id = "confirmed:" + confirm;
        setConfirm("");
      }
      if (["Clear", "Share", "Request help"].includes(id)) {
        setConfirm(id);
        scanRef.current = 0;
        setSelection(0);
        return;
      }
      if (id === "Compose") {
        setRow(null);
        setKeyboard(false);
        switchMode("compose");
        return;
      }
      if (id === "Keyboard") {
        setRow(null);
        setKeyboard(true);
        switchMode("scan");
        return;
      }
      if (id === "Controls") {
        switchMode("scan");
        return;
      }
      if (id === "Undo" || id === "Redo") {
        const from = id === "Undo" ? undo : redo,
          to = id === "Undo" ? redo : undo;
        if (from.current.length) {
          to.current.push(draftRef.current);
          draftRef.current = from.current.pop()!;
          setDraft(draftRef.current);
          syncGuestDraft(draftRef.current);
          code("");
          timing.current = { symbolAt: 0, wordAt: 0 };
        }
        return;
      }
      if (id === "Next exercise") {
        nextLesson();
        return;
      }
      if (id === "Stop speech") {
        window.speechSynthesis?.cancel();
        return;
      }
      if (id === "Replay") {
        speak(spoken.current, lang, prefs, notice);
        return;
      }
      if (id === "Copy") {
        finish();
        await navigator.clipboard.writeText(draftRef.current);
        notice("Message copied.");
        return;
      }
      if (id === "Download") {
        finish();
        if (!draftRef.current.trim()) throw Error("Compose a message first.");
        download(
          "blinkvaani-message.txt",
          draftRef.current,
          "text/plain;charset=utf-8",
        );
        notice("Message downloaded.");
        return;
      }
      if (id === "Enter") {
        finish();
        text(draftRef.current + "\n");
        return;
      }
      if (id.startsWith("Sentence: ")) {
        text(id.slice(10));
        return;
      }
      if (id === "Pause") {
        setKeyboard(false);
        switchMode("paused");
        return;
      }
      if (id === "Resume") {
        switchMode("scan");
        return;
      }
      if (id === "Delete") {
        erase();
        return;
      }
      if (id === "Finish letter") {
        finish();
        return;
      }
      if (id === "Space") {
        timing.current.wordAt = 0;
        finish();
        text(draftRef.current.trimEnd() + " ");
        return;
      }
      if (id === "confirmed:Clear") {
        timing.current = { symbolAt: 0, wordAt: 0 };
        text("");
        code("");
        return;
      }
      if (id.startsWith("Key ")) {
        text(draftRef.current + id.slice(4));
        return;
      }
      if (id.startsWith("Phrase: ")) {
        text((draftRef.current.trim() + " " + id.slice(8)).trim());
        return;
      }
      if (id.startsWith("Word: ")) {
        text(complete(draftRef.current, id.slice(6)));
        return;
      }
      finish();
      if (id === "Translate") {
        busy.current = true;
        setPending(true);
        const original = draftRef.current;
        const translated =
          translatePhrase(original, lang) ||
          (
            await api("translate", {
              text: original,
              value: lang.split("-")[0],
            })
          ).text;
        if (draftRef.current === original) text(translated);
        return;
      }
      if (id === "Speak") {
        speak(draftRef.current, lang, prefs, notice);
        spoken.current = draftRef.current;
        return;
      }
      busy.current = true;
      setPending(true);
      if (id === "Save") {
        await api("action/save", { text: draftRef.current });
        notice("Saved to your private history.");
      }
      if (id === "confirmed:Share" || id === "confirmed:Request help") {
        await api("action/" + (id === "confirmed:Share" ? "share" : "help"), {
          target: selectedRecipient,
          text:
            id === "confirmed:Share" ? draftRef.current : "Please assist me.",
        });
        notice("Delivered to the selected caregiver.");
      }
      if (id === "Score attempt") {
        const value = draftRef.current.trim().toUpperCase(),
          seconds = (performance.now() - started.current) / 1000;
        if (!value) throw Error("Enter the practice phrase first.");
        if (portal?.me.role === "user")
          await api("action/practice", { value: target, text: value, seconds });
        notice(
          (value === target
            ? "Matched"
            : "Expected " + target + ", received " + value) +
            " · " +
            seconds.toFixed(1) +
            " seconds",
        );
        if (value === target) nextLesson();
        else {
          text("");
          code("");
        }
        started.current = performance.now();
      }
      await refresh();
    } catch (e) {
      notice(String((e as Error).message));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  const actions = confirm
    ? ["Confirm", "Cancel"]
    : mode === "paused"
      ? ["Resume"]
      : keyboard
        ? [
            "Compose",
            "Space",
            "Delete",
            "Speak",
            "Enter",
            "Clear",
            "Pause",
            ...suggestions.map((s) => "Word: " + s),
            ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
              .split("")
              .map((c) => "Key " + c),
          ]
        : [
            "Compose",
            "Speak",
            "Space",
            "Delete",
            "Finish letter",
            "Keyboard",
            "Undo",
            "Redo",
            "Copy",
            "Download",
            "Stop speech",
            "Replay",
            "Pause",
            "Clear",
            "Translate",
            ...(portal?.me.role === "user" ? ["Save"] : []),
            ...(allowShare ? ["Share", "Request help"] : []),
            ...(practice ? ["Score attempt", "Next exercise"] : []),
            ...suggestions.map((s) => "Word: " + s),
            ...completions.map((s) => "Sentence: " + s),
            ...choices.map((s) => "Phrase: " + s),
          ];
  const rows =
    prefs.rowScan !== false && keyboard && !confirm && mode === "scan";
  const rowSize = 6,
    rowCount = Math.ceil(actions.length / rowSize);
  const scanCount = rows
    ? row === null
      ? rowCount
      : Math.min(rowSize, actions.length - row * rowSize)
    : actions.length;
  useEffect(() => {
    if (mode !== "scan") return;
    const t = setInterval(
      () => {
        if (freezeScan.current || busy.current) return;
        scanRef.current = (scanRef.current + 1) % scanCount;
        setSelection(scanRef.current);
      },
      (prefs.scan || 1.5) * 1000,
    );
    return () => clearInterval(t);
  }, [mode, scanCount, prefs.scan, confirm, keyboard, row]);
  process.current = (f) => {
    setSignal({
      quality: f.quality,
      warning: f.warning,
      left: f.left,
      right: f.right,
      fps: f.fps,
      blink_count: f.blink_count,
      blink_rate: f.blink_rate,
    });
    setTrace((old) => [...old.slice(-79), f.eye]);
    if (
      !sessionLogged.current &&
      f.eye !== null &&
      portal?.me.role === "user" &&
      page === "Live communication"
    ) {
      sessionLogged.current = true;
      void api("action/start-session", { value: crypto.randomUUID() }).catch(
        (e) => notice(e.message),
      );
    }
    if (fieldTrial) {
      setClassifier(f.classifier || "");
      trial.frame(f.eye !== null, f.event?.kind);
    }
    freezeScan.current = f.closed || f.eye === null;
    setEye(f.eye);
    setPreview(f.preview);
    if (cameraEngine === "browser" || hostedRemote) {
      drawEyeOverlay(f.landmarks);
    }
    const held =
      f.eye !== null && typeof f.hold_seconds === "number" ? f.hold_seconds : 0;
    const isClosed = f.eye !== null && f.closed;
    setHoldSeconds(held);
    setHoldClosed(isClosed);
    if (isClosed && held > 0) {
      const { stage: nextStage } = classifyHoldStage(held, true, cal);
      if (nextStage > holdStageRef.current) {
        if (nextStage === 1) playCue("tick_short", audioEnabled);
        else if (nextStage === 2) playCue("tick_long", audioEnabled);
        else if (nextStage === 3) playCue("tick_command", audioEnabled);
        holdStageRef.current = nextStage;
      }
    }
    setStatus(
      f.eye === null
        ? f.quality || "Tracking lost · face the camera"
        : f.closed
          ? "Eyes closed"
          : "Eyes open",
    );
    if (f.eye === null) {
      holdStageRef.current = 0;
      timing.current = { symbolAt: 0, wordAt: 0 };
      if (symbolsRef.current) {
        code("");
        setLast("Tracking lost · re-enter the current letter");
      }
      return;
    }
    try {
    if (calibrating || training) {
      if (calibrating && stage === "open" && !f.closed) {
        const v = f.eye;
        setSamples((s) =>
          s.open.length >= 50 ? s : { ...s, open: [...s.open, v] },
        );
      }
      if (f.event) {
        const e = f.event;
        setLast(e.duration.toFixed(2) + " s");
        if (stage !== "open") {
          if (calibrating)
            setSamples((s) => ({ ...s, [stage]: [...s[stage], e.duration] }));
          if (
            training &&
            consent &&
            /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(participant.trim())
          )
            setRecords((r) => [
              ...r,
              [
                participant.trim(),
                stage,
                e.duration,
                e.min_ratio,
                e.mean_ratio,
                cal.short,
                cal.long,
                ...extended.map((key) => e[key] ?? ""),
              ],
            ]);
        }
      }
      return;
    }
    const e = f.event;
    if (
      fieldTrial &&
      (!trial.run.current ||
        trial.run.current.paused ||
        trial.run.current.type !== "Phrase" ||
        e?.kind === "command")
    )
      return;
    if (e?.kind === "command") {
      if (holdStageRef.current < 3) playCue("command", audioEnabled);
      setKeyboard(false);
      setConfirm("");
      switchMode(modeRef.current === "scan" ? "compose" : "scan");
      setLast("Control mode changed");
      return;
    }
    if (modeRef.current === "paused") return;
    if (modeRef.current === "scan") {
      if (e?.kind === "short" || e?.kind === "long") {
        if (holdStageRef.current === 0) {
          playCue(e.kind === "short" ? "dot" : "dash", audioEnabled);
        }
        if (rows && row === null) {
          setRow(scanRef.current % rowCount);
          scanRef.current = 0;
          setSelection(0);
        } else {
          const idx = rows
            ? row! * rowSize + (scanRef.current % scanCount)
            : scanRef.current % actions.length;
          void action(actions[idx]);
          if (rows) {
            setRow(null);
            scanRef.current = 0;
            setSelection(0);
          }
        }
      }
      return;
    }
    if (e?.kind === "uncertain") setLast("Uncertain closure discarded");
    if (e?.kind === "short" || e?.kind === "long") {
      input(e.kind === "short" ? "." : "-", false);
      return;
    }
    const t = timing.current,
      now = performance.now();
    if (f.closed) return;
    if (t.symbolAt && now - t.symbolAt >= cal.gap * 1000) finish();
    if (t.wordAt && now - t.wordAt >= cal.word * 1000) {
      if (draftRef.current && !draftRef.current.endsWith(" "))
        text(draftRef.current + " ");
      t.wordAt = 0;
    }
    } finally {
      if (!isClosed) holdStageRef.current = 0;
    }
  };
  function derive() {
    const median = (a: number[]) =>
      [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
    if (
      samples.open.length < 5 ||
      ["natural", "short", "long"].some((k) => samples[k].length < 3)
    ) {
      notice("Collect open-eye samples and three examples of each blink.");
      return;
    }
    const n = median(samples.natural),
      s = median(samples.short),
      l = median(samples.long);
    if (!(n < s && s < l)) {
      notice(
        "Durations overlap. Repeat with a more distinct intentional blink.",
      );
      return;
    }
    const ordered = (group: number[]) => [...group].sort((a, b) => a - b);
    const band = (group: number[], q: number) =>
      ordered(group)[Math.floor((group.length - 1) * q)];
    if (
      band(samples.natural, 0.8) >= band(samples.short, 0.2) ||
      band(samples.short, 0.8) >= band(samples.long, 0.2)
    ) {
      notice(
        "The central blink-duration ranges overlap. Repeat the exercises at a more distinct pace.",
      );
      return;
    }
    const next = {
      ...cal,
      closed: +(median(samples.open) * 0.68).toFixed(3),
      short: +((n + s) / 2).toFixed(3),
      long: +((s + l) / 2).toFixed(3),
      command: +Math.min(5, Math.max(cal.command, l + 0.55)).toFixed(3),
    };
    setCal(next);
    close();
    notice("Calibration calculated. Save it before opening the studio.");
  }
  return (
    <>
      <header className="pagehead">
        <div>
          <small>BLINKVAANI / WORKSPACE</small>
          <h1>
            {t(
              fieldTrial
                ? "Field trials"
                : calibrating
                  ? "Eye calibration"
                  : training
                    ? "Collect blink data"
                    : practice
                      ? "Morse practice"
                      : page === "Virtual keyboard"
                        ? "Virtual keyboard"
                        : "Communication studio",
            )}
          </h1>
        </div>
      </header>
      <div className="studio">
        <section className="card camera">
          <div className="row">
            <h2>{t("Camera")}</h2>
            <span className="status">{active ? "● Live" : "○ Offline"}</span>
          </div>
          <div className="view">
            <video
              ref={videoRef}
              playsInline
              muted
              aria-label="Browser camera preview"
              style={{
                display:
                  (cameraEngine === "browser" || hostedRemote) && active
                    ? "block"
                    : "none",
                width: "100%",
                height: "100%",
                objectFit: "contain",
                transform: "scaleX(-1)",
              }}
            />
            <canvas
              ref={overlayRef}
              className="eye-overlay"
              aria-hidden="true"
              style={{
                display:
                  (cameraEngine === "browser" || hostedRemote) && active
                    ? "block"
                    : "none",
              }}
            />
            {preview ? (
              <img
                alt="Local camera preview"
                src={"data:image/jpeg;base64," + preview}
              />
            ) : !(cameraEngine === "browser" || hostedRemote) || !active ? (
              <div className="eyeicon" role="img" aria-label="Camera preview">
                <svg viewBox="0 0 112 60" aria-hidden="true">
                  <path d="M5 30 Q56 -22 107 30 Q56 82 5 30Z" />
                  <circle cx="56" cy="30" r="14" />
                </svg>
              </div>
            ) : null}
          </div>
          <p role="status">
            {t(status)}
            {eye !== null ? " · EAR " + eye.toFixed(3) : ""}
          </p>
          {active && (
            <>
              <svg
                role="img"
                aria-label="Recent eye aspect ratio over time"
                viewBox="0 0 240 48"
                style={{
                  width: "100%",
                  height: 58,
                  color: "var(--ink, #329273)",
                }}
              >
                <path
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  d={trace
                    .map((v, i) =>
                      v === null
                        ? ""
                        : (i === 0 || trace[i - 1] === null ? "M" : "L") +
                          i * 3 +
                          " " +
                          (47 - Math.min(0.7, v) * 65),
                    )
                    .join(" ")}
                />
              </svg>
              {(() => {
                const { zone } = classifyHoldStage(holdSeconds, holdClosed, cal);
                const maxSec = Math.max(cal.command, 0.5);
                const pct = Math.min(
                  100,
                  Math.round((holdSeconds / maxSec) * 100),
                );
                const shortPct = Math.min(
                  96,
                  Math.round((cal.short / maxSec) * 100),
                );
                const longPct = Math.min(
                  98,
                  Math.round((cal.long / maxSec) * 100),
                );
                const zoneText =
                  zone === "command"
                    ? "Mode switch zone"
                    : zone === "long"
                      ? "Dash zone"
                      : zone === "short"
                        ? "Dot zone"
                        : zone === "natural"
                          ? "Natural blink"
                          : "Ready";
                return (
                  <div
                    className="hold-meter"
                    role="group"
                    aria-label="Live blink hold duration meter"
                  >
                    <div className="hold-head">
                      <span>{t("Hold duration")}</span>
                      <strong>
                        {holdSeconds.toFixed(2)} s · {t(zoneText)}
                      </strong>
                    </div>
                    <div className="hold-track">
                      <div
                        className={"hold-fill hold-" + zone}
                        style={{ width: pct + "%" }}
                      />
                      <span
                        className="hold-mark"
                        style={{ left: shortPct + "%" }}
                        title={`Dot ≥ ${cal.short.toFixed(2)} s`}
                      />
                      <span
                        className="hold-mark"
                        style={{ left: longPct + "%" }}
                        title={`Dash ≥ ${cal.long.toFixed(2)} s`}
                      />
                    </div>
                    <div className="hold-scale" aria-hidden="true">
                      <span>Dot {cal.short.toFixed(2)}s</span>
                      <span>Dash {cal.long.toFixed(2)}s</span>
                      <span>Mode {cal.command.toFixed(2)}s</span>
                    </div>
                  </div>
                );
              })()}
              <p>
                Left EAR {signal.left?.toFixed(3) ?? "—"} · Right EAR{" "}
                {signal.right?.toFixed(3) ?? "—"} · {signal.fps ?? "—"} fps
              </p>
              <p>
                {signal.blink_count ?? 0} blinks · {signal.blink_rate ?? "—"}{" "}
                blinks/min
              </p>
              {signal.warning && <p>{signal.warning}</p>}
            </>
          )}
          {!hostedRemote && (
            <label>
              Vision engine
              <select
                disabled={active}
                value={cameraEngine}
                onChange={(e) =>
                  setCameraEngine(e.target.value as "local" | "browser")
                }
              >
                <option value="local">Desktop Dlib + OpenCV (Localhost)</option>
                <option value="browser">Browser MediaPipe (Webcam API)</option>
              </select>
            </label>
          )}
          <div className="buttons">
            <button
              className="primary"
              onClick={() =>
                active || socket.current || browserStopRef.current
                  ? close()
                  : void start()
              }
            >
              {t(active ? "Stop camera" : "Start camera")}
            </button>
            <button
              type="button"
              aria-pressed={audioEnabled}
              onClick={() => {
                const next = !audioEnabled;
                if (next) unlockAudio();
                void savePrefs({ ...prefs, audioCues: next });
              }}
            >
              {t(audioEnabled ? "Audio cues: On" : "Audio cues: Muted")}
            </button>
          </div>
          {hostedRemote || cameraEngine === "browser" ? (
            <p className="muted">
              Browser MediaPipe processes webcam landmarks locally in this
              browser; video stays on your device. Uses calibrated browser
              timing rules (desktop Dlib models require independent validation).
            </p>
          ) : (
            <p className="muted">
              Video stays on this laptop. Position one face in view.
            </p>
          )}
        </section>
        <section className="card">
          {fieldTrial ? (
            <TrialPanel
              trial={trial}
              ready={active && eye !== null}
              classifier={classifier}
              calibrationId={profileName + " / " + Object.values(cal).join("-")}
              signedIn={
                portal?.me.role === "user" || portal?.me.role === "admin"
              }
              onPauseChange={() => {
                code("");
                timing.current = { symbolAt: 0, wordAt: 0 };
              }}
              draft={draft}
              symbols={symbols}
              onBegin={() => {
                text("");
                code("");
                switchMode("compose");
              }}
              onFinish={() => {
                finish();
                trial.finish(draftRef.current);
              }}
            />
          ) : (
            <>
              <h2>
                {t(
                  training
                    ? "Labelled events"
                    : calibrating
                      ? "Personal thresholds"
                      : "Message composer",
                )}
              </h2>
              {training || calibrating ? (
                <>
                  {training && (
                    <>
                      <label>
                        Participant code
                        <input
                          value={participant}
                          onChange={(e) => setParticipant(e.target.value)}
                          maxLength={40}
                          pattern="[A-Za-z0-9][A-Za-z0-9_-]{0,39}"
                        />
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={consent}
                          onChange={(e) => setConsent(e.target.checked)}
                        />{" "}
                        Participant agreed to feature collection
                      </label>
                    </>
                  )}
                  <label>
                    Current exercise
                    <select
                      value={stage}
                      onChange={(e) => setStage(e.target.value)}
                    >
                      {(training
                        ? ["open", "natural", "short", "long", "uncertain"]
                        : ["open", "natural", "short", "long"]
                      ).map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                  </label>
                  {calibrating && (
                    <p>
                      <strong>
                        Step{" "}
                        {["open", "natural", "short", "long"].indexOf(stage) +
                          1}{" "}
                        of 4.
                      </strong>{" "}
                      {eye === null
                        ? "Start the camera and center one face in good light."
                        : stage === "open"
                          ? "Look straight ahead until at least five open-eye samples have been collected."
                          : "Collect at least three examples at a comfortable pace."}
                    </p>
                  )}
                  {calibrating && stage !== "long" && (
                    <button
                      disabled={
                        samples[stage].length < (stage === "open" ? 5 : 3)
                      }
                      onClick={() =>
                        setStage(
                          ["open", "natural", "short", "long"][
                            ["open", "natural", "short", "long"].indexOf(
                              stage,
                            ) + 1
                          ],
                        )
                      }
                    >
                      Next exercise
                    </button>
                  )}
                  <p>
                    {stage === "open"
                      ? "Look ahead with relaxed open eyes."
                      : "Repeat the selected blink, opening your eyes between attempts."}
                  </p>
                  {training ? (
                    <>
                      <p>{records.length} labelled events in this session</p>
                      <button
                        disabled={!records.length}
                        onClick={() =>
                          download(
                            "blink-features.csv",
                            csv([
                              [
                                "participant",
                                "label",
                                "duration",
                                "min_ratio",
                                "mean_ratio",
                                "short_threshold",
                                "long_threshold",
                                ...extended,
                              ],
                              ...records,
                            ]),
                          )
                        }
                      >
                        Export measurements
                      </button>
                    </>
                  ) : (
                    <>
                      <label>
                        {t("Saved profiles")}
                        <select
                          value=""
                          onChange={(e) => {
                            const name = e.target.value;
                            const chosen = prefs.calibrationProfiles?.[name];
                            if (chosen) {
                              close();
                              setCal(chosen);
                              setProfileName(name);
                              setSamples({
                                open: [],
                                natural: [],
                                short: [],
                                long: [],
                              });
                              setStage("open");
                            }
                          }}
                        >
                          <option value="">Choose a saved profile</option>
                          {Object.keys(prefs.calibrationProfiles || {}).map(
                            (k) => (
                              <option key={k}>{k}</option>
                            ),
                          )}
                        </select>
                      </label>
                      <label>
                        {t("Profile name")}
                        <input
                          maxLength={40}
                          value={profileName}
                          onChange={(e) => setProfileName(e.target.value)}
                        />
                      </label>
                      <p>
                        {Object.entries(samples)
                          .map(([k, v]) => k + " " + v.length)
                          .join(" · ")}
                      </p>
                      <button onClick={derive}>Calculate thresholds</button>{" "}
                      <button
                        onClick={() =>
                          setSamples({
                            open: [],
                            natural: [],
                            short: [],
                            long: [],
                          })
                        }
                      >
                        Restart samples
                      </button>
                      {Object.entries(cal).map(([k, v]) => (
                        <label key={k}>
                          {
                            (
                              {
                                closed: "Closed-eye EAR",
                                short: "Minimum dot (s)",
                                long: "Minimum dash (s)",
                                command: "Control blink (s)",
                                gap: "Letter pause (s)",
                                word: "Word pause (s)",
                              } as Record<string, string>
                            )[k]
                          }
                          <input
                            type="number"
                            step=".01"
                            value={v}
                            onChange={(e) =>
                              setCal({ ...cal, [k]: Number(e.target.value) })
                            }
                          />
                        </label>
                      ))}
                      <button
                        className="primary"
                        onClick={async () => {
                          if (!(
                            cal.closed >= 0.03 &&
                            cal.closed <= 0.55 &&
                            cal.short >= 0.06 &&
                            cal.short < cal.long &&
                            cal.long < cal.command &&
                            cal.command <= 5 &&
                            cal.gap >= 0.3 &&
                            cal.gap < cal.word &&
                            cal.word <= 15
                          )) {
                            notice(
                              "Check the order and range of the thresholds.",
                            );
                            return;
                          }
                          const name = profileName.trim();
                          if (!name) {
                            notice("Enter a calibration profile name.");
                            return;
                          }
                          const profiles = {
                            ...prefs.calibrationProfiles,
                            [name]: cal,
                          };
                          if (Object.keys(profiles).length > 10) {
                            notice(
                              "Choose an existing profile to update. Ten profiles are saved.",
                            );
                            return;
                          }
                          const saved = await savePrefs({
                            ...prefs,
                            calibration: cal,
                            calibrationName: name,
                            calibrationProfiles: profiles,
                          });
                          if (saved) close();
                        }}
                      >
                        {t("Save calibration")}
                      </button>
                      <a className="btn" href="#Practice">
                        Practice a phrase
                      </a>
                    </>
                  )}
                </>
              ) : (
                <>
                  {practice && (
                    <>
                      <label>
                        Lesson
                        <select
                          value={lesson}
                          onChange={(e) => {
                            const level = e.target.value;
                            setLesson(level);
                            setTarget(lessons[level][0]);
                            text("");
                            code("");
                            started.current = performance.now();
                          }}
                        >
                          {Object.keys(lessons).map((l) => (
                            <option key={l}>{l}</option>
                          ))}
                        </select>
                      </label>
                      <p>
                        Enter the practice phrase <b>{target}</b>, then score
                        your attempt.
                      </p>
                      <p>
                        Pattern:{" "}
                        {target
                          .split("")
                          .map((c) => morse[c] || "/")
                          .join(" ")}
                      </p>
                    </>
                  )}
                  <div className="signal">
                    <small>{t("Current Morse")}</small>
                    <strong aria-live="polite">
                      {symbols.replaceAll(".", "•").replaceAll("-", "━") ||
                        "· · ·"}
                    </strong>
                  </div>
                  <label>
                    {t("Decoded message")}
                    <textarea
                      value={draft}
                      onChange={(e) => text(e.target.value)}
                      placeholder="Your message appears here"
                      rows={3}
                      maxLength={2000}
                    />
                  </label>
                  <div className="buttons">
                    <button
                      onClick={() => input(".")}
                      disabled={mode !== "compose"}
                    >
                      {t("• Dot")}
                    </button>
                    <button
                      onClick={() => input("-")}
                      disabled={mode !== "compose"}
                    >
                      {t("━ Dash")}
                    </button>
                    <button
                      disabled={mode === "paused"}
                      onClick={() => action("Finish letter")}
                    >
                      {t("Commit letter")}
                    </button>
                    <button
                      onClick={() =>
                        action(mode === "scan" ? "Compose" : "Controls")
                      }
                    >
                      {t(mode === "scan" ? "Compose" : "Scan controls")}
                    </button>
                  </div>
                  <p className="muted">
                    Short blink for a dot, long blink for a dash. Hold for{" "}
                    {cal.command.toFixed(1)} seconds to switch modes or resume.
                    In scan mode, blink when your action is highlighted.
                  </p>
                  <p>
                    <b>
                      {t(
                        mode === "scan"
                          ? "Scanning controls"
                          : mode === "paused"
                            ? "Paused"
                            : "Composing",
                      )}
                    </b>{" "}
                    · {last}
                  </p>
                </>
              )}
            </>
          )}
        </section>
      </div>
      {!training && !calibrating && !fieldTrial && (
        <section className="card">
          <div className="row">
            <h2>
              {confirm
                ? t("Confirm") + " · " + t(confirm) + "?"
                : t("Communication controls")}
            </h2>
            {allowShare && (
              <label>
                Caregiver
                <select
                  value={selectedRecipient}
                  onChange={(e) => setRecipient(Number(e.target.value))}
                >
                  {acceptedLinks.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {rows && (
            <p>
              {row === null
                ? "Blink to select a highlighted row."
                : "Blink to select a highlighted key."}
            </p>
          )}
          <div
            className="buttons"
            style={
              rows
                ? {
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(" + rowSize + ", minmax(0, 1fr))",
                  }
                : undefined
            }
          >
            {actions.map((a, i) => (
              <button
                key={a + i}
                className={
                  mode === "scan" &&
                  (rows
                    ? row === null
                      ? Math.floor(i / rowSize) === selection
                      : i === row * rowSize + selection
                    : i === selection)
                    ? "scanned"
                    : a === "Speak"
                      ? "primary"
                      : ""
                }
                disabled={pending}
                style={
                  rows
                    ? { padding: "9px 2px", overflowWrap: "anywhere" }
                    : undefined
                }
                onClick={() => action(a)}
              >
                {a.includes(": ") || a.startsWith("Key ")
                  ? a.replace(/^(Phrase: |Word: |Sentence: |Key )/, "")
                  : t(a)}
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
