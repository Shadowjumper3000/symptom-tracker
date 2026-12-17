import { notFound, redirect } from "next/navigation";
import { getDb } from "@/db";
import { listAllMeds, getMedLog } from "@/lib/data";
import { localInput } from "@/lib/day";
import { currentUser } from "@/lib/session";
import { MedLogForm } from "../../../MedLogForm";

export default async function EditLog({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const db = await getDb();
  const l = /^[0-9a-f-]{36}$/i.test(id) ? await getMedLog(db, user.id, id) : undefined;
  if (!l) notFound();
  return (<><h1>Edit log</h1><MedLogForm id={id} meds={(await listAllMeds(db, user.id)).filter((m) => !m.archivedAt || m.id === l.medicationId)} init={{ ...l, takenAt: localInput(l.takenAt) }} /></>);
}
