"use server";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import * as d from "@/lib/data";
import { currentUser } from "@/lib/session";
import type { FormState } from "./actions";

async function ctx() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return { db: await getDb(), uid: user.id };
}
const fields = (f: FormData) => Object.fromEntries([...f].filter(([, v]) => typeof v === "string"));
const done = (r: d.Res, to: string): FormState => { if (!r.ok) return { error: r.error }; redirect(to); };
const dayOf = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : "");
const back = (f: FormData) => `/?day=${dayOf(f.get("occurredAt") ?? f.get("takenAt"))}`;

export async function saveEntry(id: string | null, _: FormState, f: FormData): Promise<FormState> {
  const { db, uid } = await ctx();
  return done(id ? await d.updateEntry(db, uid, id, fields(f)) : await d.addEntry(db, uid, fields(f)), back(f));
}
export async function removeEntry(id: string, f: FormData) {
  const { db, uid } = await ctx();
  await d.deleteEntry(db, uid, id);
  redirect(`/?day=${dayOf(f.get("day"))}`);
}
export async function saveMedLog(id: string | null, _: FormState, f: FormData): Promise<FormState> {
  const { db, uid } = await ctx();
  return done(id ? await d.updateMedLog(db, uid, id, fields(f)) : await d.logMed(db, uid, fields(f)), back(f));
}
export async function removeMedLog(id: string, f: FormData) {
  const { db, uid } = await ctx();
  await d.deleteMedLog(db, uid, id);
  redirect(`/?day=${dayOf(f.get("day"))}`);
}
export async function addSymptom(_: FormState, f: FormData): Promise<FormState> {
  const { db, uid } = await ctx();
  return done(await d.addSymptom(db, uid, fields(f)), "/symptoms");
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
  redirect("/");
}
