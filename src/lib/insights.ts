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

/** Per symptom: daily average severity points, overall score and trend (second half of the range vs first half; null with too little data). */
export function sparkCards(es: E[], from: string, to: string) {
  const days: string[] = [];
  for (let d = from; d <= to; d = shiftDay(d, 1)) days.push(d);
  const mid = days[Math.floor(days.length / 2)];
  return [...new Set(es.map((e) => e.symptom))].sort().map((symptom) => {
    const xs = es.filter((e) => e.symptom === symptom);
    const points = dailySeries(xs, from, to).flatMap((r, i) => (r.severity === null ? [] : [{ i, day: r.day, severity: r.severity }]));
    const a = points.filter((p) => p.day < mid), b = points.filter((p) => p.day >= mid);
    const pct = a.length && b.length ? Math.round(((avg(b.map((p) => p.severity)) - avg(a.map((p) => p.severity))) / avg(a.map((p) => p.severity))) * 100) : null;
    return { symptom, points, total: days.length, score: avg(xs.map((e) => e.severity)), count: xs.length, trend: pct === null ? null : Math.abs(pct) < 5 ? 0 : pct };
  }).sort((x, y) => y.count - x.count);
}

/** Month grid (Monday first) of doses per day, for the adherence calendar. `month` is YYYY-MM. Cells are null outside the month. */
export function medCalendar(month: string, ms: M[]) {
  const [y, m] = month.split("-").map(Number);
  const n = new Map<string, number>();
  for (const l of ms) n.set(dayKey(l.at), (n.get(dayKey(l.at)) ?? 0) + 1);
  const cells: ({ day: string; doses: number } | null)[] = Array((new Date(y, m - 1, 1).getDay() + 6) % 7).fill(null);
  for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) { const day = dayKey(new Date(y, m - 1, d)); cells.push({ day, doses: n.get(day) ?? 0 }); }
  while (cells.length % 7) cells.push(null);
  return cells;
}

/** Per medication: days with at least one dose in the range. No schedule is stored, so "adherence" is the share of days taken. */
export function adherence(ms: M[], from: string, to: string) {
  let total = 0;
  for (let d = from; d <= to; d = shiftDay(d, 1)) total++;
  return [...new Set(ms.map((l) => l.name))].sort().map((name) => {
    const taken = new Set(ms.filter((l) => l.name === name).map((l) => dayKey(l.at))).size;
    return { name, taken, total, pct: Math.round((taken / total) * 100) };
  });
}

export type F = { at: Date; name: string };
const pctChange = (a: number, b: number) => (a ? Math.round(((b - a) / a) * 100) : null);

/** Per factor: average of daily average severity on symptom days with versus without the factor logged that day. Overlap, not cause; needs a day in both groups. */
export function factorEffects(es: E[], fs: F[]) {
  const daily = new Map<string, number[]>();
  for (const e of es) daily.set(dayKey(e.at), [...(daily.get(dayKey(e.at)) ?? []), e.severity]);
  const days = [...daily].map(([d, v]) => [d, avg(v)] as const);
  return [...new Set(fs.map((f) => f.name))].sort().flatMap((name) => {
    const on = new Set(fs.filter((f) => f.name === name).map((f) => dayKey(f.at)));
    const w = days.filter(([d]) => on.has(d)).map(([, v]) => v), wo = days.filter(([d]) => !on.has(d)).map(([, v]) => v);
    if (!w.length) return [];
    const avgWith = avg(w), avgWithout = wo.length ? avg(wo) : null;
    return [{ name, daysWith: w.length, daysWithout: wo.length, avgWith, avgWithout, effect: avgWithout === null ? null : pctChange(avgWithout, avgWith) }];
  }).sort((x, y) => Math.abs(y.effect ?? 0) - Math.abs(x.effect ?? 0) || x.name.localeCompare(y.name));
}

/** Daily average of a numeric log, as sparkline points (index within the range, day, value). Empty days are skipped. */
export function valueSeries(xs: { at: Date; v: number }[], from: string, to: string) {
  const by = new Map<string, number[]>();
  for (const x of xs) by.set(dayKey(x.at), [...(by.get(dayKey(x.at)) ?? []), x.v]);
  const points: { i: number; day: string; v: number }[] = [];
  let i = 0;
  for (let d = from; d <= to; d = shiftDay(d, 1), i++) if (by.has(d)) points.push({ i, day: d, v: avg(by.get(d)!) });
  return { points, total: i };
}
