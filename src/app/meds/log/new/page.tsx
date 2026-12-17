import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { listMeds } from "@/lib/data";
import { localInput } from "@/lib/day";
import { currentUser } from "@/lib/session";
import { MedLogForm } from "../../../MedLogForm";

export default async function NewLog({ searchParams }: { searchParams: Promise<{ med?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const meds = await listMeds(await getDb(), user.id);
  const want = (await searchParams).med;
  const sel = meds.find((m) => m.id === want) ?? meds[0];
  if (!sel) redirect("/meds");
  return (<><h1>Log medication</h1><MedLogForm id={null} meds={meds} init={{ medicationId: sel.id, dose: sel.dose, takenAt: localInput(new Date()) }} /></>);
}
