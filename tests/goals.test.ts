import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import type { Db } from "@/db";
import * as d from "@/lib/data";
import { dayRange } from "@/lib/day";
import { badges, goalDays, progress, type Days, type Goal } from "@/lib/goals";

const day = (...g: Goal[]) => new Set<Goal>(g);
const FULL = ["mood", "water", "food", "body"] as const;

describe("progress", () => {
  it("starts at level 1 with nothing logged", () => {
    expect(progress(new Map(), "2026-12-10")).toMatchObject({ points: 0, level: 1, inLevel: 0, levelSize: 100, streak: 0, best: 0 });
  });
  it("gives 10 points per goal, 10 extra for a full day, and levels up at 100 then 200", () => {
    const days: Days = new Map([["2026-12-01", day(...FULL)], ["2026-12-02", day(...FULL)]]);
    expect(progress(days, "2026-12-10")).toMatchObject({ points: 100, level: 2, inLevel: 0, levelSize: 200, fullDays: 2 });
  });
  it("keeps the streak while today is unfinished, needs two goals a day, and breaks on a gap", () => {
    const days: Days = new Map([["2026-12-05", day("mood", "food")], ["2026-12-06", day("mood", "food")], ["2026-12-07", day("mood")], ["2026-12-08", day("mood", "body")], ["2026-12-09", day("water", "food")], ["2026-12-10", day("mood")]]);
    expect(progress(days, "2026-12-10")).toMatchObject({ streak: 2, best: 2 });
    days.set("2026-12-10", day("mood", "food"));
    expect(progress(days, "2026-12-10")).toMatchObject({ streak: 3, best: 3 });
    expect(progress(days, "2026-12-12").streak).toBe(0);
  });
  it("ignores days in the future", () => expect(progress(new Map([["2026-12-11", day(...FULL)]]), "2026-12-10").points).toBe(0));
  it("earns badges from the best streak, not the current one", () => {
    expect(badges({ best: 7, fullDays: 0, level: 1 }).filter((b) => b.done).map((b) => b.name)).toEqual(["One week"]);
  });
});

describe("drinks and daily goals", () => {
  let db: Db; let a: string; let b: string;
  beforeAll(async () => {
    const pg = drizzle(new PGlite(), { schema });
    await migrate(pg, { migrationsFolder: "drizzle" });
    db = pg as unknown as Db;
    [{ id: a }, { id: b }] = await db.insert(schema.users).values([{ email: "a@x.test", passwordHash: "h" }, { email: "b@x.test", passwordHash: "h" }]).returning({ id: schema.users.id });
  });
  const at = "2026-12-01T12:00:00";
  const can = { name: "White Monster", amountMl: 500, caffeineMg: 150, at, clientId: "m1" };
  const drinks = () => d.intakeBetween(db, a, ...dayRange("2026-12-01")).then((r) => r.filter((x) => x.kind === "drink"));

  it("stores caffeine once per clientId and undoes only the owner's drink", async () => {
    expect(await d.addDrink(db, a, can)).toEqual({ ok: true, value: { duplicate: false } });
    expect(await d.addDrink(db, a, can)).toEqual({ ok: true, value: { duplicate: true } });
    await d.deleteDrink(db, b, "m1");
    expect((await drinks()).map((r) => r.caffeineMg)).toEqual([150]);
    await d.deleteDrink(db, a, "m1");
    expect(await drinks()).toEqual([]);
  });
  it("counts drinks per name within the year and owner", async () => {
    const add = (u: string, when: string, clientId: string, name = "White Monster") => d.addDrink(db, u, { ...can, name, at: when, clientId });
    await add(a, "2025-12-31T23:59:00", "y0"); await add(a, "2026-01-01T00:00:00", "y1"); await add(a, "2026-12-31T23:59:00", "y2"); await add(a, "2027-01-01T00:00:00", "y3");
    await add(a, "2026-06-01T12:00:00", "y4", "Tea"); await add(b, "2026-06-01T12:00:00", "y5");
    expect(await d.drinkCounts(db, a, new Date(2026, 0, 1), new Date(2027, 0, 1))).toEqual({ "White Monster": 2, Tea: 1 });
  });
  it("runs the fast from the last past meal, ignoring drinks and other users", async () => {
    const now = new Date("2026-03-02T10:00:00"), meal = (u: string, occurredAt: string) => d.logIntake(db, u, { kind: "meal", name: "Meal", occurredAt });
    expect(await d.fasting(db, a, now)).toBeNull();
    await meal(a, "2026-03-01T12:00:00");
    expect(await d.fasting(db, a, now)).toEqual({ since: new Date("2026-03-01T12:00:00"), lastMs: null });
    await meal(a, "2026-03-01T20:00:00"); await meal(a, "2026-03-02T11:00:00"); await meal(b, "2026-03-02T09:00:00");
    await d.addDrink(db, a, { ...can, at: "2026-03-02T08:00:00", clientId: "f1" });
    expect(await d.fasting(db, a, now)).toEqual({ since: new Date("2026-03-01T20:00:00"), lastMs: 8 * 36e5 });
  });
  it("rejects bad drinks and never deletes water", async () => {
    for (const bad of [null, {}, { ...can, caffeineMg: -1 }, { ...can, caffeineMg: 2001 }, { ...can, clientId: "" }, { ...can, at: "x" }]) expect((await d.addDrink(db, a, bad)).ok).toBe(false);
    await d.addWater(db, a, { amountMl: 250, at, clientId: "w1" });
    await d.deleteDrink(db, a, "w1");
    expect(await d.waterTotal(db, a, "2026-12-01")).toBe(250);
  });
  it("counts mood, meals, body checks and a reached water goal, but not caffeine", async () => {
    await d.addDrink(db, a, { ...can, clientId: "m2" });
    expect((await goalDays(db, a)).get("2026-12-01")).toBeUndefined();
    await d.logMood(db, a, { mood: 4, occurredAt: at });
    await d.logIntake(db, a, { kind: "meal", name: "Lunch", occurredAt: at });
    await d.logMeasurement(db, a, { kind: "weight", value: 72, occurredAt: at });
    await d.addWater(db, a, { amountMl: 3749, at });
    expect([...(await goalDays(db, a)).get("2026-12-01")!].sort()).toEqual(["body", "food", "mood"]);
    await d.addWater(db, a, { amountMl: 1, at });
    expect((await goalDays(db, a)).get("2026-12-01")!.size).toBe(4);
    expect((await goalDays(db, b)).get("2026-12-01")).toBeUndefined();
  });
});
