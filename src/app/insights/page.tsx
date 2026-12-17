import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { entriesBetween, medLogsBetween } from "@/lib/data";
import { BUCKETS, correlation, dailySeries, frequency, parseRange, regionMeds, regionStats, regionTimeOfDay, summary, withMeds } from "@/lib/insights";
import { ALL_REGIONS, REGION_IDS, regionLabel } from "@/lib/regions";
import { currentUser } from "@/lib/session";
import { HeatMap } from "../HeatMap";
import { CountChart, MedOverlayChart, SeverityChart } from "../Charts";
import { Nav } from "../Nav";
import { RangeForm } from "../RangeForm";

export default async function Insights({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; symptom?: string; region?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const q = await searchParams;
  const r = parseRange(q);
  const db = await getDb();
  const [all, ms] = await Promise.all([entriesBetween(db, user.id, r.start, r.end), medLogsBetween(db, user.id, r.start, r.end)]);
  const names = [...new Set(all.map((e) => e.symptom))].sort();
  const symptom = q.symptom && names.includes(q.symptom) ? q.symptom : undefined;
  const bySymptom = symptom ? all.filter((e) => e.symptom === symptom) : all;
  const region = q.region && REGION_IDS.includes(q.region) ? q.region : undefined;
  const es = region ? bySymptom.filter((e) => e.regions.includes(region)) : bySymptom;
  const stats = regionStats(bySymptom); // heat map ignores the region filter so every region stays clickable
  const href = (reg: string) => `/insights?from=${r.from}&to=${r.to}${symptom ? `&symptom=${encodeURIComponent(symptom)}` : ""}${reg === region ? "" : `&region=${reg}`}`;
  const series = dailySeries(es, r.from, r.to);
  const rangeQ = `from=${r.from}&to=${r.to}`;
  const rs = regionStats(es), rt = regionTimeOfDay(es), rm = regionMeds(es, ms);
  return (
    <>
      <Nav email={user.email} />
      <h1>Insights</h1>
      <RangeForm from={r.from} to={r.to} symptom={symptom} symptoms={names} region={region} regions={[...new Map(ALL_REGIONS.map((g) => [g.id, { id: g.id, label: g.label }])).values()]} action="/insights" />
      <p className="row" id="export">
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
          <h2>Where it hurts</h2>
          {stats.length === 0 ? <p className="hint">No body regions recorded in this range.</p> : (
            <>
              <HeatMap counts={Object.fromEntries(stats.map((x) => [x.region, x.count]))} hrefFor={href} active={region} />
              {region && <p><a href={href(region)}>Clear filter ({regionLabel(region)})</a></p>}
              <h3>By region</h3>
              {rs.length === 0 ? <p className="hint">No entries for this region.</p> : <div className="scroll"><table>
                <thead><tr><th>Region</th><th>Entries</th><th>Avg severity</th></tr></thead>
                <tbody>{rs.map((x) => <tr key={x.region}><td>{regionLabel(x.region)}</td><td>{x.count}</td><td>{x.avgSeverity}</td></tr>)}</tbody>
              </table></div>}
              <h3>Region and time of day</h3>
              <div className="scroll"><table>
                <thead><tr><th>Region</th>{BUCKETS.map((b) => <th key={b}>{b}</th>)}</tr></thead>
                <tbody>{rt.map((x) => <tr key={x.region}><td>{regionLabel(x.region)}</td>{x.buckets.map((n, i) => <td key={i}>{n}</td>)}</tr>)}</tbody>
              </table></div>
              <h3>Region and medication</h3>
              <p className="hint">Entries for a region on days a medication was taken. Overlap, not cause.</p>
              {rm.length === 0 ? <p className="hint">No medication doses on those days.</p> : <div className="scroll"><table>
                <thead><tr><th>Region</th><th>Medication</th><th>Entries that day</th><th>All entries</th></tr></thead>
                <tbody>{rm.map((x) => <tr key={x.region + x.medication}><td>{regionLabel(x.region)}</td><td>{x.medication}</td><td>{x.sameDay}</td><td>{x.total}</td></tr>)}</tbody>
              </table></div>}
            </>
          )}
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
