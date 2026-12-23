// Unit tests for browser MediaPipe EAR math, frame quality gates, and BrowserEyeEvents hysteresis.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
const esbuild = require(path.join(root, "frontend", "node_modules", "esbuild"));
const tmpFile = path.join(os.tmpdir(), "blinkvaani-browser-vision-test.cjs");

async function main() {
  try {
  esbuild.buildSync({
    entryPoints: [path.join(root, "frontend", "src", "browser-vision.ts")],
    bundle: true,
    platform: "node",
    format: "cjs",
    external: ["@mediapipe/tasks-vision"],
    outfile: tmpFile,
  });

  const vision = require(tmpFile);
  const {
    MP_LEFT_EYE,
    MP_RIGHT_EYE,
    computeEyeAspectRatio,
    extractMediaPipeEyeMeasurement,
    extractEyeLandmarks,
    checkLuminanceQuality,
    BrowserEyeEvents,
    MEDIAPIPE_WASM_ROOT,
    UNPKG_MEDIAPIPE_WASM_ROOT,
    CDN_MEDIAPIPE_WASM_ROOT,
    resolveMediaPipeWasmRoot,
    resolveMediaPipeWasmCandidates,
    formatBrowserCameraError,
  } = vision;

  // 1. Verify open vs closed eye EAR calculation
  const openRatio = computeEyeAspectRatio([
    { x: 0, y: 0 },
    { x: 30, y: -20 },
    { x: 70, y: -20 },
    { x: 100, y: 0 },
    { x: 70, y: 20 },
    { x: 30, y: 20 },
  ]);
  assert.ok(Math.abs(openRatio - 0.4) < 1e-6);

  const closedRatio = computeEyeAspectRatio([
    { x: 0, y: 0 },
    { x: 30, y: -2 },
    { x: 70, y: -2 },
    { x: 100, y: 0 },
    { x: 70, y: 2 },
    { x: 30, y: 2 },
  ]);
  assert.ok(Math.abs(closedRatio - 0.04) < 1e-6);

  // 2. Verify MediaPipe quality rejections (0 faces, 2 faces, eye asymmetry, out of frame)
  assert.equal(extractMediaPipeEyeMeasurement([], 640, 480).quality, "No face detected");
  assert.equal(extractMediaPipeEyeMeasurement([[], []], 640, 480).quality, "More than one face in view");

  function makeFace({ earHeight = 0.03, asym = 0 } = {}) {
    const pts = Array.from({ length: 468 }, () => ({ x: 0.5, y: 0.5 }));
    const setEye = (indices, cx, h) => {
      pts[indices[0]] = { x: cx - 0.04, y: 0.4 };
      pts[indices[1]] = { x: cx - 0.015, y: 0.4 - h };
      pts[indices[2]] = { x: cx + 0.015, y: 0.4 - h };
      pts[indices[3]] = { x: cx + 0.04, y: 0.4 };
      pts[indices[4]] = { x: cx + 0.015, y: 0.4 + h };
      pts[indices[5]] = { x: cx - 0.015, y: 0.4 + h };
    };
    setEye(MP_RIGHT_EYE, 0.35, earHeight);
    setEye(MP_LEFT_EYE, 0.65, earHeight + asym);
    return pts;
  }

  const good = extractMediaPipeEyeMeasurement([makeFace({ earHeight: 0.015 })], 640, 480);
  assert.equal(good.quality, "");
  assert.ok(good.pair && good.pair[0] > 0.2 && good.pair[1] > 0.2);

  const uneven = extractMediaPipeEyeMeasurement([makeFace({ earHeight: 0.005, asym: 0.03 })], 640, 480);
  assert.match(uneven.quality, /Unreliable eye landmarks/);

  assert.equal(extractEyeLandmarks([]), undefined);
  const contours = extractEyeLandmarks([makeFace({ earHeight: 0.015 })]);
  assert.equal(contours?.left.length, 6);
  assert.equal(contours?.right.length, 6);

  // 3. Luminance checks
  const darkBuf = new Uint8ClampedArray(64 * 48 * 4).fill(10);
  assert.equal(checkLuminanceQuality(darkBuf), "Adjust lighting on your face");

  // 4. BrowserEyeEvents state machine & hysteresis matching Python EyeEvents
  const cal = { closed: 0.21, short: 0.22, long: 0.65, command: 1.65, gap: 1.05, word: 3.0 };
  for (const [steps, expected] of [
    [2, "natural"],
    [5, "short"],
    [16, "long"],
    [40, "command"],
    [125, "uncertain"],
  ]) {
    const engine = new BrowserEyeEvents(cal);
    assert.equal(engine.update(0.32, 0), undefined);
    for (let i = 0; i < steps; i++) {
      assert.equal(engine.update(0.11, 0.05 * (i + 1), [0.1, 0.12]), undefined);
    }
    const ev = engine.update(0.32, 0.05 * (steps + 1), [0.31, 0.33]);
    assert.equal(ev?.kind, expected);
    assert.ok(typeof ev?.closure_speed === "number");
    assert.ok(typeof ev?.symmetry === "number");
  }

  // Gap > 0.45s resets closure safely
  const gapEngine = new BrowserEyeEvents(cal);
  gapEngine.update(0.32, 0);
  gapEngine.update(0.11, 0.1);
  assert.equal(gapEngine.update(0.32, 0.7), undefined);

  // 5. Verify MediaPipe WASM fallback (404 or HTML fallback -> jsDelivr CDN) and clear error formatting
  const origFetch = global.fetch;
  try {
    global.fetch = async () => ({ ok: false, headers: new Headers() });
    assert.equal(await resolveMediaPipeWasmRoot(), CDN_MEDIAPIPE_WASM_ROOT);

    global.fetch = async () => ({
      ok: true,
      headers: new Headers({ "content-type": "text/html; charset=utf-8" }),
    });
    assert.equal(await resolveMediaPipeWasmRoot(), CDN_MEDIAPIPE_WASM_ROOT);

    global.fetch = async () => ({
      ok: true,
      headers: new Headers({ "content-type": "application/javascript" }),
    });
    assert.equal(await resolveMediaPipeWasmRoot(), MEDIAPIPE_WASM_ROOT);
    const localCandidates = await resolveMediaPipeWasmCandidates(false);
    assert.deepEqual(localCandidates, [
      MEDIAPIPE_WASM_ROOT,
      UNPKG_MEDIAPIPE_WASM_ROOT,
      CDN_MEDIAPIPE_WASM_ROOT,
    ]);
    const hostedCandidates = await resolveMediaPipeWasmCandidates(true);
    assert.deepEqual(hostedCandidates, [
      UNPKG_MEDIAPIPE_WASM_ROOT,
      MEDIAPIPE_WASM_ROOT,
      CDN_MEDIAPIPE_WASM_ROOT,
    ]);
  } finally {
    global.fetch = origFetch;
  }

  assert.match(formatBrowserCameraError({ name: "NotAllowedError", message: "Permission denied" }), /permission denied/i);
  assert.match(formatBrowserCameraError({ name: "NotFoundError" }), /No webcam/i);
  assert.match(formatBrowserCameraError({ name: "NotReadableError" }), /another app/i);
  assert.match(formatBrowserCameraError({ name: "TimeoutError" }), /took too long/i);
  assert.match(formatBrowserCameraError({ type: "error" }), /MediaPipe runtime/i);

  console.log("PASS: MediaPipe browser EAR geometry, quality gates, lighting checks, and hysteresis blink state machine");
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
