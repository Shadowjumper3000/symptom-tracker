import { expect, test } from "@playwright/test";

const auth = { Authorization: "Bearer e2e-water-token" };

test("water API: token required, add is idempotent, totals add up", async ({ page, request }) => {
  expect((await request.get("/api/water")).status()).toBe(401);
  expect((await request.get("/api/water", { headers: { Authorization: "Bearer wrong" } })).status()).toBe(401);
  expect((await request.get("/api/water", { headers: auth })).status()).toBe(503); // target account not registered yet

  await page.goto("/register");
  await page.getByLabel("Email").fill("water-e2e@example.com");
  await page.getByLabel("Password").fill("water e2e password 123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/");

  const post = (data: object) => request.post("/api/water", { headers: auth, data });
  expect((await post({ amountMl: 0 })).status()).toBe(400);
  expect((await post({ amountMl: 250, clientId: "e2e-1" })).status()).toBe(201);
  expect((await post({ amountMl: 250, clientId: "e2e-1" })).status()).toBe(200);
  expect((await post({ amountMl: 500 })).status()).toBe(201);
  const body = await (await request.get("/api/water", { headers: auth })).json();
  expect(body.entries).toHaveLength(2);
  expect(Object.values(body.totals)).toEqual([750]);
});
