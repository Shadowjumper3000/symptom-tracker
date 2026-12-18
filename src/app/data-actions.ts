"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import * as d from "@/lib/data";
import { createApiKey, revokeApiKey } from "@/lib/waterauth";
import { rateLimit } from "@/lib/ratelimit";
import { currentUser, destroySession } from "@/lib/session";
import type { FormState } from "./actions";

async function ctx() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return { db: await getDb(), uid: user.id };
}
const fields = (f: FormData) => Object.fromEntries([...f].filter(([, v]) => typeof v === "string"));
const done = (r: d.Res<unknown>, to: string): FormState => { if (!r.ok) return { error: r.error }; redirect(to); };
const dayOf = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : "");
const lastOf = (f: FormData) => f.getAll("factorIds").filter((v): v is string => typeof v === "string");
const back = (f: FormData) => `/timeline?day=${dayOf(f.get("occurredAt") ?? f.get("takenAt"))}`;

export async function saveEntry(id: string | null, _: FormState, f: FormData): Promise<FormState> {
  const { db, uid } = await ctx();
  return done(id ? await d.updateEntry(db, uid, id, fields(f)) : await d.addEntry(db, uid, fields(f)), back(f));
}
export async function removeEntry(id: string, f: FormData) {
  const { db, uid } = await ctx();
  await d.deleteEntry(db, uid, id);
  redirect(`/timeline?day=${dayOf(f.get("day"))}`);
}
export async function saveMedLog(id: string | null, _: FormState, f: FormData): Promise<FormState> {
  const { db, uid } = await ctx();
  return done(id ? await d.updateMedLog(db, uid, id, fields(f)) : await d.logMed(db, uid, fields(f)), back(f));
}
export async function removeMedLog(id: string, f: FormData) {
  const { db, uid } = await ctx();
  await d.deleteMedLog(db, uid, id);
  redirect(`/timeline?day=${dayOf(f.get("day"))}`);
}
export async function saveFactors(_: FormState, f: FormData): Promise<FormState> {
  const { db, uid } = await ctx();
  return done(await d.logFactors(db, uid, { ...fields(f), factorIds: lastOf(f) }), back(f));
}
export async function removeFactorLog(id: string, f: FormData) {
  const { db, uid } = await ctx();
  await d.deleteFactorLog(db, uid, id);
  redirect(`/timeline?day=${dayOf(f.get("day"))}`);
}
export async function removeFactor(id: string) {
  const { db, uid } = await ctx();
  await d.archiveFactor(db, uid, id);
  redirect("/factors");
}
export async function saveMood(_: FormState, f: FormData): Promise<FormState> {
  const { db, uid } = await ctx();
  return done(await d.logMood(db, uid, fields(f)), back(f));
}
export async function removeMoodLog(id: string, f: FormData) {
  const { db, uid } = await ctx();
  await d.deleteMoodLog(db, uid, id);
  redirect(`/timeline?day=${dayOf(f.get("day"))}`);
}
export async function saveMeasurement(_: FormState, f: FormData): Promise<FormState> {
  const { db, uid } = await ctx();
  return done(await d.logMeasurement(db, uid, fields(f)), back(f));
}
export async function removeMeasurement(id: string, f: FormData) {
  const { db, uid } = await ctx();
  await d.deleteMeasurement(db, uid, id);
  redirect(`/timeline?day=${dayOf(f.get("day"))}`);
}
export async function saveIntake(_: FormState, f: FormData): Promise<FormState> {
  const { db, uid } = await ctx();
  return done(await d.logIntake(db, uid, fields(f)), back(f));
}
export async function removeIntake(id: string, f: FormData) {
  const { db, uid } = await ctx();
  await d.deleteIntake(db, uid, id);
  redirect(`/timeline?day=${dayOf(f.get("day"))}`);
}
export async function saveJournal(_: FormState, f: FormData): Promise<FormState> {
  const { db, uid } = await ctx();
  return done(await d.addJournal(db, uid, fields(f)), back(f));
}
export async function removeJournal(id: string, f: FormData) {
  const { db, uid } = await ctx();
  await d.deleteJournal(db, uid, id);
  redirect(`/timeline?day=${dayOf(f.get("day"))}`);
}
export async function addSymptom(_: FormState, f: FormData): Promise<FormState> {
  const { db, uid } = await ctx();
  return done(await d.addSymptom(db, uid, fields(f)), "/symptoms");
}
/** Inline "new symptom" in the entry form: returns the symptom (new or the existing one with that name) for the client to select. */
export async function createSymptom(name: string, isPain: boolean) {
  const { db, uid } = await ctx();
  const r = await d.addSymptom(db, uid, { name, isPain });
  return r.ok ? { symptom: r.value } : { error: r.error };
}
export async function renameSymptom(id: string, _: FormState, f: FormData): Promise<FormState> {
  const { db, uid } = await ctx();
  return done(await d.renameSymptom(db, uid, id, fields(f)), "/symptoms");
}
export async function archiveSymptom(id: string, archive: boolean) {
  const { db, uid } = await ctx();
  await d.archiveSymptom(db, uid, id, archive);
  redirect("/symptoms");
}
export async function addMed(_: FormState, f: FormData): Promise<FormState> {
  const { db, uid } = await ctx();
  return done(await d.addMed(db, uid, fields(f)), "/meds");
}
export async function archiveMed(id: string) {
  const { db, uid } = await ctx();
  await d.archiveMed(db, uid, id);
  redirect("/meds");
}
/** One-tap re-log: same dose, now. */
export async function relogMed(id: string, dose: string) {
  const { db, uid } = await ctx();
  await d.logMed(db, uid, { medicationId: id, takenAt: new Date(), dose });
  redirect("/timeline");
}

export async function deleteMyAccount(_: FormState, f: FormData): Promise<FormState> {
  const { db, uid } = await ctx();
  const wait = rateLimit(`delete:${uid}`, 5, 15 * 60_000);
  if (wait) return { error: `Too many attempts. Try again in ${wait} seconds.` };
  const r = await d.deleteAccount(db, uid, f.get("password"));
  if (!r.ok) return { error: r.error };
  await destroySession(); // session row is already gone by cascade; this clears the cookie
  redirect("/login");
}

export type KeyState = { error?: string; key?: string } | undefined;
export async function createKey(_: KeyState, f: FormData): Promise<KeyState> {
  const { db, uid } = await ctx();
  const wait = rateLimit(`apikey:${uid}`, 10, 15 * 60_000);
  if (wait) return { error: `Too many attempts. Try again in ${wait} seconds.` };
  const name = String(f.get("name") ?? "").trim();
  if (!name || name.length > 60) return { error: "Name is required (up to 60 characters)." };
  return { key: await createApiKey(db, uid, name) };
}
export async function revokeKey(id: string) {
  const { db, uid } = await ctx();
  await revokeApiKey(db, uid, id);
  revalidatePath("/account");
}
