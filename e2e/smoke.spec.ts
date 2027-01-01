import { expect, test } from "@playwright/test";

test("register, add symptom and medication, view chart, export CSV", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/register");
  await page.getByLabel("Email").fill(`smoke-${Date.now()}@example.com`);
  await page.getByLabel("Password").fill("smoke test password 123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page).toHaveURL("/");

  await page.goto("/symptoms");
  await page.getByLabel("Name").first().fill("Smoke symptom");
  await page.getByRole("button", { name: "Add symptom" }).click();
  await expect(page.locator('input[value="Smoke symptom"]')).toBeVisible(); // shown in the rename field

  await page.goto("/entry/new");
  await page.getByLabel("Symptom").selectOption({ label: "Smoke symptom" });
  await page.getByRole("slider", { name: "Severity" }).fill("7");
  await page.getByRole("button", { name: "Add entry" }).click();
  await expect(page.getByText("Smoke symptom: severity 7/10")).toBeVisible();

  await page.goto("/meds");
  await page.getByLabel("Name").fill("Smoke med");
  await page.getByLabel("Usual dose").fill("10");
  await page.getByLabel(/Unit/).fill("mg");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Log taken now" }).click();
  await expect(page.getByText("Smoke med: 10 mg")).toBeVisible();

  await page.goto("/mood/new");
  await page.getByText("Good", { exact: true }).click();
  await page.getByRole("button", { name: "Log mood" }).click();
  await expect(page.getByText("Good (4/5)")).toBeVisible();
  await page.goto("/factors");
  await page.getByText("Caffeine", { exact: true }).click();
  await page.getByText("Rainy", { exact: true }).click();
  await page.getByLabel("Add your own").fill("Skipped lunch");
  await page.getByRole("button", { name: "Log factors" }).click();
  await expect(page.getByText("Skipped lunch")).toBeVisible();
  await expect(page.getByText("Rainy")).toBeVisible();

  await page.goto("/measurements/new");
  await page.getByLabel("Type").selectOption("blood_pressure");
  await page.getByLabel(/^Value/).fill("120");
  await page.getByLabel(/^Bottom number/).fill("80");
  await page.getByRole("button", { name: "Log measurement" }).click();
  await expect(page.getByText("120/80 mmHg")).toBeVisible();
  await page.goto("/nutrition/new");
  await page.getByLabel("What").fill("Oatmeal");
  await page.getByRole("button", { name: "Log", exact: true }).click();
  await expect(page.getByText("Oatmeal")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: /^Nutrition/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /^Water/ }).first()).toBeVisible();
  await page.goto("/water/new");
  await expect(page.getByRole("heading", { name: "Water" })).toBeVisible();
  await page.getByLabel("Amount in ml").fill("300");
  await page.getByRole("button", { name: "Log water" }).click();
  await expect(page.getByText("300 ml")).toBeVisible();
  await page.goto("/journal/new");
  await page.getByLabel("Entry", { exact: true }).fill("Smoke journal text");
  await page.getByRole("button", { name: "Save entry" }).click();
  await expect(page.getByText("Smoke journal text")).toBeVisible();

  // Today: one-tap logs move the goals and the caffeine total
  await page.goto("/");
  await expect(page.getByText("Goals: 3 of 4")).toBeVisible(); // mood, meal and body check are in, water is at 0.3 of 4 L
  for (const l of ["1.05", "1.8", "2.55", "3.3", "4.05"]) {
    await page.getByRole("button", { name: "Add 750 ml water" }).click();
    await expect(page.getByText(`${l} of 4 L`)).toBeVisible();
  }
  await expect(page.getByText("All four goals done")).toBeVisible();
  await expect(page.getByText("50 of 100 points")).toBeVisible();
  await page.getByRole("button", { name: "Log a White Monster" }).click();
  await expect(page.getByText("1 can · 150 of max 400 mg")).toBeVisible();
  await page.goto("/timeline");
  await expect(page.getByText("White Monster: 500 ml, 150 mg caffeine")).toBeVisible();

  await page.goto("/insights");
  await expect(page.locator(".spark-cards .card", { hasText: "Caffeine" })).toContainText("150 mg");
  await expect(page.locator(".recharts-surface").first()).toBeVisible();
  await expect(page.getByRole("cell", { name: "Smoke symptom" })).toBeVisible();
  await expect(page.locator(".spark-cards .card", { hasText: "Smoke symptom" })).toBeVisible();
  await expect(page.locator(".spark-cards .card", { hasText: "Mood" })).toContainText("Good");
  await expect(page.locator(".spark-cards .card", { hasText: "Blood pressure" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Factors and symptoms" })).toBeVisible();
  await expect(page.getByRole("row", { name: /Caffeine/ })).toBeVisible();
  await page.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/insights.png` : undefined, fullPage: true });
  await page.getByRole("link", { name: "7d" }).click();
  await expect(page).toHaveURL(/from=/);
  await page.goto("/meds");
  await expect(page.locator(".cal-day.taken")).toHaveCount(1);
  await expect(page.getByLabel("Smoke med: days taken")).toBeVisible();
  await expect(page.locator("ul.adherence")).toContainText("Smoke med");

  const csv = await page.request.get("/api/export/entries");
  expect(csv.status()).toBe(200);
  expect(csv.headers()["content-disposition"]).toContain("attachment");
  expect(await csv.text()).toContain('"Smoke symptom","7","7"');

  // PWA basics
  expect((await page.request.get("/manifest.webmanifest")).status()).toBe(200);
  expect((await page.request.get("/sw.js")).status()).toBe(200);

  // Reminders (registrations are rate limited per IP, so this reuses the session)
  await page.goto("/reminders");
  await expect(page.getByText("add this app to the Home Screen")).toBeVisible();
  await page.getByLabel("Time").fill("21:15");
  await page.getByLabel("Text (optional)").fill("Evening check");
  await page.getByRole("button", { name: "Add reminder" }).click();
  await expect(page.getByText("21:15 Evening check")).toBeVisible();
  await page.getByRole("button", { name: "Turn off" }).click();
  await expect(page.getByText("(off)")).toBeVisible();
  await page.getByRole("button", { name: "Remove reminder at 21:15" }).click();
  await expect(page.getByText("21:15")).toHaveCount(0);

  const bad = await page.request.post("/api/push", { data: { endpoint: "https://evil.example/x", keys: { p256dh: "k", auth: "a" } } });
  expect(bad.status()).toBe(400);
});

test("anonymous export is refused", async ({ request }) => {
  const r = await request.get("/api/export/json", { maxRedirects: 0 });
  expect([307, 401]).toContain(r.status());
});

test("session survives a reload; weight tile and check-in order", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Email").fill(`session-${Date.now()}@example.com`);
  await page.getByLabel("Password").fill("session test password 123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/");
  await page.reload();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();
  await page.goto("/insights");
  await expect(page).toHaveURL(/\/insights/);

  // Weight tile and editable check-in order. Reuses this user: sign-up is limited to 10 per hour per IP across the e2e run.
  await page.goto("/");
  await page.getByRole("link", { name: /^Weight/ }).first().click();
  await page.getByLabel("Weight (kg)").fill("72.5");
  await page.getByRole("button", { name: "Log weight" }).click();
  await expect(page.getByText("72.5 kg")).toBeVisible();

  for (const [name, size] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1280, height: 800 }]] as const) {
  await page.setViewportSize(size);
  const titles = () => page.locator(".tile strong").allTextContents();
  await page.goto("/");
  expect((await titles())[0]).toBe("Symptoms");
  const shot = (n: string) => page.screenshot({ path: `test-results/${n}-${name}.png`, fullPage: true });
  await shot("checkin");
  await page.getByRole("link", { name: "Edit order" }).click();
  await expect(page.getByRole("button", { name: "Move Symptoms later" })).toBeVisible();
  await shot("checkin-edit");
  await page.getByRole("button", { name: "Move Symptoms later" }).click();
  await expect(page.getByRole("button", { name: "Move Symptoms earlier" })).toBeEnabled(); // action finished
  await page.getByRole("link", { name: "Done" }).click();
  expect((await titles())[1]).toBe("Symptoms");
  await page.reload();
  expect((await titles())[1]).toBe("Symptoms");
  await page.goto("/?edit=1");
  await page.getByRole("button", { name: "Reset to default" }).click();
  await expect(page.getByRole("button", { name: "Move Symptoms earlier" })).toBeDisabled(); // Symptoms is first again
  expect((await titles())[0]).toBe("Symptoms");
  }
});

for (const [name, viewport] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1280, height: 800 }]] as const) {
  test(`shell: four destinations and add button (${name})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/register");
    await page.getByLabel("Email").fill(`shell-${name}-${Date.now()}@example.com`);
    await page.getByLabel("Password").fill("shell test password 123");
    await page.getByRole("button", { name: "Create account" }).click();
    const nav = page.getByRole("navigation", { name: "Main" });
    for (const t of ["Today", "Timeline", "Insights", "More"]) await expect(nav.getByRole("link", { name: t })).toBeVisible();
    await expect(nav.getByRole("link", { name: "New entry" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Medications/ }).first()).toBeVisible();
    await nav.getByRole("link", { name: "More" }).click();
    await expect(page.getByRole("link", { name: "Account, data and delete" })).toBeVisible();
    await nav.getByRole("link", { name: "Timeline" }).click();
    await expect(page).toHaveURL(/\/timeline/);
    await nav.getByRole("link", { name: "New entry" }).click();
    await expect(page).toHaveURL(/\/entry\/new/);
  });
}
