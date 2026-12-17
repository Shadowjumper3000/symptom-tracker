import { notFound, redirect } from "next/navigation";
import { getDb } from "@/db";
import { getEntry, listSymptoms } from "@/lib/data";
import { localInput } from "@/lib/day";
import { currentUser } from "@/lib/session";
import { EntryForm } from "../../EntryForm";
import { Nav } from "../../Nav";

export default async function EditEntry({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const db = await getDb();
  const e = /^[0-9a-f-]{36}$/i.test(id) ? await getEntry(db, user.id, id) : undefined;
  if (!e) notFound();
  // Include the entry's own symptom even if archived since.
  const all = await listSymptoms(db, user.id, true);
  return (<><Nav email={user.email} /><h1>Edit entry</h1><EntryForm id={id} symptoms={all.filter((s) => !s.archivedAt || s.id === e.symptomId)} init={{ ...e, occurredAt: localInput(e.occurredAt) }} /></>);
}
