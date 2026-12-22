import { describe, expect, it } from "vitest";
import { deal, hasVision, kept, named, sizeFor, type PartBox } from "../src/cutout.js";

const box: PartBox = [0, 0, 0.5, 0.5];
const small: PartBox = [0.8, 0.8, 0.1, 0.1];

describe("a video taken apart", () => {
  it("is written whole, in even sides, no larger than a film shows", () => {
    expect(sizeFor(1080, 1920)).toEqual({ width: 1080, height: 1920 });
    expect(sizeFor(3840, 2160)).toEqual({ width: 1920, height: 1080 });
    expect(sizeFor(641, 361)).toEqual({ width: 642, height: 362 });
  });

  it("keeps what was pointed at, then people, then things, four at most", () => {
    const found = [
      { kind: "thing" as const, box, seen: 12 },
      { kind: "person" as const, box: small, seen: 12 },
      { kind: "person" as const, box, seen: 12 },
      { kind: "thing" as const, box: small, seen: 12 },
      { kind: "thing" as const, box: small, seen: 1 },
    ];
    const all = kept(found, 12, [small]);
    expect(all).toHaveLength(4);
    expect(all[0]).toEqual({ kind: "thing", box: small, at: small });
    expect(all[1]).toEqual({ kind: "person", box });
    expect(named(all)).toEqual(["thing-1", "person-1", "person-2", "thing-2"]);
  });

  it("leaves out what a single look saw, unless there were few", () => {
    const once = [{ kind: "thing" as const, box, seen: 1 }];
    expect(kept(once, 12, [])).toHaveLength(0);
    expect(kept(once, 2, [])).toHaveLength(1);
  });

  it("deals frames to their layers however the stream is cut", async () => {
    const stream = Buffer.from("aaabbbcccAAABBBCCC");
    for (const cut of [1, 2, 4, 7, 18]) {
      const got = ["", "", ""];
      async function* chunks() {
        for (let i = 0; i < stream.length; i += cut)
          yield await Promise.resolve(stream.subarray(i, i + cut));
      }
      const rounds = await deal(
        chunks(),
        3,
        got.map((_, i) => (b: Buffer) => {
          got[i] = (got[i] ?? "") + b.toString();
        }),
      );
      expect(got).toEqual(["aaaAAA", "bbbBBB", "cccCCC"]);
      expect(rounds).toBe(2);
    }
  });

  it("uses the system's own models only where they tell things apart", () => {
    expect(hasVision("darwin", "23.0.0")).toBe(true);
    expect(hasVision("darwin", "22.6.0")).toBe(false);
    expect(hasVision("linux", "6.8.0")).toBe(false);
    expect(hasVision("win32", "10.0.26100")).toBe(false);
  });
});
