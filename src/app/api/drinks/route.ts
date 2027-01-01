import { getDb } from "@/db";
import { addDrink, deleteDrink, drinkCounts, intakeBetween } from "@/lib/data";
import { clientIp } from "@/lib/clientip";
import { dayRange, today } from "@/lib/day";
import { rateLimit } from "@/lib/ratelimit";
import { userForKey } from "@/lib/waterauth";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200, headers: HeadersInit = {}) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store", ...headers } });

/** Returns the user id, or the error response. The key is never logged or echoed. */
async function gate(req: Request) {
  const wait = rateLimit(`drinks:${await clientIp()}`, 60, 60_000); // counts failed attempts too
  if (wait) return { denied: json({ error: "Too many requests" }, 429, { "Retry-After": String(wait) }), uid: null };
  const db = await getDb();
  const uid = await userForKey(db, req.headers.get("authorization"));
  if (!uid) return { denied: json({ error: "Unauthorized" }, 401, { "WWW-Authenticate": "Bearer" }), uid: null };
  return { db, uid };
}

export async function POST(req: Request) {
  const g = await gate(req);
  if (!g.uid) return g.denied;
  const r = await addDrink(g.db, g.uid, await req.json().catch(() => null));
  if (!r.ok) return json({ error: r.error }, 400);
  return json(r.value, r.value.duplicate ? 200 : 201);
}

/** ?clientId=...: undo one drink. Removing one that is already gone also succeeds, so retries are safe. */
export async function DELETE(req: Request) {
  const g = await gate(req);
  if (!g.uid) return g.denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId) return json({ error: "clientId is required" }, 400);
  await deleteDrink(g.db, g.uid, clientId);
  return json({ ok: true });
}

/** Today's drinks and this calendar year's count per name (server-local), water excluded. */
export async function GET(req: Request) {
  const g = await gate(req);
  if (!g.uid) return g.denied;
  const day = today();
  const year = +day.slice(0, 4);
  const yearCounts = await drinkCounts(g.db, g.uid, new Date(year, 0, 1), new Date(year + 1, 0, 1));
  const rows = (await intakeBetween(g.db, g.uid, ...dayRange(day))).filter((r) => r.kind === "drink");
  return json({ date: day, yearCounts, caffeineMg: rows.reduce((n, r) => n + (r.caffeineMg ?? 0), 0), drinks: rows.map((r) => ({ at: r.at, name: r.name, amountMl: r.amountMl, caffeineMg: r.caffeineMg })) });
}
