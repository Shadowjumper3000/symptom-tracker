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
  await page.getByLabel(/Severity/).fill("7");
  await page.getByLabel(/Pain/).fill("3");
  await page.getByRole("button", { name: "Add entry" }).click();
  await expect(page.getByText("Smoke symptom: severity 7/10")).toBeVisible();

  await page.goto("/meds");
  await page.getByLabel("Name").fill("Smoke med");
  await page.getByLabel("Usual dose").fill("10");
  await page.getByLabel(/Unit/).fill("mg");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Log taken now" }).click();
  await expect(page.getByText("Smoke med: 10 mg")).toBeVisible();

  await page.goto("/insights");
  await expect(page.locator(".recharts-surface").first()).toBeVisible();
  await expect(page.getByRole("cell", { name: "Smoke symptom" })).toBeVisible();

  const csv = await page.request.get("/api/export/entries");
  expect(csv.status()).toBe(200);
  expect(csv.headers()["content-disposition"]).toContain("attachment");
  expect(await csv.text()).toContain('"Smoke symptom","7","3"');

  // PWA basics
  expect((await page.request.get("/manifest.webmanifest")).status()).toBe(200);
  expect((await page.request.get("/sw.js")).status()).toBe(200);
});

test("anonymous export is refused", async ({ request }) => {
  const r = await request.get("/api/export/json", { maxRedirects: 0 });
  expect([307, 401]).toContain(r.status());
});

test("session survives a reload and a new page load", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Email").fill(`session-${Date.now()}@example.com`);
  await page.getByLabel("Password").fill("session test password 123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/");
  await page.reload();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Add symptom entry" })).toBeVisible();
  await page.goto("/insights");
  await expect(page).toHaveURL(/\/insights/);
});
