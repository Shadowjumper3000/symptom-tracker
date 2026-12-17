import { getDb } from "@/db";
import { currentUser } from "./session";
import { rateLimit } from "./ratelimit";

/** Session check for export routes; 401 without a session, 429 when hammered. */
export async function exportCtx() {
  const user = await currentUser();
  if (!user) return { res: new Response("Unauthorized", { status: 401 }) } as const;
  const wait = rateLimit(`export:${user.id}`, 30, 60_000);
  if (wait) return { res: new Response("Too many requests", { status: 429, headers: { "Retry-After": String(wait) } }) } as const;
  return { db: await getDb(), uid: user.id } as const;
}
export const download = (body: string, type: string, name: string) =>
  new Response(body, { headers: { "Content-Type": `${type}; charset=utf-8`, "Content-Disposition": `attachment; filename="${name}"`, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" } });
