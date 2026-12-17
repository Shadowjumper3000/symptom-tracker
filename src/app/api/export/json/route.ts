import { exportAll } from "@/lib/data";
import { download, exportCtx } from "@/lib/exportauth";

export const dynamic = "force-dynamic";
export async function GET() {
  const c = await exportCtx();
  if ("res" in c) return c.res;
  return download(JSON.stringify(await exportAll(c.db, c.uid), null, 2), "application/json", "symptom-tracker-export.json");
}
