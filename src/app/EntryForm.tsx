import { PAIN_CHARACTERS, PERSISTENCE } from "@/db";
import { saveEntry } from "./data-actions";
import { EntryFields, type Init, type SymptomOpt } from "./EntryFields";
import { Form } from "./Form";

export function EntryForm({ id, symptoms, init }: { id: string | null; symptoms: SymptomOpt[]; init: Init }) {
  return <Form action={saveEntry.bind(null, id)} submit={id ? "Save" : "Add entry"}><EntryFields symptoms={symptoms} init={init} persistence={PERSISTENCE} characters={PAIN_CHARACTERS} /></Form>;
}
