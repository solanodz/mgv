import { describe, expect, it } from "vitest";
import {
  alone,
  boxOf,
  fill,
  narrower,
  overlap,
  pieces,
  resized,
  soft,
  steadied,
  voted,
  whole,
  wider,
  without,
  type Mask,
} from "../src/masks.js";

const size = { w: 64, h: 48 };
const mask = (on: (x: number, y: number) => boolean): Mask =>
  Uint8Array.from({ length: size.w * size.h }, (_, i) =>
    on(i % size.w, Math.floor(i / size.w)) ? 255 : 0,
  );
const inside = (x0: number, y0: number, x1: number, y1: number) => (x: number, y: number) =>
  x >= x0 && x < x1 && y >= y0 && y < y1;
const count = (m: Mask) => m.reduce((n, v) => n + (v > 127 ? 1 : 0), 0);

describe("a mask", () => {
  it("keeps its place and its values at another size", () => {
    const flat = resized(new Uint8Array(size.w * size.h).fill(90), size, { w: 17, h: 101 });
    expect(flat.every((v) => Math.abs(v - 90) < 0.01)).toBe(true);
    const big = { w: 128, h: 96 };
    const box = boxOf(Uint8Array.from(resized(mask(inside(16, 12, 32, 36)), size, big)), big)?.box;
    expect(box).toEqual([0.25, 0.25, 0.25, 0.5]);
    // Four numbers a pixel in, the first three out.
    const rgba = Uint8Array.from({ length: 16 }, (_, i) => [10, 20, 30, 255][i % 4] ?? 0);
    expect([...resized(rgba, { w: 2, h: 2 }, { w: 1, h: 1 }, 3, 4)].map(Math.round)).toEqual([
      10, 20, 30,
    ]);
  });

  it("grows and shrinks by as much as it is told, up to the frame's edge", () => {
    const m = mask(inside(10, 10, 20, 20));
    expect(count(wider(m, size, 3))).toBe(16 * 16);
    expect(count(narrower(m, size, 3))).toBe(4 * 4);
    expect(count(wider(mask(inside(0, 0, 5, 5)), size, 2))).toBe(7 * 7);
    expect(count(wider(mask(inside(60, 44, 64, 48)), size, 2))).toBe(6 * 6);
  });

  it("is softened without getting lighter, or fading at the frame's edge", () => {
    expect(soft(new Uint8Array(size.w * size.h).fill(200), size, 3).every((v) => v === 200)).toBe(
      true,
    );
  });

  it("loses crumbs and pinholes, and keeps the gap a body leaves", () => {
    const body = inside(4, 4, 44, 44);
    const it = whole(
      mask((x, y) => (body(x, y) && !inside(8, 8, 12, 12)(x, y)) || inside(56, 8, 60, 12)(x, y)),
      size,
    );
    expect(count(it)).toBe(40 * 40);
    const gap = mask((x, y) => body(x, y) && !inside(16, 16, 32, 32)(x, y));
    expect(count(whole(gap, size))).toBe(40 * 40 - 16 * 16);
  });

  it("comes in pieces, the largest first", () => {
    const two = mask((x, y) => inside(0, 0, 8, 8)(x, y) || inside(32, 8, 56, 40)(x, y));
    expect(pieces(two, size, 0.01).map((p) => count(p.mask))).toEqual([24 * 32, 64]);
    expect(pieces(two, size, 0.05)).toHaveLength(1);
  });

  it("is as like another as what they share", () => {
    const a = mask(inside(0, 0, 10, 10));
    expect(overlap(a, a)).toBe(1);
    expect(overlap(a, mask(inside(5, 0, 15, 10)))).toBeCloseTo(1 / 3);
    expect(
      overlap(
        mask(() => false),
        mask(() => false),
      ),
    ).toBe(0);
  });

  it("goes by what two of three looks say", () => {
    const [a, b, c] = [[255], [0], [200]].map((v) => Uint8Array.from(v)) as [Mask, Mask, Mask];
    expect(voted([a, b, c])[0]).toBe(200);
    expect(voted([a])[0]).toBe(255);
  });

  it("holds where the picture is still, changes where it moved, and arrives", () => {
    const one = (v: number) => Uint8Array.of(v);
    expect(steadied(one(255), one(0), one(80), one(81))[0]).toBeGreaterThan(220);
    expect(steadied(one(255), one(0), one(80), one(120))[0]).toBe(0);
    for (const to of [0, 255]) {
      let known: Mask = one(255 - to);
      for (let i = 0; i < 90; i++) known = steadied(known, one(to), one(80), one(80));
      expect(known[0]).toBe(to);
    }
  });
});

describe("a picture with someone taken out", () => {
  const frame = Uint8Array.from({ length: size.w * size.h * 4 }, (_, i) => {
    const x = (i >> 2) % size.w;
    const y = Math.floor((i >> 2) / size.w);
    if (i % 4 === 3) return 255;
    return inside(20, 12, 40, 36)(x, y) ? 250 : 40;
  });
  const at = (b: Uint8Array, x: number, y: number) => [
    ...b.subarray((y * size.w + x) * 4, (y * size.w + x) * 4 + 4),
  ];

  it("is filled from around them, and is as it was elsewhere", () => {
    const back = without(frame, mask(inside(19, 11, 41, 37)), size);
    expect(at(back, 30, 24)).toEqual([40, 40, 40, 255]);
    expect(at(back, 2, 2)).toEqual(at(frame, 2, 2));
  });

  it("leaves them alone over nothing, their edge in their own color", () => {
    const m = mask(inside(20, 12, 40, 36));
    m[24 * size.w + 40] = 100;
    const only = alone(frame, m, size);
    expect(at(only, 30, 24)).toEqual([250, 250, 250, 255]);
    expect(at(only, 40, 24)).toEqual([250, 250, 250, 100]);
    expect(at(only, 2, 2)[3]).toBe(0);
  });

  it("doesn't break when there is nothing to fill it from", () => {
    const out = frame.slice();
    fill(out, () => false, size);
    expect(at(out, 5, 5)).toEqual([0, 0, 0, 255]);
  });
});
