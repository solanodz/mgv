import { describe, expect, it } from "vitest";
import { cutting, startsAt, wordOut, type VideoCuts } from "../src/index.js";

const of = (...out: [number, number][]): VideoCuts => ({ src: "talk.mp4", sound: null, out });

describe("a video without what the person cut", () => {
  it("is the same video when nothing was cut", () => {
    const by = cutting(of(), { durationInFrames: 300 });
    expect(by).toMatchObject({ any: false, length: 300 });
    for (const f of [0, 1, 150, 299, 300, 320]) {
      expect(by.at(f)).toBe(f);
      expect(by.source(f)).toBe(f);
      expect(by.kept(f)).toBe(true);
    }
  });

  it("plays every frame that stays once, in order, and none that was cut", () => {
    // 30 to 60 and 120 to 150.
    const by = cutting(of([1, 2], [4, 5]), { durationInFrames: 300 });
    expect(by.length).toBe(240);
    const played = Array.from({ length: by.length }, (_, f) => by.source(f));
    expect(played).toEqual(
      Array.from({ length: 300 }, (_, f) => f).filter(
        (f) => !(f >= 30 && f < 60) && !(f >= 120 && f < 150),
      ),
    );
    // From the video whole to the film, and back.
    for (const f of played) expect(by.source(by.at(f ?? -1))).toBe(f);
    // What was cut is where the film goes on after it.
    expect([by.at(29), by.at(30), by.at(45), by.at(60)]).toEqual([29, 30, 30, 30]);
    expect([by.kept(29), by.kept(30), by.kept(59), by.kept(60)]).toEqual([
      true,
      false,
      false,
      true,
    ]);
    expect(by.at(300)).toBe(by.length);
  });

  it("follows the stretch of the video a film plays", () => {
    // It starts at second 2, in the middle of a cut, and another falls after its end.
    const by = cutting(of([1, 3], [4, 5], [20, 21]), { durationInFrames: 120, trimBefore: 60 });
    expect(by.length).toBe(120 - 30 - 30);
    expect(by.source(0)).toBe(30);
    expect(by.at(120)).toBe(60);
  });

  it("ends where a cut takes its end, and goes on past it otherwise", () => {
    const end = cutting(of([8, 11]), { durationInFrames: 300 });
    expect(end.length).toBe(240);
    expect(end.source(239)).toBe(239);
    expect(end.source(240)).toBeNull();
    const on = cutting(of([1, 2]), { durationInFrames: 300 });
    expect(on.source(270)).toBe(300);
  });

  it("joins cuts that touch or go over each other, and those the film adds", () => {
    const by = cutting(of([1, 2], [2, 3]), {
      durationInFrames: 300,
      without: [
        [80, 100],
        [200, 210],
      ],
    });
    expect(by.length).toBe(300 - 70 - 10);
    expect(by.source(30)).toBe(100);
  });

  it("never plays more of a cut at another rate than its sound is softened for", () => {
    const cut: [number, number] = [31 / 30, 59 / 30];
    for (const fps of [24, 25, 30, 50, 60]) {
      const by = cutting(of(cut), { durationInFrames: 10 * fps, fps });
      const first = by.source(by.at(Math.ceil(cut[1] * fps))) ?? 0;
      // The film leaves the video once it is silent, and comes back while it still is.
      const out = Array.from({ length: 10 * fps }, (_, f) => f).filter((f) => !by.kept(f));
      expect((out[0] ?? 0) / fps).toBeGreaterThanOrEqual(cut[0] - 1e-3);
      expect(((out.at(-1) ?? 0) + 1) / fps).toBeLessThanOrEqual(cut[1] + 1e-3);
      expect(first).toBeGreaterThan(0);
    }
    // Decimals don't lose a frame.
    expect(cutting(of([4.13333, 5.06667]), { durationInFrames: 300 }).length).toBe(300 - 28);
  });

  it("says what is missing", () => {
    expect(() => cutting(undefined, { durationInFrames: 30 })).toThrow(/cuts\["footage/);
    expect(() => cutting(of(), {} as { durationInFrames: number })).toThrow(/durationInFrames/);
  });

  it("knows the words that went with it", () => {
    expect(wordOut({ from: 1, to: 1.4 }, [[1, 2]])).toBe(true);
    // The cut only takes its edge.
    expect(wordOut({ from: 0.5, to: 1.1 }, [[1, 2]])).toBe(false);
    expect(wordOut({ from: 1.9, to: 2.6 }, [[1, 2]])).toBe(false);
  });
});

describe("a sound on a video with cuts", () => {
  const by = cutting(of([1, 2]), { durationInFrames: 300 });
  const now = (frame: number) => {
    const source = by.source(frame) ?? 0;
    return { by, frame: source, shift: frame - source };
  };
  it("starts on its moment, and goes on across a cut", () => {
    expect(startsAt(null, 20, 5)).toBe(20);
    // Before the cut nothing is moved: it starts at 20. After it, all is 30 frames earlier.
    expect(startsAt(now(25), 20, 25)).toBe(20);
    const late = now(40);
    expect(late.shift).toBe(-30);
    expect((startsAt(late, 20, late.frame) ?? 0) + late.shift).toBe(20);
    expect((startsAt(late, 90, late.frame) ?? 0) + late.shift).toBe(60);
  });
  it("is not heard when its moment was cut, and counts from its own sequence", () => {
    expect(startsAt(now(40), 45, now(40).frame)).toBeNull();
    // In a sequence that starts at 80, its frame 10 is 90 of the video.
    const at = now(70);
    expect((startsAt(at, 10, at.frame - 80) ?? 0) + 80 + at.shift).toBe(60);
  });
});
