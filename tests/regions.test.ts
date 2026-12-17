import { describe, expect, it } from "vitest";
import { REGIONS, REGION_IDS, mirror, placed, visible } from "@/lib/regions";

describe("regions", () => {
  it("has unique ids covering the required areas", () => {
    expect(new Set(REGION_IDS).size).toBe(REGION_IDS.length);
    for (const id of ["head", "neck", "chest", "abdomen", "upper_back", "lower_back", "shoulder_l", "shoulder_r", "elbow_l", "wrist_r", "hand_l", "hip_r", "knee_l", "ankle_r", "foot_l"]) expect(REGION_IDS).toContain(id);
  });
  it("shows lateral regions in both views and the torso only on its own side", () => {
    expect(REGIONS.filter((g) => visible(g, "front")).map((g) => g.id)).toContain("chest");
    expect(REGIONS.filter((g) => visible(g, "back")).map((g) => g.id)).not.toContain("chest");
    expect(REGIONS.filter((g) => visible(g, "back")).map((g) => g.id)).toContain("lower_back");
  });
  it("puts the person's right on the viewer's left in front and swaps in back", () => {
    const cx = (id: string, v: "front" | "back") => { const s = placed(REGIONS.find((g) => g.id === id)!, v); return s.k === "e" ? s.cx : s.x; };
    expect(cx("knee_r", "front")).toBeLessThan(60); expect(cx("knee_l", "front")).toBeGreaterThan(60);
    expect(cx("knee_l", "back")).toBeLessThan(60); expect(cx("knee_r", "back")).toBeGreaterThan(60);
    expect(mirror({ k: "r", x: 10, y: 0, w: 20, h: 5 })).toMatchObject({ x: 90 });
  });
});

describe("head close-up", () => {
  it("keeps body ids valid, adds head-only ids and detects headaches", async () => {
    const { HEAD_REGIONS, isHeadSymptom, heatId } = await import("@/lib/regions");
    for (const id of ["forehead", "temple_l", "occiput", "crown", "jaw", "neck", "upper_arm_l", "calf_r", "glute_l"]) expect(REGION_IDS).toContain(id);
    expect(HEAD_REGIONS.every((g) => g.scope === "head")).toBe(true);
    expect(isHeadSymptom("Migraine")).toBe(true); expect(isHeadSymptom("Tension head ache")).toBe(true); expect(isHeadSymptom("Knee pain")).toBe(false);
    expect(heatId("occiput")).toBe("head"); expect(heatId("neck")).toBe("neck");
  });
});
