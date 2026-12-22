import { insetOf, nearestIn, partsAt } from "../src/code-inspect.js";
import {
  apart,
  gapped,
  inPaintOrder,
  saying,
  straight,
  stretches,
  takes,
} from "../src/code-layers.js";
import { overIt } from "../src/code-parts.js";
import { backgroundTiming, deviceMockupTiming, subtitleTiming } from "@repo/core";
import { components } from "@repo/schema";
import { tokens } from "@repo/tokens";
import { describe, expect, it } from "vitest";
import {
  adapters,
  cameraAt,
  cameraEase,
  cameraTransform,
  followKey,
  layerBlur,
  motionBlur,
  moveTarget,
  frameProgress,
  itemProgress,
  safeArea,
  themeStyle,
  transitionStyle,
} from "../src/index.js";

describe("frameProgress", () => {
  it("goes from 0 to 1 over the duration and stays at 1", () => {
    expect(frameProgress(0, 45)).toBe(0);
    expect(frameProgress(22.5, 45)).toBe(0.5);
    expect(frameProgress(45, 45)).toBe(1);
    expect(frameProgress(59, 45)).toBe(1);
    expect(frameProgress(-3, 45)).toBe(0);
  });
});

describe("itemProgress", () => {
  it("linear enter, background across the item and spring without bounce", () => {
    expect(itemProgress(18, subtitleTiming, 90, 30)).toBe(0.5);
    expect(itemProgress(45, backgroundTiming, 90, 30)).toBe(0.5);
    let prev = 0;
    for (let f = 0; f <= 60; f++) {
      const p = itemProgress(f, deviceMockupTiming, 90, 30);
      expect(p).toBeGreaterThanOrEqual(prev);
      expect(p).toBeLessThanOrEqual(1);
      prev = p;
    }
    expect(prev).toBeGreaterThan(0.99);
  });
});

describe("registry", () => {
  it("has one adapter per schema component", () => {
    expect(Object.keys(adapters).sort()).toEqual(Object.keys(components).sort());
  });

  it("the schema minimum duration covers the component enter", () => {
    for (const [name, meta] of Object.entries(components)) {
      const { timing } = adapters[name as keyof typeof adapters];
      if (timing.mode === "enter" && timing.driver === "linear") {
        expect(meta.minDurationInFrames, name).toBeGreaterThanOrEqual(timing.enterFrames);
      }
    }
  });
});

describe("transitionStyle", () => {
  it("fade on enter and exit, and nothing in between", () => {
    expect(transitionStyle("fade", "fade", 0, 60)).toEqual({ opacity: 0 });
    expect(transitionStyle("fade", "fade", 30, 60)).toEqual({});
    expect(transitionStyle("fade", "fade", 59, 60)).toEqual({ opacity: 0 });
    expect(transitionStyle("none", "none", 0, 60)).toEqual({});
  });

  it("wipe and slide-up", () => {
    expect(transitionStyle("wipe", "none", 0, 60)).toEqual({ clipPath: "inset(0 100% 0 0)" });
    expect(transitionStyle("slide-up", "none", 0, 60)).toEqual({
      opacity: 0,
      transform: "translateY(48px)",
    });
    expect(transitionStyle("none", "slide-up", 59, 60)).toEqual({
      opacity: 0,
      transform: "translateY(-48px)",
    });
  });
});

describe("themeStyle", () => {
  it("exposes each theme color as a CSS variable", () => {
    const style = themeStyle("light") as Record<string, string>;
    expect(style["--bg"]).toBe(tokens.color.light.bg);
    expect(style["--on-accent"]).toBe(tokens.color.light.onAccent);
    expect(style["--font-display"]).toContain("Funnel Display");
  });

  it("the accent replaces accent and focus", () => {
    const style = themeStyle("dark", "#ff6a2b") as Record<string, string>;
    expect(style["--accent"]).toBe("#ff6a2b");
    expect(style["--focus"]).toBe("#ff6a2b");
  });
});

describe("safeArea", () => {
  it("uses each format's safe margins", () => {
    expect(safeArea("9:16")).toEqual({ padding: "160px 64px 240px" });
    expect(safeArea("16:9")).toEqual({ padding: "54px 96px 54px" });
  });
});

describe("camera", () => {
  const W = 1920;
  const H = 1080;
  const rects = new Map([["chart", { x: 1200, y: 600, w: 480, h: 270 }]]);

  it("without moves it stays on the wide shot", () => {
    expect(cameraAt([], 30, W, H, rects)).toEqual({ zoom: 1, fx: 960, fy: 540 });
  });

  it("with a target and no zoom it frames the item at 70% of the frame, capped", () => {
    const to = moveTarget(
      { at: 0, duration: 24, target: "chart", ease: "snap", follow: false },
      W,
      H,
      rects,
    );
    expect(to.fx).toBe(1440);
    expect(to.fy).toBe(735);
    expect(to.zoom).toBeCloseTo(Math.min((W * 0.7) / 480, (H * 0.7) / 270), 5);
  });

  it("arrives with ease-in-out and returns to the wide shot with an empty move", () => {
    const moves = [
      {
        at: 0,
        duration: 20,
        zoom: 2,
        focus: "top-left" as const,
        ease: "snap" as const,
        follow: false,
      },
      { at: 40, duration: 20, ease: "snap" as const, follow: false },
    ];
    expect(cameraAt(moves, 10, W, H, rects).zoom).toBeCloseTo(Math.pow(2, cameraEase(0.5)), 5);
    expect(cameraAt(moves, 30, W, H, rects)).toEqual({ zoom: 2, fx: 480, fy: 270 });
    expect(cameraAt(moves, 60, W, H, rects)).toEqual({ zoom: 1, fx: 960, fy: 540 });
  });

  it("a deep zoom-in never bounces: the target heads for the center every frame", () => {
    const moves = [
      { at: 0, duration: 40, zoom: 1000, target: "chart", ease: "smooth" as const, follow: false },
    ];
    let last = Infinity;
    for (let f = 0; f <= 40; f++) {
      const s = cameraAt(moves, f, W, H, rects);
      // Screen distance from the target's center to the frame's center.
      const off = Math.hypot((1440 - s.fx) * s.zoom, (735 - s.fy) * s.zoom);
      expect(off).toBeLessThanOrEqual(last + 1e-6);
      last = off;
    }
  });

  it("motion blur: zero when still, capped on a fast move", () => {
    const still = { zoom: 1.4, fx: 960, fy: 540 };
    expect(motionBlur(still, still, W, H)).toBe(0);
    expect(motionBlur({ zoom: 1, fx: 960, fy: 540 }, { zoom: 1.3, fx: 960, fy: 540 }, W, H)).toBe(
      5,
    );
  });

  it("motion blur: a slow push-in at high zoom barely blurs; the blur is compensated for scale", () => {
    const a = { zoom: 5, fx: 960, fy: 540 };
    const b = { zoom: 5.075, fx: 960, fy: 540 };
    expect(motionBlur(a, b, W, H)).toBeLessThan(1);
    expect(layerBlur(5, 5)).toBe(1);
    expect(layerBlur(3, 1)).toBe(3);
  });

  it("never shows outside the frame: a focus in a corner shifts just enough", () => {
    expect(cameraTransform({ zoom: 2, fx: 0, fy: 0 }, W, H)).toBe("translate(0px, 0px) scale(2)");
    expect(cameraTransform({ zoom: 2, fx: W, fy: H }, W, H)).toBe(
      "translate(-1920px, -1080px) scale(2)",
    );
    expect(cameraTransform({ zoom: 2, fx: 960, fy: 540 }, W, H)).toBe(
      "translate(-960px, -540px) scale(2)",
    );
  });
});

describe("follow", () => {
  const W = 1920;
  const H = 1080;
  it("with follow it uses the point measured in the frame; without one, the item box", () => {
    const base = new Map([["prompt", { x: 400, y: 500, w: 1100, h: 80 }]]);
    const move = {
      at: 0,
      duration: 1,
      target: "prompt",
      zoom: 3,
      ease: "snap" as const,
      follow: true,
    };
    expect(moveTarget(move, W, H, base).fx).toBe(950);
    const live = new Map([...base, [followKey("prompt"), { x: 700, y: 520, w: 0, h: 40 }]]);
    expect(moveTarget(move, W, H, live)).toEqual({ zoom: 3, fx: 700, fy: 540 });
  });
});

describe("what a frame is made of", () => {
  const box = { x: 0, y: 0, w: 100, h: 50 };
  it("goes bottom to top, by what was seen over what", () => {
    expect(inPaintOrder(3, [])).toEqual([0, 1, 2]);
    expect(inPaintOrder(3, [[0, 2], [1]])).toEqual([1, 2, 0]);
    // Each over the other somewhere: still every one, once.
    expect(
      inPaintOrder(2, [
        [0, 1],
        [1, 0],
      ]).sort(),
    ).toEqual([0, 1]);
  });
  it("says one thing once: a card its video fills is the video", () => {
    const card = { kind: "drawing" as const, name: "card", box };
    const video = { kind: "media" as const, name: "a.mp4", box: { ...box, w: 101 } };
    const words = { kind: "words" as const, name: "hi", box: { ...box, w: 40 } };
    expect(apart([card, video, words]).map((p) => p.name)).toEqual(["a.mp4", "hi"]);
    expect(apart([video, card]).map((p) => p.name)).toEqual(["a.mp4"]);
  });
  it("knows what passes in front of a thing it takes off the frame", () => {
    const element = (...inside: unknown[]) => {
      const e = { contains: (x: unknown) => x === e || inside.includes(x) };
      return e as unknown as Element;
    };
    const [letters, person, other] = [element(), element(), element()];
    const piece = (name: string, els: Element[]) => ({ kind: "words" as const, name, box, els });
    const card = piece("card", [element(letters)]);
    const all = [
      card,
      piece("its words", [letters]),
      piece("person", [person]),
      piece("caption", [other]),
    ];
    const over = (of: number, taken: number[]) => overIt(all, of, taken).map((p) => p.name);
    // Its own words go with a card, and the card isn't in front of them.
    expect(over(0, [0])).toEqual(["person", "caption"]);
    expect(over(1, [1])).toEqual(["person", "caption"]);
    // What is taken with it isn't there to cover it.
    expect(over(0, [0, 3])).toEqual(["person"]);
    expect(over(3, [3])).toEqual([]);
  });
  it("parts a line where it is set another way", () => {
    const runs = ["a", "a", "b", "a"].map((look) => ({ look, apart: true }));
    expect(stretches(runs).map((s) => s.length)).toEqual([2, 1, 1]);
  });
  it("keeps a word whole while a wave of color goes through its letters", () => {
    const runs = Array.from("AI Eng").flatMap((text, i, all) =>
      text === " " ? [] : [{ text, look: String(i), apart: i === 0 || all[i - 1] === " " }],
    );
    expect(stretches(runs).map(saying)).toEqual(["AI", "Eng"]);
    expect(saying(runs)).toBe("AI Eng");
  });
  it("tells a new word by the room before it, not by a letter that rose", () => {
    const at = (x: number, y = 0) => ({ x, y, w: 30, h: 70 });
    expect(gapped(at(0), at(30))).toBe(false);
    expect(gapped(at(0), at(30, 16))).toBe(false);
    expect(gapped(at(0), at(47))).toBe(true);
    expect(gapped(at(0), at(0, 80))).toBe(true);
  });
});

describe("what a clip-path leaves of a word", () => {
  const word = { x: 100, y: 50, w: 200, h: 40 };
  it("takes its inset off each side, in pixels or shares", () => {
    expect(insetOf("inset(0px 50% 0px 0px)", word)).toEqual({ x: 100, y: 50, w: 100, h: 40 });
    expect(insetOf("inset(10px 20px round 8px)", word)).toEqual({ x: 120, y: 60, w: 160, h: 20 });
  });
  it("leaves other shapes to hit testing", () => {
    expect(insetOf("circle(50%)", word)).toEqual(word);
  });
});

describe("the size of a thing that is turned", () => {
  it("is found from the room it takes up", () => {
    const line = { w: 400, h: 60 };
    const back = straight(takes(line, -12), -12);
    expect(back?.w).toBeCloseTo(400, 5);
    expect(back?.h).toBeCloseTo(60, 5);
  });
  it("isn't known near 45 degrees, where many sizes take up the same", () => {
    expect(straight(takes({ w: 400, h: 60 }, 45), 45)).toBeNull();
  });
});

describe("what a person pointed at", () => {
  const at = (name: string, depth: number, x: number, y: number, w: number, h: number) => ({
    kind: "words" as const,
    name,
    depth,
    box: { x, y, w, h },
  });
  const photo = at("photo", 5, 0, 0, 1900, 1000);
  const card = at("card", 2, 100, 100, 600, 400);
  const line = at("line", 1, 150, 150, 300, 60);
  const names = (x: number, y: number) =>
    partsAt([photo, card, line], { x, y }, 1920).map((p) => p.name);

  it("is what is on top, even over something smaller", () => {
    const over = { ...photo, depth: 0 };
    expect(partsAt([card, over], { x: 600, y: 400 }, 1920).map((p) => p.name)).toEqual([
      "photo",
      "card",
    ]);
  });

  it("is the words under the point, then what holds them", () => {
    expect(names(200, 180)).toEqual(["line", "card", "photo"]);
    expect(names(600, 400)).toEqual(["card", "photo"]);
  });

  it("is what is near when nothing is under it, and nothing when it is far", () => {
    expect(partsAt([line], { x: 460, y: 180 }, 1920)).toMatchObject([{ name: "line" }]);
    expect(partsAt([line], { x: 900, y: 800 }, 1920)).toEqual([]);
  });

  it("is looked for in the nearest place of a thin line, not only right under the point", () => {
    const thin = { x: 160, y: 690, w: 220, h: 8 };
    expect(nearestIn(thin, { x: 190, y: 688 })).toEqual({ x: 190, y: 694 });
    expect(nearestIn(thin, { x: 500, y: 694 })).toEqual({ x: 376, y: 694 });
  });
});
