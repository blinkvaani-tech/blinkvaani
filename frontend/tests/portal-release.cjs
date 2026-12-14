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

  // Dashboard overview and health check
  await visit(ap, "Admin dashboard");
  await expect(ap.getByText("API available · Database available")).toBeVisible();
  await expect(ap.getByText("Online")).toBeVisible();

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

  await ap.goto(base + "/#History");
  await expect(
    ap.getByRole("heading", { name: "Page unavailable" }),
  ).toBeVisible();

  const guest = await browser.newPage();
  for (const pageName of ["Home", "Live demo", "Settings", "Sign in"]) {
    await visit(guest, pageName);
    await guest.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const errors = await guest.evaluate(async () => {
      const res = await axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
      });
      return res.violations.map(
        (v) => v.id + " " + v.nodes.map((n) => n.target.join(" ")).join(", "),
      );
    });
    failures.push(...errors.map((e) => pageName + ": " + e));
  }
  await guest.close();
  await admin.close();
  if (failures.length) throw Error(failures.join("\n"));
  console.log(
    "PASS: portal pages, all 15 admin modules, ML workflow, private export confirmation, favorites, theme, Marathi navigation, admin health and backup.",
  );
};
