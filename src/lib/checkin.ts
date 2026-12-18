import { eq } from "drizzle-orm";
import { users, type Db } from "@/db";

/** Saved ids first (unknown and duplicate ids dropped), then any tile not yet saved in default order. */
export function orderTiles<T extends { id: string }>(tiles: T[], saved: string[] | null): T[] {
  const byId = new Map(tiles.map((t) => [t.id, t]));
  const seen = [...new Set(saved ?? [])].filter((id) => byId.has(id));
  return [...seen.map((id) => byId.get(id)!), ...tiles.filter((t) => !seen.includes(t.id))];
}
/** Move id one step; returns the full new id list. */
export function moveId(ids: string[], id: string, dir: "up" | "down"): string[] {
  const i = ids.indexOf(id), j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return ids;
  const out = [...ids]; [out[i], out[j]] = [out[j], out[i]];
  return out;
}
export async function getOrder(db: Db, userId: string): Promise<string[] | null> {
  const [u] = await db.select({ o: users.checkInOrder }).from(users).where(eq(users.id, userId));
  try { const v = JSON.parse(u?.o ?? "null"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : null; } catch { return null; }
}
export const setOrder = (db: Db, userId: string, ids: string[] | null) =>
  db.update(users).set({ checkInOrder: ids && JSON.stringify(ids) }).where(eq(users.id, userId));
