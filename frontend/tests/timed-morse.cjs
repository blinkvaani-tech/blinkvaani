const { expect } = require("@playwright/test");

// Replay classifications on a controlled browser clock; no webcam or wall-time sleeps.
module.exports = async function timedMorse(browser, base) {
  const page = await browser.newPage();
  try {
    await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
    await page.clock.pauseAt(new Date("2026-01-01T00:01:00Z"));
    let camera, cameraSettings;
    await page.routeWebSocket("**/api/camera", (ws) => {
      ws.onMessage((message) => {
        camera = ws;
        cameraSettings = JSON.parse(message);
      });
    });
    await page.goto(base + "/#Live%20demo");
    await page.getByRole("button", { name: "Start camera" }).click();
    await expect.poll(() => Boolean(camera)).toBe(true);
    const buffer = page.locator(".signal strong");
    const message = page.getByLabel("Decoded message");
    let marker = 0;
    async function frame(
      kind = null,
      eye = 0.3,
      duration = 0.4,
      closed = false,
      hold_seconds = 0,
    ) {
      marker++;
      camera.send(
        JSON.stringify({
          eye,
          closed,
          hold_seconds,
          preview: "",
          classifier: "calibrated rules",
          blink_count: marker,
          event: kind
            ? { kind, duration, min_ratio: 0.1, mean_ratio: 0.12 }
            : null,
        }),
      );
      // A unique diagnostic count confirms React consumed this exact frame.
      await expect(
        page.getByText(new RegExp("^" + marker + " blinks ·")),
      ).toBeVisible();
    }
    await expect(
      page.getByRole("button", { name: "Audio cues: On" }),
    ).toBeVisible();
    await frame(null, 0.11, 0.35, true, 0.35);
    await expect(page.getByText("0.35 s · Dot zone")).toBeVisible();
    await frame(null, 0.11, 0.85, true, 0.85);
    await expect(page.getByText("0.85 s · Dash zone")).toBeVisible();
    await page.getByRole("button", { name: "Audio cues: On" }).click();
    await expect(
      page.getByRole("button", { name: "Audio cues: Muted" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Audio cues: Muted" }).click();
    await expect(
      page.getByRole("button", { name: "Audio cues: On" }),
    ).toBeVisible();
    await frame("short");
    await expect(buffer).toHaveText("•");
    await page.clock.fastForward(1049);
    await frame("natural");
    await expect(message).toHaveValue("");
    await expect(buffer).toHaveText("•");
    await page.clock.fastForward(1);
    await frame();
    await expect(message).toHaveValue("E");
    await page.clock.fastForward(1949);
    await frame();
    await expect(message).toHaveValue("E");
    await page.clock.fastForward(1);
    await frame();
    await expect(message).toHaveValue("E ");
    await page.clock.fastForward(6000);
    await frame();
    await expect(message).toHaveValue("E ");

    await frame("long");
    await expect(buffer).toHaveText("━");
    await frame(null, null);
    await expect(buffer).toHaveText("· · ·");
    await page.clock.fastForward(4000);
    await frame();
    await expect(message).toHaveValue("E ");
    await frame("long");
    await page.clock.fastForward(1050);
    await frame();
    await expect(message).toHaveValue("E T");
    console.log(
      "PASS: timed Morse letter/word thresholds, natural filtering, tracking-loss cancellation and recovery",
    );
    await page.goto(base + "/#Calibration");
    const button = (name) => page.getByRole("button", { name, exact: true });
    await expect(button("Next exercise")).toBeDisabled();
    camera = undefined;
    await button("Start camera").click();
    await expect.poll(() => Boolean(camera)).toBe(true);
    await button("Calculate thresholds").click();
    await expect(
      page.getByText(/Collect open-eye samples and three examples/),
    ).toBeVisible();
    for (const v of [0.39, 0.41, 0.4, 0.42, 0.38]) await frame(null, v);
    for (const [type, durations] of [
      ["natural", [0.09, 0.11, 0.1]],
      ["short", [0.45, 0.55, 0.5]],
      ["long", [1, 1.2, 1.1]],
    ]) {
      await button("Next exercise").click();
      await expect(page.getByLabel("Current exercise")).toHaveValue(type);
      for (const duration of durations) await frame(type, 0.4, duration);
    }
    await button("Calculate thresholds").click();
    await expect(page.getByLabel("Closed-eye EAR")).toHaveValue("0.272");
    await expect(page.getByLabel("Minimum dot (s)")).toHaveValue("0.3");
    await expect(page.getByLabel("Minimum dash (s)")).toHaveValue("0.8");
    await page.getByLabel("Profile name").fill("Replay calibration");
    await button("Save calibration").click();
    await page.reload();
    await expect(page.getByLabel("Profile name")).toHaveValue(
      "Replay calibration",
    );
    await page.getByLabel("Saved profiles").selectOption("Replay calibration");
    await page.getByRole("link", { name: "Practice a phrase" }).click();
    cameraSettings = undefined;
    await button("Start camera").click();
    await expect
      .poll(() => cameraSettings?.calibration)
      .toMatchObject({ closed: 0.272, short: 0.3, long: 0.8 });
    console.log(
      "PASS: calibration sample gate, four guided exercises, median cutoffs, saved profile reload and practice camera configuration",
    );
  } finally {
    await page.close();
  }
};
