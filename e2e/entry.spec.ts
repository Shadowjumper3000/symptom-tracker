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

      // Severity: clickable and keyboard accessible radios.
      await page.getByRole("radio", { name: "8", exact: true }).check({ force: true });
      await page.getByRole("radio", { name: "8", exact: true }).press("ArrowRight");
      await expect(page.getByRole("radio", { name: "9", exact: true })).toBeChecked();
      await page.getByRole("radio", { name: "8", exact: true }).check({ force: true });

      // Pain details live behind "More details" (open for pain symptoms), duration too.
      await page.getByLabel("Pain level (0 none, 10 worst)").fill("4");
      await page.getByLabel("Pain character").selectOption("sharp");
      await page.getByLabel("How long").selectOption("all_day");
      await page.getByRole("button", { name: "Change time" }).click();
      await expect(page.getByLabel("Date and time")).toBeVisible();
      await page.screenshot({ path: `test-results/entry-${name}.png` });
      await page.getByRole("button", { name: "Add entry" }).click();
      await expect(page.getByText("Fake sore spot: severity 8/10, pain 4/10 (sharp), all day")).toBeVisible();

      await page.reload();
      await expect(page).toHaveURL(/\/\?day=/);
      await expect(page.getByText("Fake sore spot: severity 8/10")).toBeVisible();
    });
  });
}
