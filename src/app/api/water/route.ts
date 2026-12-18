import { getDb } from "@/db";
import { addWater, intakeBetween } from "@/lib/data";
import { clientIp } from "@/lib/clientip";
import { dayKey } from "@/lib/day";
import { rateLimit } from "@/lib/ratelimit";
import { waterTokenOk, waterUser } from "@/lib/waterauth";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200, headers: HeadersInit = {}) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store", ...headers } });

/** null when allowed; otherwise the error response. The token is never logged or echoed. */
async function gate(req: Request) {
  if (!process.env.WATER_API_TOKEN) return json({ error: "Not found" }, 404); // disabled
  const wait = rateLimit(`water:${await clientIp()}`, 60, 60_000); // counts failed attempts too
  if (wait) return json({ error: "Too many requests" }, 429, { "Retry-After": String(wait) });
  if (!waterTokenOk(req.headers.get("authorization"))) return json({ error: "Unauthorized" }, 401, { "WWW-Authenticate": "Bearer" });
  return null;
}
const target = async () => { const db = await getDb(); return { db, uid: await waterUser(db) }; };
const NO_USER = () => json({ error: "No unique target user; set WATER_API_EMAIL" }, 503);

export async function POST(req: Request) {
  const denied = await gate(req);
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ error: "Expected a JSON object" }, 400);
  const { db, uid } = await target();
  if (!uid) return NO_USER();
  const r = await addWater(db, uid, body);
  if (!r.ok) return json({ error: r.error }, 400);
  return json(r.value, r.value.duplicate ? 200 : 201);
}

/** GET ?from=YYYY-MM-DD&to=YYYY-MM-DD (inclusive, server-local days; default today). */
export async function GET(req: Request) {
  const denied = await gate(req);
  if (denied) return denied;
  const q = new URL(req.url).searchParams;
  const day = (s: string | null, d: Date) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(+new Date(s + "T00:00")) ? s : dayKey(d));
  const from = day(q.get("from"), new Date()), to = day(q.get("to"), new Date(from + "T00:00"));
  const [fy, fm, fd] = from.split("-").map(Number), [ty, tm, td] = to.split("-").map(Number);
  const start = new Date(fy, fm - 1, fd), end = new Date(ty, tm - 1, td + 1);
  if (end <= start || +end - +start > 366 * 864e5) return json({ error: "Invalid range (max 366 days)" }, 400);
  const { db, uid } = await target();
  if (!uid) return NO_USER();
  const rows = (await intakeBetween(db, uid, start, end)).filter((r) => r.kind === "water");
  const totals: Record<string, number> = {};
  for (const r of rows) { const k = dayKey(r.at); totals[k] = (totals[k] ?? 0) + (r.amountMl ?? 0); }
  return json({ from, to, totals, entries: rows.map((r) => ({ id: r.id, at: r.at, amountMl: r.amountMl, source: r.name })) });
}
