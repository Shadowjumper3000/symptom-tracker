import { timingSafeEqual, createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { users, type Db } from "@/db";

const sha = (s: string) => createHash("sha256").update(s).digest();
/** Constant-time bearer check. Always false when WATER_API_TOKEN is unset, so the API is off by default. */
export function waterTokenOk(header: string | null, token = process.env.WATER_API_TOKEN) {
  if (!token) return false;
  const given = header?.match(/^Bearer (.+)$/)?.[1] ?? "";
  return timingSafeEqual(sha(given), sha(token)); // hash first so lengths match
}
/** The account that receives remote intake: WATER_API_EMAIL, or the only user. Null if ambiguous. */
export async function waterUser(db: Db, email = process.env.WATER_API_EMAIL) {
  const rows = email ? await db.select({ id: users.id }).from(users).where(eq(users.email, email.trim().toLowerCase())) : await db.select({ id: users.id }).from(users).limit(2);
  return rows.length === 1 ? rows[0].id : null;
}
