import { redirect } from "next/navigation";
import { dayKey, shiftDay } from "@/lib/day";
import { getDb } from "@/db";
import { entriesBetween, factorLogsBetween, intakeBetween, measurementsBetween, medLogsBetween, moodLogsBetween } from "@/lib/data";
import { BUCKETS, correlation, dailySeries, factorEffects, frequency, parseRange, regionMeds, regionStats, regionTimeOfDay, sparkCards, summary, valueSeries, withMeds } from "@/lib/insights";
import { ALL_REGIONS, REGION_IDS, regionLabel } from "@/lib/regions";
import { currentUser } from "@/lib/session";
import { Collapsible } from "../Collapsible";
import { HeatMap } from "../HeatMap";
import { CountChart, MedOverlayChart, SeverityChart } from "../Charts";
import { Nav } from "../Nav";
import { RangeForm } from "../RangeForm";
import { MEASURE_LABELS, MOODS } from "@/lib/mood";
import { Spark, TrendSpark } from "../Spark";

export default async function Insights({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; symptom?: string; region?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const q = await searchParams;
  const r = parseRange(q);
  const db = await getDb();
  const [all, ms, fl, mo, me, intakes] = await Promise.all([entriesBetween(db, user.id, r.start, r.end), medLogsBetween(db, user.id, r.start, r.end), factorLogsBetween(db, user.id, r.start, r.end), moodLogsBetween(db, user.id, r.start, r.end), measurementsBetween(db, user.id, r.start, r.end), intakeBetween(db, user.id, r.start, r.end)]);
  const caffeine = new Map<string, number>();
  for (const x of intakes) if (x.caffeineMg) caffeine.set(dayKey(x.at), (caffeine.get(dayKey(x.at)) ?? 0) + x.caffeineMg);
  const caffeineS = valueSeries([...caffeine].map(([d, v]) => ({ at: new Date(`${d}T12:00`), v })), r.from, r.to);
  const trendOf = (v: { points: { v: number }[] }) => { const n = v.points.length; return n < 2 ? "Not enough data for a trend" : v.points[n - 1].v === v.points[0].v ? "Stable" : `${v.points[n - 1].v > v.points[0].v ? "Up" : "Down"} from ${v.points[0].v} to ${v.points[n - 1].v}`; };
  const moodS = valueSeries(mo.map((x) => ({ at: x.at, v: x.mood })), r.from, r.to);
  const measureGroups = [...new Map(me.map((x) => [x.kind === "custom" ? `custom:${x.label}` : x.kind, x])).values()].map((x) => {
    const same = me.filter((y) => y.kind === x.kind && y.label === x.label);
    return { key: x.kind + x.label, title: x.kind === "custom" ? x.label ?? "Custom" : x.kind === "blood_pressure" ? "Blood pressure (systolic)" : MEASURE_LABELS[x.kind], unit: x.unit, s: valueSeries(same.map((y) => ({ at: y.at, v: y.value })), r.from, r.to) };
  });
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
      <div className="chips" role="group" aria-label="Range">
        {[7, 28, 90].map((n) => (
          <a key={n} className={r.from === shiftDay(r.to, 1 - n) ? "chip on" : "chip"} href={`/insights?from=${shiftDay(r.to, 1 - n)}&to=${r.to}${symptom ? `&symptom=${encodeURIComponent(symptom)}` : ""}`}>{n}d</a>
        ))}
      </div>
      <Collapsible summary="Dates and filters" open={!!(symptom || region)}><RangeForm from={r.from} to={r.to} symptom={symptom} symptoms={names} region={region} regions={[...new Map(ALL_REGIONS.map((g) => [g.id, { id: g.id, label: g.label }])).values()]} action="/insights" /></Collapsible>
      {all.length === 0 && <p className="hint">No symptoms logged in this range.</p>}
      {(mo.length > 0 || measureGroups.length > 0 || caffeine.size > 0) && (
        <>
          <h2>Mood, caffeine and measurements</h2>
          <ul className="spark-cards">
            {mo.length > 0 && <li className="card"><div className="spark-head"><h2>Mood</h2><span className="badge">{moodS.points.length ? MOODS[Math.round(moodS.points.reduce((a, p) => a + p.v, 0) / moodS.points.length) - 1] : ""}</span></div><TrendSpark {...moodS} /><p className="hint">{mo.length} {mo.length === 1 ? "log" : "logs"} · {trendOf(moodS)}</p></li>}
            {caffeine.size > 0 && <li className="card"><div className="spark-head"><h2>Caffeine</h2><span className="badge">{Math.round([...caffeine.values()].reduce((a, v) => a + v, 0) / caffeine.size)} mg</span></div><TrendSpark {...caffeineS} /><p className="hint">Average on {caffeine.size} {caffeine.size === 1 ? "day" : "days"} with caffeine · {trendOf(caffeineS)}</p></li>}
            {measureGroups.map((g) => <li key={g.key} className="card"><div className="spark-head"><h2>{g.title}</h2><span className="badge">{g.unit}</span></div><TrendSpark {...g.s} /><p className="hint">{trendOf(g.s)}</p></li>)}
          </ul>
        </>
      )}
      {all.length > 0 && (
        <>
          <ul className="spark-cards">
            {sparkCards(bySymptom, r.from, r.to).map((c) => (
              <li key={c.symptom} className="card">
                <div className="spark-head"><h2>{c.symptom}</h2><span className="badge" aria-label={`Average severity ${c.score}`}>{c.score}</span></div>
                <Spark points={c.points} total={c.total} />
                <p className="hint">{c.count} {c.count === 1 ? "entry" : "entries"} · {c.trend === null ? "Not enough data for a trend" : c.trend === 0 ? "Stable" : `${c.trend < 0 ? "Down" : "Up"} ${Math.abs(c.trend)}%`}</p>
              </li>
            ))}
          </ul>
          <h2>Factors and symptoms</h2>
          <p className="hint">Average daily severity on symptom days with versus without a factor. Overlap, not cause.</p>
          {factorEffects(es, fl).length === 0 ? <p className="hint">No factors logged on symptom days in this range.</p> : <div className="scroll"><table>
            <thead><tr><th>Factor</th><th>Days with</th><th>Avg severity with</th><th>Days without</th><th>Avg severity without</th><th>Effect</th></tr></thead>
            <tbody>{factorEffects(es, fl).map((f) => <tr key={f.name}><td>{f.name}</td><td>{f.daysWith}</td><td>{f.avgWith}</td><td>{f.daysWithout}</td><td>{f.avgWithout ?? "-"}</td><td>{f.effect === null ? "-" : f.effect === 0 ? "No change" : `${f.effect > 0 ? "+" : ""}${f.effect}%`}</td></tr>)}</tbody>
          </table></div>}
          <h2>Severity and pain over time</h2>
          <SeverityChart data={series} />
          <Collapsible summary="When it happens">
          <CountChart data={frequency(es).weekday} label="Entries by weekday" />
          <CountChart data={frequency(es).timeOfDay} label="Entries by time of day" />
          </Collapsible>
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
              <Collapsible summary="Region by time of day and medication">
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
              </Collapsible>
            </>
          )}
          <h2>Summary</h2>
          <div className="scroll"><table>
            <thead><tr><th>Symptom</th><th>Count</th><th>Avg severity</th><th>Max severity</th><th>Avg pain</th><th>Max pain</th></tr></thead>
            <tbody>{summary(es).map((s) => <tr key={s.symptom}><td>{s.symptom}</td><td>{s.count}</td><td>{s.avgSeverity}</td><td>{s.maxSeverity}</td><td>{s.avgPain}</td><td>{s.maxPain}</td></tr>)}</tbody>
          </table></div>
          <Collapsible summary="Symptoms and medication">
          <MedOverlayChart data={withMeds(series, ms)} />
          <h3>Symptom days and medication days</h3>
          <p className="hint">Share of days with a symptom entry, on days a medication was taken versus not. This shows overlap, not cause.</p>
          <div className="scroll"><table>
            <thead><tr><th>Medication</th><th>Days taken</th><th>Symptom days when taken</th><th>Days not taken</th><th>Symptom days when not</th></tr></thead>
            <tbody>{correlation(es, ms, r.from, r.to).map((c) => <tr key={c.name}><td>{c.name}</td><td>{c.daysTaken}</td><td>{c.symptomRateTaken ?? "-"}%</td><td>{c.daysNotTaken}</td><td>{c.symptomRateNotTaken ?? "-"}%</td></tr>)}</tbody>
          </table></div>
          </Collapsible>
        </>
      )}
      <h2 id="export">Export and report</h2>
      <p className="row">
        <a href={`/api/export/entries?${rangeQ}`}>Symptoms CSV</a>
        <a href={`/api/export/meds?${rangeQ}`}>Medications CSV</a>
        <a href={`/api/export/factors?${rangeQ}`}>Factors CSV</a>
        <a href={`/api/export/mood?${rangeQ}`}>Mood CSV</a>
        <a href={`/api/export/measurements?${rangeQ}`}>Measurements CSV</a>
        <a href={`/api/export/nutrition?${rangeQ}`}>Nutrition CSV</a>
        <a href={`/api/export/journal?${rangeQ}`}>Journal CSV</a>
        <a href={`/report?${rangeQ}`}>Printable report</a>
        <a href="/account">Account and full export</a>
      </p>
    </>
  );
}
