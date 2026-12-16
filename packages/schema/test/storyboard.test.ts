import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lintScene, sceneDuration, validateScene, type Scene } from "../src/index.js";

const file = (name: string) =>
  JSON.parse(readFileSync(new URL(`../../../scenes/${name}`, import.meta.url), "utf8")) as unknown;
const parse = (input: unknown) => {
  const r = validateScene(input);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.scene;
};
const errors = (input: unknown) => {
  const r = validateScene(input);
  return r.ok ? [] : r.errors;
};
const unnamed = (scene: Scene) => ({
  ...scene,
  shots: scene.shots.map((s) => ({ ...s, name: undefined })),
});

const hook = { recipe: "statement", say: "Custom software, shipped" };
const closing = { recipe: "cta", cta: "Let's talk" };
const board = (beats: unknown[]) => ({ format: "16:9", beats });

describe("the promo as a storyboard", () => {
  const story = file("promo.storyboard.json");
  const scene = parse(story);

  it("expands to the same scene as the promo written without frame numbers", () => {
    expect(unnamed(scene)).toEqual(unnamed(parse(file("promo-auto.json"))));
    expect(sceneDuration(scene)).toBe(746);
    expect(lintScene(scene).ok).toBe(true);
  });

  it("is a fraction of the size of the hand-timed scene", () => {
    const size = (name: string) =>
      readFileSync(new URL(`../../../scenes/${name}`, import.meta.url)).length;
    expect(size("promo.storyboard.json") / size("promo.json")).toBeLessThan(0.75);
    expect(JSON.stringify(story)).not.toMatch(/"(from|duration|at)"/);
  });
});

describe("storyboards", () => {
  it("each recipe fills its shot: a statement with a detail is a title and a caption at the bottom", () => {
    const scene = parse(
      board([{ ...hook, detail: "From the first sketch to the store." }, closing]),
    );
    expect(scene.shots[0]?.items.map((it) => [it.component, it.position])).toEqual([
      ["TitleReveal", undefined],
      ["Subtitle", "bottom"],
    ]);
    expect(scene.shots.map((s) => s.name)).toEqual(["Statement", "Closing"]);
  });

  it("a figure carries its source to the scene", () => {
    const scene = parse(
      board([
        hook,
        { recipe: "figure", value: 48273, label: "Active users", source: "Analytics, May 2025" },
        closing,
      ]),
    );
    expect(scene.shots[1]?.items[0]?.source).toBe("Analytics, May 2025");
  });

  it("opens with a hook and ends with a closing", () => {
    expect(errors(board([{ recipe: "list", items: ["One", "Two"] }, closing]))).toEqual([
      { path: "beats.0", message: "A storyboard opens with a hook: the logo or a statement." },
    ]);
    expect(
      errors(board([hook, closing, { recipe: "figure", value: 3 }])).map((e) => e.path),
    ).toEqual(["beats.2", "beats.1"]);
  });

  it("a slot that is wrong is reported at the beat, in the slot's words", () => {
    expect(errors(board([{ recipe: "statement" }, closing])).map((e) => e.path)).toEqual([
      "beats.0.say",
    ]);
    expect(errors(board([hook, { ...closing, color: "red" }])).map((e) => e.path)).toEqual([
      "beats.1",
    ]);
    expect(errors(board([hook, { recipe: "zoom" }, closing])).map((e) => e.path)).toEqual([
      "beats.1.recipe",
    ]);
  });

  it("what the scene refuses is reported at the beat, with the component", () => {
    const r = errors({ ...board([{ ...hook, say: "Ship it 🚀" }, closing]) });
    expect(r[0]?.path).toBe("beats.0");
    expect(r[0]?.message).toMatch(/^TitleReveal: /);
  });
});
