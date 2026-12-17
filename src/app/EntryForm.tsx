import { PERSISTENCE } from "@/db";
import { saveEntry } from "./data-actions";
import { Form } from "./Form";

const LABEL: Record<string, string> = { brief: "Brief (minutes)", hours: "Hours", all_day: "All day", ongoing: "Ongoing" };
type Init = { symptomId?: string; occurredAt: string; severity?: number; pain?: number; persistence?: string; note?: string | null };

export function EntryForm({ id, symptoms, init }: { id: string | null; symptoms: { id: string; name: string }[]; init: Init }) {
  return (
    <Form action={saveEntry.bind(null, id)} submit={id ? "Save" : "Add entry"}>
      <label htmlFor="symptomId">Symptom</label>
      <select id="symptomId" name="symptomId" defaultValue={init.symptomId} required>
        {symptoms.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <label htmlFor="severity">Severity (0 none, 10 worst)</label>
      <input id="severity" name="severity" type="number" min={0} max={10} step={1} defaultValue={init.severity ?? 5} required />
      <label htmlFor="pain">Pain (0 none, 10 worst)</label>
      <input id="pain" name="pain" type="number" min={0} max={10} step={1} defaultValue={init.pain ?? 0} required />
      <label htmlFor="persistence">How long</label>
      <select id="persistence" name="persistence" defaultValue={init.persistence ?? "hours"}>
        {PERSISTENCE.map((p) => <option key={p} value={p}>{LABEL[p]}</option>)}
      </select>
      <label htmlFor="occurredAt">When</label>
      <input id="occurredAt" name="occurredAt" type="datetime-local" defaultValue={init.occurredAt} required />
      <label htmlFor="note">Note (optional)</label>
      <textarea id="note" name="note" rows={3} maxLength={2000} defaultValue={init.note ?? ""} />
    </Form>
  );
}
