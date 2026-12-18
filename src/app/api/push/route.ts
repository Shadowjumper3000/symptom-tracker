import { z } from "zod";
import { getDb } from "@/db";
import { pushConfigured, removeSubscription, saveSubscription } from "@/lib/reminders";
import { rateLimit } from "@/lib/ratelimit";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => Response.json(body, { status });

// Session-authenticated; the cookie is SameSite=Lax so cross-site POST/DELETE carry no session.
async function gate(req: Request) {
  if (!pushConfigured()) return { res: json({ error: "Not found" }, 404) };
  const user = await currentUser();
  if (!user) return { res: json({ error: "Unauthorized" }, 401) };
  if (rateLimit(`push:${user.id}`, 30, 60_000)) return { res: json({ error: "Too many requests" }, 429) };
  if (!req.headers.get("content-type")?.includes("application/json")) return { res: json({ error: "Expected JSON" }, 415) };
  return { user };
}

export async function POST(req: Request) {
  const g = await gate(req);
  if (!g.user) return g.res;
  const r = await saveSubscription(await getDb(), g.user.id, await req.json().catch(() => null));
  return r.ok ? json({ ok: true }, 201) : json({ error: r.error }, 400);
}

export async function DELETE(req: Request) {
  const g = await gate(req);
  if (!g.user) return g.res;
  const p = z.object({ endpoint: z.string().max(2000) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Expected {endpoint}" }, 400);
  await removeSubscription(await getDb(), g.user.id, p.data.endpoint);
  return json({ ok: true });
}
