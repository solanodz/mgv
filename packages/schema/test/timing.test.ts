import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { holdFrames, lintScene, planScene, sceneDuration, validateScene } from "../src/index.js";

const parse = (input: unknown) => {
  const r = validateScene(input);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.scene;
};
const title = { component: "TitleReveal", props: { text: "Custom software" } };
const subtitle = {
  component: "Subtitle",
  props: { text: "For the web and for video, from the same code." },
};
const badge = { component: "Badge", props: { label: "New" } };
const bg = { component: "Background", props: { variant: "grid" } };

describe("shots without frame numbers", () => {
  it("places the backdrop at 0, the lead at 0 and its support as it lands; the shot lasts its reading", () => {
    const scene = parse({ format: "16:9", shots: [{ items: [bg, title, subtitle] }] });
    const shot = scene.shots[0];
    expect(shot?.items.map((it) => it.from)).toEqual([0, 0, 45]);
    // The subtitle enters at 45, takes 36 and stays 44 more: its ten words, a second at least.
    expect(holdFrames("Subtitle", subtitle.props, 36)).toBe(44);
    expect(shot?.duration).toBe(45 + 36 + 44);
    expect(lintScene(scene).findings).toEqual([]);
  });

  it("a supporting item listed before the lead waits for it, and two supports enter a few frames apart", () => {
    const scene = parse({ format: "16:9", shots: [{ items: [badge, title, subtitle] }] });
    expect(scene.shots[0]?.items.map((it) => `${it.component}@${String(it.from)}`)).toEqual([
      "Badge@45",
      "TitleReveal@0",
      "Subtitle@51",
    ]);
    expect(lintScene(scene).ok).toBe(true);
  });

  it("the cut that takes a shot out is added to it, and a short shot still lasts two seconds", () => {
    const scene = parse({ format: "16:9", shots: [{ items: [title] }, { items: [title] }] });
    // 45 to enter, 30 still, 12 for the content cut; the last shot needs no cut.
    expect(scene.shots.map((s) => s.duration)).toEqual([87, 75]);
    expect(planScene(scene).shots[1]?.cutIn?.kind).toBe("content");
  });

  it("an item's own `from` is kept", () => {
    const scene = parse({ format: "16:9", shots: [{ items: [title, { ...badge, from: 70 }] }] });
    expect(scene.shots[0]?.items.map((it) => it.from)).toEqual([0, 70]);
  });

  it("a shot with a camera keeps its frames, and says so if its duration is missing", () => {
    const r = validateScene({
      format: "16:9",
      shots: [{ camera: [{ at: 10, focus: "center", zoom: 1.2 }], items: [title] }],
    });
    expect(r.ok ? [] : r.errors.map((e) => e.path)).toEqual(["shots.0.duration"]);
    expect(r.ok ? "" : r.errors[0]?.message).toContain("needs its `duration`");
  });

  it("shots with a duration are untouched", () => {
    const scene = parse({ format: "16:9", shots: [{ duration: 120, items: [title, badge] }] });
    expect(scene.shots[0]?.items.map((it) => it.from)).toEqual([0, 0]);
  });
});

describe("the promo written without frame numbers", () => {
  const file = (name: string) =>
    parse(JSON.parse(readFileSync(new URL(`../../../scenes/${name}`, import.meta.url), "utf8")));
  const auto = file("promo-auto.json");
  const hand = file("promo.json");

  it("passes the lint, where the hand-timed one fails on reading time", () => {
    expect(lintScene(auto).ok).toBe(true);
    expect(lintScene(hand).findings.filter((f) => f.severity === "error")).toHaveLength(2);
  });

  it("lasts what the hand-timed promo lasts, within a few frames", () => {
    expect(Math.abs(sceneDuration(auto) - sceneDuration(hand))).toBeLessThanOrEqual(6);
  });

  it("each part is within half a second of the hand-timed one where that one passed the lint", () => {
    // Hand-timed lengths, from promo.json. Logo and promise failed reading time; the closing
    // is held to the guide's three seconds.
    const hand = { "How it works": 120, Proof: 90, "Three outputs": 135, Preview: 120 };
    for (const [name, frames] of Object.entries(hand)) {
      const shot = auto.shots.find((s) => s.name === name);
      expect(Math.abs((shot?.duration ?? 0) - frames), name).toBeLessThanOrEqual(15);
    }
    expect(auto.shots.at(-1)?.duration).toBe(90);
  });
});
