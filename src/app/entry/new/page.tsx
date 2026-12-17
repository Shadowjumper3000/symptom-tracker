import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { listSymptoms } from "@/lib/data";
import { parseDay } from "@/lib/day";
import { currentUser } from "@/lib/session";
import { EntryForm } from "../../EntryForm";
import { Nav } from "../../Nav";

export default async function NewEntry({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const day = parseDay((await searchParams).day);
  return (<><Nav email={user.email} /><h1>Add entry</h1><EntryForm id={null} symptoms={await listSymptoms(await getDb(), user.id)} init={{ day }} /><p><a href={`/timeline?day=${day}`}>Cancel</a></p></>);
}
