import { expect, test } from "@playwright/test";

test("push API refuses anonymous callers", async ({ request }) => {
  expect((await request.post("/api/push", { data: {}, maxRedirects: 0 })).status()).not.toBe(201); // login redirect or 401
});
