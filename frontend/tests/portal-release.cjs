const { expect } = require("@playwright/test");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

module.exports = async function verifyPortals({
  page,
  cp,
  care,
  browser,
  base,
  root,
  python,
  temp,
}) {
  const failures = [];
  async function checkAxe(target, label) {
    await target.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const errors = await target.evaluate(async () => {
      const res = await axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
      });
      return res.violations.map(
        (v) => v.id + " " + v.nodes.map((n) => n.target.join(" ")).join(", "),
      );
    });
    failures.push(...errors.map((e) => label + ": " + e));
  }
  async function checkNoOverflow(target, label) {
    const prev = target.viewportSize();
    await target.setViewportSize({ width: 390, height: 844 });
    const overflow = await target.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    if (overflow) failures.push(label + ": horizontal overflow on 390px viewport");
    if (prev) await target.setViewportSize(prev);
  }
  async function visit(target, name) {
    await target.goto(base + "/#" + encodeURIComponent(name));
    await expect(target.locator("h1")).toBeVisible();
    await expect(
      target.getByRole("heading", { name: "Page unavailable" }),
    ).toHaveCount(0);
  }
  await visit(page, "Quick messages");
  await page.getByLabel("Personal phrase", { exact: true }).fill("Bring jasmine tea");
  await page.getByRole("button", { name: "Add phrase", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Bring jasmine tea", exact: true }),
  ).toBeVisible();
  await visit(page, "Word assistant");
  const draft = page.getByLabel("Message draft");
  await draft.fill("Bring jas");
  await expect(draft).toHaveValue("Bring jas");
  await page.getByRole("button", { name: "JASMINE", exact: true }).click();
  await expect(draft).toHaveValue("Bring JASMINE ");
  await page.getByRole("button", { name: "Bring jasmine tea", exact: true }).click();
  await expect(draft).toHaveValue("Bring jasmine tea");
  await draft.fill("WATERX");
  await expect(draft).toHaveValue("WATERX");
  await page.getByRole("button", { name: "WATER", exact: true }).click();
  await expect(draft).toHaveValue("WATER ");
  await visit(page, "History");
  await page.getByRole("button", { name: "Favorite", exact: true }).click();
  await page.getByLabel("Favorites only").check();
  await expect(page.getByRole("button", { name: "Unfavorite" })).toBeVisible();
  await page.locator(".item input[type=checkbox]").first().check();
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Export Excel", exact: true }).click();
  const ready = page.waitForEvent("download");
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await ready;
  for (const name of [
    "Dashboard",
    "Live communication",
    "Calibration",
    "Word assistant",
    "Virtual keyboard",
    "Quick messages",
    "Morse guide",
    "Practice",
    "History",
    "Analytics",
    "My caregivers",
    "Notifications",
    "Profile",
    "Settings",
    "Help",
    "Field trials",
  ]) {
    await visit(page, name);
  }
  await page.getByRole("link", { name: "Settings", exact: true }).first().click();
  await expect(
    page.getByRole("heading", { name: "Administrator-assisted deletion" }),
  ).toBeVisible();
  await page.getByLabel("Dark mode").check();
  await page.getByLabel("Reduce motion").check();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.locator(".shell")).toHaveClass(/dark/);
  await page.getByLabel("Interface language").selectOption("mr-IN");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "mr-IN");
  await page.getByLabel("पडद्यावरील भाषा").selectOption("en-US");
  await page.getByRole("button", { name: "पसंती जतन करा" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");

  // User Power BI Dashboard interactions (dark mode + mobile overflow + axe)
  await visit(page, "Dashboard");
  const userChartHeading = page
    .locator("section.pbi-panel", {
      has: page.getByRole("button", { name: "Table", exact: true }),
    })
    .locator("h2");
  const d14 = page.getByRole("button", { name: "14 Days", exact: true });
  await d14.click();
  await expect(d14).toHaveAttribute("aria-pressed", "true");
  await expect(userChartHeading).toContainText(/14/);
  const d30 = page.getByRole("button", { name: "30 Days", exact: true });
  await d30.click();
  await expect(d30).toHaveAttribute("aria-pressed", "true");
  await expect(userChartHeading).toContainText(/30/);
  const d7 = page.getByRole("button", { name: "7 Days", exact: true });
  await d7.click();
  await expect(d7).toHaveAttribute("aria-pressed", "true");
  await expect(userChartHeading).toContainText(/7|seven/i);
  const uTrend = page.getByRole("button", { name: "Trend", exact: true });
  await uTrend.click();
  await expect(uTrend).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Table", exact: true }).click();
  await expect(
    page.getByRole("columnheader", { name: "Interval", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Columns", exact: true }).click();
  const exactSlice = page.getByRole("button", { name: "Exact matches", exact: true });
  await exactSlice.click();
  await expect(
    page.getByRole("heading", { name: "Filtered practice duration (matched)" }),
  ).toBeVisible();
  await exactSlice.click();
  await expect(
    page.getByRole("heading", { name: "Latest practice duration" }),
  ).toBeVisible();
  await checkAxe(page, "User Dashboard (dark)");
  await checkNoOverflow(page, "User Dashboard (mobile)");

  for (const name of [
    "Caregiver dashboard",
    "Connected users",
    "Inbox",
    "Assistance requests",
    "Shared activity",
    "Caregiver settings",
  ]) {
    await visit(cp, name);
  }
  // Caregiver Power BI Dashboard interactions + mobile + axe
  await visit(cp, "Caregiver dashboard");
  const c7 = cp.getByRole("button", { name: "7 Days", exact: true });
  await c7.click();
  await expect(c7).toHaveAttribute("aria-pressed", "true");
  await cp.getByRole("button", { name: "All Time", exact: true }).click();
  await expect(cp.getByLabel("Connected user")).toBeVisible();
  await cp.getByRole("button", { name: "Table", exact: true }).click();
  await expect(
    cp.getByRole("columnheader", { name: "Interval", exact: true }),
  ).toBeVisible();
  await cp.getByRole("button", { name: "Columns", exact: true }).click();
  const cPending = cp.getByRole("button", { name: "Pending", exact: true });
  await cPending.click();
  await expect(cPending).toHaveAttribute("aria-pressed", "true");
  const cAcked = cp.getByRole("button", { name: "Acknowledged", exact: true });
  await cAcked.click();
  await expect(cAcked).toHaveAttribute("aria-pressed", "true");
  const careFeed = cp.locator("section.pbi-panel", {
    has: cp.getByRole("heading", { name: "Recent shared activity", exact: true }),
  });
  await expect(
    careFeed.locator(".item", { hasText: "Acknowledged" }).first(),
  ).toBeVisible();
  await expect(
    careFeed.getByRole("button", { name: "Acknowledge", exact: true }),
  ).toHaveCount(0);
  await cp.getByRole("button", { name: "All", exact: true }).click();
  await checkAxe(cp, "Caregiver dashboard");
  await checkNoOverflow(cp, "Caregiver dashboard (mobile)");

  // Create and sign in as administrator
  const result = spawnSync(
    python,
    [
      "-c",
      'from blinkvaani.api import password_of;from blinkvaani.storage import db\nwith db() as c:c.execute("INSERT INTO accounts(email,name,role,password,verified) VALUES(?,?,?, ?,1)",(\'admin@example.test\',\'Demo administrator\',\'admin\',password_of(\'test-admin-automatic\'),))',
    ],
    {
      cwd: root,
      env: { ...process.env, BLINKVAANI_DATA: temp },
      windowsHide: true,
    },
  );
  if (result.status !== 0) {
    throw Error("Could not create isolated test administrator");
  }
  const admin = await browser.newContext();
  const ap = await admin.newPage();
  ap.on("pageerror", (e) => failures.push(e.message));
  const r = await admin.request.post(base + "/api/auth/login", {
    headers: { "X-BlinkVaani": "1" },
    data: { email: "admin@example.test", password: "test-admin-automatic" },
  });
  if (!r.ok()) throw Error("Admin test sign-in failed");

  const adminPages = [
    "Admin dashboard",
    "User management",
    "Caregiver management",
    "Connection management",
    "Roles & permissions",
    "Model management",
    "Dataset management",
    "Model training",
    "Field trial analytics",
    "Communication analytics",
    "Reports",
    "Feedback & support",
    "Security & audit logs",
    "Backup & restore",
    "System settings",
    "Collect blink data",
  ];
  for (const name of adminPages) {
    await visit(ap, name);
  }

  // Dashboard overview and health check + Power BI interactions + axe + mobile
  await visit(ap, "Admin dashboard");
  await expect(ap.getByText("API available · Database available")).toBeVisible();
  await expect(ap.getByText("Online")).toBeVisible();
  const adminChartPanel = ap.locator("section.pbi-panel", {
    has: ap.getByRole("button", { name: "Table", exact: true }),
  });
  const p30 = ap.getByRole("button", { name: "Last 30 days", exact: true });
  await p30.click();
  await expect(p30).toHaveAttribute("aria-pressed", "true");
  await adminChartPanel
    .getByRole("button", { name: "Table", exact: true })
    .click();
  await expect(adminChartPanel.locator("tbody tr")).toHaveCount(30);
  await adminChartPanel
    .getByRole("button", { name: "Columns", exact: true })
    .click();
  await ap.getByRole("button", { name: "Last 24 hours", exact: true }).click();
  await expect(
    adminChartPanel.locator("svg.pbi-svg text.pbi-axis-text").first(),
  ).toBeVisible();
  const dayAxisTexts = await adminChartPanel
    .locator("svg.pbi-svg text.pbi-axis-text")
    .allTextContents();
  if (!dayAxisTexts.some((txt) => /\b\d{2}:00\b/.test(txt))) {
    throw Error(
      "Expected hourly HH:00 X-axis labels on 24h AdminDashboard chart, got: " +
        dayAxisTexts.join(", "),
    );
  }
  await adminChartPanel
    .getByRole("button", { name: "Table", exact: true })
    .click();
  await expect(adminChartPanel.locator("tbody tr")).toHaveCount(24);
  await adminChartPanel
    .getByRole("button", { name: "Columns", exact: true })
    .click();
  await ap.getByRole("button", { name: "Last 7 days", exact: true }).click();
  await ap.getByRole("button", { name: "Auto-refresh", exact: true }).click();
  const liveBtn = ap.getByRole("button", { name: "Live 15s: On", exact: true });
  await expect(liveBtn).toHaveAttribute("aria-pressed", "true");
  await liveBtn.click();
  await ap.getByRole("button", { name: "Refresh data", exact: true }).click();
  const commSlice = ap.getByRole("button", { name: "Communicators", exact: true });
  await commSlice.click();
  await expect(commSlice).toHaveAttribute("aria-pressed", "true");
  await commSlice.click();
  const mlAudit = ap.getByRole("button", { name: "ML & Sys", exact: true });
  await mlAudit.click();
  await expect(mlAudit).toHaveAttribute("aria-pressed", "true");
  await ap.getByRole("button", { name: "All", exact: true }).click();
  await checkAxe(ap, "Admin dashboard");
  await checkNoOverflow(ap, "Admin dashboard (mobile)");
  await visit(ap, "Communication analytics");
  await checkAxe(ap, "Communication analytics");
  await visit(ap, "Field trial analytics");
  await checkAxe(ap, "Field trial analytics");

  // User & roles management
  await visit(ap, "User management");
  await expect(ap.getByText("user@example.test")).toBeVisible();
  await visit(ap, "Roles & permissions");
  await expect(
    ap.getByRole("heading", { name: "Caregiver collaboration permissions" }),
  ).toBeVisible();

  // Dataset import, model training, evaluation & activation
  const csvPath = path.join(temp, "synth-study.csv");
  const lines = [
    "participant,label,duration,min_ratio,mean_ratio,short_threshold,long_threshold",
  ];
  for (const p of ["P1", "P2", "P3"]) {
    for (const [lbl, dur] of [
      ["natural", 0.1],
      ["short", 0.35],
      ["long", 0.85],
    ]) {
      for (const s of [0, 0.01, 0.02]) {
        lines.push(`${p},${lbl},${(dur + s).toFixed(2)},0.08,0.1,0.2,0.65`);
      }
    }
  }
  fs.writeFileSync(csvPath, lines.join("\n"));

  await visit(ap, "Dataset management");
  await ap.getByLabel("Dataset name").fill("Synth browser dataset");
  await ap.getByLabel("Feature CSV").setInputFiles(csvPath);
  await ap
    .getByLabel(/I have authorization to import/)
    .check();
  await ap.getByRole("button", { name: "Validate and import" }).click();
  await expect(ap.getByText(/Imported Synth browser dataset/)).toBeVisible();

  await visit(ap, "Model training");
  await ap.getByLabel(/Synth browser dataset/).check();
  await ap.getByLabel("Algorithm").selectOption("Decision Tree");
  await ap.getByRole("button", { name: "Train and evaluate" }).click();
  await expect(ap.getByText(/Evaluated Decision Tree/)).toBeVisible();

  await visit(ap, "Model management");
  await expect(
    ap.getByRole("heading", { name: "Decision Tree" }),
  ).toBeVisible();
  ap.once("dialog", (d) => d.accept());
  await ap.getByRole("button", { name: "Activate selected version" }).click();
  await expect(ap.getByText("Active model updated.")).toBeVisible();

  // Reports export & system settings & backup
  await visit(ap, "Reports");
  const reportDl = ap.waitForEvent("download");
  await ap.getByRole("button", { name: "Export Excel" }).click();
  await reportDl;

  await visit(ap, "System settings");
  await ap.getByLabel("Workspace announcement").fill("Admin portal check");
  await ap.getByRole("button", { name: "Save system settings" }).click();
  await expect(ap.getByText("System configuration saved.")).toBeVisible();

  await visit(ap, "Backup & restore");
  await ap.getByRole("button", { name: "Back up database" }).click();
  await expect(ap.getByText(/Created backup/)).toBeVisible();

  // Feedback & support pagination must not trap admin when resolving the last item on page > 0
  const seedFeedback = spawnSync(
    python,
    [
      "-c",
      'import time; from blinkvaani.storage import db\nwith db() as c:\n for i in range(26): c.execute("INSERT INTO feedback(body,at,resolved) VALUES(?,?,0)", (f"Pagination test item {i}", time.time() + i))',
    ],
    {
      cwd: root,
      env: { ...process.env, BLINKVAANI_DATA: temp },
      windowsHide: true,
    },
  );
  if (seedFeedback.status !== 0) {
    throw Error("Could not seed feedback pagination test items");
  }
  await visit(ap, "Feedback & support");
  await ap.getByRole("button", { name: "Next", exact: true }).click();
  const markResolvedBtns = ap.getByRole("button", {
    name: "Mark resolved",
    exact: true,
  });
  await expect(markResolvedBtns).toHaveCount(1);
  await markResolvedBtns.click();
  await expect(ap.getByText("Feedback marked resolved.")).toBeVisible();
  const prevBtn = ap.getByRole("button", { name: "Previous", exact: true });
  if (await prevBtn.isVisible()) {
    await expect(prevBtn).toBeEnabled();
    await prevBtn.click();
  }
  await expect(markResolvedBtns.first()).toBeVisible();
  await checkAxe(ap, "Feedback & support");
  await checkNoOverflow(ap, "Feedback & support (mobile)");

  await ap.goto(base + "/#History");
  await expect(
    ap.getByRole("heading", { name: "Page unavailable" }),
  ).toBeVisible();

  const guest = await browser.newPage();
  for (const pageName of ["Home", "Live demo", "Settings", "Sign in"]) {
    await visit(guest, pageName);
    await checkAxe(guest, pageName);
  }
  await guest.close();
  await admin.close();
  if (failures.length) throw Error(failures.join("\n"));
  console.log(
    "PASS: portal pages, all 15 admin modules, ML workflow, private export confirmation, favorites, theme, Marathi navigation, admin health and backup.",
  );
};
