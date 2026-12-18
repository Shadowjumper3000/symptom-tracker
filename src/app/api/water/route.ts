import { getDb } from "@/db";
import { addWater, intakeBetween } from "@/lib/data";
import { clientIp } from "@/lib/clientip";
import { dayKey } from "@/lib/day";
import { rateLimit } from "@/lib/ratelimit";
import { userForKey } from "@/lib/waterauth";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200, headers: HeadersInit = {}) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store", ...headers } });

/** Returns the user id, or the error response. The key is never logged or echoed. */
async function gate(req: Request) {
  const wait = rateLimit(`water:${await clientIp()}`, 60, 60_000); // counts failed attempts too
  if (wait) return { denied: json({ error: "Too many requests" }, 429, { "Retry-After": String(wait) }), uid: null };
  const db = await getDb();
  const uid = await userForKey(db, req.headers.get("authorization"));
  if (!uid) return { denied: json({ error: "Unauthorized" }, 401, { "WWW-Authenticate": "Bearer" }), uid: null };
  return { db, uid };
}

export async function POST(req: Request) {
  const g = await gate(req);
  if (!g.uid) return g.denied;
  const { db, uid } = g;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ error: "Expected a JSON object" }, 400);
  const r = await addWater(db, uid, body);
  if (!r.ok) return json({ error: r.error }, 400);
  return json(r.value, r.value.duplicate ? 200 : 201);
}

/** GET ?from=YYYY-MM-DD&to=YYYY-MM-DD (inclusive, server-local days; default today). */
export async function GET(req: Request) {
  const g = await gate(req);
  if (!g.uid) return g.denied;
  const { db, uid } = g;
  const q = new URL(req.url).searchParams;
  const day = (s: string | null, d: Date) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(+new Date(s + "T00:00")) ? s : dayKey(d));
  const from = day(q.get("from"), new Date()), to = day(q.get("to"), new Date(from + "T00:00"));
  const [fy, fm, fd] = from.split("-").map(Number), [ty, tm, td] = to.split("-").map(Number);
  const start = new Date(fy, fm - 1, fd), end = new Date(ty, tm - 1, td + 1);
  if (end <= start || +end - +start > 366 * 864e5) return json({ error: "Invalid range (max 366 days)" }, 400);
  const rows = (await intakeBetween(db, uid, start, end)).filter((r) => r.kind === "water");
  const totals: Record<string, number> = {};
  for (const r of rows) { const k = dayKey(r.at); totals[k] = (totals[k] ?? 0) + (r.amountMl ?? 0); }
  return json({ from, to, totals, entries: rows.map((r) => ({ id: r.id, at: r.at, amountMl: r.amountMl, source: r.name })) });
}
