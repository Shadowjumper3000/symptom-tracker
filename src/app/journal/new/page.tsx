import { redirect } from "next/navigation";
import { parseDay } from "@/lib/day";
import { currentUser } from "@/lib/session";
import { saveJournal } from "../../data-actions";
import { Form } from "../../Form";
import { Nav } from "../../Nav";
import { TimeField } from "../../TimeField";

export default async function New({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const day = parseDay((await searchParams).day);
  return (
    <>
      <Nav email={user.email} />
      <h1 className="accent">Journal</h1>
      <Form action={saveJournal} submit="Save entry">
        <label htmlFor="body">Entry</label>
        <textarea id="body" name="body" rows={6} maxLength={5000} required />
        <TimeField day={day} />
      </Form>
    </>
  );
}
