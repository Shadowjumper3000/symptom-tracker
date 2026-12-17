import { and, asc, desc, eq, gte, isNull, lt, or } from "drizzle-orm";
import { z } from "zod";
import { MED_KINDS, PERSISTENCE, medLogs, medications, symptomEntries, symptoms, users, type Db } from "@/db";
import { checkPassword } from "./password";

// Every function takes the userId from the session, never from request data, and scopes each query by it.
const text = (max: number) => z.string().trim().min(1).max(max);
const note = z.string().trim().max(2000).transform((s) => s || null).nullish().transform((s) => s ?? null);
const when = z.coerce.date().refine((d) => !isNaN(+d), "Invalid time");
const score = z.coerce.number().int().min(0).max(10);
const id = z.string().uuid();

export const entrySchema = z.object({
  symptomId: id, occurredAt: when, severity: score, pain: score, persistence: z.enum(PERSISTENCE), note,
});
export const symptomSchema = z.object({ name: text(80) });
export const medSchema = z.object({
  name: text(80), dose: text(20).regex(/^\d+(\.\d+)?$/, "Dose must be a number"), unit: text(20), kind: z.enum(MED_KINDS),
});
export const medLogSchema = z.object({ medicationId: id, takenAt: when, dose: medSchema.shape.dose, note });

export type Res<T = void> = { ok: true; value: T } | { ok: false; error: string };
const fail = (e: z.ZodError): Res<never> => ({ ok: false, error: e.issues[0].message });
const NOT_FOUND = { ok: false, error: "Not found." } as const;

/** Presets plus the user's own, not archived (unless asked). */
export const listSymptoms = (db: Db, userId: string, archived = false) =>
  db.select().from(symptoms)
    .where(and(or(isNull(symptoms.userId), eq(symptoms.userId, userId)), archived ? undefined : isNull(symptoms.archivedAt)))
    .orderBy(asc(symptoms.name));

export async function addSymptom(db: Db, userId: string, raw: unknown): Promise<Res> {
  const p = symptomSchema.safeParse(raw);
  if (!p.success) return fail(p.error);
  await db.insert(symptoms).values({ userId, name: p.data.name });
  return { ok: true, value: undefined };
}
export async function renameSymptom(db: Db, userId: string, symptomId: string, raw: unknown): Promise<Res> {
  const p = symptomSchema.safeParse(raw);
  if (!p.success) return fail(p.error);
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
  db.select({ id: symptomEntries.id, at: symptomEntries.occurredAt, symptom: symptoms.name, severity: symptomEntries.severity, pain: symptomEntries.pain, persistence: symptomEntries.persistence, note: symptomEntries.note })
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

/** Everything the user owns, for the JSON export. */
export async function exportAll(db: Db, userId: string) {
  const [user] = await db.select({ email: users.email, createdAt: users.createdAt }).from(users).where(eq(users.id, userId));
  return {
    exportedAt: new Date().toISOString(), user,
    symptoms: await db.select().from(symptoms).where(eq(symptoms.userId, userId)),
    entries: await db.select().from(symptomEntries).where(eq(symptomEntries.userId, userId)),
    medications: await db.select().from(medications).where(eq(medications.userId, userId)),
    medLogs: await db.select().from(medLogs).where(eq(medLogs.userId, userId)),
  };
}

/** Requires the current password; cascades remove sessions, symptoms, entries, medications and logs. */
export async function deleteAccount(db: Db, userId: string, password: unknown): Promise<Res> {
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u || typeof password !== "string" || !(await checkPassword(u.passwordHash, password))) return { ok: false, error: "Wrong password." };
  await db.delete(users).where(eq(users.id, userId));
  return { ok: true, value: undefined };
}
