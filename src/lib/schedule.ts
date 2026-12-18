// Reminder times are Europe/Berlin wall-clock, converted to UTC instants per day so DST shifts are honoured.
export const ZONE = "Europe/Berlin";
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const fmt = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
function parts(t: number) {
  const p = Object.fromEntries(fmt.formatToParts(t).map((x) => [x.type, +x.value]));
  return { y: p.year, m: p.month, d: p.day, wall: Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) };
}
const offset = (t: number) => parts(t).wall - Math.floor(t / 1000) * 1000; // ms Berlin is ahead of UTC at instant t

/** UTC instant of Berlin wall-clock y-m-d h:mi. A time skipped by spring-forward lands one hour later; a repeated one resolves to its second occurrence. */
function berlinToUtc(y: number, m: number, d: number, h: number, mi: number) {
  const guess = Date.UTC(y, m - 1, d, h, mi);
  let t = guess - offset(guess);
  const o = offset(t);
  if (guess - o !== t) t = guess - o;
  return t;
}

/** First fire instant strictly after `after` for a Berlin "HH:MM". */
export function nextFire(timeOfDay: string, after: Date): Date {
  const [h, mi] = timeOfDay.split(":").map(Number);
  const { y, m, d } = parts(+after);
  for (let i = 0; i < 3; i++) { // day+1 always suffices; the extra pass guards a DST oddity
    const t = berlinToUtc(y, m, d + i, h, mi); // Date.UTC normalises d overflow, and berlinToUtc re-reads the zone from the UTC instant
    if (t > +after) return new Date(t);
  }
  throw new Error("unreachable");
}
