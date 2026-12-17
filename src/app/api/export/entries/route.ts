import { entriesBetween } from "@/lib/data";
import { entriesCsv } from "@/lib/export";
import { download, exportCtx } from "@/lib/exportauth";
import { parseRange } from "@/lib/insights";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const c = await exportCtx();
  if ("res" in c) return c.res;
  const q = Object.fromEntries(new URL(req.url).searchParams);
  const r = parseRange(q);
  return download(entriesCsv(await entriesBetween(c.db, c.uid, r.start, r.end)), "text/csv", `symptoms_${r.from}_${r.to}.csv`);
}
