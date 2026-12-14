// Field trials use a simulated camera feed and a temporary, isolated database.
const { chromium, expect } = require("@playwright/test");
const { spawn } = require("node:child_process"),
  assert = require("node:assert/strict"),
  path = require("node:path"),
  os = require("node:os"),
  fs = require("node:fs");
const root = path.resolve(__dirname, "../..");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "blink-research-"));
const port = process.env.BLINK_RESEARCH_PORT || "0";
const server = spawn(
  process.env.BLINK_PYTHON ||
    path.join(root, ".blinkvaani-env/Scripts/python.exe"),
  ["-m", "blinkvaani", "serve", "--port", String(port)],
  {
    cwd: root,
    env: { ...process.env, BLINKVAANI_DATA: temp },
    windowsHide: true,
    stdio: "pipe",
  },
);
let browser, log = "";
server.stdout.on("data", (v) => (log += v));
server.stderr.on("data", (v) => (log += v));
async function main() {
  const url = await require("./test-server.cjs")(server, temp, () => log);
  browser = await chromium.launch({
    channel: process.env.BLINK_BROWSER || "msedge",
    headless: true,
  });
  const page = await browser.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  let socket;
  await page.routeWebSocket("**/api/camera", (ws) => {
    socket = ws;
    ws.onMessage(() => {});
  });
  await page.goto(url + "/#Field trials");
  await page.getByLabel("Participant code").fill("P-fixture");
  await page.getByLabel("Participant agreed to this trial").check();
  await page.getByLabel("Trial type").selectOption("Short");
  await page.getByRole("button", { name: "Start camera" }).click();
  await expect(page.getByRole("button", { name: "Stop camera" })).toBeVisible();
  const frame = (kind) =>
    socket.send(
      JSON.stringify({
        eye: 0.32,
        closed: false,
        classifier: "calibrated rules",
        preview: "",
        event: kind
          ? { kind, duration: 0.4, min_ratio: 0.08, mean_ratio: 0.12 }
          : null,
      }),
    );
  frame();
  await page.getByRole("button", { name: "Begin trial" }).click();
  frame("short");
  frame("long");
  await page.getByRole("button", { name: "Record missed blink" }).click();
  await page.getByRole("button", { name: "Pause trial" }).click();
  frame("short");
  await page.getByRole("button", { name: "Resume trial" }).click();
  await page.getByRole("button", { name: "Finish trial" }).click();
  await page.getByText("calibrated rules · 1 trials", { exact: true }).click();
  await expect(
    page.getByText(/short · precision 1 · recall 0.333 · 3 observed/),
  ).toBeVisible();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Excel", exact: true }).click();
  const item = await pending;
  assert.equal(item.suggestedFilename(), "blinkvaani-trials.xlsx");
  assert.equal(
    fs
      .readFileSync(await item.path())
      .subarray(0, 2)
      .toString(),
    "PK",
  );
  const pop = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Print / Save PDF" }).click();
  const report = await pop;
  await expect(
    report.getByRole("heading", { name: "BlinkVaani field trial report" }),
  ).toBeVisible();
  const renderedReport = await browser.newPage();
  await renderedReport.setContent(await report.content());
  const pdf = await renderedReport.pdf();
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert.deepEqual(errors, []);
  console.log(
    "PASS: classification prompts, missed events, pause/resume, class precision and recall, Excel download and print-to-PDF.",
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
      const exited = new Promise((done) => server.once("exit", done));
      const marker = path.join(temp, "service.json");
      if (fs.existsSync(marker)) {
        const { token } = JSON.parse(fs.readFileSync(marker, "utf8"));
        if (!/^[a-f0-9]{32}$/.test(token))
          throw Error("Invalid test service marker");
        fs.writeFileSync(path.join(temp, "stop-" + token), "");
      } else server.kill();
      await exited;
    }
    fs.rmSync(temp, {
      force: true,
      recursive: true,
      maxRetries: 15,
      retryDelay: 100,
    });
  });
