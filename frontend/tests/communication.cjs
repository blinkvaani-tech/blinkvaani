const { expect } = require("@playwright/test");
module.exports = async function communication(page, base) {
  const visit = async (name) => {
    await page.goto(base + "/#" + encodeURIComponent(name));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  };
  const button = (name) => page.getByRole("button", { name, exact: true });
  await visit("Live demo");
  for (const symbol of ".-.-.-")
    await button(symbol === "." ? "• Dot" : "━ Dash").click();
  await button("Commit letter").click();
  await expect(page.getByLabel("Decoded message")).toHaveValue(".");
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("blink-guest-draft")))
    .toBe(".");
  await button("Undo").click();
  await expect(page.getByLabel("Decoded message")).toHaveValue("");
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("blink-guest-draft")))
    .toBeNull();
  await button("Redo").click();
  await expect(page.getByLabel("Decoded message")).toHaveValue(".");
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("blink-guest-draft")))
    .toBe(".");
  await button("Clear").click();
  await button("Confirm").click();
  await expect(page.getByLabel("Decoded message")).toHaveValue("");
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("blink-guest-draft")))
    .toBeNull();
  for (let i = 0; i < 6; i++) await button("• Dot").click();
  await button("Commit letter").click();
  await expect(page.getByText(/Unknown sequence/)).toBeVisible();
  await visit("Quick messages");
  await page.getByLabel("Personal phrase").fill("Window please");
  await button("Add phrase").click();
  await button("Favorite Window please").click();
  await expect(page.getByRole("heading", { name: "Favorites" })).toBeVisible();
  await button("Edit").click();
  await page.getByLabel("Personal phrase").fill("Open the window");
  await button("Save phrase").click();
  await expect(button("Favorite Open the window")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await visit("Calibration");
  await page.getByLabel("Profile name").fill("Daylight");
  await button("Save calibration").click();
  await visit("Practice");
  await page.getByLabel("Lesson").selectOption("Numbers");
  await expect(page.getByText("0", { exact: true })).toBeVisible();
  await visit("Live demo");
  await button("Keyboard").click();
  await expect(
    page.getByText("Blink to select a highlighted row."),
  ).toBeVisible();
  await button("A").click();
  await expect(page.getByLabel("Decoded message")).toHaveValue("A");
  await button("Enter").click();
  await expect(page.getByLabel("Decoded message")).toHaveValue("A\n");
};
