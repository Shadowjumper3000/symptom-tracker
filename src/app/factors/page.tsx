import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { listFactors } from "@/lib/data";
import { parseDay } from "@/lib/day";
import { currentUser } from "@/lib/session";
import { removeFactor, saveFactors } from "../data-actions";
import { Form } from "../Form";
import { Nav } from "../Nav";
import { TimeField } from "../TimeField";

const GROUPS = [["general", "General"], ["weather", "Weather"]] as const;

export default async function Factors({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const day = parseDay((await searchParams).day);
  const all = await listFactors(await getDb(), user.id);
  return (
    <>
      <Nav email={user.email} />
      <h1 className="accent">Factors</h1>
      <Form action={saveFactors} submit="Log factors">
        {GROUPS.map(([g, label]) => (
          <fieldset key={g} className="chip-group">
            <legend>{label}</legend>
            <div className="chip-list">
              {all.filter((f) => f.group === g).map((f) => (
                <label key={f.id} className="chip-check"><input type="checkbox" name="factorIds" value={f.id} /><span>{f.name}</span></label>
              ))}
            </div>
          </fieldset>
        ))}
        <label htmlFor="newFactor">Add your own (optional)</label>
        <input id="newFactor" name="newFactor" maxLength={40} />
        <TimeField day={day} />
      </Form>
      {all.some((f) => f.userId) && (
        <section className="card">
          <h2>Your factors</h2>
          <ul className="items">
            {all.filter((f) => f.userId).map((f) => (
              <li key={f.id} className="row"><span>{f.name}</span>
                <form action={removeFactor.bind(null, f.id)}><button className="danger" type="submit" aria-label={`Remove ${f.name}`}>Remove</button></form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
