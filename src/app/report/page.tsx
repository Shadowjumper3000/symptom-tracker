import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { entriesBetween, medLogsBetween } from "@/lib/data";
import { correlation, parseRange, summary } from "@/lib/insights";
import { currentUser } from "@/lib/session";
import { PrintButton } from "./PrintButton";

// Printable one-page report: browser "Print" then "Save as PDF" (no PDF library, no extra dependency).
export default async function Report({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const r = parseRange(await searchParams);
  const db = await getDb();
  const [es, ms] = await Promise.all([entriesBetween(db, user.id, r.start, r.end), medLogsBetween(db, user.id, r.start, r.end)]);
  const meds = [...new Map(ms.map((m) => [m.name, m])).values()];
  return (
    <div className="report">
      <div className="noprint row"><a href={`/insights?from=${r.from}&to=${r.to}`}>Back</a><PrintButton /></div>
      <h1>Symptom report</h1>
      <p>{r.from} to {r.to} &middot; {es.length} entries, {ms.length} medication doses</p>
      <h2>Symptoms</h2>
      <table>
        <thead><tr><th>Symptom</th><th>Count</th><th>Avg sev.</th><th>Max sev.</th><th>Avg pain</th><th>Max pain</th></tr></thead>
        <tbody>{summary(es).map((s) => <tr key={s.symptom}><td>{s.symptom}</td><td>{s.count}</td><td>{s.avgSeverity}</td><td>{s.maxSeverity}</td><td>{s.avgPain}</td><td>{s.maxPain}</td></tr>)}</tbody>
      </table>
      <h2>Medications and supplements</h2>
      <table>
        <thead><tr><th>Name</th><th>Type</th><th>Doses</th><th>Symptom days when taken</th><th>when not</th></tr></thead>
        <tbody>{correlation(es, ms, r.from, r.to).map((c) => <tr key={c.name}><td>{c.name}</td><td>{meds.find((m) => m.name === c.name)?.kind}</td><td>{ms.filter((m) => m.name === c.name).length}</td><td>{c.symptomRateTaken ?? "-"}%</td><td>{c.symptomRateNotTaken ?? "-"}%</td></tr>)}</tbody>
      </table>
      <p className="hint">Symptom days = share of days with at least one entry. Overlap only, not proof of cause. Self-reported data.</p>
    </div>
  );
}
