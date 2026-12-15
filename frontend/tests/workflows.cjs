// Run from the project root after building the frontend. All account data is temporary.
const { chromium, expect } = require("@playwright/test");
const { spawn, execFileSync } = require("node:child_process");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const root = path.resolve(__dirname, "../..");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "blinkvaani-test-"));
const port = process.env.BLINK_TEST_PORT || "0";
const python =
  process.env.BLINK_PYTHON ||
  path.join(root, ".blinkvaani-env", "Scripts", "python.exe");
const server = spawn(
  python,
  ["-m", "blinkvaani", "serve", "--local-mail", "--port", String(port)],
  {
    cwd: root,
    env: { ...process.env, BLINKVAANI_DATA: temp, PYTHONIOENCODING: "utf-8" },
    windowsHide: true,
  },
);
let log = "",
  browser;
server.stdout.on("data", (d) => (log += d));
server.stderr.on("data", (d) => (log += d));
const frames = process.env.BLINK_DEMO_FRAMES;
async function shot(page, name) {
  if (frames) {
    fs.mkdirSync(frames, { recursive: true });
    await page.screenshot({ path: path.join(frames, name + ".png") });
  }
}
async function main() {
  const base = await require("./test-server.cjs")(server, temp, () => log);
  browser = await chromium.launch({
    channel: process.env.BLINK_BROWSER || "msedge",
    headless: true,
  });
  const page = await browser.newPage({
    viewport: { width: 1366, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto(base);
  await expect(
    page.getByRole("heading", { name: /AI-Powered Eye-Blink Communication/ }),
  ).toBeVisible();
  await shot(page, "01-home");
  await page.getByRole("link", { name: "Try as Guest" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Communication studio" }),
  ).toBeVisible();
  const dot = page.getByRole("button", { name: "• Dot", exact: true });
  for (let i = 0; i < 4; i++) {
    await dot.click();
    await shot(page, "morse-h-" + i);
  }
  await page.getByRole("button", { name: "Commit letter" }).click();
  await shot(page, "morse-letter-h");
  for (let i = 0; i < 2; i++) {
    await dot.click();
    await shot(page, "morse-i-" + i);
  }
  await page.getByRole("button", { name: "Commit letter" }).click();
  await expect(page.getByLabel("Decoded message")).toHaveValue("HI");
  await shot(page, "02-composer");
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByLabel("Decoded message")).toHaveValue("HI");
  // Replay camera events through the actual browser WebSocket handler.
  let stream;
  await page.routeWebSocket("**/api/camera", (ws) => {
    stream = ws;
    ws.onMessage(() => {});
  });
  await page.getByRole("button", { name: "Start camera" }).click();
  await expect(page.getByRole("button", { name: "Stop camera" })).toBeVisible();
  const frame = (kind) =>
    stream.send(
      JSON.stringify({
        eye: 0.3,
        classifier: "calibrated rules",
        closed: false,
        preview: "",
        event: kind
          ? { kind, duration: 0.4, min_ratio: 0.1, mean_ratio: 0.12 }
          : null,
      }),
    );
  frame("short");
  await expect(page.locator(".signal strong")).toHaveText("•");
  frame("command");
  await expect(
    page.getByText("Scanning controls", { exact: true }),
  ).toBeVisible();
  frame("short");
  await expect(page.getByText("Composing", { exact: true })).toBeVisible();
  await expect(page.locator(".signal strong")).toHaveText("•");
  await page.getByRole("button", { name: "Stop camera" }).click();
  await page.locator("nav").getByRole("link", { name: "Field trials" }).click();
  await page.getByLabel("Participant code").fill("P-test");
  await page.getByLabel("Participant agreed to this trial").check();
  await expect(
    page.getByRole("button", { name: "Begin trial" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Start camera" }).click();
  await expect(page.getByRole("button", { name: "Stop camera" })).toBeVisible();
  frame(null);
  await page.getByRole("button", { name: "Begin trial" }).click();
  frame("short");
  frame("short");
  await expect(page.locator("code")).toHaveText("..");
  await page.getByRole("button", { name: "Finish trial" }).click();
  await expect(page.getByText(/1 character edits · 50% error/)).toBeVisible();
  await page.getByLabel("Trial type").selectOption("Idle");
  await page.getByRole("button", { name: "Begin trial" }).click();
  frame(null);
  frame("short");
  frame("natural");
  await page.getByRole("button", { name: "Finish trial" }).click();
  await expect(page.getByText(/1 unintended symbols/)).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export 2 completed trials" }).click();
  const artifact = await downloaded;
  const contents = fs.readFileSync(await artifact.path(), "utf8");
  const rows = contents.trim().split(/\r?\n/);
  if (
    rows.length !== 3 ||
    !rows[1].includes('"HI","I"') ||
    !rows[2].includes('"Idle"')
  )
    throw Error("Incorrect trial export");
  await page.getByRole("button", { name: "Begin trial" }).click();
  await page.getByRole("button", { name: "Stop camera" }).click();
  await expect(
    page.getByRole("button", { name: "Export 2 completed trials" }),
  ).toBeVisible();
  await require("./communication.cjs")(page, base);
  await require("./timed-morse.cjs")(browser, base);
  await page.goto(base + "/#Register");
  await page.getByLabel("Name", { exact: true }).fill("Test Communicator");
  const email = "user@example.test",
    password = "demo-password-2026";
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Verify email" }),
  ).toBeVisible();
  const match = log.match(/user@example\.test \(verify\): (\S+)/);
  if (!match) throw Error("Local verification code missing");
  await page.getByLabel("Email code").fill(match[1]);
  await page.getByRole("button", { name: "Verify email", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Onboarding" })).toBeVisible();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(
    page.getByRole("heading", { name: "Dashboard", exact: true }),
  ).toBeVisible();
  await page
    .locator("nav")
    .getByRole("link", { name: "Live communication" })
    .click();
  await page.getByRole("button", { name: "I need water", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.locator("nav").getByRole("link", { name: "History" }).click();
  await expect(page.getByText("I need water", { exact: true })).toBeVisible();
  await shot(page, "03-private-history");
  await page.goto(base + "/#Virtual keyboard");
  await expect(
    page.getByRole("button", { name: "A", exact: true }),
  ).toBeVisible();
  await page.goto(base + "/#Calibration");
  await shot(page, "04-calibration");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/#Dashboard");
  if (
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  )
    throw Error("Mobile viewport overflows");
  const care = await browser.newContext({
    viewport: { width: 1366, height: 900 },
  });
  const cp = await care.newPage();
  const cred = {
    email: "care@example.test",
    name: "Test Caregiver",
    role: "caregiver",
    password,
  };
  async function send(ctx, route, data) {
    const r = await ctx.request.post(base + "/api/" + route, {
      headers: { "X-BlinkVaani": "1" },
      data,
    });
    if (!r.ok()) throw Error(await r.text());
    return r.json();
  }
  await send(care, "auth/register", cred);
  const cc = log.match(/care@example\.test \(verify\): (\S+)/)[1];
  await send(care, "auth/verify", { ...cred, code: cc });
  const carer = await send(care, "auth/login", cred);
  await send(page.context(), "action/invite", { value: cred.email });
  await cp.goto(base + "/#Connected users");
  await cp.getByRole("button", { name: "Accept", exact: true }).click();
  await expect(cp.getByText("care@example.test", { exact: true })).toHaveCount(
    0,
  );
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto(base + "/#Live communication");
  await page.reload();
  await page.getByRole("button", { name: "Request help", exact: true }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(
    page.getByText("Delivered to the selected caregiver."),
  ).toBeVisible();
  await cp.goto(base + "/#Assistance requests");
  await cp.reload();
  await cp.getByRole("button", { name: "Acknowledge", exact: true }).click();
  await expect(cp.getByText(/Acknowledged/).first()).toBeVisible();
  await shot(cp, "05-caregiver");
  await page.goto(base + "/#Notifications");
  await page.reload();
  await expect(page.getByText(/Acknowledged/).first()).toBeVisible();
  await require("./portal-release.cjs")({page,cp,care,browser,base,root,python,temp});
  await care.close();
  if (errors.length) throw Error(errors.join("\n"));
  console.log(
    "PASS: guest Morse HI, scan isolation, clear confirmation, registration, verification, login, onboarding, private history, virtual keyboard, mobile layout, two-account assistance and acknowledgment",
  );
}
main()
  .catch((e) => {
    process.exitCode = 1;
    console.error(e);
  })
  .finally(async () => {
    await browser?.close();
    if (server.exitCode === null) {
      const exited = new Promise((r) => server.once("exit", r));
      if (fs.existsSync(path.join(temp, "service.json"))) {
        execFileSync(python, ["-m", "blinkvaani", "stop"], {
          cwd: root,
          env: { ...process.env, BLINKVAANI_DATA: temp },
          windowsHide: true,
        });
      } else {
        server.kill();
      }
      await exited;
    }
    fs.rmSync(temp, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 250,
    });
  });
