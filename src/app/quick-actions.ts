"use server";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { logIntake, logMood } from "@/lib/data";
import { WHITE_MONSTER } from "@/lib/mood";
import { currentUser } from "@/lib/session";

/** One-tap logs on Today: now, then back to Today. */
async function ctx() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return { db: await getDb(), uid: user.id };
}
export async function quickMood(mood: number) {
  const { db, uid } = await ctx();
  await logMood(db, uid, { mood, occurredAt: new Date() });
  redirect("/");
}
export async function quickWater(amountMl: number) {
  const { db, uid } = await ctx();
  await logIntake(db, uid, { kind: "water", name: "Water", amountMl, occurredAt: new Date() });
  redirect("/");
}
export async function quickMeal() {
  const { db, uid } = await ctx();
  await logIntake(db, uid, { kind: "meal", name: "Meal", occurredAt: new Date() });
  redirect("/");
}
export async function quickMonster() {
  const { db, uid } = await ctx();
  await logIntake(db, uid, { ...WHITE_MONSTER, occurredAt: new Date() });
  redirect("/");
}
