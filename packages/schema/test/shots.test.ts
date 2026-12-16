import { describe, expect, it } from "vitest";
import { CUT_TIMING, planScene, sceneDuration, validateScene, type Scene } from "../src/index.js";

const grid = { component: "Background", props: { variant: "grid" } };
const dots = { component: "Background", props: { variant: "dots" } };
const title = (text: string, id?: string) => ({
  component: "TitleReveal",
  ...(id ? { id } : {}),
  props: { text },
});

const parse = (input: unknown): Scene => {
  const r = validateScene(input);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.scene;
};

describe("shots and cuts", () => {
  it("auto: same background → content; different background or logo → zoom", () => {
    const scene = parse({
      format: "16:9",
      shots: [
        { duration: 90, items: [grid, title("One")] },
        { duration: 90, items: [grid, title("Two")] },
        { duration: 90, items: [dots, title("Three")] },
        { duration: 90, items: [{ component: "LogoReveal", props: { text: "Brand" } }] },
      ],
    });
    const plan = planScene(scene);
    expect(plan.shots.map((s) => s.cutIn?.kind ?? null)).toEqual([null, "content", "zoom", "zoom"]);
  });

  it("shots overlap by the length of their cut and the scene gets shorter by that much", () => {
    const scene = parse({
      format: "16:9",
      shots: [
        { duration: 90, items: [grid, title("One")] },
        { duration: 90, items: [dots, title("Two")] },
      ],
    });
    const plan = planScene(scene);
    const overlap = CUT_TIMING.zoom.overlap;
    expect(plan.shots[1]?.start).toBe(90 - overlap);
    expect(sceneDuration(scene)).toBe(180 - overlap);
  });

  it("a shared background is drawn once across the shots", () => {
    const scene = parse({
      format: "16:9",
      shots: [
        { duration: 90, items: [grid, title("One")] },
        { duration: 90, items: [grid, title("Two")] },
      ],
    });
    const plan = planScene(scene);
    expect(plan.layers).toHaveLength(1);
    expect(plan.layers[0]?.duration).toBe(sceneDuration(scene));
    expect(plan.shots.every((s) => s.backdrop.length === 0)).toBe(true);
  });

  it("with a content cut, items exit on their own: the title in reverse; in the last shot they stay", () => {
    const scene = parse({
      format: "16:9",
      shots: [
        {
          duration: 90,
          items: [grid, title("One"), { component: "Counter", props: { value: 3 } }],
        },
        { duration: 90, items: [grid, title("Two")] },
      ],
    });
    const [first, last] = planScene(scene).shots;
    expect(first?.stage.map((p) => p.exit?.kind)).toEqual(["reverse", "soft"]);
    expect(first?.stage[0]?.exit?.start).toBe(90 - CUT_TIMING.content.frames);
    expect(last?.stage[0]?.exit).toBeNull();
  });

  it("an explicit cut wins over auto and the shot handles the exit", () => {
    const scene = parse({
      format: "16:9",
      shots: [
        { duration: 90, items: [grid, title("One")] },
        { duration: 90, cut: "push", items: [grid, title("Two")] },
      ],
    });
    const [first, second] = planScene(scene).shots;
    expect(second?.cutIn?.kind).toBe("push");
    expect(first?.stage[0]?.exit).toBeNull();
  });

  it("items without a duration last until the end of the shot", () => {
    const scene = parse({
      format: "16:9",
      shots: [{ duration: 120, items: [{ ...title("One"), from: 20 }] }],
    });
    expect(planScene(scene).shots[0]?.stage[0]?.duration).toBe(100);
  });
});

describe("shot and camera validation", () => {
  const errors = (input: unknown) => {
    const r = validateScene(input);
    return r.ok ? [] : r.errors.map((e) => `${e.path}: ${e.message}`);
  };

  it("requires at least one shot or layer", () => {
    expect(errors({ format: "16:9" })[0]).toContain("at least one shot");
  });

  it("the camera only targets ids in the shot and its moves don't overlap", () => {
    const out = errors({
      format: "16:9",
      shots: [
        {
          duration: 90,
          items: [title("One", "title")],
          camera: [
            { at: 10, duration: 30, target: "other" },
            { at: 20, zoom: 2 },
            { at: 80, duration: 20, focus: "top" },
          ],
        },
      ],
    });
    expect(out.some((e) => e.includes('id "other"'))).toBe(true);
    expect(out.some((e) => e.includes("camera.1.at"))).toBe(true);
    expect(out.some((e) => e.includes("camera.2.duration"))).toBe(true);
  });

  it("rejects target and focus together, and zoom out of range", () => {
    const out = errors({
      format: "16:9",
      shots: [
        {
          duration: 90,
          items: [title("One", "title")],
          camera: [
            { at: 0, target: "title", focus: "top" },
            { at: 40, zoom: 1001 },
          ],
        },
      ],
    });
    expect(out.some((e) => e.includes("`target` or `focus`"))).toBe(true);
    expect(out.some((e) => e.includes("camera.1.zoom"))).toBe(true);
  });

  it("an item can't run past the shot", () => {
    const out = errors({
      format: "16:9",
      shots: [{ duration: 60, items: [{ ...title("One"), from: 30, duration: 60 }] }],
    });
    expect(out.some((e) => e.includes("items.0.duration"))).toBe(true);
  });
});

describe("cursor", () => {
  it("continues in the next shot from where it stopped", () => {
    const r = validateScene({
      format: "16:9",
      shots: [
        {
          duration: 90,
          items: [title("One", "one")],
          cursor: [
            { at: 10, target: "one", click: true },
            { at: 50, focus: { x: 0.9, y: 0.5 } },
          ],
        },
        { duration: 90, cut: "push", items: [title("Two")], cursor: [{ at: 20, focus: "center" }] },
      ],
    });
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    const [a, b] = planScene(r.scene).shots;
    expect(a?.cursorHandoff).toBe(true);
    expect(b?.cursorStart).toEqual([0.9, 0.5]);
  });

  it("each move goes to target or focus, and the click takes up its time", () => {
    const r = validateScene({
      format: "16:9",
      shots: [
        {
          duration: 90,
          items: [title("One", "one")],
          cursor: [
            { at: 0, duration: 20, target: "one", click: true },
            { at: 24, focus: "top" },
            { at: 60 },
          ],
        },
      ],
    });
    const out = r.ok ? [] : r.errors.map((e) => `${e.path}: ${e.message}`);
    expect(out.some((e) => e.includes("cursor.1.at"))).toBe(true);
    expect(out.some((e) => e.includes("exactly one of the two"))).toBe(true);
  });
});

describe("cutFrames", () => {
  it("lengthens the cut and the overlap, and the scene gets shorter by that much", () => {
    const scene = parse({
      format: "16:9",
      shots: [
        { duration: 90, items: [grid, title("One")] },
        { duration: 90, cutFrames: 30, items: [dots, title("Two")] },
      ],
    });
    const [, second] = planScene(scene).shots;
    expect(second?.cutIn).toEqual({ kind: "zoom", frames: 30 });
    expect(second?.start).toBe(60);
    expect(sceneDuration(scene)).toBe(150);
  });
});
