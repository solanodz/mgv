import { describe, expect, it } from "vitest";
import {
  CLOSEST,
  closer,
  cutting,
  framed,
  zoomAt,
  zoomMoves,
  type CutNow,
  type Stretch,
} from "../src/index.js";

const film = { by: 0.08, over: 36, joins: false as boolean | number[], joinBy: 0.1, fps: 30 };
const played = (on: Stretch[], frames: number, more: Partial<typeof film> = {}) =>
  Array.from({ length: frames }, (_, f) => zoomAt(f, { ...film, ...more, on }));
/** The most the picture changes from one frame to the next. */
const jump = (zooms: number[]) =>
  Math.max(...zooms.slice(1).map((z, i) => Math.abs(z / (zooms[i] ?? z) - 1)));

describe("moving in on a phrase", () => {
  it("is the video as filmed with nothing to move in on", () => {
    expect(new Set(played([], 100))).toEqual(new Set([1]));
    expect(new Set(played([[40, 40]], 100))).toEqual(new Set([1]));
  });

  it("goes in from its first frame, stays, and is out a move after its last", () => {
    const z = played([[30, 120]], 220);
    expect(z.slice(0, 31).every((v) => v === 1)).toBe(true);
    expect(z.slice(66, 121).every((v) => Math.abs(v - 1.08) < 1e-9)).toBe(true);
    expect(z.slice(156).every((v) => v === 1)).toBe(true);
    // In without a step back, out the same, and never a jolt.
    for (let f = 31; f < 66; f++) expect(z[f]).toBeGreaterThan(z[f - 1] ?? 0);
    for (let f = 122; f < 156; f++) expect(z[f]).toBeLessThan(z[f - 1] ?? 0);
    expect(jump(z)).toBeLessThan(0.0065);
  });

  it("takes its time on a word too short for it, and stays in for the next one near", () => {
    expect(zoomMoves([[10, 14]], 0.08, 36).map((m) => m.at)).toEqual([10, 46]);
    const near = played(
      [
        [0, 60],
        [110, 160],
      ],
      240,
    );
    expect(near.slice(36, 161).every((v) => Math.abs(v - 1.08) < 1e-9)).toBe(true);
    expect(near.at(-1)).toBe(1);
  });

  it("goes from one amount to another without coming out, given in any order", () => {
    const z = played(
      [
        [80, 160, 0.14],
        [0, 70],
      ],
      260,
    );
    expect(z[75]).toBeCloseTo(1.08);
    expect(z[130]).toBeCloseTo(1.14);
    expect(Math.min(...z.slice(36, 160))).toBeGreaterThan(1.079);
    expect(jump(z)).toBeLessThan(0.011);
  });

  it("is never closer than the closest, nor smaller than the video", () => {
    expect(Math.max(...played([[0, 100]], 100, { by: 4, joins: [20] }))).toBe(1 + CLOSEST);
    expect(Math.min(...played([[0, 100]], 200, { by: -1 }))).toBe(1);
  });
});

describe("a change of framing at a join", () => {
  it("changes on the frame of the join, and back at the next", () => {
    const z = played([], 200, { joins: [120, 50] });
    expect([z[49], z[50], z[119], z[120]]).toEqual([1, 1.1, 1.1, 1]);
  });

  it("doesn't flicker when two are nearly together", () => {
    expect([10, 15, 16, 40].map((f) => closer(f, [10, 15, 40], 15))).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });
});

describe("a video with cuts", () => {
  // Out: 60 to 90 and 150 to 210, of 300.
  const by = cutting(
    {
      src: "talk.mp4",
      sound: null,
      out: [
        [2, 3],
        [5, 7],
      ],
    },
    { durationInFrames: 300 },
  );
  /** The zoom on each frame of the film; `from` is where the sequence it is written in starts. */
  const cut = (on: Stretch[], joins: boolean | number[] = false, from = 0) =>
    Array.from({ length: by.length }, (_, f) => {
      const source = by.source(f) ?? 0;
      const now: CutNow = { by, frame: source, shift: f - source };
      return zoomAt(source - from, { ...film, on, joins, cut: now });
    });

  it("says where the film goes on after each, and only there", () => {
    expect(by.joins).toEqual([60, 120]);
    const ends = cutting(
      {
        src: "talk.mp4",
        sound: null,
        out: [
          [0, 1],
          [9, 10],
        ],
      },
      { durationInFrames: 300 },
    );
    expect(ends.joins).toEqual([]);
  });

  it("goes on moving when a cut falls in the middle of a move", () => {
    // In from 45: the cut at 60 is in the middle of it. Out from 140: so is the one at 150.
    const z = cut([[45, 140]]);
    expect(jump(z)).toBeLessThan(0.0065);
    expect(z[45]).toBe(1);
    expect(z[81]).toBeCloseTo(1.08);
    // 140 of the video is 110 of the film.
    expect(z[110]).toBeCloseTo(1.08);
    expect(z[146]).toBeCloseTo(1);
  });

  it("stays on the words it was put on, whatever was cut before them", () => {
    const z = cut([[215, 280]]);
    expect(z[by.at(215)]).toBe(1);
    expect(z[by.at(215) + 1]).toBeGreaterThan(1);
  });

  it("doesn't move in on what was cut whole", () => {
    expect(new Set(cut([[155, 205]]))).toEqual(new Set([1]));
  });

  it("changes the framing at the person's cuts, or only at the ones it is told", () => {
    const all = cut([], true);
    expect([all[59], all[60], all[119], all[120]]).toEqual([1, 1.1, 1.1, 1]);
    const one = cut([], [150]);
    expect([one[60], one[119], one[120], one[179]]).toEqual([1, 1, 1.1, 1.1]);
  });

  it("counts from the sequence it is written in", () => {
    const inside = (on: Stretch[]) => on.map(([a, b]): Stretch => [a - 20, b - 20]);
    expect(cut(inside([[45, 140]]), true, 20)).toEqual(cut([[45, 140]], true));
  });
});

describe("what of the video is in the frame", () => {
  const phone = { width: 1080, height: 1920 };
  const wide = { width: 1920, height: 1080 };
  const looks = [0, 0.02, 0.3, 0.5, 0.71, 1];

  it("is all of it when it has the frame's shape", () => {
    expect(framed(wide, { width: 960, height: 540 }, [0.3, 0.2])).toEqual({
      left: 0,
      top: 0,
      width: 1,
      height: 1,
      face: [0.3, 0.2],
    });
    // A size rounded to whole pixels is still the frame's shape.
    expect(framed({ width: 1080, height: 1918 }, phone, [0.5, 0.5]).height).toBe(1);
  });

  it("never leaves an edge of it in the frame, however close and wherever the face", () => {
    for (const [of, box] of [
      [wide, phone],
      [phone, wide],
      [wide, wide],
      [{ width: 640, height: 480 }, phone],
    ] as const)
      for (const x of looks)
        for (const y of looks)
          for (const zoom of [1, 1.08, 1 + CLOSEST]) {
            const at = framed(of, box, [x, y]);
            for (const [from, size, face] of [
              [at.left, at.width, x],
              [at.top, at.height, y],
            ] as const) {
              // Grown about the face, which stays where it is.
              const pivot = from + size * face;
              expect(pivot + (from - pivot) * zoom).toBeLessThanOrEqual(1e-9);
              expect(pivot + (from + size - pivot) * zoom).toBeGreaterThanOrEqual(1 - 1e-9);
            }
          }
  });

  it("keeps the face in a phone's frame, in the middle when the video reaches", () => {
    for (const x of looks) {
      const [face = -1] = framed(wide, phone, [x, 0.3]).face;
      expect(face).toBeGreaterThanOrEqual(0);
      expect(face).toBeLessThanOrEqual(1);
    }
    expect(framed(wide, phone, [0.3, 0.3]).face[0]).toBeCloseTo(0.5);
    expect(framed(wide, phone, [0.71, 0.3]).face[0]).toBeCloseTo(0.5);
    // A plain crop to the middle would have lost it.
    expect(0.5 + (0.3 - 0.5) * framed(wide, phone, [0.3, 0.3]).width).toBeLessThan(0);
  });
});
