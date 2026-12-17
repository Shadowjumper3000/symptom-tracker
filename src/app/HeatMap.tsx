import { OUTLINE, REGIONS, mirror, placed, regionLabel, heatId, visible } from "@/lib/regions";
import { ShapeEl } from "./Shape";

/** Body heat map: colour by number of entries per region (classes heat-0..heat-5). Each region links to the region filter. */
export function HeatMap({ counts, hrefFor, active }: { counts: Record<string, number>; hrefFor: (region: string) => string; active?: string }) {
  const merged: Record<string, number> = {};
  for (const [id, n] of Object.entries(counts)) merged[heatId(id)] = (merged[heatId(id)] ?? 0) + n;
  counts = merged;
  const max = Math.max(1, ...Object.values(counts));
  return (
    <div className="bodymap heatmap">
      <div className="bodymap-views">
        {(["front", "back"] as const).map((view) => (
          <figure key={view}>
            <svg viewBox="0 0 120 262" role="group" aria-label={`Heat map, ${view} view`}>
              {OUTLINE.map((s, i) => <g key={i} className="outline" aria-hidden="true"><ShapeEl s={s} /><ShapeEl s={mirror(s)} /></g>)}
              {REGIONS.filter((g) => visible(g, view)).map((g) => {
                const n = counts[g.id] ?? 0;
                return (
                  <a key={g.id} href={hrefFor(g.id)} className={`region heat-${n ? Math.ceil((n / max) * 5) : 0}${active === g.id ? " active" : ""}`}
                    aria-label={`${g.label}, ${view} view: ${n} ${n === 1 ? "entry" : "entries"}. Filter by this region`}>
                    <ShapeEl s={placed(g, view)} />
                  </a>
                );
              })}
            </svg>
            <figcaption>{view === "front" ? "Front" : "Back"}</figcaption>
          </figure>
        ))}
      </div>
      <p className="hint">Darker means more entries.{active && ` Filtered to ${regionLabel(active)}.`}</p>
    </div>
  );
}
