import { safeAreaFor } from "@repo/tokens";
import { describe, expect, it } from "vitest";
import { captionsPlace, drawnUnder, safeMessage, wordsUnder } from "../src/index.js";

const frame = { w: 1080, h: 1920 };
const box = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });
const place = (apps: string[], longest = 6) =>
  captionsPlace(safeAreaFor(apps, 1080, 1920), 1080, 1920, longest);
const words = (
  row: ReturnType<typeof box>,
  apps = ["tiktok"],
  more: { behind?: boolean; size?: number } = {},
) => wordsUnder({ rows: [row], size: 50, ...more }, apps, frame);

describe("where captions go", () => {
  it("is up to them with no app", () => {
    expect(place([])).toBeNull();
    // Nor in a film no app shows whole.
    expect(captionsPlace(safeAreaFor(["tiktok"], 1920, 1080), 1920, 1080)).toBeNull();
  });

  it("is over the description and beside the buttons, in every app chosen", () => {
    for (const apps of [["instagram"], ["tiktok"], ["youtube"], ["instagram", "tiktok"]]) {
      const at = place(apps);
      if (!at) throw new Error("no place");
      const line = box(at.left, 1920 - at.bottom - 90, 1080 - at.left - at.right, 90);
      expect(words(line, apps)).toEqual([]);
      expect(line.w).toBeGreaterThan(500);
    }
  });

  it("keeps the height a film gives them, and takes in only their sides", () => {
    const at = (top: number) =>
      captionsPlace(safeAreaFor(["tiktok"], 1080, 1920), 1080, 1920, 6, top);
    // Over the buttons they have the whole width; beside them, not.
    expect(at(300)).toMatchObject({ left: expect.closeTo(75.6) as number, right: 150 });
    expect(at(800)).toMatchObject({ left: expect.closeTo(75.6) as number, right: 200 });
  });

  it("makes the letters smaller only for a word that wouldn't fit", () => {
    expect(place(["tiktok"], 6)?.most).toBeGreaterThan(80);
    expect(place(["tiktok"], 18)?.most).toBeLessThan(60);
  });
});

describe("what an app covers", () => {
  it("is found on words, with the app and the part", () => {
    expect(words(box(300, 60, 400, 60))).toEqual([{ app: "tiktok", parts: ["top"] }]);
    expect(words(box(300, 1500, 400, 60), ["instagram", "tiktok"])).toEqual([
      { app: "instagram", parts: ["bottom"] },
      { app: "tiktok", parts: ["bottom"] },
    ]);
    // Beside the buttons of one app, and not of the other.
    const right = box(560, 900, 370, 60);
    expect(words(right, ["instagram", "tiktok"])).toEqual([{ app: "tiktok", parts: ["buttons"] }]);
    const said = safeMessage(words(right), ["tiktok"], frame);
    expect(said).toContain("TikTok (the buttons on the right)");
    expect(said).toContain("x 65 to 930 and y 240 to 1480, and only up to x 880 from y 780 down");
  });

  it("is nothing with no app, in the free space, or for the room around the letters", () => {
    expect(words(box(300, 60, 400, 60), [])).toEqual([]);
    expect(words(box(200, 600, 600, 60))).toEqual([]);
    expect(words(box(300, 230, 400, 60))).toEqual([]);
  });

  it("isn't found on large words partly behind the person, unless most of them is covered", () => {
    const wide = box(60, 800, 960, 180);
    expect(words(wide)).not.toEqual([]);
    expect(words(wide, ["tiktok"], { behind: true, size: 178 })).toEqual([]);
    expect(words(wide, ["tiktok"], { behind: true, size: 50 })).not.toEqual([]);
    expect(words(box(60, 1400, 960, 180), ["tiktok"], { behind: true, size: 178 })).not.toEqual([]);
  });

  it("is found on a drawing or a small picture, and not on what fills the frame", () => {
    expect(drawnUnder([box(480, 130, 130, 160)], ["tiktok"], frame)).toEqual([
      { app: "tiktok", parts: ["top"] },
    ]);
    // The video, a wide picture, and one that comes in from the edge.
    expect(drawnUnder([box(0, 0, 1080, 1920)], ["tiktok"], frame)).toEqual([]);
    expect(drawnUnder([box(40, 100, 1000, 900)], ["tiktok"], frame)).toEqual([]);
    expect(drawnUnder([box(0, 100, 300, 300)], ["tiktok"], frame)).toEqual([]);
    // One that only touches what is covered.
    expect(drawnUnder([box(400, 220, 300, 300)], ["tiktok"], frame)).toEqual([]);
  });
});
