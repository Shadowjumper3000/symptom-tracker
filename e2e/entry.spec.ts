import { expect, test } from "@playwright/test";

for (const [name, viewport] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1280, height: 800 }]] as const) {
  test.describe(name, () => {
    test.use({ viewport });

    test("entry form: new symptom, severity scale, hidden details, default time, session", async ({ page }) => {
      await page.goto("/register");
      await page.getByLabel("Email").fill(`entry-${name}-${Date.now()}@example.com`);
      await page.getByLabel("Password").fill("entry test password 123");
      await page.getByRole("button", { name: "Create account" }).click();
      await expect(page).toHaveURL("/");

      await page.goto("/entry/new");
      // Hidden by default: details and the time picker; time defaults to now.
      await expect(page.getByLabel("How long")).toBeHidden();
      await expect(page.getByLabel("Date and time")).toBeHidden();
      await expect(page.getByTestId("when-text")).toContainText("Now");

      // Inline new symptom, flagged as pain; same name in other case is not duplicated.
      for (const n of ["Fake sore spot", "fake SORE spot"]) {
        await page.getByRole("button", { name: "New symptom" }).click();
        await page.getByLabel("New symptom name").fill(n);
        await page.getByLabel("This is a pain symptom").check();
        await page.getByRole("button", { name: "Save symptom" }).click();
        await expect(page.getByLabel("New symptom name")).toBeHidden();
      }
      await expect(page.locator("#symptomId option", { hasText: /fake sore spot/i })).toHaveCount(1);
      await expect(page.getByLabel("Symptom", { exact: true })).toHaveValue(await page.locator("#symptomId option", { hasText: "Fake sore spot" }).getAttribute("value") ?? "");

      // Severity: clickable and keyboard accessible slider.
      const slider = page.getByRole("slider", { name: "Severity" });
      await slider.fill("8");
      await slider.press("ArrowRight");
      await expect(page.getByTestId("severity-value")).toHaveText("9");
      await slider.press("ArrowLeft");
      await expect(page.getByTestId("severity-value")).toHaveText("8");
      await expect(page.locator(".slider-labels").first().getByText("Severe", { exact: true })).toHaveClass(/on/);

      // Pain details live behind "More details" (open for pain symptoms), duration too.
      await page.getByRole("slider", { name: "Pain level" }).fill("4");
      await expect(page.getByTestId("pain-value")).toHaveText("4");
      await page.getByLabel("Pain character").selectOption("sharp");
      // Body map: one view at a time, multi-select shared by both views, keyboard works, list fallback.
      await page.getByRole("checkbox", { name: "Left knee, front view" }).click();
      await page.getByRole("checkbox", { name: "Head, front view" }).press("Space");
      await page.getByRole("button", { name: "Back", exact: true }).click();
      await page.getByRole("checkbox", { name: "Lower back, back view" }).click();
      await expect(page.getByRole("checkbox", { name: "Left knee, back view" })).toHaveAttribute("aria-checked", "true");
      await page.getByRole("checkbox", { name: "Head, back view" }).click(); // toggles off again
      await page.getByRole("button", { name: "Front", exact: true }).click();
      await expect(page.getByRole("checkbox", { name: "Head, front view" })).toHaveAttribute("aria-checked", "false");
      await page.getByRole("checkbox", { name: "Head, front view" }).press("Enter");
      await page.getByText("Choose from a list").click();
      await expect(page.getByRole("checkbox", { name: "Left knee", exact: true })).toBeChecked();
      await page.getByLabel("How long").selectOption("all_day");
      await page.getByRole("button", { name: "Change time" }).click();
      await expect(page.getByLabel("Date and time")).toBeVisible();
      await page.screenshot({ path: `test-results/entry-${name}.png`, fullPage: true });
      await page.getByRole("button", { name: "Add entry" }).click();
      await expect(page.getByText("Fake sore spot: severity 8/10, pain 4/10 (sharp), all day")).toBeVisible();
      await expect(page.getByText("Left knee, Lower back, Head")).toBeVisible();
      // Regions are kept when the entry is edited.
      await page.getByRole("link", { name: "Edit" }).first().click();
      await expect(page.getByRole("checkbox", { name: "Left knee, front view" })).toHaveAttribute("aria-checked", "true");
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await expect(page).toHaveURL(/\/timeline\?day=/);
      await expect(page.getByText("Left knee, Lower back, Head")).toBeVisible();

      await page.reload();
      await expect(page).toHaveURL(/\/timeline\?day=/);
      await expect(page.getByText("Fake sore spot: severity 8/10")).toBeVisible();

      // Insights: heat map, region filter, region statistics.
      await page.goto("/insights");
      await expect(page.getByRole("heading", { name: "Where it hurts" })).toBeVisible();
      await expect(page.getByRole("link", { name: /Left knee, front view: 1 entry/ })).toBeVisible();
      await expect(page.getByRole("link", { name: /Right knee, front view: 0 entries/ })).toBeVisible();
      await page.getByRole("link", { name: /Left knee, front view/ }).click();
      await expect(page).toHaveURL(/region=knee_l/);
      await expect(page.getByRole("cell", { name: "Left knee" }).first()).toBeVisible();
      await expect(page.getByLabel("Body region")).toHaveValue("knee_l");
      await page.screenshot({ path: `test-results/insights-${name}.png`, fullPage: true });
    });
  });
}

for (const [name, viewport] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1280, height: 800 }]] as const) {
  test(`headache shows the head close-up and saves its regions (${name})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/register");
    await page.getByLabel("Email").fill(`head-${name}-${Date.now()}@example.com`);
    await page.getByLabel("Password").fill("head test password 123");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL("/");
    await page.goto("/entry/new");
    await page.getByRole("button", { name: "New symptom" }).click();
    await page.getByLabel("New symptom name").fill("Fake headache");
    await page.getByLabel("This is a pain symptom").check();
    await page.getByRole("button", { name: "Save symptom" }).click();
    await expect(page.getByRole("checkbox", { name: "Forehead, front view" })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Left knee, front view" })).toHaveCount(0);
    await page.getByRole("checkbox", { name: "Left temple, front view" }).click();
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await page.getByRole("checkbox", { name: "Occiput, back view" }).click();
    await page.getByRole("button", { name: "Add entry" }).click();
    await expect(page.getByText("Left temple, Occiput")).toBeVisible();
  });
}

test("side bar collapses to an icon rail and remembers the choice", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/register");
  await page.getByLabel("Email").fill(`rail-${Date.now()}@example.com`);
  await page.getByLabel("Password").fill("rail test password 123");
  await page.getByRole("button", { name: "Create account" }).click();
  const nav = page.getByRole("navigation", { name: "Main" });
  const wide = (await nav.boundingBox())!.width;
  await page.getByRole("button", { name: "Collapse side bar" }).click();
  await expect(page.getByRole("button", { name: "Expand side bar" })).toHaveAttribute("aria-expanded", "false");
  expect((await nav.boundingBox())!.width).toBeLessThan(wide / 2);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-nav", "collapsed");
  await page.getByRole("button", { name: "Expand side bar" }).click();
  expect((await nav.boundingBox())!.width).toBe(wide);
});
