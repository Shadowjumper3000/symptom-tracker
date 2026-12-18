import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import type { Db } from "@/db";
import { addReminder, runDue, saveSubscription } from "@/lib/reminders";
import { nextFire } from "@/lib/schedule";

const iso = (d: Date) => d.toISOString();

describe("nextFire (Europe/Berlin)", () => {
  it("08:00 in winter is 07:00Z, in summer 06:00Z", () => {
    expect(iso(nextFire("08:00", new Date("2026-12-18T00:00:00Z")))).toBe("2026-12-18T07:00:00.000Z");
    expect(iso(nextFire("08:00", new Date("2026-07-01T00:00:00Z")))).toBe("2026-07-01T06:00:00.000Z");
  });
  it("is strictly after the reference instant", () => {
    expect(iso(nextFire("08:00", new Date("2026-12-18T07:00:00Z")))).toBe("2026-12-19T07:00:00.000Z");
  });
  it("keeps 08:00 local across spring-forward (2027-03-28) and fall-back (2027-10-31)", () => {
    expect(iso(nextFire("08:00", new Date("2027-03-27T08:00:00Z")))).toBe("2027-03-28T06:00:00.000Z");
    expect(iso(nextFire("08:00", new Date("2027-03-28T06:00:00Z")))).toBe("2027-03-29T06:00:00.000Z");
    expect(iso(nextFire("08:00", new Date("2027-10-30T06:00:00Z")))).toBe("2027-10-31T07:00:00.000Z");
  });
  it("a time skipped by spring-forward fires at the next valid instant, a repeated one fires once", () => {
    expect(iso(nextFire("02:30", new Date("2027-03-28T00:00:00Z")))).toBe("2027-03-28T01:30:00.000Z"); // 03:30 CEST
    const a = nextFire("02:30", new Date("2027-10-30T23:00:00Z"));
    expect(nextFire("02:30", a).getTime() - a.getTime()).toBeGreaterThan(23 * 3600_000); // not fired again an hour later
  });
  it("uses the Berlin date, not the UTC date, near midnight", () => {
    expect(iso(nextFire("00:30", new Date("2026-12-18T23:45:00Z")))).toBe("2026-12-19T23:30:00.000Z"); // 00:45 Berlin on the 19th is already past 00:30
    expect(iso(nextFire("23:30", new Date("2026-12-18T23:45:00Z")))).toBe("2026-12-19T22:30:00.000Z");
  });
});

let db: Db; let u: string;
const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "k", auth: "a" } };
beforeAll(async () => {
  const pg = drizzle(new PGlite(), { schema });
  await migrate(pg, { migrationsFolder: "drizzle" });
  db = pg as unknown as Db;
  [{ id: u }] = await db.insert(schema.users).values([{ email: "r@x.test", passwordHash: "h" }]).returning({ id: schema.users.id });
});

describe("subscriptions", () => {
  it("rejects non-push hosts and non-https (SSRF)", async () => {
    for (const endpoint of ["http://fcm.googleapis.com/x", "https://169.254.169.254/x", "https://evil.example/x", "https://fcm.googleapis.com.evil.example/x"])
      expect((await saveSubscription(db, u, { ...sub, endpoint })).ok).toBe(false);
  });
  it("stores a device once and seeds one default 08:00 reminder", async () => {
    const now = new Date("2026-12-18T00:00:00Z");
    expect((await saveSubscription(db, u, sub, now)).ok).toBe(true);
    expect((await saveSubscription(db, u, sub, now)).ok).toBe(true);
    expect(await db.select().from(schema.pushSubscriptions)).toHaveLength(1);
    const r = await db.select().from(schema.reminders).where(eq(schema.reminders.isDefault, true));
    expect(r).toHaveLength(1);
    expect(iso(r[0].nextFireAt)).toBe("2026-12-18T07:00:00.000Z");
  });
});

describe("runDue", () => {
  const sent: string[] = [];
  const ok = async (_s: unknown, p: string) => { sent.push(p); };
  it("sends once, advances a daily reminder, and does not double-send", async () => {
    const at = new Date("2026-12-18T07:00:30Z");
    expect(await runDue(db, at, ok)).toBe(1);
    expect(await runDue(db, at, ok)).toBe(0);
    expect(JSON.parse(sent[0]).body).toBe("Time to log how you feel.");
    const [r] = await db.select().from(schema.reminders).where(eq(schema.reminders.isDefault, true));
    expect(iso(r.nextFireAt)).toBe("2026-12-19T07:00:00.000Z");
  });
  it("a one-off reminder with custom text fires then disables itself", async () => {
    const now = new Date("2026-12-18T10:00:00Z");
    const added = await addReminder(db, u, { timeOfDay: "12:00", label: "Take iron", repeatDaily: "" }, now);
    expect(added.ok).toBe(true);
    const at = new Date("2026-12-18T11:01:00Z");
    expect(await runDue(db, at, ok)).toBe(1);
    expect(JSON.parse(sent.at(-1)!).body).toBe("Take iron");
    expect(await runDue(db, new Date("2026-12-19T11:01:00Z"), ok)).toBe(0); // disabled, and the daily one is not due yet
  });
  it("skips (without sending) a reminder missed by more than the grace window", async () => {
    const before = sent.length;
    await runDue(db, new Date("2026-12-19T12:00:00Z"), ok); // default was due 07:00Z, five hours late
    expect(sent.length).toBe(before);
    const [r] = await db.select().from(schema.reminders).where(eq(schema.reminders.isDefault, true));
    expect(iso(r.nextFireAt)).toBe("2026-12-20T07:00:00.000Z");
  });
  it("deletes a subscription on 410 and keeps it on other errors", async () => {
    const at = new Date("2026-12-20T07:00:10Z");
    await runDue(db, at, async () => { throw Object.assign(new Error("boom"), { statusCode: 500 }); });
    expect(await db.select().from(schema.pushSubscriptions)).toHaveLength(1);
    await runDue(db, new Date("2026-12-21T07:00:10Z"), async () => { throw Object.assign(new Error("gone"), { statusCode: 410 }); });
    expect(await db.select().from(schema.pushSubscriptions)).toHaveLength(0);
  });
});
