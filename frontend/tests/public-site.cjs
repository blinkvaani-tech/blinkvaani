// Verify public website navigation, team cards, SEO, guest boundaries, role redirects, responsiveness, and accessibility.
const { chromium, expect } = require("@playwright/test");
const { spawn, execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "blink-public-site-"));
const port = process.env.BLINK_PUBLIC_PORT || "0";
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

let browser;
let log = "";
server.stdout.on("data", (d) => (log += d));
server.stderr.on("data", (d) => (log += d));

async function runAxe(page, name, failures) {
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const violations = await page.evaluate(async () => {
    const res = await axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
    });
    return res.violations.map(
      (v) => v.id + " (" + v.nodes.map((n) => n.target.join(" ")).join(", ") + ")",
    );
  });
  for (const v of violations) failures.push(`${name}: ${v}`);
}

async function checkNoOverflow(page, name) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  assert.equal(overflow, false, `Horizontal overflow detected on ${name}`);
}

async function main() {
  const base = await require("./test-server.cjs")(server, temp, () => log);
  browser = await chromium.launch({
    channel: process.env.BLINK_BROWSER || "msedge",
    headless: true,
  });

  const failures = [];
  const consoleErrors = [];
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  page.on("pageerror", (e) => consoleErrors.push(e.message));

  // 1. Public Homepage loads without dashboard sidebar & renders key sections
  await page.goto(base + "/");
  await expect(
    page.getByRole("heading", { name: "AI-Powered Eye-Blink Communication" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Let's Start →" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Try as Guest" }).first()).toBeVisible();
  await expect(page.getByText("Bhumika Vilas Chavan").first()).toBeVisible();
  await expect(page.getByText("Trupti Vitthal Jadhav").first()).toBeVisible();
  await expect(page.getByText("Bengare Bhagyashree")).toHaveCount(0);
  await expect(page.getByText("Prof. Dhumal S.N.").first()).toBeVisible();
  await runAxe(page, "Home", failures);

  // Homepage interactive Morse demo (Dot/Dash without camera)
  await page.getByRole("button", { name: "• Dot (Short blink)" }).click();
  await page.getByRole("button", { name: "• Dot (Short blink)" }).click();
  await page.getByRole("button", { name: "Commit letter" }).click();
  await expect(page.getByLabel("Decoded output")).toHaveValue("I");

  // Verify single dynamic theme toggle cycles Light -> Dark -> High Contrast -> Light
  const themeBtn = page.getByRole("button", { name: /Switch theme mode/ });
  await expect(themeBtn).toContainText("Light");
  await themeBtn.click();
  await expect(themeBtn).toContainText("Dark");
  await expect(page.locator(".site")).toHaveClass(/dark/);
  await themeBtn.click();
  await expect(themeBtn).toContainText("High Contrast");
  await expect(page.locator(".site")).toHaveClass(/contrast/);
  await themeBtn.click();
  await expect(themeBtn).toContainText("Light");

  // 2. All Public Routes & Browser Back/Forward + Accessibility + Mobile layout
  const publicRoutes = [
    ["/", /AI-Powered Eye-Blink Communication/],
    ["/about", /Decoding of Morse Code/],
    ["/features", /Capabilities Designed Around Usability/],
    ["/how-it-works", "How BlinkVaani Works"],
    ["/research", /Machine Learning & Eye-Blink Research/],
    ["/resources", /Educational Guides/],
    ["/resources/eye-aspect-ratio-explained", /Eye Aspect Ratio/],
    ["/faq", "Frequently Asked Questions"],
    ["/team", /Our Team & Guidance/],
    ["/contact", /Get in Touch/],
    ["/privacy", /Data Protection, Consent/],
  ];

  for (const [routePath, headingMatch] of publicRoutes) {
    await page.goto(base + routePath);
    await expect(page.locator("h1").first()).toContainText(headingMatch);
    await runAxe(page, routePath, failures);
  }

  // Verify Features removed Guest vs Registered comparison matrix and filters dynamically
  await page.goto(base + "/features");
  await expect(page.getByText("Guest vs Registered User Access")).toHaveCount(0);
  await page.getByRole("tab", { name: "AI & Vision" }).click();
  await expect(page.getByRole("heading", { name: "Adaptive ML Blink Classifier" })).toBeVisible();

  // Verify How It Works interactive pipeline stages
  await page.goto(base + "/how-it-works");
  await expect(page.getByRole("heading", { name: /Webcam Capture & 68-Point Facial Landmarks/ })).toBeVisible();
  await page.getByRole("button", { name: "Next Stage →" }).click();
  await expect(page.getByRole("heading", { name: /Eye Aspect Ratio & Tracking Quality Validation/ })).toBeVisible();

  // Verify 2-member Team order: Bhumika Vilas Chavan -> Trupti Vitthal Jadhav (no 3rd member),
  // plus contact details, portraits loaded, Guide, Institute & Guest sections
  await page.goto(base + "/team");
  const teamText = await page.locator("main").innerText();
  const posBhumika = teamText.indexOf("Bhumika Vilas Chavan");
  const posTrupti = teamText.indexOf("Trupti Vitthal Jadhav");
  assert.ok(posBhumika > -1 && posTrupti > posBhumika, "Team order mismatch");
  await expect(page.getByText("Bengare Bhagyashree")).toHaveCount(0);
  await expect(page.getByText("chavanbhumika8@gmail.com")).toBeVisible();
  await expect(page.getByText("9834183256")).toBeVisible();
  await expect(page.getByText("jadhavtrupti126@gmail.com")).toBeVisible();
  await expect(page.getByText("9730675049")).toBeVisible();
  const portraitStats = await page.evaluate(() =>
    [...document.querySelectorAll("img.pub-portrait")].map((img) => ({
      alt: img.alt,
      complete: img.complete,
      width: img.naturalWidth,
    })),
  );
  assert.equal(portraitStats.length, 2, "Expected 2 team portraits on /team");
  for (const pic of portraitStats) {
    assert.ok(pic.complete && pic.width > 0, `Portrait failed to load: ${pic.alt}`);
  }
  await expect(page.getByText("Project Guide & Mentor")).toBeVisible();
  await expect(page.getByText("Institute & Academic Details", { exact: true })).toBeVisible();
  await expect(page.getByText("Guest Access Details", { exact: true })).toBeVisible();

  // Click through nav links and verify Back/Forward navigation + live client SEO head updates
  await page.goto(base + "/");
  await page.locator("#public-primary-nav").getByRole("link", { name: "Team" }).click();
  await expect(page).toHaveURL(base + "/team");
  await expect(page.locator("h1")).toContainText("Our Team");
  await expect(page).toHaveTitle("Meet Our Team & Project Guide | BlinkVaani AI");
  await page.goBack();
  await expect(page).toHaveURL(base + "/");
  await page.goForward();
  await expect(page).toHaveURL(base + "/team");

  // Check mobile responsiveness on all public pages + login + guest
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [routePath] of [...publicRoutes, ["/login", ""], ["/guest", ""]]) {
    await page.goto(base + routePath);
    await checkNoOverflow(page, `mobile ${routePath}`);
  }
  await page.setViewportSize({ width: 1366, height: 900 });

  // 3. Unauthenticated "Let's Start" redirects to /login
  await page.goto(base + "/");
  await page.getByRole("link", { name: "Let's Start →" }).first().click();
  await expect(page).toHaveURL(base + "/login");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await runAxe(page, "/login", failures);

  // Verify show/hide password toggle works safely
  const pwInput = page.getByLabel("Password", { exact: true });
  await pwInput.fill("sample-pass-123");
  await expect(pwInput).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(pwInput).toHaveAttribute("type", "text");

  // Verify Forgot password OTP flow UI and direct Continue with Google button (when enabled)
  const gCtx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const gp = await gCtx.newPage();
  await gp.route("**/api/google/status", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ enabled: true }) }),
  );
  await gp.goto(base + "/login");
  await expect(gp.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await gp.goto(base + "/register");
  await expect(gp.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await gp.goto(base + "/forgot-password");
  await expect(gp.getByRole("button", { name: "Send OTP" })).toBeVisible();
  await gp.getByLabel("Email", { exact: true }).fill("otp.check@example.test");
  await gp.getByRole("button", { name: "Send OTP" }).click();
  await expect(gp.getByRole("heading", { name: "Reset password" })).toBeVisible();
  await expect(gp.getByLabel("Email code")).toHaveAttribute("placeholder", "Enter 6-digit OTP");
  await expect(gp.getByRole("button", { name: "Resend OTP" })).toBeVisible();
  await runAxe(gp, "/forgot-password-otp", failures);
  await gCtx.close();

  // 4. "Continue as guest" / "Try as Guest" opens Guest Communication Studio directly without login
  await page.getByRole("link", { name: "Continue as guest" }).click();
  await expect(page).toHaveURL(base + "/guest");
  await expect(
    page.getByRole("heading", { name: "Communication studio" }),
  ).toBeVisible();
  await expect(page.getByText(/You are using guest mode/)).toBeVisible();
  await runAxe(page, "/guest", failures);

  // Guest can compose, download message text, and clear temporary session without server records
  await page.getByRole("button", { name: "• Dot" }).click();
  await page.getByRole("button", { name: "Commit letter" }).click();
  await expect(page.getByLabel("Decoded message")).toHaveValue("E");
  const dlEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const dlFile = await dlEvent;
  assert.equal(fs.readFileSync(await dlFile.path(), "utf8"), "E");

  // Clear temporary guest session resets draft
  await page.getByRole("button", { name: "Clear guest session" }).click();
  await expect(page.getByLabel("Decoded message")).toHaveValue("");

  // Guest cannot save privately or access /api/history or admin/caregiver routes
  const meStatus = await page.evaluate(async () => (await fetch("/api/portal")).status);
  assert.equal(meStatus, 401);
  await page.goto(base + "/#Admin dashboard");
  await expect(page.getByRole("heading", { name: "Page unavailable" })).toBeVisible();

  // 5. Role-based redirection on Let's Start + Registered Data Persistence + Isolation
  const createScript = `
from blinkvaani.api import password_of
from blinkvaani.storage import db
with db() as c:
    for email, name, role in [
        ("ruser@example.test", "Reg User", "user"),
        ("ruser2@example.test", "Other User", "user"),
        ("rcare@example.test", "Reg Care", "caregiver"),
        ("radmin@example.test", "Reg Admin", "admin"),
    ]:
        c.execute(
            "INSERT INTO accounts(email,name,role,password,verified,prefs) VALUES(?,?,?,?,1,?)",
            (email, name, role, password_of("role-test-password-1"), '{"dark":false}'),
        )
`;
  const seed = execFileSync(python, ["-c", createScript], {
    cwd: root,
    env: { ...process.env, BLINKVAANI_DATA: temp },
    encoding: "utf8",
  });
  void seed;

  for (const [email, expectedHeading] of [
    ["ruser@example.test", "Dashboard"],
    ["rcare@example.test", "Caregiver dashboard"],
    ["radmin@example.test", "Admin dashboard"],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(base + "/login");
    await p.getByLabel("Email", { exact: true }).fill(email);
    await p.getByLabel("Password", { exact: true }).fill("role-test-password-1");
    await p.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      p.getByRole("heading", { name: expectedHeading, exact: true }),
    ).toBeVisible();

    // Navigating back to `/` shows "Go to Dashboard →", clicking it goes directly to role dashboard
    await p.goto(base + "/");
    await p.getByRole("link", { name: "Go to Dashboard →" }).click();
    await expect(
      p.getByRole("heading", { name: expectedHeading, exact: true }),
    ).toBeVisible();
    await ctx.close();
  }

  // Persistence across logout & login + isolation between ruser and ruser2
  const userCtx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const up = await userCtx.newPage();
  await up.goto(base + "/login");
  await up.getByLabel("Email", { exact: true }).fill("ruser@example.test");
  await up.getByLabel("Password", { exact: true }).fill("role-test-password-1");
  await up.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(up.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
  await up.goto(base + "/#Live communication");
  await up.getByRole("button", { name: "I need water", exact: true }).click();
  await up.getByRole("button", { name: "Save", exact: true }).click();
  await expect(up.getByText("Saved to your private history.")).toBeVisible();
  await up.getByRole("button", { name: "Sign out" }).click();
  await expect(up.getByRole("heading", { name: /AI-Powered Eye-Blink Communication/ })).toBeVisible();
  await up.goto(base + "/login");
  await up.getByLabel("Email", { exact: true }).fill("ruser@example.test");
  await up.getByLabel("Password", { exact: true }).fill("role-test-password-1");
  await up.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(up.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
  await up.goto(base + "/#History");
  await expect(up.getByText("I need water", { exact: true })).toBeVisible();

  await up.goto(base + "/#Profile");
  const jsonExportDl = up.waitForEvent("download");
  await up.getByRole("button", { name: "Export my account data (JSON)" }).click();
  const jsonFile = await jsonExportDl;
  const jsonPayload = JSON.parse(fs.readFileSync(await jsonFile.path(), "utf8"));
  assert.equal(jsonPayload.account.email, "ruser@example.test");
  assert.equal(jsonPayload.messages[0].body, "I need water");
  await userCtx.close();

  const otherCtx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const op = await otherCtx.newPage();
  await op.goto(base + "/login");
  await op.getByLabel("Email", { exact: true }).fill("ruser2@example.test");
  await op.getByLabel("Password", { exact: true }).fill("role-test-password-1");
  await op.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(op.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
  await op.goto(base + "/#History");
  await expect(op.getByText("I need water", { exact: true })).toHaveCount(0);
  await otherCtx.close();

  // Cold-start backend tolerance: Guest /guest stays usable even when /api/info returns 503 waking
  const wakeCtx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const wp = await wakeCtx.newPage();
  await wp.route("**/api/info", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ detail: "Cloud backend is starting up (503).", waking: true }),
    }),
  );
  await wp.goto(base + "/guest");
  await expect(wp.getByText(/Cloud backend is waking up from free-tier standby/)).toBeVisible();
  for (let i = 0; i < 4; i++) {
    await wp.getByRole("button", { name: "• Dot" }).click();
  }
  await wp.getByRole("button", { name: "Commit letter" }).click();
  await expect(wp.getByLabel("Decoded message")).toHaveValue("H");
  await wakeCtx.close();

  await page.close();
  assert.deepEqual(consoleErrors, [], `Page JS errors: ${consoleErrors.join("; ")}`);
  assert.deepEqual(failures, [], `Accessibility failures:\n${failures.join("\n")}`);
  console.log(
    "PASS: public 7-page site, Back/Forward nav, single dynamic theme switcher, features filter, pipeline flow, team order, mobile width, login UX, guest boundaries, persistence, isolation, role redirects and axe-core checks",
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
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
      } else server.kill();
      await exited;
    }
    fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 250 });
  });
