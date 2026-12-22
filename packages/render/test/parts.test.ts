import { describe, expect, it } from "vitest";
import { partOf, sameThings } from "../src/index.js";

describe("a piece of a draft's frame, by its file", () => {
  it("says the frame, what was taken, and what is drawn", () => {
    expect(partOf("120-3-without.png")).toEqual({ frame: 120, taken: [3], show: "without" });
    expect(partOf("0-3.7-over7.png")).toEqual({ frame: 0, taken: [3, 7], show: "over", of: 7 });
  });

  it("is nothing for any other name", () => {
    for (const file of [
      "120-3-alone.png",
      "120-3-alone4.png",
      "120-3-without3.png",
      "../120-3-without.png",
      "120--without.png",
      "120-1.2.3.4.5.6.7.8.9-without.png",
      "index.html",
    ])
      expect(partOf(file)).toBeNull();
  });

  it("is only of the things the draft had there", () => {
    const at = (x: number, name = "hi") => ({
      kind: "words" as const,
      name,
      box: { x, y: 0, w: 10, h: 10 },
    });
    expect(sameThings([at(0)], [at(2)])).toBe(true);
    expect(sameThings([at(0)], [at(40)])).toBe(false);
    expect(sameThings([at(0)], [at(0, "bye")])).toBe(false);
    expect(sameThings([at(0)], [null])).toBe(false);
    expect(sameThings([at(0)], [])).toBe(false);
  });
});
