import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import type { Db } from "@/db";
import * as d from "@/lib/data";
import { createApiKey, listApiKeys, revokeApiKey, userForKey } from "@/lib/waterauth";

let db: Db; let a: string;
beforeAll(async () => {
  const pg = drizzle(new PGlite(), { schema });
  await migrate(pg, { migrationsFolder: "drizzle" });
  db = pg as unknown as Db;
  [{ id: a }] = await db.insert(schema.users).values([{ email: "a@x.test", passwordHash: "h" }]).returning({ id: schema.users.id });
});
const range = [new Date("2026-12-01T00:00:00Z"), new Date("2026-12-02T00:00:00Z")] as const;

describe("api keys", () => {
  it("authenticates a live key, stamps last use, and rejects wrong, revoked and cross-user keys", async () => {
    const [{ id: other }] = await db.insert(schema.users).values({ email: "o@x.test", passwordHash: "h" }).returning({ id: schema.users.id });
    const key = await createApiKey(db, a, "phone");
    const otherKey = await createApiKey(db, other, "other");
    expect(await userForKey(db, `Bearer ${key}`)).toBe(a);
    expect(await userForKey(db, `Bearer ${otherKey}`)).toBe(other);
    expect((await listApiKeys(db, a))[0].lastUsedAt).not.toBeNull();
    for (const h of [null, "", key, "Bearer ", "Bearer wrong", `Bearer ${key}x`]) expect(await userForKey(db, h)).toBeNull();
    const [{ id }] = await listApiKeys(db, a);
    await revokeApiKey(db, other, id); // another user cannot revoke it
    expect(await userForKey(db, `Bearer ${key}`)).toBe(a);
    await revokeApiKey(db, a, id);
    expect(await userForKey(db, `Bearer ${key}`)).toBeNull();
    expect(JSON.stringify(await db.select().from(schema.apiKeys))).not.toContain(key); // only the hash is stored
  });
});
describe("water intake", () => {
  it("validates the amount", async () => {
    for (const amountMl of [0, -5001, 5001, 1.5, "250", null]) expect((await d.addWater(db, a, { amountMl })).ok).toBe(false);
    expect((await d.addWater(db, a, { amountMl: 250, at: "garbage" })).ok).toBe(false);
  });
  it("ignores a repeated clientId and totals the rest", async () => {
    const at = "2026-12-01T10:00:00Z";
    const first = await d.addWater(db, a, { amountMl: 300, at, clientId: "c1", source: "bottle" });
    const retry = await d.addWater(db, a, { amountMl: 300, at, clientId: "c1", source: "bottle" });
    expect(first.ok && first.value.duplicate).toBe(false);
    expect(retry.ok && retry.value.duplicate).toBe(true);
    await d.addWater(db, a, { amountMl: 200, at }); // no clientId: never deduplicated
    await d.addWater(db, a, { amountMl: 200, at });
    const rows = (await d.intakeBetween(db, a, ...range)).filter((r) => r.kind === "water");
    expect(rows.map((r) => r.amountMl).sort()).toEqual([200, 200, 300]);
    expect(rows.find((r) => r.amountMl === 300)?.name).toBe("bottle");
  });
  it("corrections reduce the day, never below 0, and are idempotent", async () => {
    const day = "2026-11-10", at = `${day}T12:00:00`;
    expect((await d.addWater(db, a, { amountMl: -1, at })).ok).toBe(false); // empty day
    await d.addWater(db, a, { amountMl: 500, at });
    expect((await d.addWater(db, a, { amountMl: -750, at })).ok).toBe(false);
    expect((await d.addWater(db, a, { amountMl: -250, at, clientId: "fix" })).ok).toBe(true);
    const retry = await d.addWater(db, a, { amountMl: -250, at, clientId: "fix" });
    expect(retry.ok && retry.value.duplicate).toBe(true);
    expect(await d.waterTotal(db, a, day)).toBe(250);
    expect((await d.addWater(db, a, { amountMl: -250, at })).ok).toBe(true); // exactly 0 is allowed
    expect(await d.waterTotal(db, a, day)).toBe(0);
  });
  it("sets a day total, twice is a no-op, add after set, other users unaffected", async () => {
    const day = "2026-11-11", at = `${day}T09:00:00`;
    const [{ id: b }] = await db.insert(schema.users).values({ email: "b@x.test", passwordHash: "h" }).returning({ id: schema.users.id });
    await d.addWater(db, b, { amountMl: 999, at });
    await d.addWater(db, a, { amountMl: 300, at });
    const r1 = await d.setWater(db, a, { date: day, total_ml: 1000 });
    expect(r1.ok && r1.value.adjustmentMl).toBe(700);
    const r2 = await d.setWater(db, a, { date: day, total_ml: 1000 });
    expect(r2.ok && r2.value.adjustmentMl).toBe(0);
    await d.addWater(db, a, { amountMl: 200, at });
    expect(await d.waterTotal(db, a, day)).toBe(1200);
    await d.setWater(db, a, { date: day, total_ml: 0 });
    expect(await d.waterTotal(db, a, day)).toBe(0);
    expect(await d.waterTotal(db, b, day)).toBe(999);
    expect((await d.setWater(db, a, { date: day, total_ml: -1 })).ok).toBe(false);
    expect((await d.setWater(db, a, { date: "nope", total_ml: 1 })).ok).toBe(false);
    expect((await d.setWater(db, a, { total_ml: 1.5 })).ok).toBe(false);
  });
});
