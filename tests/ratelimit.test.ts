import { expect, it } from "vitest";
import { rateLimit } from "@/lib/ratelimit";

it("blocks after max hits in the window and recovers", () => {
  for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 1000, 0)).toBe(0);
  expect(rateLimit("k", 3, 1000, 500)).toBe(1);
  expect(rateLimit("k", 3, 1000, 1001)).toBe(0);
  expect(rateLimit("other", 3, 1000, 500)).toBe(0);
});
