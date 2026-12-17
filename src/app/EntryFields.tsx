"use client";
import { useState } from "react";
import { createSymptom } from "./data-actions";
import { BodyMap } from "./BodyMap";
import { Collapsible } from "./Collapsible";
import { SeverityScale } from "./SeverityScale";
import { TimeField } from "./TimeField";

export type SymptomOpt = { id: string; name: string; isPain: boolean };
export type Init = { symptomId?: string; at?: string; day?: string; severity?: number; pain?: number; persistence?: string; painCharacter?: string | null; regions?: string[]; note?: string | null };
const LABEL: Record<string, string> = { brief: "Brief (minutes)", hours: "Hours", all_day: "All day", ongoing: "Ongoing" };

export function EntryFields({ symptoms: initial, init, persistence, characters }: { symptoms: SymptomOpt[]; init: Init; persistence: readonly string[]; characters: readonly string[] }) {
  const [symptoms, setSymptoms] = useState(initial);
  const [id, setId] = useState(init.symptomId ?? initial[0]?.id ?? "");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [isPain, setIsPain] = useState(false);
  const [err, setErr] = useState("");
  const current = symptoms.find((s) => s.id === id);

  async function add() {
    setErr("");
    const r = await createSymptom(name, isPain);
    if ("error" in r) return setErr(r.error ?? "Could not save.");
    setSymptoms((xs) => (xs.some((s) => s.id === r.symptom.id) ? xs : [...xs, r.symptom].sort((a, b) => a.name.localeCompare(b.name))));
    setId(r.symptom.id); setAdding(false); setName(""); setIsPain(false);
  }

  return (
    <>
      <label htmlFor="symptomId">Symptom</label>
      <select id="symptomId" name="symptomId" value={id} onChange={(e) => setId(e.target.value)} required>
        {symptoms.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      {adding ? (
        <div className="card inline-new" role="group" aria-label="New symptom">
          <label htmlFor="newName">New symptom name</label>
          <input id="newName" value={name} maxLength={80} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void add(); } }} />
          <label className="check"><input type="checkbox" checked={isPain} onChange={(e) => setIsPain(e.target.checked)} /> This is a pain symptom</label>
          <p className="error" role="alert">{err}</p>
          <div className="row">
            <button type="button" onClick={() => void add()} disabled={!name.trim()}>Save symptom</button>
            <button type="button" className="secondary" onClick={() => { setAdding(false); setErr(""); }}>Cancel</button>
          </div>
        </div>
      ) : <button type="button" className="link" onClick={() => setAdding(true)}>New symptom</button>}

      <SeverityScale value={Math.max(1, init.severity ?? 5)} />

      <Collapsible summary="More details" open={!!current?.isPain || undefined} key={current?.isPain ? "pain" : "plain"}>
        {current?.isPain && (
          <>
            <label htmlFor="pain">Pain level (0 none, 10 worst)</label>
            <input id="pain" name="pain" type="number" min={0} max={10} step={1} defaultValue={init.pain ?? 0} required />
            <label htmlFor="painCharacter">Pain character</label>
            <select id="painCharacter" name="painCharacter" defaultValue={init.painCharacter ?? ""}>
              <option value="">Not specified</option>
              {characters.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
            </select>
            <p className="label">Where it hurts</p>
            <BodyMap value={init.regions ?? []} />
          </>
        )}
        <label htmlFor="persistence">How long</label>
        <select id="persistence" name="persistence" defaultValue={init.persistence ?? "hours"}>
          {persistence.map((p) => <option key={p} value={p}>{LABEL[p]}</option>)}
        </select>
      </Collapsible>

      <TimeField at={init.at} day={init.day} />
      <label htmlFor="note">Note (optional)</label>
      <textarea id="note" name="note" rows={3} maxLength={2000} defaultValue={init.note ?? ""} />
    </>
  );
}
