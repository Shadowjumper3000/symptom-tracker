import type { E, M } from "./insights";

/** CSV cell: quote always; neutralise spreadsheet formulas (=, +, -, @, tab, CR) at the start. */
export function cell(v: unknown): string {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}
const row = (xs: unknown[]) => xs.map(cell).join(",");

export const entriesCsv = (es: E[]) =>
  [row(["time", "symptom", "severity", "pain", "persistence", "regions", "note"]), ...es.map((e) => row([e.at, e.symptom, e.severity, e.pain, e.persistence, e.regions.join(";"), e.note]))].join("\r\n") + "\r\n";
export const medsCsv = (ms: M[]) =>
  [row(["time", "name", "kind", "dose", "unit", "note"]), ...ms.map((m) => row([m.at, m.name, m.kind, m.dose, m.unit, m.note]))].join("\r\n") + "\r\n";
export const factorsCsv = (fs: { at: Date; name: string; group: string }[]) =>
  [row(["time", "factor", "group"]), ...fs.map((f) => row([f.at, f.name, f.group]))].join("\r\n") + "\r\n";
export const moodCsv = (ms: { at: Date; mood: number; note: string | null }[]) =>
  [row(["time", "mood", "note"]), ...ms.map((m) => row([m.at, m.mood, m.note]))].join("\r\n") + "\r\n";
