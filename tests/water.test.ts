import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import type { Db } from "@/db";
import * as d from "@/lib/data";
import { waterTokenOk, waterUser } from "@/lib/waterauth";

let db: Db; let a: string;
beforeAll(async () => {
  const pg = drizzle(new PGlite(), { schema });
  await migrate(pg, { migrationsFolder: "drizzle" });
  db = pg as unknown as Db;
  [{ id: a }] = await db.insert(schema.users).values([{ email: "a@x.test", passwordHash: "h" }]).returning({ id: schema.users.id });
});
const range = [new Date("2026-12-01T00:00:00Z"), new Date("2026-12-02T00:00:00Z")] as const;

describe("water token", () => {
  it("is disabled without a token and rejects wrong or malformed headers", () => {
    expect(waterTokenOk("Bearer x", undefined)).toBe(false);
    expect(waterTokenOk("Bearer x", "")).toBe(false);
    expect(waterTokenOk(null, "secret")).toBe(false);
    expect(waterTokenOk("secret", "secret")).toBe(false);
    expect(waterTokenOk("Bearer secre", "secret")).toBe(false);
    expect(waterTokenOk("Bearer secret", "secret")).toBe(true);
  });
});
describe("water intake", () => {
  it("resolves the sole user, or none when ambiguous or unknown", async () => {
    expect(await waterUser(db, undefined)).toBe(a);
    expect(await waterUser(db, "A@x.test")).toBe(a);
    expect(await waterUser(db, "nobody@x.test")).toBeNull();
    await db.insert(schema.users).values({ email: "b@x.test", passwordHash: "h" });
    expect(await waterUser(db, undefined)).toBeNull();
  });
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
