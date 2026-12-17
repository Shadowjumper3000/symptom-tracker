import { medLogsBetween } from "@/lib/data";
import { medsCsv } from "@/lib/export";
import { download, exportCtx } from "@/lib/exportauth";
import { parseRange } from "@/lib/insights";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const c = await exportCtx();
  if ("res" in c) return c.res;
  const r = parseRange(Object.fromEntries(new URL(req.url).searchParams));
  return download(medsCsv(await medLogsBetween(c.db, c.uid, r.start, r.end)), "text/csv", `medications_${r.from}_${r.to}.csv`);
}
