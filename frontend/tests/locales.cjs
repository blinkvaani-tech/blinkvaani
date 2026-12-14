// Check saved language and accessible form labels without collecting participant data.
const { chromium, expect } = require("@playwright/test");
const { spawn } = require("node:child_process");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const root = path.resolve(__dirname, "../.."),
  temp = fs.mkdtempSync(path.join(os.tmpdir(), "blink-locales-"));
// Port zero asks the OS to allocate and bind a free port in one operation.
const port = process.env.BLINK_LOCALE_TEST_PORT || "0";
const marker = path.join(temp, "service.json");
const python =
  process.env.BLINK_PYTHON ||
  path.join(root, ".blinkvaani-env", "Scripts", "python.exe");
const server = spawn(python, ["-m", "blinkvaani", "serve", "--port", port], {
  cwd: root,
  env: { ...process.env, BLINKVAANI_DATA: temp },
  stdio: "pipe",
  windowsHide: true,
});
let browser,
  log = "";
server.stdout.on("data", (v) => (log += v));
server.stderr.on("data", (v) => (log += v));
async function main() {
  const url = await require("./test-server.cjs")(server, temp, () => log);
  browser = await chromium.launch({
    channel: process.env.BLINK_BROWSER || "msedge",
    headless: true,
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  for (const [
    code,
    field,
    checkbox,
    help,
    contact,
    save,
    rate,
    needs,
    phrase,
  ] of [
    [
      "hi-IN",
      "खाते का प्रकार",
      "देखभालकर्ता यह खाता बनाने में मेरी मदद कर रहे हैं",
      "कैमरा उपलब्ध नहीं है",
      "परियोजना दल के लिए संदेश",
      "पसंद सहेजें",
      "बोलने की गति",
      "बुनियादी ज़रूरतें",
      "निजी वाक्य",
    ],
    [
      "mr-IN",
      "खात्याचा प्रकार",
      "हे खाते तयार करण्यासाठी काळजीवाहक मला मदत करत आहेत",
      "कॅमेरा उपलब्ध नाही",
      "प्रकल्प संघासाठी संदेश",
      "पसंती जतन करा",
      "बोलण्याचा वेग",
      "मूलभूत गरजा",
      "वैयक्तिक वाक्य",
    ],
  ]) {
    await page.goto(url + "/#Settings");
    await page
      .getByLabel(/Interface language|इंटरफ़ेस की भाषा|पडद्यावरील भाषा/)
      .selectOption(code);
    await page
      .getByRole("button", { name: /Save preferences|पसंद सहेजें|पसंती जतन करा/ })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", code);
    await page.reload();
    await expect(page.getByRole("button", { name: save })).toBeVisible();
    await expect(
      page.getByRole("slider", { name: new RegExp(rate) }),
    ).toBeVisible();
    await page.goto(url + "/#Quick%20messages");
    await expect(page.getByRole("heading", { name: needs })).toBeVisible();
    await page.getByLabel(phrase, { exact: true }).fill("User text");
    await expect(page.getByLabel(phrase, { exact: true })).toHaveValue(
      "User text",
    );
    await page.goto(url + "/#Register");
    await expect(page.getByLabel(field)).toBeVisible();
    await page.getByLabel(checkbox).check();
    await page
      .getByLabel("ईमेल", { exact: true })
      .fill("communicator@example.test");
    await expect(page.getByLabel("ईमेल", { exact: true })).toHaveValue(
      "communicator@example.test",
    );
    await page.goto(url + "/#Help");
    await expect(page.getByRole("heading", { name: help })).toBeVisible();
    await page.goto(url + "/#Contact");
    await page.getByLabel(contact).fill("User-entered text");
    await expect(page.getByLabel(contact)).toHaveValue("User-entered text");
    if (
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      )
    )
      throw Error("Localized mobile page overflows");
  }
  console.log(
    "PASS: Hindi and Marathi persistence, speech settings, quick messages, registration, help, feedback and mobile width",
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
      const closed = new Promise((resolve) => server.once("exit", resolve));
      if (fs.existsSync(marker)) {
        const { token } = JSON.parse(fs.readFileSync(marker, "utf8"));
        if (!/^[0-9a-f]{32}$/.test(token))
          throw Error("Invalid test service marker");
        fs.writeFileSync(path.join(temp, "stop-" + token), "");
      } else server.kill();
      await closed;
    }
    if (
      path.dirname(fs.realpathSync(temp)) === fs.realpathSync(os.tmpdir()) &&
      path.basename(temp).startsWith("blink-locales-")
    )
      fs.rmSync(temp, { recursive: true, maxRetries: 5, retryDelay: 100 });
  });
