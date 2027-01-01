import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { entriesBetween, factorLogsBetween, intakeBetween, journalBetween, measurementsBetween, medLogsBetween, moodLogsBetween } from "@/lib/data";
import { dayRange, parseDay, shiftDay, timeOf } from "@/lib/day";
import { regionLabel } from "@/lib/regions";
import { currentUser } from "@/lib/session";
import { MEASURE_LABELS, MOODS } from "@/lib/mood";
import { removeEntry, removeFactorLog, removeIntake, removeJournal, removeMeasurement, removeMedLog, removeMoodLog } from "../data-actions";
import { Nav } from "../Nav";

type Row = { id: string; at: Date; what: React.ReactNode; extra?: React.ReactNode; edit?: string; remove: (id: string, f: FormData) => Promise<void>; label: string };

export default async function Home({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const day = parseDay((await searchParams).day);
  const [from, to] = dayRange(day);
  const db = await getDb();
  const [entries, logs, facs, moods, meas, intakes, notes] = await Promise.all([entriesBetween(db, user.id, from, to), medLogsBetween(db, user.id, from, to), factorLogsBetween(db, user.id, from, to), moodLogsBetween(db, user.id, from, to), measurementsBetween(db, user.id, from, to), intakeBetween(db, user.id, from, to), journalBetween(db, user.id, from, to)]);
  const pretty = from.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const rows: Row[] = [
    ...entries.map((e) => ({ id: e.id, at: e.at, label: e.symptom, edit: `/entry/${e.id}`, remove: removeEntry,
      what: <><strong>{e.symptom}</strong>: severity {e.severity}/10, pain {e.pain}/10{e.painCharacter ? ` (${e.painCharacter})` : ""}, {e.persistence.replace("_", " ")}</>,
      extra: <>{e.regions.length > 0 && <p className="hint">{e.regions.map(regionLabel).join(", ")}</p>}{e.note && <p>{e.note}</p>}</> })),
    ...logs.map((l) => ({ id: l.id, at: l.at, label: l.name, edit: `/meds/log/${l.id}`, remove: removeMedLog, what: <><strong>{l.name}</strong>: {l.dose} {l.unit}</>, extra: l.note && <p>{l.note}</p> })),
    ...moods.map((m) => ({ id: m.id, at: m.at, label: "mood", remove: removeMoodLog, what: <><strong>Mood</strong>: {MOODS[m.mood - 1]} ({m.mood}/5)</>, extra: m.note && <p>{m.note}</p> })),
    ...facs.map((f) => ({ id: f.id, at: f.at, label: f.name, remove: removeFactorLog, what: <strong>{f.name}</strong> })),
    ...meas.map((m) => ({ id: m.id, at: m.at, label: m.label ?? MEASURE_LABELS[m.kind], remove: removeMeasurement, what: <><strong>{m.label ?? MEASURE_LABELS[m.kind]}</strong>: {m.value}{m.value2 != null ? `/${m.value2}` : ""} {m.unit}</> })),
    ...intakes.map((n) => ({ id: n.id, at: n.at, label: n.name, remove: removeIntake, what: <><strong>{n.name}</strong>{n.amountMl ? `: ${n.amountMl} ml` : ""}{n.caffeineMg ? `, ${n.caffeineMg} mg caffeine` : ""}</> })),
    ...notes.map((j) => ({ id: j.id, at: j.at, label: "journal note", remove: removeJournal, what: <strong>Journal</strong>, extra: <p>{j.body}</p> })),
  ].sort((x, y) => +y.at - +x.at);
  return (
    <>
      <Nav email={user.email} />
      <div className="day">
        <a href={`/timeline?day=${shiftDay(day, -1)}`} aria-label="Previous day">&larr; Prev</a>
        <h1>{pretty}</h1>
        <a href={`/timeline?day=${shiftDay(day, 1)}`} aria-label="Next day">Next &rarr;</a>
      </div>
      {rows.length === 0 && <p className="hint">Nothing logged on this day.</p>}
      <ul className="log">
        {rows.map((r) => (
          <li key={r.id}>
            <time>{timeOf(r.at)}</time>
            <div className="log-body"><span>{r.what}</span>{r.extra}</div>
            <div className="log-actions">
              {r.edit && <a href={r.edit} aria-label={`Edit ${r.label}`}>Edit</a>}
              <form action={r.remove.bind(null, r.id)}><input type="hidden" name="day" value={day} /><button className="link remove" type="submit" aria-label={`Delete ${r.label}`}>Delete</button></form>
            </div>
          </li>
        ))}
      </ul>
      <p className="add-links">Add: <a href={`/entry/new?day=${day}`}>symptom</a> <a href={`/mood/new?day=${day}`}>mood</a> <a href={`/nutrition/new?day=${day}`}>meal or drink</a> <a href={`/water/new?day=${day}`}>water</a> <a href={`/factors?day=${day}`}>factor</a> <a href={`/measurements/new?day=${day}`}>measurement</a> <a href={`/journal/new?day=${day}`}>note</a></p>
    </>
  );
}
