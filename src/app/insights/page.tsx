import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { entriesBetween, medLogsBetween } from "@/lib/data";
import { correlation, dailySeries, frequency, parseRange, summary, withMeds } from "@/lib/insights";
import { currentUser } from "@/lib/session";
import { CountChart, MedOverlayChart, SeverityChart } from "../Charts";
import { Nav } from "../Nav";
import { RangeForm } from "../RangeForm";

export default async function Insights({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; symptom?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const q = await searchParams;
  const r = parseRange(q);
  const db = await getDb();
  const [all, ms] = await Promise.all([entriesBetween(db, user.id, r.start, r.end), medLogsBetween(db, user.id, r.start, r.end)]);
  const names = [...new Set(all.map((e) => e.symptom))].sort();
  const symptom = q.symptom && names.includes(q.symptom) ? q.symptom : undefined;
  const es = symptom ? all.filter((e) => e.symptom === symptom) : all;
  const series = dailySeries(es, r.from, r.to);
  const rangeQ = `from=${r.from}&to=${r.to}`;
  return (
    <>
      <Nav email={user.email} />
      <h1>Insights</h1>
      <RangeForm from={r.from} to={r.to} symptom={symptom} symptoms={names} action="/insights" />
      <p className="row">
        <a href={`/api/export/entries?${rangeQ}`}>Symptoms CSV</a>
        <a href={`/api/export/meds?${rangeQ}`}>Medications CSV</a>
        <a href={`/report?${rangeQ}`}>Printable report</a>
        <a href="/account">Account and full export</a>
      </p>
      {all.length === 0 ? <p className="hint">No entries in this range.</p> : (
        <>
          <h2>Severity and pain over time</h2>
          <SeverityChart data={series} />
          <h2>When it happens</h2>
          <CountChart data={frequency(es).weekday} label="Entries by weekday" />
          <CountChart data={frequency(es).timeOfDay} label="Entries by time of day" />
          <h2>Medications overlaid</h2>
          <MedOverlayChart data={withMeds(series, ms)} />
          <h2>Summary</h2>
          <div className="scroll"><table>
            <thead><tr><th>Symptom</th><th>Count</th><th>Avg severity</th><th>Max severity</th><th>Avg pain</th><th>Max pain</th></tr></thead>
            <tbody>{summary(es).map((s) => <tr key={s.symptom}><td>{s.symptom}</td><td>{s.count}</td><td>{s.avgSeverity}</td><td>{s.maxSeverity}</td><td>{s.avgPain}</td><td>{s.maxPain}</td></tr>)}</tbody>
          </table></div>
          <h2>Symptom days and medication days</h2>
          <p className="hint">Share of days with a symptom entry, on days a medication was taken versus not. This shows overlap, not cause.</p>
          <div className="scroll"><table>
            <thead><tr><th>Medication</th><th>Days taken</th><th>Symptom days when taken</th><th>Days not taken</th><th>Symptom days when not</th></tr></thead>
            <tbody>{correlation(es, ms, r.from, r.to).map((c) => <tr key={c.name}><td>{c.name}</td><td>{c.daysTaken}</td><td>{c.symptomRateTaken ?? "-"}%</td><td>{c.daysNotTaken}</td><td>{c.symptomRateNotTaken ?? "-"}%</td></tr>)}</tbody>
          </table></div>
        </>
      )}
    </>
  );
}
