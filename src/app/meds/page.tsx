import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { listMeds } from "@/lib/data";
import { currentUser } from "@/lib/session";
import { addMed, archiveMed, relogMed } from "../data-actions";
import { Form } from "../Form";
import { Nav } from "../Nav";

export default async function Meds() {
  const user = await currentUser();
  if (!user) redirect("/login");
  const meds = await listMeds(await getDb(), user.id);
  return (
    <>
      <Nav email={user.email} />
      <h1>Medications and supplements</h1>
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
