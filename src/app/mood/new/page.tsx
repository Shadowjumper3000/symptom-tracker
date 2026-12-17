import { redirect } from "next/navigation";
import { MOODS } from "@/lib/mood";
import { parseDay } from "@/lib/day";
import { currentUser } from "@/lib/session";
import { saveMood } from "../../data-actions";
import { Form } from "../../Form";
import { Nav } from "../../Nav";
import { TimeField } from "../../TimeField";

export default async function NewMood({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const day = parseDay((await searchParams).day);
  return (
    <>
      <Nav email={user.email} />
      <h1 className="accent">Mood</h1>
      <Form action={saveMood} submit="Log mood">
        <fieldset className="chip-group">
          <legend>How is your mood?</legend>
          <div className="chip-list">
            {MOODS.map((label, i) => (
              <label key={label} className="chip-check"><input type="radio" name="mood" value={i + 1} required /><span>{label}</span></label>
            ))}
          </div>
        </fieldset>
        <label htmlFor="note">Note (optional)</label>
        <textarea id="note" name="note" rows={2} maxLength={2000} />
        <TimeField day={day} />
      </Form>
    </>
  );
}
