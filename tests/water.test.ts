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
    for (const amountMl of [0, -5, 5001, 1.5, "250", null]) expect((await d.addWater(db, a, { amountMl })).ok).toBe(false);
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
});
