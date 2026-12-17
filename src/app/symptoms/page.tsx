import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { listSymptoms } from "@/lib/data";
import { currentUser } from "@/lib/session";
import { addSymptom, archiveSymptom, renameSymptom } from "../data-actions";
import { Form } from "../Form";
import { Nav } from "../Nav";

export default async function Symptoms() {
  const user = await currentUser();
  if (!user) redirect("/login");
  const all = await listSymptoms(await getDb(), user.id, true);
  const mine = all.filter((s) => s.userId === user.id);
  return (
    <>
      <Nav email={user.email} />
      <h1>Symptoms</h1>
      <h2>Add your own</h2>
      <Form action={addSymptom} submit="Add symptom">
        <label htmlFor="name">Name</label>
        <input id="name" name="name" maxLength={80} required />
        <label className="check"><input type="checkbox" name="isPain" /> This is a pain symptom</label>
      </Form>
      <h2>Your symptoms</h2>
      {mine.length === 0 && <p className="hint">None yet.</p>}
      <ul className="items">
        {mine.map((s) => (
          <li key={s.id}>
            {s.archivedAt ? (
              <div className="row"><span>{s.name}{s.isPain ? " (pain)" : ""} (archived)</span>
                <form action={archiveSymptom.bind(null, s.id, false)}><button className="secondary" type="submit">Restore</button></form></div>
            ) : (
              <>
                <Form action={renameSymptom.bind(null, s.id)} submit="Rename">
                  <label htmlFor={`n${s.id}`}>Name</label>
                  <input id={`n${s.id}`} name="name" maxLength={80} defaultValue={s.name} required />
                  {s.isPain && <p className="hint">Pain symptom</p>}
                </Form>
                <form action={archiveSymptom.bind(null, s.id, true)}><button className="secondary" type="submit">Archive</button></form>
              </>
            )}
          </li>
        ))}
      </ul>
      <h2>Presets</h2>
      <p className="hint">{all.filter((s) => !s.userId).map((s) => s.name).join(", ")}</p>
    </>
  );
}
