import { describe, expect, it } from "vitest";
import { cell, entriesCsv } from "@/lib/export";
import { adherence, correlation, dailySeries, factorEffects, valueSeries, medCalendar, sparkCards, frequency, parseRange, regionMeds, regionStats, regionTimeOfDay, summary, withMeds, type E, type M } from "@/lib/insights";

const e = (at: string, symptom: string, severity: number, pain = 0): E => ({ id: at, at: new Date(at), symptom, severity, pain, persistence: "hours", regions: [], note: null });
const m = (at: string, name: string): M => ({ id: at + name, at: new Date(at), name, dose: "1", unit: "mg", kind: "medication", note: null });
const es = [e("2026-12-01T08:00", "Headache", 4, 2), e("2026-12-01T20:00", "Headache", 8, 6), e("2026-12-03T09:00", "Nausea", 3)];

describe("insights", () => {
  it("summarises count, average and max per symptom", () => {
    expect(summary(es)[0]).toEqual({ symptom: "Headache", count: 2, avgSeverity: 6, maxSeverity: 8, avgPain: 4, maxPain: 6 });
  });
  it("builds a daily series with gaps as null and med counts", () => {
    const s = withMeds(dailySeries(es, "2026-12-01", "2026-12-03"), [m("2026-12-02T08:00", "A")]);
    expect(s.map((r) => r.severity)).toEqual([6, null, 3]);
    expect(s.map((r) => r.meds)).toEqual([0, 1, 0]);
    expect(dailySeries(es, "2026-12-01", "2026-12-03", "Nausea").map((r) => r.severity)).toEqual([null, null, 3]);
  });
  it("counts by weekday (Mon first) and time of day", () => {
    const f = frequency(es); // 2026-12-01 is a Tuesday, 12-03 a Thursday
    expect(f.weekday.map((x) => x.count)).toEqual([0, 2, 0, 1, 0, 0, 0]);
    expect(f.timeOfDay.map((x) => x.count)).toEqual([0, 2, 0, 1]);
  });
  it("compares symptom-day rates with and without a medication", () => {
    const c = correlation(es, [m("2026-12-01T09:00", "A"), m("2026-12-03T09:00", "A")], "2026-12-01", "2026-12-04");
    expect(c).toEqual([{ name: "A", daysTaken: 2, symptomRateTaken: 100, daysNotTaken: 2, symptomRateNotTaken: 0 }]);
  });
  it("clamps ranges", () => {
    expect(parseRange({ from: "2020-01-01", to: "2026-12-31" }).from).toBe("2025-12-31");
    expect(parseRange({ from: "2026-12-10", to: "2026-12-01" }).from).toBe("2026-12-01");
    expect(parseRange({ from: "junk", to: "junk2" }).from).toBeTruthy();
  });
});

describe("csv", () => {
  it("neutralises formulas and escapes quotes", () => {
    expect(cell("=1+1")).toBe(`"'=1+1"`);
    expect(cell("-2")).toBe(`"'-2"`);
    expect(cell('a"b')).toBe('"a""b"');
    expect(cell(null)).toBe('""');
    expect(entriesCsv([{ ...es[0], note: "@evil" }])).toContain(`"'@evil"`);
  });

  it("aggregates body regions: count, average severity, time of day, same-day medications", () => {
    const r = (at: string, severity: number, regions: string[]): E => ({ ...e(at, "Headache", severity), regions });
    const xs = [r("2026-12-01T08:00", 4, ["head", "neck"]), r("2026-12-01T20:00", 8, ["head"]), r("2026-12-03T09:00", 6, ["knee_l"]), e("2026-12-04T10:00", "Nausea", 5)];
    expect(regionStats(xs)).toEqual([
      { region: "head", count: 2, avgSeverity: 6 }, { region: "knee_l", count: 1, avgSeverity: 6 }, { region: "neck", count: 1, avgSeverity: 4 },
    ]);
    expect(regionTimeOfDay(xs)[0]).toEqual({ region: "head", buckets: [0, 1, 0, 1] });
    const meds = regionMeds(xs, [m("2026-12-01T07:00", "Ibuprofen"), m("2026-12-02T07:00", "Ibuprofen")]);
    expect(meds).toEqual([{ region: "head", medication: "Ibuprofen", total: 2, sameDay: 2 }, { region: "neck", medication: "Ibuprofen", total: 1, sameDay: 1 }]);
    expect(regionStats([])).toEqual([]);
  });
});

describe("phase C: spark cards and adherence", () => {
  const m = (at: string, name: string): M => ({ id: at + name, at: new Date(at), name, dose: "1", unit: "mg", kind: "medication", note: null });
  it("scores, trends and ignores empty days", () => {
    const es = [e("2026-12-01T10:00:00", "Ache", 8), e("2026-12-09T10:00:00", "Ache", 4), e("2026-12-10T10:00:00", "Flat", 5), e("2026-12-02T10:00:00", "Flat", 5)];
    const [a, f] = sparkCards(es, "2026-12-01", "2026-12-10");
    expect(a).toMatchObject({ symptom: "Ache", score: 6, trend: -50, count: 2 });
    expect(a.points.map((p) => p.day)).toEqual(["2026-12-01", "2026-12-09"]);
    expect(f.trend).toBe(0);
  });
  it("builds a Monday-first month grid and day-based adherence", () => {
    const cells = medCalendar("2026-12", [m("2026-12-03T08:00:00", "A"), m("2026-12-03T20:00:00", "A")]);
    expect(cells.length % 7).toBe(0);
    expect(cells.filter(Boolean)).toHaveLength(31);
    expect(cells.indexOf(cells.find((c) => c?.day === "2026-12-01")!)).toBe(1); // 1 Dec 2026 is a Tuesday
    expect(cells.find((c) => c?.day === "2026-12-03")?.doses).toBe(2);
    expect(adherence([m("2026-12-03T08:00:00", "A"), m("2026-12-03T20:00:00", "A"), m("2026-12-04T08:00:00", "A")], "2026-12-01", "2026-12-04")).toEqual([{ name: "A", taken: 2, total: 4, pct: 50 }]);
  });
});

describe("phase F: factor effects and value series", () => {
  it("compares symptom days with and without a factor", () => {
    const xs = [e("2026-12-01T10:00:00", "A", 8), e("2026-12-02T10:00:00", "A", 4), e("2026-12-03T10:00:00", "A", 4)];
    const f = factorEffects(xs, [{ at: new Date("2026-12-01T08:00:00"), name: "Caffeine" }, { at: new Date("2026-12-09T08:00:00"), name: "Rain" }]);
    expect(f).toEqual([{ name: "Caffeine", daysWith: 1, daysWithout: 2, avgWith: 8, avgWithout: 4, effect: 100 }]);
    expect(factorEffects(xs, [])).toEqual([]);
    expect(factorEffects([xs[0]], [{ at: xs[0].at, name: "X" }])[0]).toMatchObject({ avgWithout: null, effect: null });
  });
  it("averages values per day and skips empty days", () => {
    const s = valueSeries([{ at: new Date("2026-12-01T08:00:00"), v: 2 }, { at: new Date("2026-12-01T20:00:00"), v: 4 }, { at: new Date("2026-12-03T08:00:00"), v: 5 }], "2026-12-01", "2026-12-03");
    expect(s).toEqual({ total: 3, points: [{ i: 0, day: "2026-12-01", v: 3 }, { i: 2, day: "2026-12-03", v: 5 }] });
  });
});
