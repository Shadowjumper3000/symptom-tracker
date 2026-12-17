// Days are server-local time (set TZ in the container). shortcut: one timezone for all users, add a per-user zone if needed.
export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const today = () => dayKey(new Date());
export function parseDay(s: unknown): string { return typeof s === "string" && DAY_RE.test(s) && !isNaN(+new Date(s + "T00:00")) ? s : today(); }
export function dayRange(day: string): [Date, Date] {
  const [y, m, d] = day.split("-").map(Number);
  return [new Date(y, m - 1, d), new Date(y, m - 1, d + 1)];
}
export function shiftDay(day: string, n: number) { const [y, m, d] = day.split("-").map(Number); return dayKey(new Date(y, m - 1, d + n)); }
/** Value for <input type="datetime-local"> in server-local time. */
export function localInput(d: Date) { return `${dayKey(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; }
export const timeOf = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
