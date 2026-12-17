import { headers } from "next/headers";
/** Trust X-Forwarded-For only when told we are behind our own proxy (TRUST_PROXY=true). */
export async function clientIp() {
  const h = await headers();
  if (process.env.TRUST_PROXY === "true") return h.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  return "direct";
}
