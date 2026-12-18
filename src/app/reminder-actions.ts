"use server";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { addReminder, deleteReminder, toggleReminder } from "@/lib/reminders";
import { currentUser } from "@/lib/session";
import type { FormState } from "./actions";

async function ctx() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return { db: await getDb(), uid: user.id };
}
const str = (f: FormData, k: string) => { const v = f.get(k); return typeof v === "string" ? v : ""; };

export async function saveReminder(_: FormState, f: FormData): Promise<FormState> {
  const { db, uid } = await ctx();
  const r = await addReminder(db, uid, { timeOfDay: str(f, "timeOfDay"), label: str(f, "label"), repeatDaily: str(f, "repeatDaily") });
  if (!r.ok) return { error: r.error };
  redirect("/reminders");
}
export async function toggleReminderAction(id: string) {
  const { db, uid } = await ctx();
  await toggleReminder(db, uid, id);
  redirect("/reminders");
}
export async function removeReminder(id: string) {
  const { db, uid } = await ctx();
  await deleteReminder(db, uid, id);
  redirect("/reminders");
}
