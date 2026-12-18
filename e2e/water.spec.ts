import { expect, test } from "@playwright/test";

test("water API: key from the account page, add is idempotent, revoked key is rejected", async ({ page, request }) => {
  expect((await request.get("/api/water")).status()).toBe(401);
  expect((await request.get("/api/water", { headers: { Authorization: "Bearer wrong" } })).status()).toBe(401);

  await page.goto("/register");
  await page.getByLabel("Email").fill("water-e2e@example.com");
  await page.getByLabel("Password").fill("water e2e password 123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/");

  await page.goto("/account");
  await page.getByLabel("Key name").fill("e2e");
  await page.getByRole("button", { name: "Create key" }).click();
  const key = (await page.getByRole("status").locator("code").textContent())!;
  const auth = { Authorization: `Bearer ${key}` };

  const post = (data: object) => request.post("/api/water", { headers: auth, data });
  expect((await post({ amountMl: 0 })).status()).toBe(400);
  expect((await post({ amountMl: 250, clientId: "e2e-1" })).status()).toBe(201);
  expect((await post({ amountMl: 250, clientId: "e2e-1" })).status()).toBe(200);
  expect((await post({ amountMl: 500 })).status()).toBe(201);
  const body = await (await request.get("/api/water", { headers: auth })).json();
  expect(body.entries).toHaveLength(2);
  expect(Object.values(body.totals)).toEqual([750]);

  await page.goto("/account");
  await page.getByRole("button", { name: "Revoke" }).click();
  await expect(page.getByText("(revoked)")).toBeVisible();
  expect((await request.get("/api/water", { headers: auth })).status()).toBe(401);
});
