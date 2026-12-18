import { redirect } from "next/navigation";
import { parseDay } from "@/lib/day";
import { currentUser } from "@/lib/session";
import { saveIntake } from "../../data-actions";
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
      <h1 className="accent">Water</h1>
      <Form action={saveIntake} submit="Log water">
        <input type="hidden" name="kind" value="water" />
        <input type="hidden" name="name" value="Water" />
        <label htmlFor="amountMl">Amount in ml</label>
        <input id="amountMl" name="amountMl" type="number" min="1" max="10000" inputMode="numeric" required defaultValue="250" />
        <TimeField day={day} />
      </Form>
    </>
  );
}
