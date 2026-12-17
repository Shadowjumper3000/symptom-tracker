import { saveMedLog } from "./data-actions";
import { Form } from "./Form";

type Init = { medicationId?: string; takenAt: string; dose?: string; note?: string | null };

export function MedLogForm({ id, meds, init }: { id: string | null; meds: { id: string; name: string; dose: string; unit: string }[]; init: Init }) {
  return (
    <Form action={saveMedLog.bind(null, id)} submit={id ? "Save" : "Log"}>
      <label htmlFor="medicationId">Medication or supplement</label>
      <select id="medicationId" name="medicationId" defaultValue={init.medicationId} required>
        {meds.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}
      </select>
      <label htmlFor="dose">Dose taken</label>
      <input id="dose" name="dose" inputMode="decimal" pattern="\d+(\.\d+)?" maxLength={20} defaultValue={init.dose} required />
      <label htmlFor="takenAt">When</label>
      <input id="takenAt" name="takenAt" type="datetime-local" defaultValue={init.takenAt} required />
      <label htmlFor="note">Note (optional)</label>
      <textarea id="note" name="note" rows={2} maxLength={2000} defaultValue={init.note ?? ""} />
    </Form>
  );
}
