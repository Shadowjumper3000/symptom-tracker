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
  expect((await post({ amountMl: -2000 })).status()).toBe(400); // would go below 0
  expect((await post({ amountMl: -250, clientId: "e2e-fix" })).status()).toBe(201);
  expect((await request.put("/api/water", { headers: auth, data: { total_ml: 1000 } })).status()).toBe(200);
  expect((await request.put("/api/water", { headers: auth, data: { total_ml: 1000 } })).status()).toBe(200);
  expect((await request.put("/api/water", { data: { total_ml: 1 } })).status()).toBe(401);
  const day = Object.keys(body.totals)[0];
  expect(await (await request.get(`/api/water?date=${day}`, { headers: auth })).json()).toEqual({ date: day, totalMl: 1000 });

  // Drinks use the same key: idempotent add, undo by clientId
  expect((await request.get("/api/drinks", { maxRedirects: 0 })).status()).toBe(401);
  const can = { name: "White Monster", amountMl: 500, caffeineMg: 150, clientId: "can-1" };
  expect((await request.post("/api/drinks", { headers: auth, data: can })).status()).toBe(201);
  expect((await request.post("/api/drinks", { headers: auth, data: can })).status()).toBe(200);
  expect((await request.post("/api/drinks", { headers: auth, data: { name: "x" } })).status()).toBe(400);
  expect((await (await request.get("/api/drinks", { headers: auth })).json())).toMatchObject({ caffeineMg: 150, yearCounts: { "White Monster": 1 } });
  expect((await request.delete("/api/drinks?clientId=can-1", { headers: auth })).status()).toBe(200);
  expect((await (await request.get("/api/drinks", { headers: auth })).json()).drinks).toHaveLength(0);

  await page.goto("/");
  await expect(page.getByText("No meal logged yet")).toBeVisible();
  await page.getByRole("button", { name: "Log a meal now" }).click();
  await expect(page.getByRole("timer")).toHaveText("0 h 00 min");

  await page.goto("/account");
  await page.getByRole("button", { name: "Revoke" }).click();
  await expect(page.getByText("(revoked)")).toBeVisible();
  expect((await request.get("/api/water", { headers: auth })).status()).toBe(401);
});
