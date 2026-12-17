"use client";
import { useState } from "react";
import { HEAD_OUTLINE, OUTLINE, REGIONS, HEAD_REGIONS, mirror, placed, regionLabel, visible, isHeadSymptom, type Region, type Shape } from "@/lib/regions";
import { ShapeEl } from "./Shape";

const band = (n: number) => (n <= 3 ? "mild" : n <= 7 ? "moderate" : "severe");

/**
 * Pick regions on a front/back outline (head close-up for headaches). Regions are focusable checkboxes, a plain checkbox list is the
 * fallback, and selected regions are tinted by the current pain level. Selection is submitted as one comma-separated `regions` field.
 */
export function BodyMap({ value, symptom = "", pain = 5 }: { value: string[]; symptom?: string; pain?: number }) {
  const [sel, setSel] = useState<string[]>(value);
  const [view, setView] = useState<"front" | "back">("front");
  const head = isHeadSymptom(symptom);
  const regions: Region[] = (head ? HEAD_REGIONS : REGIONS).filter((g) => visible(g, view));
  const outline: Shape[] = head ? HEAD_OUTLINE : OUTLINE;
  const listed = (head ? HEAD_REGIONS : REGIONS).filter((g, i, xs) => xs.findIndex((x) => x.id === g.id) === i);
  const toggle = (id: string) => setSel((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  const tint = `on ${band(pain)}`;
  return (
    <div className="bodymap">
      <input type="hidden" name="regions" value={sel.join(",")} />
      <div className="row view-toggle" role="group" aria-label="View">
        {(["front", "back"] as const).map((v) => (
          <button key={v} type="button" className={view === v ? "chip on" : "chip"} aria-pressed={view === v} onClick={() => setView(v)}>{v === "front" ? "Front" : "Back"}</button>
        ))}
      </div>
      <svg className={head ? "head-view" : "body-view"} viewBox={head ? "0 0 120 132" : "0 0 120 262"} role="group" aria-label={`${head ? "Head" : "Body"}, ${view} view`}>
        {outline.map((s, i) => <g key={i} className="outline" aria-hidden="true"><ShapeEl s={s} />{!head && <ShapeEl s={mirror(s)} />}</g>)}
        {regions.map((g) => (
          <g key={g.id + (g.side ?? "")} className={sel.includes(g.id) ? `region ${tint}` : "region"} role="checkbox" aria-checked={sel.includes(g.id)} tabIndex={0}
            aria-label={`${g.label}, ${view} view`} onClick={() => toggle(g.id)}
            onKeyDown={(ev) => { if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); toggle(g.id); } }}>
            <ShapeEl s={placed(g, view)} />
          </g>
        ))}
      </svg>
      <p className="hint" aria-live="polite">{sel.length ? sel.map(regionLabel).join(", ") : "Tap where it hurts. You can pick several."}</p>
      <details className="more">
        <summary>Choose from a list</summary>
        <div className="more-body region-list">
          {listed.map((g) => (
            <label key={g.id + (g.side ?? "")} className="check"><input type="checkbox" checked={sel.includes(g.id)} onChange={() => toggle(g.id)} /> {g.label}</label>
          ))}
        </div>
      </details>
    </div>
  );
}
