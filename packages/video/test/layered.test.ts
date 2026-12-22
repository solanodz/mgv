import { describe, expect, it } from "vitest";
import { DEEPEST, depthStyle, onCover, outlineOf, parted, placeStyle } from "../src/index.js";

const parts = (style = "") => {
  const m = /translate\((-?[\d.]+)%, (-?[\d.]+)%\)(?: scale\(([\d.]+)\))?/.exec(style);
  return { x: Number(m?.[1]), scale: Number(m?.[3] ?? 1) };
};

describe("layers at different depths", () => {
  it("draws nothing apart without depth", () => {
    expect(depthStyle("front", 0, 1, 1)).toBeUndefined();
  });

  it("moves what is nearer further", () => {
    const [back, middle, front] = (["back", "middle", "front"] as const).map(
      (l) => parts(depthStyle(l, 0.1, 1, 0)).x,
    );
    expect(back).toBeLessThan(middle ?? 0);
    expect(middle).toBeLessThan(front ?? 0);
  });

  it("never brings the edge of a layer into the frame, however far it is asked", () => {
    for (const layer of ["back", "front"] as const)
      for (const [depth, x] of [
        [0.05, 1],
        [0.2, -1],
        [9, 9],
      ] as const) {
        const at = parts(depthStyle(layer, depth, x, 0));
        expect(Math.abs(at.x) / 100).toBeLessThanOrEqual((at.scale - 1) / 2 + 1e-9);
        expect(at.scale).toBeLessThanOrEqual(1 + DEEPEST * 2);
      }
  });
});

describe("a video taken apart only while it is used", () => {
  it("is whole outside its stretch, and parts and meets within it", () => {
    expect([0, 29, 90, 200].map((f) => parted(f, [30, 90]))).toEqual([0, 0, 0, 0]);
    expect(parted(60, [30, 90])).toBe(1);
    // Its first and last frames are together still: nothing jumps.
    expect([parted(30, [30, 90]), parted(89, [30, 90])]).toEqual([0, 0]);
    expect(parted(0, [0, 0])).toBe(0);
  });

  it("leaves a subject alone unless the film places it", () => {
    expect(placeStyle(undefined)).toEqual({});
    expect(placeStyle({ x: 0, scale: 1, around: [4, 5] })).toEqual({});
    expect(placeStyle({ x: -12, scale: 0.8, around: [540, 1200] })).toEqual({
      transform: "translate(-12px, 0px) rotate(0deg) scale(0.8)",
      transformOrigin: "540px 1200px",
    });
  });
});

/** Whether a point is in what the lines fill, by the even-odd rule. */
const filled = (lines: number[][], x: number, y: number) =>
  lines.reduce((on, l) => {
    for (let i = 0; i < l.length; i += 2) {
      const [ax = 0, ay = 0] = l.slice(i, i + 2);
      const [bx = 0, by = 0] = i + 2 < l.length ? l.slice(i + 2, i + 4) : l;
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
    }
    return on;
  }, false);

describe("the outline of someone cut out", () => {
  const w = 60;
  const h = 60;
  const grid = (is: (x: number, y: number) => boolean) =>
    Array.from({ length: w * h }, (_, i) => is(i % w, Math.floor(i / w)));

  it("holds the body and not the gap between an arm and a side", () => {
    const body = grid((x, y) => Math.hypot(x - 30, y - 30) < 24 && Math.hypot(x - 36, y - 30) > 7);
    const lines = outlineOf(body, w, h);
    expect(lines).toHaveLength(2);
    expect(filled(lines, 15, 30)).toBe(true);
    expect(filled(lines, 36, 30)).toBe(false);
    expect(filled(lines, 2, 2)).toBe(false);
    // A few points say it: one of these goes with every frame.
    expect(lines.flat().length / 2).toBeLessThan(60);
  });

  it("reaches the edge, keeps two apart, and drops crumbs", () => {
    const two = grid((x, y) => x < 20 || (x > 40 && y > 10) || (x === 30 && y === 30));
    const lines = outlineOf(two, w, h);
    expect(lines).toHaveLength(2);
    expect(filled(lines, 1, 1)).toBe(true);
    expect(filled(lines, 30.5, 30.5)).toBe(false);
    expect(
      outlineOf(
        grid(() => false),
        w,
        h,
      ),
    ).toEqual([]);
  });
});

describe("a point on a picture that covers its box", () => {
  it("counts what the box cuts off", () => {
    const natural = { w: 200, h: 100 };
    const box = { x: 10, y: 0, w: 100, h: 100 };
    expect(onCover({ x: 60, y: 50 }, box, natural)).toEqual({ x: 0.5, y: 0.5 });
    expect(onCover({ x: 10, y: 0 }, box, natural)).toEqual({ x: 0.25, y: 0 });
  });
});
