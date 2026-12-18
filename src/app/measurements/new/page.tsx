import { redirect } from "next/navigation";
import { parseDay } from "@/lib/day";
import { currentUser } from "@/lib/session";
import { saveMeasurement } from "../../data-actions";
import { Form } from "../../Form";
import { Nav } from "../../Nav";
import { TimeField } from "../../TimeField";
import { MEASURE_LABELS } from "@/lib/mood";

export default async function New({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const day = parseDay((await searchParams).day);
  return (
    <>
      <Nav email={user.email} />
      <h1 className="accent">Measurement</h1>
      <Form action={saveMeasurement} submit="Log measurement">
        <label htmlFor="kind">Type</label>
        <select id="kind" name="kind" defaultValue="temperature">
          {Object.entries(MEASURE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <label htmlFor="value">Value (blood pressure: top number)</label>
        <input id="value" name="value" type="number" step="any" min="0" required inputMode="decimal" />
        <label htmlFor="value2">Bottom number (blood pressure only)</label>
        <input id="value2" name="value2" type="number" step="any" min="0" inputMode="decimal" />
        <label htmlFor="label">Name (custom only)</label>
        <input id="label" name="label" maxLength={40} />
        <label htmlFor="unit">Unit (custom only)</label>
        <input id="unit" name="unit" maxLength={20} />
        <TimeField day={day} />
      </Form>
    </>
  );
}
