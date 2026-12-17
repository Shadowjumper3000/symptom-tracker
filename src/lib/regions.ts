// Body regions for the pain map. Original artwork (see docs/credits.md). Geometry is in a 120x262 viewBox (head close-up: 120x132);
// "r" is the person's right (viewer's left in the front view). Region ids are stored with entries: never rename one.
export type Shape = { k: "e"; cx: number; cy: number; rx: number; ry: number } | { k: "r"; x: number; y: number; w: number; h: number; rx?: number };
export type Region = { id: string; label: string; shape: Shape; view?: "front" | "back"; side?: "l" | "r"; scope?: "head" };

const e = (cx: number, cy: number, rx: number, ry: number): Shape => ({ k: "e", cx, cy, rx, ry });
const r = (x: number, y: number, w: number, h: number, rx = 4): Shape => ({ k: "r", x, y, w, h, rx });
// Lateral regions are defined for the right side and mirrored for the left.
const pair = (id: string, label: string, s: Shape, view?: "front" | "back", scope?: "head"): Region[] => [
  { id: `${id}_r`, label: `Right ${label}`, shape: s, side: "r", view, scope },
  { id: `${id}_l`, label: `Left ${label}`, shape: s, side: "l", view, scope },
];

export const REGIONS: Region[] = [
  { id: "head", label: "Head", shape: e(60, 14, 15, 8), view: "front" },
  { id: "face", label: "Face", shape: e(60, 27, 11, 6), view: "front" },
  { id: "jaw", label: "Jaw", shape: r(52, 34, 16, 6, 3), view: "front" },
  { id: "head", label: "Head", shape: e(60, 22, 15, 19), view: "back" },
  { id: "neck", label: "Neck", shape: r(53, 41, 14, 10) },
  ...pair("shoulder", "shoulder", e(33, 58, 10, 8)),
  { id: "chest", label: "Chest", shape: r(46, 56, 28, 28, 6), view: "front" },
  { id: "abdomen", label: "Abdomen", shape: r(46, 86, 28, 30, 6), view: "front" },
  { id: "upper_back", label: "Upper back", shape: r(46, 56, 28, 20, 6), view: "back" },
  { id: "mid_back", label: "Mid back", shape: r(46, 78, 28, 18, 4), view: "back" },
  { id: "lower_back", label: "Lower back", shape: r(46, 98, 28, 18, 6), view: "back" },
  ...pair("upper_arm", "upper arm", r(23, 67, 13, 26, 6)),
  ...pair("elbow", "elbow", e(29, 99, 7, 6)),
  ...pair("forearm", "forearm", r(21, 107, 12, 26, 6)),
  ...pair("wrist", "wrist", e(26, 138, 6, 5)),
  ...pair("hand", "hand", e(25, 152, 7, 10)),
  ...pair("hip", "hip", e(42, 128, 5, 9)),
  ...pair("glute", "glute", e(53, 129, 8, 10), "back"),
  ...pair("thigh", "thigh", r(42, 140, 16, 42, 7)),
  ...pair("knee", "knee", e(50, 190, 8, 8)),
  ...pair("shin", "shin", r(43, 200, 14, 32, 6), "front"),
  ...pair("calf", "calf", r(43, 200, 14, 32, 6), "back"),
  ...pair("ankle", "ankle", e(50, 237, 6, 5)),
  ...pair("foot", "foot", e(50, 251, 8, 6)),
];

// Head close-up for headaches. 120x132 viewBox. "head", "neck" and "jaw" stay the same ids as in the body map.
export const HEAD_REGIONS: Region[] = [
  { id: "crown", label: "Crown", shape: e(60, 14, 20, 9), scope: "head" },
  { id: "forehead", label: "Forehead", shape: e(60, 31, 22, 10), view: "front", scope: "head" },
  ...pair("temple", "temple", e(28, 50, 7, 12), "front", "head"),
  ...pair("behind_eye", "eye area", e(45, 54, 9, 6), "front", "head"),
  { id: "jaw", label: "Jaw", shape: e(60, 90, 20, 8), view: "front", scope: "head" },
  { id: "neck", label: "Neck", shape: r(48, 104, 24, 20, 6), scope: "head" },
  { id: "back_head", label: "Back of head", shape: e(60, 44, 26, 14), view: "back", scope: "head" },
  { id: "occiput", label: "Occiput", shape: e(60, 68, 20, 10), view: "back", scope: "head" },
  ...pair("ear", "ear", e(24, 60, 4, 8), "back", "head"),
];
export const ALL_REGIONS: Region[] = [...REGIONS, ...HEAD_REGIONS];
export const REGION_IDS = [...new Set(ALL_REGIONS.map((x) => x.id))] as [string, ...string[]];
export const regionLabel = (id: string) => ALL_REGIONS.find((x) => x.id === id)?.label ?? id;
const HEAD_ONLY = new Set(HEAD_REGIONS.map((g) => g.id).filter((id) => !REGIONS.some((g) => g.id === id)));
/** Head-close-up-only regions count towards "head" on the whole-body heat map. */
export const heatId = (id: string) => (HEAD_ONLY.has(id) ? "head" : id);

/** Decorative silhouettes (not clickable): the same pieces are mirrored for the other arm and leg. */
export const OUTLINE: Shape[] = [
  e(60, 22, 17, 21), r(42, 50, 36, 78, 12), r(21, 56, 15, 44, 7), r(19, 100, 14, 40, 6), r(40, 124, 40, 16, 8), r(42, 138, 17, 56, 8), r(43, 192, 15, 46, 7),
];
export const HEAD_OUTLINE: Shape[] = [e(60, 56, 38, 48), r(48, 98, 24, 28, 8)];

const W = 120;
export const mirror = (s: Shape): Shape => (s.k === "e" ? { ...s, cx: W - s.cx } : { ...s, x: W - s.x - s.w });
/** Geometry of a region in a view: the person's left is the viewer's right in front, the viewer's left in back. */
export const placed = (g: Region, view: "front" | "back"): Shape => (!g.side || (g.side === "r") === (view === "front") ? g.shape : mirror(g.shape));
export const visible = (g: Region, view: "front" | "back") => !g.view || g.view === view;
/** True for symptoms that get the head close-up instead of the whole body. */
export const isHeadSymptom = (name: string) => /head\s?ache|migraine/i.test(name);
