"use client";
import { useState } from "react";

const band = (n: number) => (n <= 3 ? "Mild" : n <= 7 ? "Moderate" : "Severe");

/** Native range input (keyboard, screen readers, form value) over a green-to-red track, with the current band shown. */
export function SeverityScale({ name = "severity", value }: { name?: string; value: number }) {
  const [v, setV] = useState(value);
  const b = band(v);
  return (
    <div className="severity">
      <div className="severity-head">
        <label htmlFor={name}>Severity</label>
        <span className="badge" data-testid="severity-value">{v}</span>
      </div>
      <input id={name} className="slider" type="range" name={name} min={1} max={10} step={1} value={v} onChange={(e) => setV(+e.target.value)} aria-valuetext={`${v}, ${b}`} />
      <div className="slider-labels" aria-hidden="true">
        {["Mild", "Moderate", "Severe"].map((l) => <span key={l} className={l === b ? "on" : ""}>{l}</span>)}
      </div>
    </div>
  );
}
