// Body regions for the pain map. Geometry is in a 120x262 viewBox; "r" is the person's right (viewer's left in the front view).
export type Shape = { k: "e"; cx: number; cy: number; rx: number; ry: number } | { k: "r"; x: number; y: number; w: number; h: number; rx?: number };
export type Region = { id: string; label: string; shape: Shape; view?: "front" | "back"; side?: "l" | "r" };

const e = (cx: number, cy: number, rx: number, ry: number): Shape => ({ k: "e", cx, cy, rx, ry });
const r = (x: number, y: number, w: number, h: number, rx = 4): Shape => ({ k: "r", x, y, w, h, rx });
// Lateral regions are defined for the right side and mirrored for the left.
const pair = (id: string, label: string, s: Shape): Region[] => [
  { id: `${id}_r`, label: `Right ${label}`, shape: s, side: "r" },
  { id: `${id}_l`, label: `Left ${label}`, shape: s, side: "l" },
];

export const REGIONS: Region[] = [
  { id: "head", label: "Head", shape: e(60, 22, 15, 19) },
  { id: "neck", label: "Neck", shape: r(53, 40, 14, 11) },
  ...pair("shoulder", "shoulder", e(32, 58, 11, 8)),
  { id: "chest", label: "Chest", shape: r(46, 56, 28, 28, 6), view: "front" },
  { id: "abdomen", label: "Abdomen", shape: r(46, 86, 28, 30, 6), view: "front" },
  { id: "upper_back", label: "Upper back", shape: r(46, 56, 28, 28, 6), view: "back" },
  { id: "lower_back", label: "Lower back", shape: r(46, 86, 28, 30, 6), view: "back" },
  ...pair("elbow", "elbow", e(28, 96, 8, 7)),
  ...pair("wrist", "wrist", e(26, 134, 7, 6)),
  ...pair("hand", "hand", e(24, 150, 8, 10)),
  ...pair("hip", "hip", e(50, 128, 10, 9)),
  ...pair("knee", "knee", e(50, 190, 9, 8)),
  ...pair("ankle", "ankle", e(50, 236, 7, 5)),
  ...pair("foot", "foot", e(50, 250, 9, 6)),
];
export const REGION_IDS = REGIONS.map((x) => x.id) as [string, ...string[]];
export const regionLabel = (id: string) => REGIONS.find((x) => x.id === id)?.label ?? id;

/** Decorative silhouette (not clickable): the same pieces are mirrored for the other arm and leg. */
export const OUTLINE: Shape[] = [
  r(42, 50, 36, 78, 10), r(24, 54, 14, 42, 7), r(20, 98, 13, 40, 6), r(43, 136, 15, 54, 7), r(44, 192, 13, 44, 6),
];

const W = 120;
export const mirror = (s: Shape): Shape => (s.k === "e" ? { ...s, cx: W - s.cx } : { ...s, x: W - s.x - s.w });
/** Geometry of a region in a view: the person's left is the viewer's right in front, the viewer's left in back. */
export const placed = (g: Region, view: "front" | "back"): Shape => (!g.side || (g.side === "r") === (view === "front") ? g.shape : mirror(g.shape));
export const visible = (g: Region, view: "front" | "back") => !g.view || g.view === view;
