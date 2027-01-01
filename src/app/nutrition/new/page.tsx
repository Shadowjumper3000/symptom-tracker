import { redirect } from "next/navigation";
import { parseDay } from "@/lib/day";
import { currentUser } from "@/lib/session";
import { saveIntake } from "../../data-actions";
import { Form } from "../../Form";
import { Nav } from "../../Nav";
import { TimeField } from "../../TimeField";
import { INTAKE_QUICK } from "@/lib/mood";

export default async function New({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const day = parseDay((await searchParams).day);
  return (
    <>
      <Nav email={user.email} />
      <h1>Nutrition</h1>
      <Form action={saveIntake} submit="Log">
        <label htmlFor="kind">Type</label>
        <select id="kind" name="kind" defaultValue="meal">
          <option value="meal">Meal</option><option value="drink">Drink</option>
        </select>
        <label htmlFor="name">What</label>
        <input id="name" name="name" list="quick" maxLength={60} required />
        <datalist id="quick">{Object.values(INTAKE_QUICK).flat().map((n) => <option key={n} value={n} />)}</datalist>
        <label htmlFor="amountMl">Amount in ml (optional)</label>
        <input id="amountMl" name="amountMl" type="number" min="1" max="10000" inputMode="numeric" />
        <label htmlFor="caffeineMg">Caffeine in mg (optional)</label>
        <input id="caffeineMg" name="caffeineMg" type="number" min="0" max="2000" inputMode="numeric" />
        <TimeField day={day} />
      </Form>
    </>
  );
}
