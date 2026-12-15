// End-to-end Playwright test verifying browser MediaPipe camera startup,
// CSP compliance, and live frame emission in both local and hosted-remote modes.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "../..");
const pubDir = path.join(root, "frontend", "public");

function loadCsp() {
  const raw = fs.readFileSync(path.join(pubDir, "_headers"), "utf8");
  const line = raw
    .split(/\r?\n/)
    .find((entry) => entry.trim().startsWith("Content-Security-Policy:"));
  assert.ok(line, "_headers missing Content-Security-Policy");
  return line.replace(/^\s*Content-Security-Policy:\s*/i, "").trim();
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".wasm": "application/wasm",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".task": "application/octet-stream",
};

function startStaticServer(csp, on404) {
  const srv = http.createServer((req, res) => {
    const urlPath = (req.url || "/").split("?")[0];
    if (urlPath === "/api/info") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          languages: ["en-US"],
          camera_mode: "browser",
          morse: { A: ".-", E: ".", T: "-" },
        }),
      );
      return;
    }
    if (urlPath === "/api/portal") {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not signed in" }));
      return;
    }
    let filePath = path.join(pubDir, urlPath === "/" ? "index.html" : urlPath);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }
    if (!fs.existsSync(filePath)) {
      const clean = urlPath.replace(/^\/+|\/+$/g, "");
      const cand = path.join(pubDir, clean, "index.html");
      filePath = fs.existsSync(cand) ? cand : path.join(pubDir, "404.html");
    }
    const status = filePath.endsWith("404.html") ? 404 : 200;
    if (status === 404 && on404) on404(urlPath);
    const ext = path.extname(filePath);
    res.writeHead(status, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Security-Policy": csp,
      "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
    });
    fs.createReadStream(filePath).pipe(res);
  });
  return new Promise((resolve) => srv.listen(0, "127.0.0.1", () => resolve(srv)));
}

async function verifyCameraRun({ label, url, extraArgs = [], expectHosted }) {
  const browser = await chromium.launch({
    headless: true,
    channel: process.env.BLINK_BROWSER || (process.platform === "win32" ? "msedge" : undefined),
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      ...extraArgs,
    ],
  });
  try {
    const ctx = await browser.newContext({ permissions: ["camera"] });
    const page = await ctx.newPage();
    const cspErrors = [];
    const seenUrls = [];
    page.on("console", (m) => {
      if (m.type() === "error" && /Content Security Policy/i.test(m.text())) {
        if (!m.text().includes("odml.pa.googleapis.com")) {
          cspErrors.push(m.text());
        }
      }
    });
    page.on("response", (r) => seenUrls.push(`${r.status()} ${r.url()}`));
    page.on("pageerror", (e) => {
      throw e;
    });

    await page.goto(url, { waitUntil: "domcontentloaded" });
    const startBtn = page.locator('button:has-text("Start camera")').first();
    await startBtn.waitFor({ timeout: 15000 });
    const engineSel = page.locator("select").filter({ hasText: /Browser MediaPipe/i });
    if (!expectHosted && (await engineSel.count())) {
      await engineSel.first().selectOption("browser");
    }

    await startBtn.click();

    await page.waitForFunction(
      () => {
        const ear = [...document.querySelectorAll("p")].find((p) =>
          (p.textContent || "").includes("Left EAR"),
        )?.textContent;
        const st = document.querySelector('p[role="status"]')?.textContent || "";
        return (
          Boolean(ear) &&
          !ear.endsWith("— fps") &&
          st !== "Requesting browser camera…"
        );
      },
      null,
      { timeout: 25000 },
    );

    const state = await page.evaluate(() => ({
      status: document.querySelector('p[role="status"]')?.textContent || "",
      ear:
        [...document.querySelectorAll("p")].find((p) =>
          (p.textContent || "").includes("Left EAR"),
        )?.textContent || "",
    }));
    assert.ok(
      state.status && state.status !== "Requesting browser camera…",
      `${label}: Status stuck at ${state.status}`,
    );
    assert.match(state.ear, /\d+(\.\d+)? fps/, `${label}: Missing fps (${state.ear})`);
    assert.equal(cspErrors.length, 0, `${label}: CSP errors: ${cspErrors.join("; ")}`);

    if (expectHosted) {
      assert.ok(
        seenUrls.some((u) => u.includes("200 https://unpkg.com/@mediapipe/tasks-vision")),
        `${label}: Expected unpkg WASM CDN on hosted mode, got: ${seenUrls.join(", ")}`,
      );
      assert.ok(
        seenUrls.some((u) => u.includes("200 https://storage.googleapis.com/")),
        `${label}: Expected GCS model load on hosted mode`,
      );
    }

    await page.locator('button:has-text("Stop camera")').first().click();
    await page.locator('button:has-text("Start camera")').first().waitFor({ timeout: 5000 });
    const afterStop = await page.locator('p[role="status"]').first().textContent();
    assert.equal(afterStop, "Camera off");

    console.log(`PASS [${label}]: ${state.status}; ${state.ear}`);
  } finally {
    await browser.close();
  }
}

async function main() {
  const csp = loadCsp();
  const missingLocal = [];
  const srv = await startStaticServer(csp, (p) => missingLocal.push(p));
  const { port } = srv.address();
  try {
    await verifyCameraRun({
      label: "localhost",
      url: `http://127.0.0.1:${port}/guest`,
      expectHosted: false,
    });
    const hostedBefore = missingLocal.length;
    await verifyCameraRun({
      label: "hosted-remote",
      url: `http://www.blinkvaani.in:${port}/guest`,
      extraArgs: [
        "--host-resolver-rules=MAP www.blinkvaani.in 127.0.0.1",
        `--unsafely-treat-insecure-origin-as-secure=http://www.blinkvaani.in:${port}`,
      ],
      expectHosted: true,
    });
    assert.equal(
      missingLocal.length,
      hostedBefore,
      `Hosted mode triggered unexpected 404 probes: ${missingLocal.slice(hostedBefore).join(", ")}`,
    );
  } finally {
    srv.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
