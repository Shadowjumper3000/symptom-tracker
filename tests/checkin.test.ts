import { describe, expect, it } from "vitest";
import { moveId, orderTiles } from "@/lib/checkin";

const t = ["a", "b", "c"].map((id) => ({ id }));
const ids = (x: { id: string }[]) => x.map((i) => i.id).join("");

describe("check-in order", () => {
  it("defaults when nothing is saved", () => expect(ids(orderTiles(t, null))).toBe("abc"));
  it("applies saved order, ignores unknown and duplicate ids, appends new tiles", () => {
    expect(ids(orderTiles(t, ["c", "zzz", "c", "a"]))).toBe("cab");
  });
  it("moves one step and stops at the ends", () => {
    expect(moveId(["a", "b", "c"], "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveId(["a", "b", "c"], "c", "down")).toEqual(["a", "b", "c"]);
    expect(moveId(["a", "b"], "x", "up")).toEqual(["a", "b"]);
  });
});
