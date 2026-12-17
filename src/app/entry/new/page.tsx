import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { listSymptoms } from "@/lib/data";
import { localInput, parseDay, today } from "@/lib/day";
import { currentUser } from "@/lib/session";
import { EntryForm } from "../../EntryForm";
import { Nav } from "../../Nav";

export default async function NewEntry({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const day = parseDay((await searchParams).day);
  const now = new Date();
  const at = day === today() ? localInput(now) : `${day}T12:00`;
  return (<><Nav email={user.email} /><h1>Add entry</h1><EntryForm id={null} symptoms={await listSymptoms(await getDb(), user.id)} init={{ occurredAt: at }} /><p><a href={`/?day=${day}`}>Cancel</a></p></>);
}
