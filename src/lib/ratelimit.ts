// shortcut: in-memory, per process; fine for the single-container deploy, move to Postgres/Redis if scaled out.
const hits = new Map<string, number[]>();

/** Returns seconds to wait, or 0 if allowed. Counts every call. */
export function rateLimit(key: string, max: number, windowMs: number, now = Date.now()): number {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) { hits.set(key, recent); return Math.ceil((recent[0] + windowMs - now) / 1000); }
  recent.push(now); hits.set(key, recent);
  if (hits.size > 10_000) for (const [k, v] of hits) if (now - v[v.length - 1] >= windowMs) hits.delete(k);
  return 0;
}
export const resetRateLimits = () => hits.clear();
