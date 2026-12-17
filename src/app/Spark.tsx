type P = { i: number; day: string; severity: number };
const band = (n: number) => (n <= 3 ? "mild" : n <= 7 ? "moderate" : "severe");

/** Small line chart of daily average severity; points coloured by severity band. Decorative: the card text carries the numbers. */
export function Spark({ points, total }: { points: P[]; total: number }) {
  const x = (i: number) => 6 + (total > 1 ? (i / (total - 1)) * 188 : 94);
  const y = (s: number) => 42 - ((s - 1) / 9) * 36;
  return (
    <svg className="spark" viewBox="0 0 200 48" aria-hidden="true" focusable="false">
      {points.length > 1 && <path d={points.map((p, k) => `${k ? "L" : "M"}${x(p.i).toFixed(1)} ${y(p.severity).toFixed(1)}`).join(" ")} />}
      {points.map((p) => <circle key={p.day} className={band(p.severity)} cx={x(p.i)} cy={y(p.severity)} r={3.5} />)}
    </svg>
  );
}
