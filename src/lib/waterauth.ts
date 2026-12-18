import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { apiKeys, type Db } from "@/db";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Creates a key. The raw key is returned once; only its hash is stored. */
export async function createApiKey(db: Db, userId: string, name: string) {
  const key = randomBytes(32).toString("hex");
  await db.insert(apiKeys).values({ userId, name, keyHash: sha(key) });
  return key;
}
export const listApiKeys = (db: Db, userId: string) =>
  db.select({ id: apiKeys.id, name: apiKeys.name, createdAt: apiKeys.createdAt, lastUsedAt: apiKeys.lastUsedAt, revokedAt: apiKeys.revokedAt })
    .from(apiKeys).where(eq(apiKeys.userId, userId)).orderBy(desc(apiKeys.createdAt));
export async function revokeApiKey(db: Db, userId: string, id: string) {
  await db.update(apiKeys).set({ revokedAt: new Date() }).where(and(eq(apiKeys.id, id), eq(apiKeys.userId, userId), isNull(apiKeys.revokedAt)));
}
/** User id for a valid, unrevoked `Bearer <key>` header, else null. Stamps last_used_at. */
export async function userForKey(db: Db, header: string | null) {
  const given = header?.match(/^Bearer (.+)$/)?.[1];
  if (!given) return null;
  const hash = sha(given);
  const [row] = await db.select({ id: apiKeys.id, userId: apiKeys.userId, keyHash: apiKeys.keyHash }).from(apiKeys).where(and(eq(apiKeys.keyHash, hash), isNull(apiKeys.revokedAt)));
  if (!row || !same(row.keyHash, hash)) return null;
  await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, row.id));
  return row.userId;
}
