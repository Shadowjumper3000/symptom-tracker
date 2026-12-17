import type { Shape } from "@/lib/regions";

export const ShapeEl = ({ s }: { s: Shape }) =>
  s.k === "e" ? <ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} /> : <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx} />;
