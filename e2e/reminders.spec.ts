import { expect, test } from "@playwright/test";

test("reminders: auth required, iOS note shown, custom reminder add/toggle/remove", async ({ page, request }) => {
  expect((await request.post("/api/push", { data: {}, maxRedirects: 0 })).status()).not.toBe(201); // login redirect or 401
  await page.goto("/register");
  await page.getByLabel("Email").fill("reminders-e2e@example.com");
  await page.getByLabel("Password").fill("reminders e2e password 123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/");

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
