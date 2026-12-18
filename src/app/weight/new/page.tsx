import { redirect } from "next/navigation";
import { parseDay } from "@/lib/day";
import { currentUser } from "@/lib/session";
import { saveMeasurement } from "../../data-actions";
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
      <h1 className="accent">Weight</h1>
      <Form action={saveMeasurement} submit="Log weight">
        <input type="hidden" name="kind" value="weight" />
        <label htmlFor="value">Weight (kg)</label>
        <input id="value" name="value" type="number" step="0.1" min="0" required inputMode="decimal" />
        <TimeField day={day} />
      </Form>
    </>
  );
}
