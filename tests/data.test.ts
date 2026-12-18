import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import type { Db } from "@/db";
import * as d from "@/lib/data";

let db: Db; let a: string; let b: string;
beforeAll(async () => {
  const pg = drizzle(new PGlite(), { schema });
  await migrate(pg, { migrationsFolder: "drizzle" });
  db = pg as unknown as Db;
  [{ id: a }, { id: b }] = await db.insert(schema.users).values([
    { email: "a@x.test", passwordHash: "h" }, { email: "b@x.test", passwordHash: "h" },
  ]).returning({ id: schema.users.id });
});
const day = (s: string) => [new Date(s + "T00:00:00Z"), new Date(s + "T23:59:59Z")] as const;
const entry = (symptomId: string, extra = {}) => ({ symptomId, occurredAt: "2026-12-01T10:00:00Z", severity: 5, pain: 2, persistence: "hours", note: "", ...extra });

describe("symptoms and entries", () => {
  it("seeds presets and scopes custom symptoms per user", async () => {
    expect((await d.listSymptoms(db, a)).length).toBeGreaterThanOrEqual(20);
    expect((await d.addSymptom(db, a, { name: "Tinnitus" })).ok).toBe(true);
    expect((await d.listSymptoms(db, a)).some((s) => s.name === "Tinnitus")).toBe(true);
    expect((await d.listSymptoms(db, b)).some((s) => s.name === "Tinnitus")).toBe(false);
  });
  it("de-duplicates symptoms case-insensitively and flags pain symptoms", async () => {
    const first = await d.addSymptom(db, a, { name: "Jaw ache", isPain: "on" });
    expect(first.ok && first.value.isPain).toBe(true);
    const again = await d.addSymptom(db, a, { name: "  jaw ACHE " });
    expect(again.ok && again.value.id).toBe(first.ok && first.value.id);
    const preset = await d.addSymptom(db, a, { name: "headache" });
    expect(preset.ok && preset.value.isPain).toBe(true); // returns the pain preset, not a new row
    expect((await d.listSymptoms(db, a)).filter((s) => s.name.toLowerCase() === "headache")).toHaveLength(1);
    const other = await d.addSymptom(db, b, { name: "jaw ache" }); // another user may reuse the name
    expect(other.ok && other.value.id).not.toBe(first.ok && first.value.id);
    expect((await d.listSymptoms(db, b)).filter((s) => s.name === "jaw ache")).toHaveLength(1);
    const arch = await d.addSymptom(db, a, { name: "Old one" });
    if (arch.ok) await d.archiveSymptom(db, a, arch.value.id, true);
    const back = await d.addSymptom(db, a, { name: "old ONE" });
    expect(back.ok && back.value.id).toBe(arch.ok && arch.value.id);
    expect((await d.listSymptoms(db, a)).some((s) => s.name === "Old one")).toBe(true); // restored
    const [x] = (await d.listSymptoms(db, a)).filter((s) => s.name === "Jaw ache");
    expect((await d.renameSymptom(db, a, x.id, { name: "HEADACHE" })).ok).toBe(false);
  });
  it("adds, edits, deletes entries", async () => {
    const [head] = await d.listSymptoms(db, a);
    expect((await d.addEntry(db, a, entry(head.id))).ok).toBe(true);
    const [e] = await d.entriesBetween(db, a, ...day("2026-12-01"));
    expect(e.symptom).toBe(head.name);
    expect((await d.updateEntry(db, a, e.id, entry(head.id, { severity: 9 }))).ok).toBe(true);
    expect((await d.getEntry(db, a, e.id))?.severity).toBe(9);
    expect((await d.deleteEntry(db, a, e.id)).ok).toBe(true);
    expect(await d.entriesBetween(db, a, ...day("2026-12-01"))).toHaveLength(0);
  });
  it("stores pain character, defaults optional fields, rejects bad character", async () => {
    const [s] = await d.listSymptoms(db, a);
    expect((await d.addEntry(db, a, { symptomId: s.id, occurredAt: "2026-12-05T10:00:00Z", severity: "4", painCharacter: "sharp" })).ok).toBe(true);
    const [e] = await d.entriesBetween(db, a, ...day("2026-12-05"));
    expect([e.pain, e.persistence, e.painCharacter]).toEqual([4, "hours", "sharp"]) // pain follows severity;
    expect((await d.addEntry(db, a, entry(s.id, { painCharacter: "wobbly" }))).ok).toBe(false);
    expect((await d.addEntry(db, a, entry(s.id, { severity: 0 }))).ok).toBe(false);
  });
  it("saves body regions, drops duplicates, rejects unknown ids", async () => {
    const [s] = await d.listSymptoms(db, a);
    expect((await d.addEntry(db, a, entry(s.id, { occurredAt: "2026-12-06T10:00:00Z", regions: "knee_l,head,knee_l" }))).ok).toBe(true);
    const [e] = await d.entriesBetween(db, a, ...day("2026-12-06"));
    expect(e.regions).toEqual(["knee_l", "head"]);
    expect((await d.addEntry(db, a, entry(s.id, { regions: "toe_l" }))).ok).toBe(false);
    expect((await d.updateEntry(db, a, e.id, entry(s.id, { occurredAt: "2026-12-06T10:00:00Z" }))).ok).toBe(true);
    expect((await d.getEntry(db, a, e.id))?.regions).toEqual([]); // omitted = cleared
  });
  it("rejects out-of-range, bad enum and bad dates", async () => {
    const [s] = await d.listSymptoms(db, a);
    for (const bad of [{ severity: 11 }, { pain: -1 }, { severity: 1.5 }, { persistence: "forever" }, { occurredAt: "nope" }, { note: "x".repeat(2001) }])
      expect((await d.addEntry(db, a, entry(s.id, bad))).ok, JSON.stringify(bad)).toBe(false);
  });
  it("second user cannot read or change the first user's data", async () => {
    const [s] = await d.listSymptoms(db, a);
    await d.addEntry(db, a, entry(s.id));
    const [e] = await d.entriesBetween(db, a, ...day("2026-12-01"));
    expect(await d.entriesBetween(db, b, ...day("2026-12-01"))).toHaveLength(0);
    expect(await d.getEntry(db, b, e.id)).toBeUndefined();
    expect((await d.updateEntry(db, b, e.id, entry(s.id, { severity: 6 }))).ok).toBe(false);
    expect((await d.deleteEntry(db, b, e.id)).ok).toBe(false);
    expect((await d.getEntry(db, a, e.id))?.severity).toBe(5);
    const [mine] = await db.select().from(schema.symptoms).where((await import("drizzle-orm")).eq(schema.symptoms.name, "Tinnitus"));
    expect((await d.addEntry(db, b, entry(mine.id))).ok).toBe(false); // a's custom symptom
    expect((await d.archiveSymptom(db, b, mine.id, true)).ok).toBe(false);
    expect((await d.archiveSymptom(db, a, s.id, true)).ok).toBe(false); // presets are read-only
  });
  it("archived symptoms are hidden and not loggable", async () => {
    const [t] = (await d.listSymptoms(db, a)).filter((s) => s.name === "Tinnitus");
    expect((await d.archiveSymptom(db, a, t.id, true)).ok).toBe(true);
    expect((await d.listSymptoms(db, a)).some((s) => s.id === t.id)).toBe(false);
    expect((await d.addEntry(db, a, entry(t.id))).ok).toBe(false);
  });
});

describe("medications", () => {
  it("logs, edits, deletes and isolates per user", async () => {
    expect((await d.addMed(db, a, { name: "Ibuprofen", dose: "200", unit: "mg", kind: "medication" })).ok).toBe(true);
    expect((await d.addMed(db, a, { name: "X", dose: "abc", unit: "mg", kind: "medication" })).ok).toBe(false);
    const [m] = await d.listMeds(db, a);
    expect(await d.listMeds(db, b)).toHaveLength(0);
    const log = { medicationId: m.id, takenAt: "2026-12-01T08:00:00Z", dose: "400", note: "" };
    expect((await d.logMed(db, a, log)).ok).toBe(true);
    expect((await d.logMed(db, b, log)).ok).toBe(false);
    const [l] = await d.medLogsBetween(db, a, ...day("2026-12-01"));
    expect(l).toMatchObject({ name: "Ibuprofen", dose: "400", kind: "medication" });
    expect(await d.medLogsBetween(db, b, ...day("2026-12-01"))).toHaveLength(0);
    expect((await d.deleteMedLog(db, b, l.id)).ok).toBe(false);
    expect((await d.updateMedLog(db, a, l.id, { ...log, dose: "200" })).ok).toBe(true);
    expect((await d.getMedLog(db, a, l.id))?.dose).toBe("200");
    expect((await d.deleteMedLog(db, a, l.id)).ok).toBe(true);
    expect((await d.archiveMed(db, b, m.id)).ok).toBe(false);
  });
});

describe("archived references", () => {
  it("lets an old entry/log keep an archived symptom/medication but not switch to one", async () => {
    const [m] = await d.listMeds(db, a);
    const log = { medicationId: m.id, takenAt: "2026-12-02T08:00:00Z", dose: "200", note: "" };
    await d.logMed(db, a, log);
    const [l] = await d.medLogsBetween(db, a, ...day("2026-12-02"));
    await d.archiveMed(db, a, m.id);
    expect((await d.updateMedLog(db, a, l.id, { ...log, note: "edited" })).ok).toBe(true);
    expect((await d.logMed(db, a, log)).ok).toBe(false);
  });
});

describe("factors and mood", () => {
  const at = "2026-12-03T10:00:00Z";
  it("seeds preset chips, logs several at once and scopes own chips per user", async () => {
    const fs = await d.listFactors(db, a);
    expect(fs.filter((f) => f.group === "weather").length).toBe(6);
    const [f1, f2] = fs;
    expect((await d.logFactors(db, a, { factorIds: [f1.id, f2.id], newFactor: "Skipped lunch", occurredAt: at })).ok).toBe(true);
    expect(await d.factorLogsBetween(db, a, ...day("2026-12-03"))).toHaveLength(3);
    expect((await d.listFactors(db, b)).some((f) => f.name === "Skipped lunch")).toBe(false);
    expect(await d.factorLogsBetween(db, b, ...day("2026-12-03"))).toHaveLength(0);
  });
  it("rejects empty, unknown and foreign chips", async () => {
    expect((await d.logFactors(db, a, { factorIds: [], occurredAt: at })).ok).toBe(false);
    expect((await d.logFactors(db, a, { factorIds: ["00000000-0000-4000-8000-000000000000"], occurredAt: at })).ok).toBe(false);
    const own = (await d.listFactors(db, a)).find((f) => f.name === "Skipped lunch")!;
    expect((await d.logFactors(db, b, { factorIds: [own.id], occurredAt: at })).ok).toBe(false);
    expect((await d.archiveFactor(db, b, own.id)).ok).toBe(false);
    expect((await d.archiveFactor(db, a, own.id)).ok).toBe(true);
    expect((await d.logFactors(db, a, { factorIds: [own.id], occurredAt: at })).ok).toBe(false);
  });
  it("logs and deletes mood with a 1-5 scale, per user", async () => {
    expect((await d.logMood(db, a, { mood: "6", occurredAt: at })).ok).toBe(false);
    expect((await d.logMood(db, a, { mood: "4", occurredAt: at, note: "ok" })).ok).toBe(true);
    const [m] = await d.moodLogsBetween(db, a, ...day("2026-12-03"));
    expect(m.mood).toBe(4);
    expect((await d.deleteMoodLog(db, b, m.id)).ok).toBe(false);
    expect((await d.deleteMoodLog(db, a, m.id)).ok).toBe(true);
  });
  it("exports and cascades with the account", async () => {
    const x = await d.exportAll(db, a);
    expect(x.factorLogs.length).toBeGreaterThan(0);
    expect(x.factors.map((f) => f.name)).toContain("Skipped lunch");
  });
});

describe("measurements, nutrition, journal", () => {
  const at = "2026-12-06T10:00:00Z";
  it("validates and stores measurements with fixed units, per user", async () => {
    expect((await d.logMeasurement(db, a, { kind: "blood_pressure", value: "120", occurredAt: at })).ok).toBe(false);
    expect((await d.logMeasurement(db, a, { kind: "custom", value: "3", occurredAt: at })).ok).toBe(false);
    expect((await d.logMeasurement(db, a, { kind: "blood_pressure", value: "120", value2: "80", occurredAt: at })).ok).toBe(true);
    expect((await d.logMeasurement(db, a, { kind: "temperature", value: "36.8", value2: "", occurredAt: at, unit: "x" })).ok).toBe(true);
    const ms = await d.measurementsBetween(db, a, ...day("2026-12-06"));
    expect(ms.map((m) => m.unit).sort()).toEqual(["mmHg", "°C"]);
    expect(await d.measurementsBetween(db, b, ...day("2026-12-06"))).toHaveLength(0);
    expect((await d.deleteMeasurement(db, b, ms[0].id)).ok).toBe(false);
    expect((await d.deleteMeasurement(db, a, ms[0].id)).ok).toBe(true);
  });
  it("logs intake and journal, per user", async () => {
    expect((await d.logIntake(db, a, { kind: "water", name: "Water", amountMl: "250", occurredAt: at })).ok).toBe(true);
    expect((await d.logIntake(db, a, { kind: "meal", name: "", occurredAt: at })).ok).toBe(false);
    expect((await d.addJournal(db, a, { body: "  ", occurredAt: at })).ok).toBe(false);
    expect((await d.addJournal(db, a, { body: "Slept badly", occurredAt: at })).ok).toBe(true);
    const [n] = await d.intakeBetween(db, a, ...day("2026-12-06"));
    const [j] = await d.journalBetween(db, a, ...day("2026-12-06"));
    expect(n.amountMl).toBe(250);
    expect(await d.journalBetween(db, b, ...day("2026-12-06"))).toHaveLength(0);
    expect((await d.deleteIntake(db, b, n.id)).ok).toBe(false);
    expect((await d.deleteJournal(db, b, j.id)).ok).toBe(false);
    expect((await d.deleteIntake(db, a, n.id)).ok).toBe(true);
    expect((await d.deleteJournal(db, a, j.id)).ok).toBe(true);
  });
});

describe("export and delete account", () => {
  it("exports only the user's own data and deletes everything on account removal", async () => {
    const [{ id: c }] = await db.insert(schema.users).values({ email: "c@x.test", passwordHash: await (await import("@/lib/password")).hashPassword("long enough pw 1") }).returning({ id: schema.users.id });
    const [s] = await d.listSymptoms(db, c);
    await d.addEntry(db, c, entry(s.id));
    await d.addSymptom(db, c, { name: "Mine" });
    await d.addMed(db, c, { name: "M", dose: "1", unit: "mg", kind: "supplement" });
    await d.logMood(db, c, { mood: 3, occurredAt: "2026-12-01T10:00:00Z" });
    await d.logFactors(db, c, { factorIds: [], newFactor: "Own chip", occurredAt: "2026-12-01T10:00:00Z" });
    await d.logMeasurement(db, c, { kind: "weight", value: 70, occurredAt: "2026-12-01T10:00:00Z" });
    await d.logIntake(db, c, { kind: "meal", name: "Lunch", occurredAt: "2026-12-01T10:00:00Z" });
    await d.addJournal(db, c, { body: "Note", occurredAt: "2026-12-01T10:00:00Z" });
    const x = await d.exportAll(db, c);
    expect([x.measurements.length, x.intakeLogs.length, x.journalEntries.length]).toEqual([1, 1, 1]);
    expect(x.moodLogs).toHaveLength(1);
    expect(x.user.email).toBe("c@x.test");
    expect(x.entries).toHaveLength(1);
    expect(x.symptoms.map((y) => y.name)).toEqual(["Mine"]); // presets are not user data
    expect(JSON.stringify(x)).not.toContain("passwordHash");
    expect((await d.exportAll(db, b)).entries).toHaveLength(0);
    expect((await d.deleteAccount(db, c, "wrong")).ok).toBe(false);
    expect((await d.deleteAccount(db, c, "long enough pw 1")).ok).toBe(true);
    expect((await d.exportAll(db, c)).entries).toHaveLength(0);
    expect((await d.moodLogsBetween(db, c, ...day("2026-12-01")))).toHaveLength(0);
    expect((await d.factorLogsBetween(db, c, ...day("2026-12-01")))).toHaveLength(0);
    expect((await d.measurementsBetween(db, c, ...day("2026-12-01")))).toHaveLength(0);
    expect((await d.intakeBetween(db, c, ...day("2026-12-01")))).toHaveLength(0);
    expect((await d.journalBetween(db, c, ...day("2026-12-01")))).toHaveLength(0);
    expect((await d.listSymptoms(db, a)).length).toBeGreaterThan(0); // others untouched
    expect(await d.getEntry(db, a, (await d.entriesBetween(db, a, ...day("2026-12-01")))[0].id)).toBeTruthy();
  });
});
