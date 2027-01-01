import { and, asc, desc, eq, gte, inArray, isNull, lt, lte, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { FACTOR_GROUPS, INTAKE_KINDS, MEASURE_KINDS, MED_KINDS, PAIN_CHARACTERS, PERSISTENCE, factorLogs, factors, intakeLogs, journalEntries, measurements, medLogs, moodLogs, medications, symptomEntries, symptoms, users, type Db } from "@/db";
import { checkPassword } from "./password";
import { dayKey, dayRange, today } from "./day";
import { MEASURE_UNITS } from "./mood";
import { REGION_IDS } from "./regions";

// Every function takes the userId from the session, never from request data, and scopes each query by it.
const text = (max: number) => z.string().trim().min(1).max(max);
const note = z.string().trim().max(2000).transform((s) => s || null).nullish().transform((s) => s ?? null);
const when = z.coerce.date().refine((d) => !isNaN(+d), "Invalid time");
const score = z.coerce.number().int().min(0).max(10);
const id = z.string().uuid();

export const entrySchema = z.object({
  symptomId: id, occurredAt: when, severity: z.coerce.number().int().min(1).max(10), // the UI scale is 1-10
  pain: score.optional(), persistence: z.enum(PERSISTENCE).default("hours"),
  painCharacter: z.enum(PAIN_CHARACTERS).or(z.literal("")).nullish().transform((s) => s || null),
  // The form sends one comma-separated string; unknown ids are rejected, duplicates dropped.
  regions: z.preprocess((v) => (typeof v === "string" ? v.split(",").filter(Boolean) : v ?? []), z.array(z.enum(REGION_IDS)).max(REGION_IDS.length)).transform((xs) => [...new Set(xs)]),
  note,
}).transform((e) => ({ ...e, pain: e.pain ?? e.severity })); // one value serves both: pain follows severity unless given
// A checkbox sends "on" when ticked and nothing otherwise.
export const symptomSchema = z.object({ name: text(80), isPain: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()) });
export const medSchema = z.object({
  name: text(80), dose: text(20).regex(/^\d+(\.\d+)?$/, "Dose must be a number"), unit: text(20), kind: z.enum(MED_KINDS),
});
export const medLogSchema = z.object({ medicationId: id, takenAt: when, dose: medSchema.shape.dose, note });

export const factorSchema = z.object({ name: text(40), group: z.enum(FACTOR_GROUPS).default("general") });
// The form sends the ticked chips as repeated "factorIds" fields; `newFactor` is an optional own chip typed in.
export const factorLogSchema = z.object({ factorIds: z.array(id).max(30), newFactor: z.string().trim().max(40).optional(), occurredAt: when });
export const moodSchema = z.object({ mood: z.coerce.number().int().min(1).max(5), occurredAt: when, note });

const num = z.coerce.number().finite().min(0).max(100000);
export const measurementSchema = z.object({
  kind: z.enum(MEASURE_KINDS), occurredAt: when, value: num,
  value2: z.preprocess((v) => (v === "" || v == null ? null : v), num.nullable()),
  label: z.string().trim().max(40).optional(), unit: z.string().trim().max(20).optional(),
}).superRefine((m, ctx) => {
  if (m.kind === "blood_pressure" && m.value2 == null) ctx.addIssue({ code: "custom", message: "Enter both blood pressure numbers." });
  if (m.kind === "custom" && (!m.label || !m.unit)) ctx.addIssue({ code: "custom", message: "A custom measurement needs a name and a unit." });
});
export const intakeSchema = z.object({
  kind: z.enum(INTAKE_KINDS), name: text(60), occurredAt: when,
  amountMl: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int().min(1).max(10000).nullable()),
  caffeineMg: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int().min(0).max(2000).nullable()),
});
export const journalSchema = z.object({ body: text(5000), occurredAt: when });

export type Res<T = void> = { ok: true; value: T } | { ok: false; error: string };
const fail = (e: z.ZodError): Res<never> => ({ ok: false, error: e.issues[0].message });
const NOT_FOUND = { ok: false, error: "Not found." } as const;

/** Presets plus the user's own, not archived (unless asked). */
export const listSymptoms = (db: Db, userId: string, archived = false) =>
  db.select().from(symptoms)
    .where(and(or(isNull(symptoms.userId), eq(symptoms.userId, userId)), archived ? undefined : isNull(symptoms.archivedAt)))
    .orderBy(asc(symptoms.name));

const sameName = (name: string) => sql`lower(${symptoms.name}) = ${name.toLowerCase()}`;
/** Creates a symptom, or returns the preset or own symptom with the same name (case-insensitive; an archived own one is restored). */
export async function addSymptom(db: Db, userId: string, raw: unknown): Promise<Res<{ id: string; name: string; isPain: boolean }>> {
  const p = symptomSchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  const [dup] = await db.select().from(symptoms).where(and(sameName(p.data.name), or(isNull(symptoms.userId), eq(symptoms.userId, userId))));
  if (dup) {
    if (dup.archivedAt && dup.userId === userId) await db.update(symptoms).set({ archivedAt: null }).where(eq(symptoms.id, dup.id));
    return { ok: true, value: { id: dup.id, name: dup.name, isPain: dup.isPain } };
  }
  const [s] = await db.insert(symptoms).values({ userId, name: p.data.name, isPain: p.data.isPain }).returning();
  return { ok: true, value: { id: s.id, name: s.name, isPain: s.isPain } };
}
export async function renameSymptom(db: Db, userId: string, symptomId: string, raw: unknown): Promise<Res> {
  const p = symptomSchema.pick({ name: true }).safeParse(raw);
  if (!p.success) return fail(p.error);
  const [dup] = await db.select({ id: symptoms.id }).from(symptoms).where(and(sameName(p.data.name), or(isNull(symptoms.userId), eq(symptoms.userId, userId))));
  if (dup && dup.id !== symptomId) return { ok: false, error: "A symptom with that name already exists." };
  const r = await db.update(symptoms).set({ name: p.data.name }).where(and(eq(symptoms.id, symptomId), eq(symptoms.userId, userId))).returning({ id: symptoms.id });
  return r.length ? { ok: true, value: undefined } : NOT_FOUND;
}
export async function archiveSymptom(db: Db, userId: string, symptomId: string, archive: boolean): Promise<Res> {
  const r = await db.update(symptoms).set({ archivedAt: archive ? new Date() : null }).where(and(eq(symptoms.id, symptomId), eq(symptoms.userId, userId))).returning({ id: symptoms.id });
  return r.length ? { ok: true, value: undefined } : NOT_FOUND;
}

async function symptomUsable(db: Db, userId: string, symptomId: string, allowArchived = false) {
  const [s] = await db.select({ id: symptoms.id }).from(symptoms)
    .where(and(eq(symptoms.id, symptomId), or(isNull(symptoms.userId), eq(symptoms.userId, userId)), allowArchived ? undefined : isNull(symptoms.archivedAt)));
  return !!s;
}

export async function addEntry(db: Db, userId: string, raw: unknown): Promise<Res> {
  const p = entrySchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  if (!(await symptomUsable(db, userId, p.data.symptomId))) return { ok: false, error: "Unknown symptom." };
  await db.insert(symptomEntries).values({ ...p.data, userId });
  return { ok: true, value: undefined };
}
export async function updateEntry(db: Db, userId: string, entryId: string, raw: unknown): Promise<Res> {
  const p = entrySchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  const cur = await getEntry(db, userId, entryId);
  // An entry may keep a symptom that was archived later; changing to an archived one is not allowed.
  if (!(await symptomUsable(db, userId, p.data.symptomId, cur?.symptomId === p.data.symptomId))) return { ok: false, error: "Unknown symptom." };
  const r = await db.update(symptomEntries).set(p.data).where(and(eq(symptomEntries.id, entryId), eq(symptomEntries.userId, userId))).returning({ id: symptomEntries.id });
  return r.length ? { ok: true, value: undefined } : NOT_FOUND;
}
export async function deleteEntry(db: Db, userId: string, entryId: string): Promise<Res> {
  const r = await db.delete(symptomEntries).where(and(eq(symptomEntries.id, entryId), eq(symptomEntries.userId, userId))).returning({ id: symptomEntries.id });
  return r.length ? { ok: true, value: undefined } : NOT_FOUND;
}
export const getEntry = async (db: Db, userId: string, entryId: string) =>
  (await db.select().from(symptomEntries).where(and(eq(symptomEntries.id, entryId), eq(symptomEntries.userId, userId))))[0];

export const entriesBetween = (db: Db, userId: string, from: Date, to: Date) =>
  db.select({ id: symptomEntries.id, at: symptomEntries.occurredAt, symptom: symptoms.name, severity: symptomEntries.severity, pain: symptomEntries.pain, persistence: symptomEntries.persistence, painCharacter: symptomEntries.painCharacter, regions: symptomEntries.regions, note: symptomEntries.note })
    .from(symptomEntries).innerJoin(symptoms, eq(symptoms.id, symptomEntries.symptomId))
    .where(and(eq(symptomEntries.userId, userId), gte(symptomEntries.occurredAt, from), lt(symptomEntries.occurredAt, to)))
    .orderBy(desc(symptomEntries.occurredAt));

export const listMeds = (db: Db, userId: string) =>
  db.select().from(medications).where(and(eq(medications.userId, userId), isNull(medications.archivedAt))).orderBy(asc(medications.name));

export const listAllMeds = (db: Db, userId: string) =>
  db.select().from(medications).where(eq(medications.userId, userId)).orderBy(asc(medications.name));

export async function addMed(db: Db, userId: string, raw: unknown): Promise<Res> {
  const p = medSchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  await db.insert(medications).values({ ...p.data, userId });
  return { ok: true, value: undefined };
}
export async function archiveMed(db: Db, userId: string, medId: string): Promise<Res> {
  const r = await db.update(medications).set({ archivedAt: new Date() }).where(and(eq(medications.id, medId), eq(medications.userId, userId))).returning({ id: medications.id });
  return r.length ? { ok: true, value: undefined } : NOT_FOUND;
}

async function medOwned(db: Db, userId: string, medId: string, allowArchived = false) {
  const [m] = await db.select({ id: medications.id }).from(medications).where(and(eq(medications.id, medId), eq(medications.userId, userId), allowArchived ? undefined : isNull(medications.archivedAt)));
  return !!m;
}
export async function logMed(db: Db, userId: string, raw: unknown): Promise<Res> {
  const p = medLogSchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  if (!(await medOwned(db, userId, p.data.medicationId))) return { ok: false, error: "Unknown medication." };
  await db.insert(medLogs).values({ ...p.data, userId });
  return { ok: true, value: undefined };
}
export async function updateMedLog(db: Db, userId: string, logId: string, raw: unknown): Promise<Res> {
  const p = medLogSchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  const cur = await getMedLog(db, userId, logId);
  if (!(await medOwned(db, userId, p.data.medicationId, cur?.medicationId === p.data.medicationId))) return { ok: false, error: "Unknown medication." };
  const r = await db.update(medLogs).set(p.data).where(and(eq(medLogs.id, logId), eq(medLogs.userId, userId))).returning({ id: medLogs.id });
  return r.length ? { ok: true, value: undefined } : NOT_FOUND;
}
export async function deleteMedLog(db: Db, userId: string, logId: string): Promise<Res> {
  const r = await db.delete(medLogs).where(and(eq(medLogs.id, logId), eq(medLogs.userId, userId))).returning({ id: medLogs.id });
  return r.length ? { ok: true, value: undefined } : NOT_FOUND;
}
export const getMedLog = async (db: Db, userId: string, logId: string) =>
  (await db.select().from(medLogs).where(and(eq(medLogs.id, logId), eq(medLogs.userId, userId))))[0];

export const medLogsBetween = (db: Db, userId: string, from: Date, to: Date) =>
  db.select({ id: medLogs.id, at: medLogs.takenAt, name: medications.name, dose: medLogs.dose, unit: medications.unit, kind: medications.kind, note: medLogs.note })
    .from(medLogs).innerJoin(medications, eq(medications.id, medLogs.medicationId))
    .where(and(eq(medLogs.userId, userId), gte(medLogs.takenAt, from), lt(medLogs.takenAt, to)))
    .orderBy(desc(medLogs.takenAt));

/** Presets plus the user's own chips, not archived. */
export const listFactors = (db: Db, userId: string) =>
  db.select().from(factors).where(and(or(isNull(factors.userId), eq(factors.userId, userId)), isNull(factors.archivedAt))).orderBy(asc(factors.name));

/** Adds an own chip, or returns the preset or own chip with the same name (case-insensitive; an archived own one is restored). */
export async function addFactor(db: Db, userId: string, raw: unknown): Promise<Res<{ id: string }>> {
  const p = factorSchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  const same = sql`lower(${factors.name}) = ${p.data.name.toLowerCase()}`;
  const [dup] = await db.select().from(factors).where(and(same, or(isNull(factors.userId), eq(factors.userId, userId))));
  if (dup) {
    if (dup.archivedAt && dup.userId === userId) await db.update(factors).set({ archivedAt: null }).where(eq(factors.id, dup.id));
    return { ok: true, value: { id: dup.id } };
  }
  const [f] = await db.insert(factors).values({ ...p.data, userId }).returning({ id: factors.id });
  return { ok: true, value: { id: f.id } };
}
export async function archiveFactor(db: Db, userId: string, factorId: string): Promise<Res> {
  const r = await db.update(factors).set({ archivedAt: new Date() }).where(and(eq(factors.id, factorId), eq(factors.userId, userId))).returning({ id: factors.id });
  return r.length ? { ok: true, value: undefined } : NOT_FOUND;
}
/** One log row per chosen chip, all at the same time. Chips must be a preset or the user's own. */
export async function logFactors(db: Db, userId: string, raw: unknown): Promise<Res> {
  const p = factorLogSchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  const ids = new Set(p.data.factorIds);
  if (p.data.newFactor) {
    const n = await addFactor(db, userId, { name: p.data.newFactor });
    if (!n.ok) return n;
    ids.add(n.value.id);
  }
  if (!ids.size) return { ok: false, error: "Pick at least one factor." };
  const ok = await db.select({ id: factors.id }).from(factors).where(and(inArray(factors.id, [...ids]), or(isNull(factors.userId), eq(factors.userId, userId)), isNull(factors.archivedAt)));
  if (ok.length !== ids.size) return { ok: false, error: "Unknown factor." };
  await db.insert(factorLogs).values(ok.map((f) => ({ userId, factorId: f.id, occurredAt: p.data.occurredAt })));
  return { ok: true, value: undefined };
}
export async function deleteFactorLog(db: Db, userId: string, logId: string): Promise<Res> {
  const r = await db.delete(factorLogs).where(and(eq(factorLogs.id, logId), eq(factorLogs.userId, userId))).returning({ id: factorLogs.id });
  return r.length ? { ok: true, value: undefined } : NOT_FOUND;
}
export const factorLogsBetween = (db: Db, userId: string, from: Date, to: Date) =>
  db.select({ id: factorLogs.id, at: factorLogs.occurredAt, name: factors.name, group: factors.group })
    .from(factorLogs).innerJoin(factors, eq(factors.id, factorLogs.factorId))
    .where(and(eq(factorLogs.userId, userId), gte(factorLogs.occurredAt, from), lt(factorLogs.occurredAt, to)))
    .orderBy(desc(factorLogs.occurredAt));

export async function logMood(db: Db, userId: string, raw: unknown): Promise<Res> {
  const p = moodSchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  await db.insert(moodLogs).values({ ...p.data, userId });
  return { ok: true, value: undefined };
}
export async function deleteMoodLog(db: Db, userId: string, logId: string): Promise<Res> {
  const r = await db.delete(moodLogs).where(and(eq(moodLogs.id, logId), eq(moodLogs.userId, userId))).returning({ id: moodLogs.id });
  return r.length ? { ok: true, value: undefined } : NOT_FOUND;
}
export const moodLogsBetween = (db: Db, userId: string, from: Date, to: Date) =>
  db.select({ id: moodLogs.id, at: moodLogs.occurredAt, mood: moodLogs.mood, note: moodLogs.note }).from(moodLogs)
    .where(and(eq(moodLogs.userId, userId), gte(moodLogs.occurredAt, from), lt(moodLogs.occurredAt, to)))
    .orderBy(desc(moodLogs.occurredAt));

export async function logMeasurement(db: Db, userId: string, raw: unknown): Promise<Res> {
  const p = measurementSchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  const m = p.data, custom = m.kind === "custom";
  await db.insert(measurements).values({ userId, occurredAt: m.occurredAt, kind: m.kind, value: m.value, value2: m.kind === "blood_pressure" ? m.value2 : null, label: custom ? m.label : null, unit: m.kind === "custom" ? m.unit! : MEASURE_UNITS[m.kind] });
  return { ok: true, value: undefined };
}
export async function deleteMeasurement(db: Db, userId: string, logId: string): Promise<Res> {
  const r = await db.delete(measurements).where(and(eq(measurements.id, logId), eq(measurements.userId, userId))).returning({ id: measurements.id });
  return r.length ? { ok: true, value: undefined } : NOT_FOUND;
}
export const measurementsBetween = (db: Db, userId: string, from: Date, to: Date) =>
  db.select({ id: measurements.id, at: measurements.occurredAt, kind: measurements.kind, label: measurements.label, value: measurements.value, value2: measurements.value2, unit: measurements.unit }).from(measurements)
    .where(and(eq(measurements.userId, userId), gte(measurements.occurredAt, from), lt(measurements.occurredAt, to)))
    .orderBy(desc(measurements.occurredAt));

export async function logIntake(db: Db, userId: string, raw: unknown): Promise<Res> {
  const p = intakeSchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  await db.insert(intakeLogs).values({ ...p.data, userId });
  return { ok: true, value: undefined };
}
export async function deleteIntake(db: Db, userId: string, logId: string): Promise<Res> {
  const r = await db.delete(intakeLogs).where(and(eq(intakeLogs.id, logId), eq(intakeLogs.userId, userId))).returning({ id: intakeLogs.id });
  return r.length ? { ok: true, value: undefined } : NOT_FOUND;
}
export const intakeBetween = (db: Db, userId: string, from: Date, to: Date) =>
  db.select({ id: intakeLogs.id, at: intakeLogs.occurredAt, kind: intakeLogs.kind, name: intakeLogs.name, amountMl: intakeLogs.amountMl, caffeineMg: intakeLogs.caffeineMg }).from(intakeLogs)
    .where(and(eq(intakeLogs.userId, userId), gte(intakeLogs.occurredAt, from), lt(intakeLogs.occurredAt, to)))
    .orderBy(desc(intakeLogs.occurredAt));

/** How often each drink was logged, by name. */
export const drinkCounts = (db: Db, userId: string, from: Date, to: Date) =>
  db.select({ name: intakeLogs.name, n: sql<number>`count(*)::int` }).from(intakeLogs)
    .where(and(eq(intakeLogs.userId, userId), eq(intakeLogs.kind, "drink"), gte(intakeLogs.occurredAt, from), lt(intakeLogs.occurredAt, to)))
    .groupBy(intakeLogs.name).then((rows) => Object.fromEntries(rows.map((r) => [r.name, r.n])) as Record<string, number>);
/** The fast runs since the last logged meal; drinks do not end it. lastMs is the gap between the two meals before. */
export async function fasting(db: Db, userId: string, now = new Date()) {
  const [last, before] = await db.select({ at: intakeLogs.occurredAt }).from(intakeLogs)
    .where(and(eq(intakeLogs.userId, userId), eq(intakeLogs.kind, "meal"), lte(intakeLogs.occurredAt, now)))
    .orderBy(desc(intakeLogs.occurredAt)).limit(2);
  return last ? { since: last.at, lastMs: before ? +last.at - +before.at : null } : null;
}

export async function addJournal(db: Db, userId: string, raw: unknown): Promise<Res> {
  const p = journalSchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  await db.insert(journalEntries).values({ ...p.data, userId });
  return { ok: true, value: undefined };
}
export async function deleteJournal(db: Db, userId: string, logId: string): Promise<Res> {
  const r = await db.delete(journalEntries).where(and(eq(journalEntries.id, logId), eq(journalEntries.userId, userId))).returning({ id: journalEntries.id });
  return r.length ? { ok: true, value: undefined } : NOT_FOUND;
}
export const journalBetween = (db: Db, userId: string, from: Date, to: Date) =>
  db.select({ id: journalEntries.id, at: journalEntries.occurredAt, body: journalEntries.body }).from(journalEntries)
    .where(and(eq(journalEntries.userId, userId), gte(journalEntries.occurredAt, from), lt(journalEntries.occurredAt, to)))
    .orderBy(desc(journalEntries.occurredAt));

/** Everything the user owns, for the JSON export. */
export async function exportAll(db: Db, userId: string) {
  const [user] = await db.select({ email: users.email, createdAt: users.createdAt }).from(users).where(eq(users.id, userId));
  return {
    exportedAt: new Date().toISOString(), user,
    symptoms: await db.select().from(symptoms).where(eq(symptoms.userId, userId)),
    entries: await db.select().from(symptomEntries).where(eq(symptomEntries.userId, userId)),
    medications: await db.select().from(medications).where(eq(medications.userId, userId)),
    medLogs: await db.select().from(medLogs).where(eq(medLogs.userId, userId)),
    factors: await db.select().from(factors).where(eq(factors.userId, userId)),
    factorLogs: await db.select().from(factorLogs).where(eq(factorLogs.userId, userId)),
    moodLogs: await db.select().from(moodLogs).where(eq(moodLogs.userId, userId)),
    measurements: await db.select().from(measurements).where(eq(measurements.userId, userId)),
    intakeLogs: await db.select().from(intakeLogs).where(eq(intakeLogs.userId, userId)),
    journalEntries: await db.select().from(journalEntries).where(eq(journalEntries.userId, userId)),
  };
}

/** Requires the current password; cascades remove sessions, symptoms, entries, medications, factors, mood, measurements, intake, journal and logs. */
export async function deleteAccount(db: Db, userId: string, password: unknown): Promise<Res> {
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u || typeof password !== "string" || !(await checkPassword(u.passwordHash, password))) return { ok: false, error: "Wrong password." };
  await db.delete(users).where(eq(users.id, userId));
  return { ok: true, value: undefined };
}

/** Newest log of each type, for the Today tiles. */
export async function lastLogged(db: Db, userId: string) {
  const [e] = await db.select({ at: symptomEntries.occurredAt, name: symptoms.name }).from(symptomEntries).innerJoin(symptoms, eq(symptoms.id, symptomEntries.symptomId))
    .where(eq(symptomEntries.userId, userId)).orderBy(desc(symptomEntries.occurredAt)).limit(1);
  const [m] = await db.select({ at: medLogs.takenAt, name: medications.name }).from(medLogs).innerJoin(medications, eq(medications.id, medLogs.medicationId))
    .where(eq(medLogs.userId, userId)).orderBy(desc(medLogs.takenAt)).limit(1);
  const [f] = await db.select({ at: factorLogs.occurredAt, name: factors.name }).from(factorLogs).innerJoin(factors, eq(factors.id, factorLogs.factorId))
    .where(eq(factorLogs.userId, userId)).orderBy(desc(factorLogs.occurredAt)).limit(1);
  const [mo] = await db.select({ at: moodLogs.occurredAt, mood: moodLogs.mood }).from(moodLogs).where(eq(moodLogs.userId, userId)).orderBy(desc(moodLogs.occurredAt)).limit(1);
  const [me] = await db.select({ at: measurements.occurredAt, kind: measurements.kind, label: measurements.label }).from(measurements).where(eq(measurements.userId, userId)).orderBy(desc(measurements.occurredAt)).limit(1);
  const [wt] = await db.select({ at: measurements.occurredAt, value: measurements.value }).from(measurements).where(and(eq(measurements.userId, userId), eq(measurements.kind, "weight"))).orderBy(desc(measurements.occurredAt)).limit(1);
  const [n] = await db.select({ at: intakeLogs.occurredAt, name: intakeLogs.name }).from(intakeLogs).where(and(eq(intakeLogs.userId, userId), ne(intakeLogs.kind, "water"))).orderBy(desc(intakeLogs.occurredAt)).limit(1);
  const [w] = await db.select({ at: intakeLogs.occurredAt, amountMl: intakeLogs.amountMl }).from(intakeLogs).where(and(eq(intakeLogs.userId, userId), eq(intakeLogs.kind, "water"))).orderBy(desc(intakeLogs.occurredAt)).limit(1);
  const [j] = await db.select({ at: journalEntries.occurredAt }).from(journalEntries).where(eq(journalEntries.userId, userId)).orderBy(desc(journalEntries.occurredAt)).limit(1);
  return { entry: e, med: m, factor: f, mood: mo, measure: me, weight: wt, intake: n, water: w, journal: j };
}

export const drinkSchema = z.object({
  name: text(60), amountMl: z.number().int().min(1).max(5000).optional(), caffeineMg: z.number().int().min(0).max(2000).optional(),
  at: z.coerce.date().refine((d) => !isNaN(+d), "Invalid time").optional(), clientId: text(100),
});
/** Remote drink log (bar widget). A repeated clientId is a no-op, so retries are safe. */
export async function addDrink(db: Db, userId: string, raw: unknown): Promise<Res<{ duplicate: boolean }>> {
  const p = drinkSchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  const { at, ...drink } = p.data;
  const rows = await db.insert(intakeLogs).values({ ...drink, userId, kind: "drink", occurredAt: at ?? new Date() }).onConflictDoNothing().returning({ id: intakeLogs.id });
  return { ok: true, value: { duplicate: !rows.length } };
}
/** Undo by the client's own id; only drinks, so a key cannot remove other data. */
export const deleteDrink = (db: Db, userId: string, clientId: string) =>
  db.delete(intakeLogs).where(and(eq(intakeLogs.userId, userId), eq(intakeLogs.clientId, clientId), eq(intakeLogs.kind, "drink")));

export const waterSchema = z.object({
  amountMl: z.number().int().min(-5000).max(5000).refine((n) => n !== 0, "amountMl must not be 0"), // negative = correction
  at: z.coerce.date().refine((d) => !isNaN(+d), "Invalid time").optional(),
  source: text(60).optional(),
  clientId: text(100).optional(),
});
export const waterSetSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD").refine((s) => !isNaN(+new Date(s + "T00:00")), "Invalid date").optional(),
  total_ml: z.number().int().min(0).max(20000),
});
/** Day total in ml, days are server-local (see lib/day). */
export const waterTotal = (db: Db, userId: string, day: string) => intakeBetween(db, userId, ...dayRange(day)).then((rows) => rows.reduce((n, r) => n + (r.kind === "water" ? r.amountMl ?? 0 : 0), 0));
/**
 * Remote water intake. A repeated clientId is a no-op (duplicate: true), so retries are safe.
 * A negative amount corrects an earlier entry; it is rejected if it would take that day's total below 0.
 */
export async function addWater(db: Db, userId: string, raw: unknown): Promise<Res<{ id: string | null; duplicate: boolean }>> {
  const p = waterSchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  const { amountMl, at, source, clientId } = p.data;
  const when = at ?? new Date();
  if (clientId) {
    const [dup] = await db.select({ id: intakeLogs.id }).from(intakeLogs).where(and(eq(intakeLogs.userId, userId), eq(intakeLogs.clientId, clientId)));
    if (dup) return { ok: true, value: { id: null, duplicate: true } }; // checked first: a retried correction must not hit the floor
  }
  // shortcut: check-then-insert is not atomic, two concurrent corrections could undershoot 0; add a lock if keys are shared
  if (amountMl < 0 && (await waterTotal(db, userId, dayKey(when))) + amountMl < 0) return { ok: false, error: "Correction would take the day's total below 0" };
  const [row] = await db.insert(intakeLogs)
    .values({ userId, kind: "water", name: source ?? "Water", amountMl, occurredAt: when, clientId })
    .onConflictDoNothing().returning({ id: intakeLogs.id });
  return { ok: true, value: { id: row?.id ?? null, duplicate: !row } };
}
/** Set a day's total by writing one adjusting entry (history stays auditable). The same body again adds nothing. */
export async function setWater(db: Db, userId: string, raw: unknown): Promise<Res<{ date: string; totalMl: number; adjustmentMl: number }>> {
  const p = waterSetSchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  const date = p.data.date ?? today();
  const current = await waterTotal(db, userId, date);
  const adjustmentMl = p.data.total_ml - current;
  if (adjustmentMl) {
    const [from] = dayRange(date);
    const at = date === today() ? new Date() : new Date(+from + 12 * 36e5); // other days: noon, so DST shifts stay inside the day
    await db.insert(intakeLogs).values({ userId, kind: "water", name: "Set total", amountMl: adjustmentMl, occurredAt: at });
  }
  return { ok: true, value: { date, totalMl: p.data.total_ml, adjustmentMl } };
}
