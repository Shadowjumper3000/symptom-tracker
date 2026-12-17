import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { entriesBetween, medLogsBetween } from "@/lib/data";
import { dayRange, parseDay, shiftDay, timeOf } from "@/lib/day";
import { regionLabel } from "@/lib/regions";
import { currentUser } from "@/lib/session";
import { removeEntry, removeMedLog } from "../data-actions";
import { Nav } from "../Nav";

const avgSev = (es: { severity: number }[]) => Math.round((es.reduce((a, e) => a + e.severity, 0) / es.length) * 10) / 10;

export default async function Home({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const day = parseDay((await searchParams).day);
  const [from, to] = dayRange(day);
  const db = await getDb();
  const [entries, logs] = await Promise.all([entriesBetween(db, user.id, from, to), medLogsBetween(db, user.id, from, to)]);
  const pretty = from.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return (
    <>
      <Nav email={user.email} />
      <div className="day">
        <a href={`/timeline?day=${shiftDay(day, -1)}`} aria-label="Previous day">&larr; Prev</a>
        <h1>{pretty}</h1>
        <a href={`/timeline?day=${shiftDay(day, 1)}`} aria-label="Next day">Next &rarr;</a>
      </div>
      <p><a className="btn" href={`/entry/new?day=${day}`}>Add symptom entry</a></p>
      <section className="card day-card">
      <h2>Symptoms</h2>
      {entries.length === 0 && <p className="hint">Nothing logged.</p>}
      <ul className="items">
        {entries.map((e) => (
          <li key={e.id}>
            <strong>{timeOf(e.at)} {e.symptom}</strong>: severity {e.severity}/10, pain {e.pain}/10{e.painCharacter ? ` (${e.painCharacter})` : ""}, {e.persistence.replace("_", " ")}
            {e.regions.length > 0 && <p className="hint">{e.regions.map(regionLabel).join(", ")}</p>}
            {e.note && <p>{e.note}</p>}
            <div className="row">
              <a href={`/entry/${e.id}`}>Edit</a>
              <form action={removeEntry.bind(null, e.id)}><input type="hidden" name="day" value={day} /><button className="danger" type="submit">Delete</button></form>
            </div>
          </li>
        ))}
      </ul>
      {entries.length > 0 && <p className="card-foot">{avgSev(entries)} avg severity, {entries.length} {entries.length === 1 ? "symptom" : "symptoms"}</p>}
      </section>
      <section className="card day-card">
      <h2>Medications and supplements</h2>
      {logs.length === 0 && <p className="hint">Nothing logged.</p>}
      <ul className="items">
        {logs.map((l) => (
          <li key={l.id}>
            <strong>{timeOf(l.at)} {l.name}</strong>: {l.dose} {l.unit} ({l.kind})
            {l.note && <p>{l.note}</p>}
            <div className="row">
              <a href={`/meds/log/${l.id}`}>Edit</a>
              <form action={removeMedLog.bind(null, l.id)}><input type="hidden" name="day" value={day} /><button className="danger" type="submit">Delete</button></form>
            </div>
          </li>
        ))}
      </ul>
      {logs.length > 0 && <p className="card-foot">{logs.length} {logs.length === 1 ? "dose" : "doses"} logged</p>}
      </section>
    </>
  );
}
