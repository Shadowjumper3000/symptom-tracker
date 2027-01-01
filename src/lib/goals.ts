import { and, eq, ne, sql } from "drizzle-orm";
import { factorLogs, intakeLogs, measurements, moodLogs, symptomEntries, type Db } from "@/db";
import { dayKey, shiftDay } from "./day";

// Points come from the logs themselves, so nothing extra is stored and a deleted log takes its points back.
// Symptoms only ever count as one daily body check, and caffeine never counts: neither should pay off.
// shortcut: one water goal for everyone, add a per-user column when someone needs another
export const WATER_GOAL_ML = 4000;
export const CAFFEINE_LIMIT_MG = 400; // EFSA 2015: daily intake without safety concerns for healthy adults
export const GOALS = ["mood", "water", "food", "body"] as const;
export type Goal = (typeof GOALS)[number];
const STREAK_GOALS = 2; // a day counts for the streak from this many goals

export type Days = Map<string, Set<Goal>>;

/** Which goals each day reached, from all logs. */
export async function goalDays(db: Db, userId: string): Promise<Days> {
  // shortcut: reads the time of every log on each view, store daily results once this passes ~50k rows
  const [mood, intake, symptom, measure, factor] = await Promise.all([
    db.select({ at: moodLogs.occurredAt }).from(moodLogs).where(eq(moodLogs.userId, userId)),
    db.select({ at: intakeLogs.occurredAt, kind: intakeLogs.kind, ml: sql<number>`coalesce(${intakeLogs.amountMl}, 0)` }).from(intakeLogs).where(and(eq(intakeLogs.userId, userId), ne(intakeLogs.kind, "drink"))),
    db.select({ at: symptomEntries.occurredAt }).from(symptomEntries).where(eq(symptomEntries.userId, userId)),
    db.select({ at: measurements.occurredAt }).from(measurements).where(eq(measurements.userId, userId)),
    db.select({ at: factorLogs.occurredAt }).from(factorLogs).where(eq(factorLogs.userId, userId)),
  ]);
  const days: Days = new Map();
  const mark = (day: string, g: Goal) => days.set(day, (days.get(day) ?? new Set<Goal>()).add(g));
  for (const r of mood) mark(dayKey(r.at), "mood");
  for (const r of [...symptom, ...measure, ...factor]) mark(dayKey(r.at), "body");
  const water = new Map<string, number>();
  for (const r of intake) {
    const day = dayKey(r.at);
    if (r.kind === "meal") mark(day, "food");
    else water.set(day, (water.get(day) ?? 0) + r.ml);
  }
  for (const [day, ml] of water) if (ml >= WATER_GOAL_ML) mark(day, "water");
  return days;
}

/** 10 points per goal and 10 more for a full day. Level n needs 100 * n points to finish. */
export function progress(days: Days, today: string) {
  let points = 0, fullDays = 0;
  for (const [day, goals] of days) {
    if (day > today) continue;
    const full = goals.size === GOALS.length;
    points += goals.size * 10 + (full ? 10 : 0);
    if (full) fullDays++;
  }
  let level = 1, left = points;
  while (left >= level * 100) left -= level++ * 100;

  const counts = (day: string) => (days.get(day)?.size ?? 0) >= STREAK_GOALS;
  let streak = 0;
  // An unfinished today does not break the streak.
  for (let d = counts(today) ? today : shiftDay(today, -1); counts(d); d = shiftDay(d, -1)) streak++;
  let best = 0, run = 0, prev = "";
  for (const d of [...days.keys()].filter((k) => k <= today && counts(k)).sort()) {
    run = prev && shiftDay(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  const week = Array.from({ length: 7 }, (_, i) => { const day = shiftDay(today, i - 6); return { day, done: days.get(day)?.size ?? 0 }; });
  return { points, level, inLevel: left, levelSize: level * 100, streak, best, fullDays, week };
}

export const badges = (p: { best: number; fullDays: number; level: number }) => [
  { name: "First full day", done: p.fullDays >= 1, how: "Reach all four goals in one day" },
  { name: "One week", done: p.best >= 7, how: "Keep a 7-day streak" },
  { name: "Ten full days", done: p.fullDays >= 10, how: "Reach all four goals on 10 days" },
  { name: "One month", done: p.best >= 30, how: "Keep a 30-day streak" },
  { name: "Level 5", done: p.level >= 5, how: "Collect 1,000 points" },
];
