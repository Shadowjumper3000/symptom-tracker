import { describe, expect, it } from "vitest";
import { cell, entriesCsv } from "@/lib/export";
import { correlation, dailySeries, frequency, parseRange, summary, withMeds, type E, type M } from "@/lib/insights";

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
});
