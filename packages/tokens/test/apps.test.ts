import { describe, expect, it } from "vitest";
import {
  PUBLISH_APP_IDS,
  coveredBy,
  fitsApps,
  knownApps,
  publishApps,
  safeAreaFor,
} from "../src/index.js";

const [W, H] = [1080, 1920];

describe("what each app covers", () => {
  it("says where its numbers come from and when, and leaves room for a film", () => {
    for (const id of PUBLISH_APP_IDS) {
      const app = publishApps[id];
      expect(app.source.length).toBeGreaterThan(10);
      expect(app.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(W - app.left - app.right).toBeGreaterThan(W / 2);
      expect(H - app.top - app.bottom).toBeGreaterThan(H / 3);
    }
  });

  it("is nothing with no app, and nothing on a film that isn't vertical", () => {
    const none = { apps: [], top: 0, right: 0, bottom: 0, left: 0, buttons: null };
    expect(safeAreaFor([], W, H)).toEqual(none);
    expect(safeAreaFor(undefined, W, H)).toEqual(none);
    expect(safeAreaFor(["tiktok"], 1920, 1080)).toEqual(none);
    expect(safeAreaFor(["tiktok"], 1080, 1080)).toEqual(none);
    expect(coveredBy("tiktok", 1920, 1080)).toEqual([]);
    expect(safeAreaFor(["myspace"], W, H)).toEqual(none);
    expect([fitsApps(W, H), fitsApps(720, 1280), fitsApps(1080, 1350)]).toEqual([
      true,
      true,
      false,
    ]);
  });

  it("of several is the most of each side, so what is left is free in all", () => {
    const all = safeAreaFor([...PUBLISH_APP_IDS].reverse(), W, H);
    expect(all.apps).toEqual(PUBLISH_APP_IDS.map((id) => publishApps[id].name));
    for (const side of ["top", "right", "bottom", "left"] as const)
      expect(all[side]).toBe(Math.max(...PUBLISH_APP_IDS.map((id) => publishApps[id][side])));
    // The widest column, from where the first one starts.
    expect(all.buttons).toEqual({
      width: publishApps.tiktok.buttons.width,
      from: publishApps.tiktok.buttons.from,
    });
    // A column no wider than what another app covers on the right anyway takes nothing more.
    expect(safeAreaFor(["youtube"], W, H).buttons).toBeNull();
  });

  it("is the same part of a film of another size", () => {
    const { top, buttons } = safeAreaFor(["tiktok"], 720, 1280);
    expect([top, buttons]).toEqual([160, { width: 200, from: 560 }]);
  });

  it("comes as boxes that don't overlap and, with the free space, fill the frame", () => {
    const boxes = coveredBy("tiktok", W, H);
    const covered = boxes.reduce((sum, b) => sum + b.w * b.h, 0);
    const { top, right, bottom, left, buttons } = publishApps.tiktok;
    const low = H - bottom;
    const free = (W - left - right) * (low - top) - (buttons.width - right) * (low - buttons.from);
    expect(covered + free).toBe(W * H);
  });

  it("knows the apps of a list once each, in one order", () => {
    expect(knownApps(["tiktok", "nope", "instagram", "tiktok"])).toEqual(["instagram", "tiktok"]);
  });
});
