// The drafts the person has seen, and the same film in another shape.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { keepSeen, seenBefore, seenDrafts } from "../src/drafts.ts";
import { askShape, asksForShape, shapeName, shapeOf, shapesAsked } from "../src/shapes.ts";
import { askForShape, type ToolContext } from "../src/tools.ts";

process.env.CUTSIDE_SEAL_KEY = join(mkdtempSync(join(tmpdir(), "seal-")), "seal.key");

let workDir: string;
beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), "drafts-"));
  mkdirSync(join(workDir, "promo"));
});

describe("the drafts the person saw", () => {
  const see = (stamp: string) => {
    const file = join(workDir, "promo", "draft.mp4");
    const source = join(workDir, "promo", "film.tsx");
    writeFileSync(file, `video ${stamp}`);
    writeFileSync(source, `code ${stamp}`);
    const beats = [{ id: "hook", from: 0, to: 60 }];
    keepSeen(workDir, "promo", { stamp, file, source, frames: 60, beats });
  };

  it("are kept whole, the last two, each with its number", () => {
    expect(seenDrafts(workDir, "promo")).toEqual([]);
    see("a");
    expect(seenBefore(workDir, "promo", "a")).toBeNull();
    // Brought up again, it is the same draft.
    see("a");
    expect(seenDrafts(workDir, "promo")).toHaveLength(1);
    see("b");
    see("c");
    expect(seenDrafts(workDir, "promo").map((d) => [d.n, d.stamp])).toEqual([
      [3, "c"],
      [2, "b"],
    ]);
    const before = seenBefore(workDir, "promo", "c");
    expect(before).toMatchObject({ n: 2, stamp: "b", frames: 60 });
    expect(readFileSync(before?.file ?? "", "utf8")).toBe("video b");
    expect(readFileSync(before?.source ?? "", "utf8")).toBe("code b");
    expect(existsSync(join(workDir, "promo", "seen", "1"))).toBe(false);
  });

  it("skips one that was left half written", () => {
    see("a");
    writeFileSync(join(workDir, "promo", "seen", "1", "seen.json"), "{");
    expect(seenDrafts(workDir, "promo")).toEqual([]);
  });
});

describe("a film in another shape", () => {
  it("is a film of its own, named after the first", () => {
    expect(shapeName("promo", "9:16")).toBe("promo-vertical");
    const long = shapeName("a".repeat(40), "9:16");
    expect(long.length).toBeLessThanOrEqual(41);
    expect(long.endsWith("-vertical")).toBe(true);
  });

  it("is asked for by the person, and a record written by hand doesn't count", () => {
    expect(askShape(workDir, "promo", "1:1")).toBe("promo-square");
    expect(shapeOf(workDir, "promo-square")).toEqual({ of: "promo", shape: "1:1" });
    expect(shapesAsked(workDir, "promo")).toEqual([{ shape: "1:1", film: "promo-square" }]);
    const file = join(workDir, "promo-square", "shape.json");
    const kept = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
    writeFileSync(file, JSON.stringify({ ...kept, of: "other" }));
    expect(shapeOf(workDir, "promo-square")).toBeNull();
    expect(shapesAsked(workDir, "promo")).toEqual([]);
  });

  it("only of a final video, from its page", () => {
    expect(asksForShape({ stamp: "x", shape: "9:16" })).toBe(true);
    expect(asksForShape({ shape: "4:3" })).toBe(false);
    expect(asksForShape({ shape: "toString" })).toBe(false);
    const ctx = { workDir, command: (a: string) => a } as ToolContext;
    expect(askForShape(ctx, "promo", "9:16", false)).toMatchObject({ ok: false });
    expect(askForShape(ctx, "promo", "9:16", true)).toMatchObject({ ok: false });
    expect(shapesAsked(workDir, "promo")).toEqual([]);
  });
});
