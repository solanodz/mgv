import { describe, expect, it } from "vitest";
import { infront } from "../src/masks.js";

const of = (...v: number[]) => Uint8Array.from(v);

describe("who is in front of a thing pointed at", () => {
  it("isn't the thing itself, taken for somebody while nothing moved", () => {
    const first = infront(of(255, 255, 255), [of(0, 0, 0)], of(80, 90, 100), null);
    const then = infront(of(255, 255, 255), [of(255, 255, 255)], of(82, 88, 101), first.clear);
    expect([...then.mask]).toEqual([255, 255, 255]);
  });
  it("is the hand that came, where the picture changed", () => {
    const { mask } = infront(of(255, 255), [of(255, 255)], of(200, 90), of(80, 90));
    expect([...mask]).toEqual([0, 255]);
  });
  it("is the hand that comes slowly too", () => {
    let clear: Uint8Array | null = of(80);
    let mask = of(255);
    for (const light of [88, 96, 104])
      ({ mask, clear } = infront(of(255), [of(255)], of(light), clear));
    expect(clear).not.toBeNull();
    expect([...mask]).toEqual([255]);
    ({ mask } = infront(of(255), [of(255)], of(130), clear));
    expect([...mask]).toEqual([0]);
  });
});
