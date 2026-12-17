import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { listMeds, medLogsBetween } from "@/lib/data";
import { adherence, medCalendar } from "@/lib/insights";
import { dayKey } from "@/lib/day";
import { currentUser } from "@/lib/session";
import { addMed, archiveMed, relogMed } from "../data-actions";
import { Form } from "../Form";
import { Nav } from "../Nav";

export default async function Meds({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const db = await getDb();
  const meds = await listMeds(db, user.id);
  const q = (await searchParams).month;
  const now = new Date();
  const [y, m] = /^\d{4}-(0[1-9]|1[0-2])$/.test(q ?? "") ? q!.split("-").map(Number) : [now.getFullYear(), now.getMonth() + 1];
  const month = `${y}-${String(m).padStart(2, "0")}`;
  const nav = (d: number) => { const t = new Date(y, m - 1 + d, 1); return `/meds?month=${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}`; };
  const first = new Date(y, m - 1, 1), last = new Date(y, m, 1);
  const logs = await medLogsBetween(db, user.id, first, last);
  const cells = medCalendar(month, logs);
  const todayKey = dayKey(now);
  const lastDay = dayKey(new Date(Math.min(+last - 864e5, +now)));
  const adh = first > now ? [] : adherence(logs, dayKey(first), lastDay);
  return (
    <>
      <Nav email={user.email} />
      <h1>Medications and supplements</h1>
      <h2>Adherence calendar</h2>
      <section className="card" aria-label="Adherence calendar">
        <div className="day">
          <a href={nav(-1)} aria-label="Previous month">&larr; Prev</a>
          <h3>{first.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</h3>
          <a href={nav(1)} aria-label="Next month">Next &rarr;</a>
        </div>
        <ol className="cal">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <li key={d} className="cal-head" aria-hidden="true">{d}</li>)}
          {cells.map((c, i) => c
            ? <li key={c.day} className={`cal-day${c.doses ? " taken" : ""}${c.day === todayKey ? " today" : ""}`} aria-label={`${c.day}: ${c.doses ? `${c.doses} ${c.doses === 1 ? "dose" : "doses"}` : "no dose"}`}>{+c.day.slice(8)}</li>
            : <li key={`x${i}`} aria-hidden="true" />)}
        </ol>
        <p className="hint">Green: at least one dose logged. No schedule is stored, so days without a dose are not marked as missed.</p>
        {adh.length > 0 && (
          <ul className="adherence">
            {adh.map((a) => (
              <li key={a.name}><span>{a.name}</span><progress max={a.total} value={a.taken} aria-label={`${a.name}: days taken`} /><strong>{a.pct}%</strong><span className="hint">{a.taken} of {a.total} days</span></li>
            ))}
          </ul>
        )}
      </section>
      <h2>Saved</h2>
      {meds.length === 0 && <p className="hint">None yet. Add one below.</p>}
      <ul className="items">
        {meds.map((m) => (
          <li key={m.id}>
            <strong>{m.name}</strong> {m.dose} {m.unit} ({m.kind})
            <div className="row">
              <form action={relogMed.bind(null, m.id, m.dose)}><button type="submit">Log taken now</button></form>
              <a href={`/meds/log/new?med=${m.id}`}>Log with details</a>
              <form action={archiveMed.bind(null, m.id)}><button className="secondary" type="submit">Archive</button></form>
            </div>
          </li>
        ))}
      </ul>
      <h2>Add new</h2>
      <Form action={addMed} submit="Save">
        <label htmlFor="name">Name</label>
        <input id="name" name="name" maxLength={80} required />
        <label htmlFor="dose">Usual dose</label>
        <input id="dose" name="dose" inputMode="decimal" pattern="\d+(\.\d+)?" maxLength={20} required />
        <label htmlFor="unit">Unit (mg, ml, tablet)</label>
        <input id="unit" name="unit" maxLength={20} required />
        <label htmlFor="kind">Type</label>
        <select id="kind" name="kind"><option value="medication">Medication</option><option value="supplement">Supplement</option></select>
      </Form>
    </>
  );
}
