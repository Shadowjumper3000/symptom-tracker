import { dayKey, dayRange, parseDay, shiftDay } from "./day";

export type E = { id: string; at: Date; symptom: string; severity: number; pain: number; persistence: string; painCharacter?: string | null; regions: string[]; note: string | null };
export type M = { id: string; at: Date; name: string; dose: string; unit: string; kind: string; note: string | null };

const MAX_DAYS = 366;
/** Inclusive day range from query params; defaults to the last 30 days, capped at a year. */
export function parseRange(q: { from?: string; to?: string }) {
  const to = parseDay(q.to);
  let from = q.from ? parseDay(q.from) : shiftDay(to, -29);
  if (from > to) from = to;
  if (from < shiftDay(to, -(MAX_DAYS - 1))) from = shiftDay(to, -(MAX_DAYS - 1));
  return { from, to, start: dayRange(from)[0], end: dayRange(to)[1] };
}

const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : 0);

export function summary(es: E[]) {
  const by = new Map<string, E[]>();
  for (const e of es) by.set(e.symptom, [...(by.get(e.symptom) ?? []), e]);
  return [...by].map(([symptom, xs]) => ({
    symptom, count: xs.length, avgSeverity: avg(xs.map((e) => e.severity)), maxSeverity: Math.max(...xs.map((e) => e.severity)),
    avgPain: avg(xs.map((e) => e.pain)), maxPain: Math.max(...xs.map((e) => e.pain)),
  })).sort((a, b) => b.count - a.count || a.symptom.localeCompare(b.symptom));
}

/** One row per day with the average severity/pain across entries that day (null when none). */
export function dailySeries(es: E[], from: string, to: string, symptom?: string) {
  const byDay = new Map<string, E[]>();
  for (const e of es) if (!symptom || e.symptom === symptom) { const k = dayKey(e.at); byDay.set(k, [...(byDay.get(k) ?? []), e]); }
  const out = [];
  for (let d = from; d <= to; d = shiftDay(d, 1)) {
    const xs = byDay.get(d);
    out.push({ day: d, severity: xs ? avg(xs.map((e) => e.severity)) : null, pain: xs ? avg(xs.map((e) => e.pain)) : null, meds: 0 });
  }
  return out;
}

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const BUCKETS = ["Night 0-6", "Morning 6-12", "Afternoon 12-18", "Evening 18-24"];
export function frequency(es: E[]) {
  const wd = WEEKDAYS.map((name) => ({ name, count: 0 }));
  const tod = BUCKETS.map((name) => ({ name, count: 0 }));
  for (const e of es) { wd[(e.at.getDay() + 6) % 7].count++; tod[Math.floor(e.at.getHours() / 6)].count++; }
  return { weekday: wd, timeOfDay: tod };
}

/** Daily series plus the number of med/supplement doses taken that day, for the overlay chart. */
export function withMeds(series: ReturnType<typeof dailySeries>, ms: M[]) {
  const n = new Map<string, number>();
  for (const m of ms) n.set(dayKey(m.at), (n.get(dayKey(m.at)) ?? 0) + 1);
  return series.map((r) => ({ ...r, meds: n.get(r.day) ?? 0 }));
}

/** Per medication: share of days with a symptom entry on days it was taken vs days it was not. Correlation, not causation. */
export function correlation(es: E[], ms: M[], from: string, to: string) {
  const symDays = new Set(es.map((e) => dayKey(e.at)));
  const days: string[] = [];
  for (let d = from; d <= to; d = shiftDay(d, 1)) days.push(d);
  const names = [...new Set(ms.map((m) => m.name))].sort();
  return names.map((name) => {
    const taken = new Set(ms.filter((m) => m.name === name).map((m) => dayKey(m.at)));
    const on = days.filter((d) => taken.has(d)), off = days.filter((d) => !taken.has(d));
    const rate = (ds: string[]) => (ds.length ? Math.round((ds.filter((d) => symDays.has(d)).length / ds.length) * 100) : null);
    return { name, daysTaken: on.length, symptomRateTaken: rate(on), daysNotTaken: off.length, symptomRateNotTaken: rate(off) };
  });
}

/** Per body region: how many entries named it, average severity, and the share of all region mentions. Sorted by count. */
export function regionStats(es: E[]) {
  const by = new Map<string, E[]>();
  for (const e of es) for (const r of e.regions) by.set(r, [...(by.get(r) ?? []), e]);
  return [...by].map(([region, xs]) => ({ region, count: xs.length, avgSeverity: avg(xs.map((e) => e.severity)) }))
    .sort((a, b) => b.count - a.count || a.region.localeCompare(b.region));
}

/** Per region: entries in each time-of-day bucket (BUCKETS order). */
export function regionTimeOfDay(es: E[]) {
  const by = new Map<string, number[]>();
  for (const e of es) for (const r of e.regions) { const row = by.get(r) ?? [0, 0, 0, 0]; row[Math.floor(e.at.getHours() / 6)]++; by.set(r, row); }
  return [...by].map(([region, buckets]) => ({ region, buckets })).sort((a, b) => sum(b.buckets) - sum(a.buckets) || a.region.localeCompare(b.region));
}
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Per region and medication: region entries on days the medication was taken, next to all that region's entries. Overlap only. */
export function regionMeds(es: E[], ms: M[]) {
  const takenOn = new Map<string, Set<string>>();
  for (const m of ms) takenOn.set(m.name, (takenOn.get(m.name) ?? new Set()).add(dayKey(m.at)));
  const regions = regionStats(es);
  return regions.flatMap(({ region, count }) => [...takenOn].sort(([a], [b]) => a.localeCompare(b)).map(([name, days]) => ({
    region, medication: name, total: count, sameDay: es.filter((e) => e.regions.includes(region) && days.has(dayKey(e.at))).length,
  })).filter((r) => r.sameDay > 0));
}
