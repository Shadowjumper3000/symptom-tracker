import { intakeBetween } from "@/lib/data";
import { intakeCsv } from "@/lib/export";
import { download, exportCtx } from "@/lib/exportauth";
import { parseRange } from "@/lib/insights";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const c = await exportCtx();
  if ("res" in c) return c.res;
  const r = parseRange(Object.fromEntries(new URL(req.url).searchParams));
  return download(intakeCsv(await intakeBetween(c.db, c.uid, r.start, r.end)), "text/csv", `nutrition_${r.from}_${r.to}.csv`);
}
