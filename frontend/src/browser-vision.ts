import type { Cal } from "./shared";

export type Point2D = { x: number; y: number };

// Canonical MediaPipe Face Landmarker eye contour indices:
// [outer corner, top-outer, top-inner, inner corner, bottom-inner, bottom-outer]
export const MP_LEFT_EYE = [362, 385, 387, 263, 373, 380] as const;
export const MP_RIGHT_EYE = [33, 160, 158, 133, 153, 144] as const;

export const MEDIAPIPE_WASM_ROOT = "/mediapipe/wasm";
export const UNPKG_MEDIAPIPE_WASM_ROOT =
  "https://unpkg.com/@mediapipe/tasks-vision@1.4.0/wasm";
export const CDN_MEDIAPIPE_WASM_ROOT =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";
export const LOCAL_MEDIAPIPE_MODEL = "/mediapipe/face_landmarker.task";
export const CDN_MEDIAPIPE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

export type BrowserEventData = {
  [feature: string]: string | number;
  kind: "natural" | "short" | "long" | "command" | "uncertain";
  duration: number;
  min_ratio: number;
  mean_ratio: number;
  max_ratio: number;
  std_ratio: number;
  left_ratio: number;
  right_ratio: number;
  symmetry: number;
  closure_speed: number;
  reopening_speed: number;
  samples: number;
};

export type BrowserFrame = {
  classifier: string;
  warning: string;
  quality: string;
  left: number | null;
  right: number | null;
  fps: number | null;
  blink_count: number;
  blink_rate: number | null;
  eye: number | null;
  closed: boolean;
  hold_seconds: number;
  landmarks?: { left: Point2D[]; right: Point2D[] };
  event?: BrowserEventData;
};

export function extractEyeLandmarks(
  faces: Array<Array<{ x: number; y: number }>>,
): { left: Point2D[]; right: Point2D[] } | undefined {
  if (faces.length !== 1 || faces[0].length < 388) return undefined;
  const pts = faces[0];
  return {
    left: MP_LEFT_EYE.map((idx) => ({ x: pts[idx].x, y: pts[idx].y })),
    right: MP_RIGHT_EYE.map((idx) => ({ x: pts[idx].x, y: pts[idx].y })),
  };
}

export function distance(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function computeEyeAspectRatio(points: Point2D[]): number {
  if (points.length < 6) return 0;
  const width = distance(points[0], points[3]);
  if (!Number.isFinite(width) || width <= 0) return 0;
  return (
    (distance(points[1], points[5]) + distance(points[2], points[4])) /
    (2 * width)
  );
}

export function extractMediaPipeEyeMeasurement(
  faces: Array<Array<{ x: number; y: number }>>,
  imageWidth: number,
  imageHeight: number,
): { pair: [number, number] | null; quality: string } {
  if (!faces.length) return { pair: null, quality: "No face detected" };
  if (faces.length > 1) return { pair: null, quality: "More than one face in view" };
  const landmarks = faces[0];
  if (landmarks.length < 388) {
    return { pair: null, quality: "Eye landmarks unavailable" };
  }

  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const pt of landmarks) {
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
  }
  if (minX < 0.005 || minY < 0.005 || maxX > 0.995 || maxY > 0.995) {
    return { pair: null, quality: "Center your face in the frame" };
  }

  for (const idx of [...MP_LEFT_EYE, ...MP_RIGHT_EYE]) {
    const p = landmarks[idx];
    if (!p || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) {
      return { pair: null, quality: "Eye landmarks out of frame" };
    }
  }

  const toPixel = (idx: number): Point2D => ({
    x: landmarks[idx].x * imageWidth,
    y: landmarks[idx].y * imageHeight,
  });
  const left = computeEyeAspectRatio(MP_LEFT_EYE.map(toPixel));
  const right = computeEyeAspectRatio(MP_RIGHT_EYE.map(toPixel));
  if (
    Math.min(left, right) <= 0 ||
    Math.max(left, right) > 0.75 ||
    Math.abs(left - right) > 0.21
  ) {
    return {
      pair: null,
      quality: "Unreliable eye landmarks; face the camera",
    };
  }
  return { pair: [left, right], quality: "" };
}

export function checkLuminanceQuality(
  rgba: Uint8ClampedArray,
): string {
  if (!rgba.length) return "";
  let sum = 0;
  let sumSq = 0;
  const count = rgba.length / 4;
  for (let i = 0; i < rgba.length; i += 4) {
    const luma = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
    sum += luma;
    sumSq += luma * luma;
  }
  const avg = sum / count;
  const variance = Math.max(0, sumSq / count - avg * avg);
  const std = Math.sqrt(variance);
  if (avg < 32 || avg > 235 || std < 8) {
    return "Adjust lighting on your face";
  }
  return "";
}

export class BrowserEyeEvents {
  c: Cal;
  last: number | null = null;
  armed = false;
  start: number | null = null;
  ratios: number[] = [];
  pairs: Array<[number, number]> = [];
  previousEye: number | null = null;
  closureSpeed = 0;

  constructor(calibration: Cal) {
    this.c = calibration;
  }

  reset() {
    this.armed = false;
    this.start = null;
    this.ratios = [];
    this.pairs = [];
    this.previousEye = null;
  }

  update(
    eye: number | null,
    nowSeconds: number,
    pair: [number, number] | null = null,
  ): BrowserEventData | undefined {
    if (
      eye === null ||
      !Number.isFinite(eye) ||
      (this.last !== null && nowSeconds - this.last > 0.45)
    ) {
      this.reset();
    }
    const elapsed = this.last !== null ? nowSeconds - this.last : 0;
    this.last = nowSeconds;
    if (eye === null || !Number.isFinite(eye)) {
      return undefined;
    }
    const previous = this.previousEye;
    this.previousEye = eye;
    const threshold = this.c.closed * (this.start !== null ? 1.06 : 1);
    if (eye < threshold) {
      if (this.armed) {
        if (this.start === null) {
          this.start = nowSeconds;
          this.closureSpeed =
            previous !== null && elapsed > 0
              ? Math.max(0, (previous - eye) / elapsed)
              : 0;
        }
        if (nowSeconds - this.start > 6) {
          return undefined;
        }
        this.ratios.push(eye);
        this.pairs.push(pair ?? [eye, eye]);
      }
      return undefined;
    }
    this.armed = true;
    if (this.start === null || !this.ratios.length) {
      return undefined;
    }
    const duration = nowSeconds - this.start;
    const n = this.ratios.length;
    const meanRatio = this.ratios.reduce((a, b) => a + b, 0) / n;
    const variance =
      this.ratios.reduce((a, b) => a + (b - meanRatio) ** 2, 0) / n;
    const minRatio = Math.min(...this.ratios);
    const maxRatio = Math.max(...this.ratios);
    const leftRatio =
      this.pairs.reduce((a, p) => a + p[0], 0) / this.pairs.length;
    const rightRatio =
      this.pairs.reduce((a, p) => a + p[1], 0) / this.pairs.length;
    const symmetry =
      this.pairs.reduce((a, p) => a + Math.abs(p[0] - p[1]), 0) /
      this.pairs.length;
    const reopeningSpeed =
      elapsed > 0 ? Math.max(0, (eye - this.ratios[n - 1]) / elapsed) : 0;
    this.start = null;
    this.ratios = [];
    this.pairs = [];

    const kind: BrowserEventData["kind"] =
      duration > 6
        ? "uncertain"
        : duration >= this.c.command
          ? "command"
          : duration >= this.c.long
            ? "long"
            : duration >= this.c.short
              ? "short"
              : "natural";

    return {
      kind,
      duration,
      min_ratio: minRatio,
      mean_ratio: meanRatio,
      max_ratio: maxRatio,
      std_ratio: Math.sqrt(variance),
      left_ratio: leftRatio,
      right_ratio: rightRatio,
      symmetry,
      closure_speed: this.closureSpeed,
      reopening_speed: reopeningSpeed,
      samples: n,
    };
  }
}

let cachedModelBytes: Uint8Array | null = null;
let pendingModelLoad: Promise<Uint8Array> | null = null;

function isRemoteHost(): boolean {
  const host =
    typeof globalThis.location?.hostname === "string"
      ? globalThis.location.hostname
      : "";
  return Boolean(host && !["localhost", "127.0.0.1", "::1"].includes(host));
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  message: string,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = Error(message);
      err.name = "TimeoutError";
      reject(err);
    }, timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export async function resolveMediaPipeWasmRoot(): Promise<string> {
  try {
    const head = await fetch(`${MEDIAPIPE_WASM_ROOT}/vision_wasm_internal.js`, {
      method: "HEAD",
    });
    const ctype = (head.headers.get("content-type") || "").toLowerCase();
    if (head.ok && !ctype.includes("text/html")) return MEDIAPIPE_WASM_ROOT;
  } catch {}
  return CDN_MEDIAPIPE_WASM_ROOT;
}

export async function resolveMediaPipeWasmCandidates(
  hostedRemote = isRemoteHost(),
): Promise<string[]> {
  if (hostedRemote) {
    // Prefer high-bandwidth global CDN first on remote hosts, keeping self-hosted
    // `/mediapipe/wasm` as automatic fallback when third-party CDNs are blocked.
    return [UNPKG_MEDIAPIPE_WASM_ROOT, MEDIAPIPE_WASM_ROOT, CDN_MEDIAPIPE_WASM_ROOT];
  }
  const primary = await resolveMediaPipeWasmRoot();
  return [
    ...new Set([primary, UNPKG_MEDIAPIPE_WASM_ROOT, CDN_MEDIAPIPE_WASM_ROOT]),
  ];
}

async function loadFaceLandmarkerModelBytes(
  hostedRemote = isRemoteHost(),
): Promise<Uint8Array> {
  if (cachedModelBytes) {
    return cachedModelBytes.slice();
  }
  if (!pendingModelLoad) {
    pendingModelLoad = (async () => {
      const candidates = hostedRemote
        ? [CDN_MEDIAPIPE_MODEL]
        : [LOCAL_MEDIAPIPE_MODEL, CDN_MEDIAPIPE_MODEL];
      let lastErr: unknown = null;
      for (const url of candidates) {
        try {
          const resp = await fetchWithTimeout(url, {}, 20000);
          const ctype = (resp.headers.get("content-type") || "").toLowerCase();
          if (!resp.ok || ctype.includes("text/html")) continue;
          const bytes = new Uint8Array(await resp.arrayBuffer());
          if (bytes.byteLength < 100_000) continue;
          cachedModelBytes = bytes;
          return bytes;
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr || Error("Unable to download MediaPipe eye-landmark model.");
    })().finally(() => {
      pendingModelLoad = null;
    });
  }
  const resolved = await pendingModelLoad;
  return resolved.slice();
}

export function formatBrowserCameraError(err: unknown): string {
  const name =
    typeof err === "object" && err !== null && "name" in err
      ? String((err as { name?: unknown }).name || "")
      : "";
  const msg =
    typeof err === "object" && err !== null && "message" in err
      ? String((err as { message?: unknown }).message || "")
      : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "Camera permission denied. Allow camera access in Chrome site settings and Windows Privacy settings.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No webcam detected on this device.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "Camera is in use by another app or tab. Close other camera apps (or stop the Desktop engine) and retry.";
  }
  if (name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError") {
    return "Selected camera resolution is not supported by this webcam.";
  }
  if (name === "SecurityError") {
    return "Browser camera access requires HTTPS or localhost.";
  }
  if (name === "TimeoutError" || name === "AbortError") {
    return "Eye-landmark model took too long to load. Check your connection or browser Shields and retry.";
  }
  if (msg) return msg;
  if (err && typeof err === "object" && "type" in err) {
    return "Failed to load browser MediaPipe runtime. Check your connection and reload.";
  }
  return "Browser camera permission denied or unavailable.";
}

export async function startBrowserMediaPipeCamera({
  videoElement,
  calibration,
  resolution,
  useModelRequested,
  onStatus,
  onFrame,
  onError,
}: {
  videoElement: HTMLVideoElement;
  calibration: Cal;
  resolution: number;
  useModelRequested: boolean;
  onStatus?: (message: string) => void;
  onFrame: (frame: BrowserFrame) => void;
  onError: (message: string) => void;
}): Promise<() => void> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw Error("Browser webcam access (getUserMedia) is unavailable.");
  }

  let stream: MediaStream | null = null;
  let stopped = false;
  let rafId = 0;
  let landmarker: {
    detectForVideo: (
      video: HTMLVideoElement,
      timestampMs: number,
    ) => { faceLandmarks?: Array<Array<{ x: number; y: number }>> };
    close: () => void;
  } | null = null;

  const stop = () => {
    stopped = true;
    if (rafId) cancelAnimationFrame(rafId);
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
    }
    videoElement.srcObject = null;
    try {
      landmarker?.close();
    } catch {}
    landmarker = null;
  };

  try {
    const hostedRemote = isRemoteHost();
    const height = resolution === 1280 ? 720 : Math.round((resolution * 3) / 4);

    const openCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: resolution }, height: { ideal: height }, facingMode: "user" },
          audio: false,
        });
      } catch (camErr) {
        if ((camErr as { name?: string })?.name === "OverconstrainedError") {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } else {
          throw camErr;
        }
      }
      if (stopped) {
        stream?.getTracks().forEach((track) => track.stop());
        stream = null;
        return;
      }
      videoElement.srcObject = stream;
      await videoElement.play();
      if (!stopped) onStatus?.("Loading face-landmark engine…");
    };

    const [, vision, wasmRoots, modelBytes] = await Promise.all([
      openCamera(),
      import("@mediapipe/tasks-vision"),
      resolveMediaPipeWasmCandidates(hostedRemote),
      loadFaceLandmarkerModelBytes(hostedRemote),
    ]);

    if (stopped) {
      stop();
      return stop;
    }

    onStatus?.("Initializing eye tracker…");

    let lastCreateErr: unknown = null;
    for (const root of wasmRoots) {
      if (stopped) break;
      const isExternal = root.startsWith("https://");
      if (isExternal) {
        try {
          const probe = await fetchWithTimeout(
            `${root}/vision_wasm_internal.js`,
            { method: "HEAD" },
            4500,
          );
          if (!probe.ok) continue;
        } catch {
          continue;
        }
      }

      const fileset = await vision.FilesetResolver.forVisionTasks(root);
      for (const delegate of ["CPU", "GPU"] as const) {
        if (stopped) break;
        try {
          landmarker = await withTimeout(
            vision.FaceLandmarker.createFromOptions(fileset, {
              baseOptions: { modelAssetBuffer: modelBytes.slice(), delegate },
              runningMode: "VIDEO",
              numFaces: 2,
            }),
            isExternal ? 20000 : 60000,
            "Timed out loading MediaPipe eye-tracking WASM runtime.",
          );
          break;
        } catch (err) {
          lastCreateErr = err;
          if ((err as { name?: string })?.name === "TimeoutError") {
            break;
          }
        }
      }
      if (landmarker) break;
    }

    if (!landmarker && !stopped) {
      throw lastCreateErr || Error("Failed to initialize MediaPipe eye tracker.");
    }

    if (stopped) {
      stop();
      return stop;
    }

    const eyeEvents = new BrowserEyeEvents(calibration);
    const frameTimes: number[] = [];
    const blinks: number[] = [];
    let blinkCount = 0;
    const startedAt = performance.now() / 1000;
    let lastTimestampMs = -1;

    const lumaCanvas = document.createElement("canvas");
    lumaCanvas.width = 64;
    lumaCanvas.height = 48;
    const lumaCtx = lumaCanvas.getContext("2d", { willReadFrequently: true });

    const warning = useModelRequested
      ? "MediaPipe browser mode uses calibrated timing rules; desktop Dlib classifiers require independent MediaPipe validation."
      : "";

    const step = () => {
      if (stopped || !landmarker) return;
      try {
        if (videoElement.readyState >= 2 && videoElement.videoWidth > 0) {
          const nowMs = Math.max(lastTimestampMs + 1, Math.round(performance.now()));
          lastTimestampMs = nowMs;
          const nowSec = nowMs / 1000;

          let lightWarning = "";
          if (lumaCtx) {
            lumaCtx.drawImage(videoElement, 0, 0, 64, 48);
            const pixels = lumaCtx.getImageData(0, 0, 64, 48).data;
            lightWarning = checkLuminanceQuality(pixels);
          }

          const res = landmarker.detectForVideo(videoElement, nowMs);
          const { pair, quality } = extractMediaPipeEyeMeasurement(
            res.faceLandmarks || [],
            videoElement.videoWidth,
            videoElement.videoHeight,
          );
          const effectiveQuality =
            quality || (lightWarning && !pair ? lightWarning : lightWarning);
          const usablePair = lightWarning ? null : pair;
          const ratio = usablePair
            ? (usablePair[0] + usablePair[1]) / 2
            : null;
          const event = eyeEvents.update(ratio, nowSec, usablePair);
          const holdSeconds =
            eyeEvents.start !== null
              ? +Math.max(0, nowSec - eyeEvents.start).toFixed(3)
              : 0;
          const landmarks = usablePair
            ? extractEyeLandmarks(res.faceLandmarks || [])
            : undefined;

          frameTimes.push(nowSec);
          if (frameTimes.length > 32) frameTimes.shift();
          if (
            event &&
            (event.kind === "short" ||
              event.kind === "long" ||
              event.kind === "natural")
          ) {
            blinkCount += 1;
            blinks.push(nowSec);
          }
          while (blinks.length && blinks[0] < nowSec - 60) blinks.shift();
          const interval =
            frameTimes.length > 1
              ? frameTimes[frameTimes.length - 1] - frameTimes[0]
              : 0;

          onFrame({
            classifier: "MediaPipe browser rules",
            warning,
            quality: effectiveQuality,
            left: usablePair ? usablePair[0] : null,
            right: usablePair ? usablePair[1] : null,
            fps: interval > 0 ? +((frameTimes.length - 1) / interval).toFixed(1) : null,
            blink_count: blinkCount,
            blink_rate:
              nowSec - startedAt >= 1
                ? +((blinks.length * 60) / Math.min(60, nowSec - startedAt)).toFixed(1)
                : null,
            eye: ratio,
            closed:
              ratio !== null &&
              (ratio < calibration.closed || eyeEvents.start !== null),
            hold_seconds: holdSeconds,
            landmarks,
            event,
          });
        }
      } catch (err) {
        onError(formatBrowserCameraError(err));
        stop();
        return;
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return stop;
  } catch (err) {
    stop();
    throw Error(formatBrowserCameraError(err));
  }
}
