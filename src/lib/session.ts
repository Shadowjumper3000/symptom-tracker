import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb, schema } from "@/db";

const TTL_MS = 14 * 24 * 3600 * 1000;
const prod = process.env.NODE_ENV === "production";
// __Host- needs Secure; plain http://localhost dev uses the unprefixed name.
export const COOKIE = prod ? "__Host-session" : "session";
const sha = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TTL_MS);
  await (await getDb()).insert(schema.sessions).values({ tokenHash: sha(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: prod, sameSite: "lax", path: "/", expires: expiresAt });
}

export async function currentUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const [row] = await db
    .select({ id: schema.users.id, email: schema.users.email })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.tokenHash, sha(token)), gt(schema.sessions.expiresAt, new Date())));
  return row ?? null;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await getDb()).delete(schema.sessions).where(eq(schema.sessions.tokenHash, sha(token)));
  jar.delete(COOKIE);
}
