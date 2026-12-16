import { existsSync } from "node:fs";
import { join } from "node:path";
import { SOUND_IDS, validateFilm } from "@repo/schema";
import { describe, expect, it } from "vitest";
import { SFX, soundPlan } from "../src/sfx.js";

const film = (sound?: unknown) => {
  const r = validateFilm({
    kind: "film",
    concept: { idea: "A test of the sound placed on moments", structure: "builds-itself" },
    reference: "example",
    motion: { ease: "ease-out" },
    ...(sound === undefined ? {} : { sound }),
    scenes: [
      {
        id: "hook",
        duration: 60,
        children: [
          {
            type: "text",
            text: "Ship faster",
            frame: { x: 100, y: 100, w: 1000, h: 200 },
            font: { family: "Inter", size: 120, weight: 600 },
            color: "#ffffff",
            enter: { at: 0, scale: 1.6, duration: 20 },
          },
        ],
        transition: { kind: "push", duration: 20 },
      },
      {
        id: "two",
        duration: 60,
        children: [
          {
            type: "text",
            text: "Quietly",
            frame: { x: 100, y: 100, w: 1000, h: 200 },
            font: { family: "Inter", size: 60, weight: 400 },
            color: "#ffffff",
          },
        ],
      },
    ],
  });
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.film;
};

describe("sound effects", () => {
  it("have one file for every sound in the catalog, and no other", () => {
    expect(Object.keys(SFX).sort()).toEqual([...SOUND_IDS].sort());
  });

  it("let a film swap the sound of a moment and add its own", () => {
    const plan = soundPlan(
      film({
        swap: [{ scene: "hook", moment: "land", sound: "impact-deep-hard" }],
        add: [{ scene: "two", at: 30, sound: "shimmer-short-soft", volume: 0.5 }],
      }),
    );
    expect(plan.map((p) => p.id).sort()).toEqual(
      ["impact-deep-hard", "shimmer-short-soft", "whoosh-medium-soft"].sort(),
    );
    // "two" starts at frame 40 (60 - its 20-frame handoff); the shimmer meets frame 30 of it.
    const added = plan.find((p) => p.id === "shimmer-short-soft");
    expect(added?.volume).toBe(0.5);
    expect(added?.from).toBe(70);
  });

  it("keep the added sounds when effects are off", () => {
    const plan = soundPlan(
      film({ effects: false, add: [{ scene: "hook", at: 0, sound: "boom-hit-soft" }] }),
    );
    expect(plan.map((p) => p.id)).toEqual(["boom-hit-soft"]);
  });

  it("refuse sounds that aren't ours, scenes that don't exist and moments a scene lacks", () => {
    const check = (sound: unknown) => !validateFilm({ ...film(), sound }).ok;
    expect(check({ add: [{ scene: "hook", at: 0, sound: "airhorn" }] })).toBe(true);
    expect(check({ add: [{ scene: "nope", at: 0, sound: "boom-hit-soft" }] })).toBe(true);
    expect(check({ add: [{ scene: "hook", at: 90, sound: "boom-hit-soft" }] })).toBe(true);
    expect(check({ swap: [{ scene: "two", moment: "handoff", sound: "swish-soft" }] })).toBe(true);
    expect(check({ swap: [{ scene: "hook", moment: "handoff", sound: "swish-soft" }] })).toBe(
      false,
    );
  });

  it("ship every sound the plan can choose", () => {
    for (const id of Object.keys(SFX)) {
      expect(
        existsSync(join(import.meta.dirname, "../../../apps/studio/public/sfx", `${id}.wav`)),
      ).toBe(true);
    }
  });

  it("slam the first landing as it settles and move with each handoff", () => {
    const plan = soundPlan(film());
    expect(plan.map((p) => p.id)).toEqual(["cinematic-slam-big", "whoosh-medium-soft"]);
    // It settles at frame 10; the slam's sync point is 0.011 s in.
    expect(plan[0]?.from).toBe(10);
    // A 20-frame push (0.67 s) peaks at frame 50; the medium whoosh peaks 0.23 s (7 frames) in.
    expect(plan[1]?.from).toBe(43);
  });

  it("stay silent when effects are off", () => {
    expect(soundPlan(film({ effects: false }))).toEqual([]);
  });

  it("tap on every word of a line entering word by word", () => {
    const f = film();
    const [hook, two] = f.scenes;
    if (!hook || !two) throw new Error("scenes");
    const line = {
      ...two.children[0],
      text: "it writes the way",
      byWord: 5,
      enter: { at: 0, scale: 1.3, duration: 20 },
    };
    const plan = soundPlan({ ...f, scenes: [hook, { ...two, children: [line] }] } as typeof f);
    expect(plan.filter((p) => p.id === "click-tap-soft")).toHaveLength(4);
  });
});
