"use client";
import { useState } from "react";
import { OUTLINE, REGIONS, mirror, placed, regionLabel, visible, type Shape } from "@/lib/regions";

const draw = (s: Shape, props: React.SVGProps<SVGElement> & { key?: string }) =>
  s.k === "e" ? <ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} {...(props as object)} /> : <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx} {...(props as object)} />;

/** Front and back outline; regions are keyboard-focusable checkboxes. Selection is submitted as one comma-separated `regions` field. */
export function BodyMap({ value }: { value: string[] }) {
  const [sel, setSel] = useState<string[]>(value);
  const toggle = (id: string) => setSel((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  return (
    <div className="bodymap">
      <input type="hidden" name="regions" value={sel.join(",")} />
      <div className="bodymap-views">
        {(["front", "back"] as const).map((view) => (
          <figure key={view}>
            <svg viewBox="0 0 120 262" role="group" aria-label={`Body, ${view} view`}>
              {OUTLINE.map((s, i) => <g key={i} className="outline" aria-hidden="true">{draw(s, {})}{draw(mirror(s), {})}</g>)}
              {REGIONS.filter((g) => visible(g, view)).map((g) => (
                <g key={g.id} className={sel.includes(g.id) ? "region on" : "region"} role="checkbox" aria-checked={sel.includes(g.id)} tabIndex={0}
                  aria-label={`${g.label}, ${view} view`} onClick={() => toggle(g.id)}
                  onKeyDown={(ev) => { if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); toggle(g.id); } }}>
                  {draw(placed(g, view), {})}
                </g>
              ))}
            </svg>
            <figcaption>{view === "front" ? "Front" : "Back"}</figcaption>
          </figure>
        ))}
      </div>
      <p className="hint" aria-live="polite">{sel.length ? sel.map(regionLabel).join(", ") : "Tap where it hurts. You can pick several."}</p>
    </div>
  );
}
