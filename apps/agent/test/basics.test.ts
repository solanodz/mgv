import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  askedOf,
  type Basics,
  beatsFor,
  chosenBasics,
  type Facts,
  frameFor,
  MOST_BEATS,
  otherShapes,
  redoneBy,
  shapesFor,
} from "../src/basics.ts";
import { saveStart } from "../src/start.ts";
import {
  askBasics,
  chooseAngle,
  chooseBasics,
  chosenOn,
  proposeAngles,
  proposeStory,
  recordBasics,
  startFilm,
  stepsOf,
  waitForChoice,
  writeBrief,
  type ToolContext,
} from "../src/tools.ts";

process.env.CUTSIDE_SEAL_KEY = join(mkdtempSync(join(tmpdir(), "cutside-key-")), "seal.key");

let ctx: ToolContext;
let video: string;
beforeEach(() => {
  const home = mkdtempSync(join(tmpdir(), "cutside-basics-"));
  mkdirSync(join(home, "bundle", "public", "fonts"), { recursive: true });
  video = join(home, "coffee.mov");
  writeFileSync(video, "a video");
  ctx = {
    workDir: join(home, "work"),
    publicDir: () => Promise.resolve(join(home, "bundle", "public")),
    takeVideo: (_: string, to: string, poster: string) => {
      writeFileSync(to, "");
      writeFileSync(poster, "");
      return Promise.resolve({ width: 1920, height: 1080, seconds: 19, sound: true, hdr: false });
    },
  } as unknown as ToolContext;
});

const understood = { statement: "A film about patience.", language: "Spanish" };
const film = (name = "idea") =>
  startFilm(ctx, { name, goal: "film", asked: "A film about patience" });
const edit = (name = "coffee") =>
  startFilm(ctx, { name, goal: "edit", asked: "Put captions on it", videos: [{ path: video }] });
const WIDE: Facts = { edit: true, own: { w: 1920, h: 1080, seconds: 19 } };
const NONE: Facts = { edit: false, own: null };
const basics = (over: Partial<Basics> = {}): Basics => ({
  statement: "A film about patience.",
  places: [],
  length: "auto",
  sound: "muted",
  music: false,
  language: "Spanish",
  tone: [],
  ...over,
});

const angles = ["early", "late"].map((id) => ({
  id,
  message: `Good things take their time, ${id}.`,
  audience: "Anyone in a hurry",
  remember: `The clock of ${id}`,
  evidence: ["They want it about patience", "They call it patience"],
}));
const brief = {
  message: "Good things take their time, early.",
  audience: "Anyone in a hurry",
  promise: "They slow down for a moment.",
  tone: ["calm"],
  evidence: ["patience", "a film", "about patience"].map((quote) => ({
    quote,
    shows: "What they asked",
  })),
  attention: ["The clock of early", "The hand that stops"],
};
const board = (id: string, n: number) => ({
  id,
  title: `Opens on ${id}`,
  beats: Array.from({ length: n }, (_, i) => ({
    id: `beat-${"abcdefghijklmnopqrst".charAt(i)}`,
    role: "hook",
    shows: `What is seen in ${String(i)} of ${id}`,
    carries: i === 1 ? "remember" : "message",
    material: [{ kind: "words", quote: `${id} ${String(i)}` }],
  })),
});
const upToBrief = async () => {
  await proposeAngles(ctx, "idea", angles);
  chooseAngle(ctx, "idea", { angle: "early" });
  expect(writeBrief(ctx, "idea", brief)).toMatchObject({ saved: true });
};

describe("what a film goes by", () => {
  it("has the shape of where it goes, one first and the others after", () => {
    const all = basics({ places: ["feed", "video", "tiktok"] });
    expect(shapesFor(all, NONE)).toEqual(["9:16", "16:9", "1:1"]);
    expect(otherShapes(all, NONE)).toEqual(["16:9", "1:1"]);
    expect(frameFor(all, NONE)).toEqual({ width: 1080, height: 1920 });
    expect(shapesFor(basics(), NONE)).toEqual(["16:9"]);
    // An edit keeps its video's size where the shape is the same.
    const phone: Facts = { edit: true, own: { w: 720, h: 1280, seconds: 9 } };
    expect(frameFor(basics({ places: ["tiktok"] }), phone)).toEqual({ width: 720, height: 1280 });
    const screen = { name: "the lobby", shape: "1:1" as const };
    expect(frameFor(basics({ other: screen }), WIDE)).toEqual({ width: 1080, height: 1080 });
  });

  it("has as many beats as its length holds", () => {
    expect(beatsFor([30, 30])).toEqual([4, 7]);
    expect(beatsFor([5, 5])).toEqual([1, 2]);
    expect(beatsFor([600, 600])[1]).toBe(MOST_BEATS);
  });

  it("does again only what an answer changes", () => {
    const was = basics({ places: ["tiktok"] });
    expect(redoneBy(was, basics({ places: ["tiktok"] }), NONE)).toBeNull();
    expect(redoneBy(was, basics({ places: ["instagram"] }), NONE)).toBeNull();
    expect(redoneBy(was, basics({ places: ["feed"] }), NONE)).toBe("sketches");
    expect(redoneBy(was, { ...was, tone: ["bold"] }, NONE)).toBe("brief");
    expect(redoneBy(was, { ...was, length: 45 }, NONE)).toBe("story");
    expect(redoneBy(was, { ...was, audience: "Nurses" }, NONE)).toBe("message");
  });
});

describe("the questions before a film", () => {
  it("come first: nothing is proposed until the person answers", async () => {
    await film();
    expect(JSON.stringify(await proposeAngles(ctx, "idea", angles))).toContain("ask_basics");
    expect(await waitForChoice(ctx, "idea", { step: "basics" })).toMatchObject({ chosen: false });
    const r = await askBasics(ctx, "idea", {
      ...understood,
      said: ["places", "length"],
      length: 45,
    });
    expect(r).toMatchObject({ proposed: true });
    const html = readFileSync(join(ctx.workDir, ".basics", "idea", "index.html"), "utf8");
    // What was never answered can't be said to be.
    expect(html).toContain('"said":["length"]');
    expect(JSON.stringify(await proposeAngles(ctx, "idea", angles))).toContain("wait_for_choice");
    expect(chooseBasics(ctx, "idea", {})).toMatchObject({ chosen: true, basics: { length: 45 } });
    expect(await proposeAngles(ctx, "idea", angles)).toMatchObject({ proposed: true });
  });

  it("aren't asked of a film from before there were any", async () => {
    await film();
    saveStart(join(ctx.workDir, ".references", "idea"), "film", "A film about patience");
    expect(await proposeAngles(ctx, "idea", angles)).toMatchObject({ proposed: true });
    chooseAngle(ctx, "idea", { angle: "early" });
    // Added to since, it goes on the same way.
    await film();
    expect(writeBrief(ctx, "idea", brief)).toMatchObject({ saved: true });
  });

  it("take what is sent from the page as the person's, and any length", async () => {
    await edit();
    await askBasics(ctx, "coffee", { ...understood, edits: ["captions"] });
    const sent = basics({ places: ["tiktok"], length: [20, 30], sound: "own", edits: ["behind"] });
    expect(recordBasics(ctx, "coffee", sent, "page")).toMatchObject({ ok: true, by: "page" });
    const kept = chosenBasics(ctx.workDir, "coffee");
    expect(kept).toMatchObject({ by: "page", basics: { fit: "whole", length: [20, 30] } });
    expect(chosenOn(ctx, "basics", "coffee")).toEqual(kept?.basics);
    expect(stepsOf(ctx, "story", "coffee").map((s) => s.step)).toEqual(["start"]);
    expect(await waitForChoice(ctx, "coffee", { step: "basics" })).toMatchObject({
      chosen: true,
      frame: { width: 1080, height: 1920 },
    });
    for (const length of [2, 601, [30, 20]])
      expect(recordBasics(ctx, "coffee", { ...sent, length }, "page")).toMatchObject({ ok: false });
    // Written by hand, it isn't theirs from the page.
    const file = join(ctx.workDir, ".basics", "coffee", "basics.json");
    writeFileSync(file, readFileSync(file, "utf8").replaceAll('"tiktok"', '"feed"'));
    expect(chosenBasics(ctx.workDir, "coffee")?.by).toBe("chat");
  });

  it("refuse of a film made anew what only a video has", async () => {
    await film();
    expect(await askBasics(ctx, "idea", { ...understood, sound: "own" })).toMatchObject({
      proposed: false,
      errors: [{ path: "sound" }],
    });
  });

  it("reach every step that goes by them", async () => {
    await film();
    await askBasics(ctx, "idea", understood);
    const r = chooseBasics(ctx, "idea", {
      places: ["instagram"],
      length: 60,
      sound: "voice",
      music: true,
      must: "The word patience",
      tone: ["warm"],
    }) as { next: string };
    expect(r.next).toContain("The word patience");
    const said = (step: Parameters<typeof askedOf>[2]) => askedOf(ctx.workDir, "idea", step);
    expect(said("story")).toContain("60 seconds: 9 to 13 beats");
    expect(said("sketches")).toContain("1080 by 1920");
    expect(said("sketches")).toContain("useSafeArea()");
    expect(said("film")).toContain("as voice");
    expect(said("film")).toContain("as music");
    await proposeAngles(ctx, "idea", angles);
    chooseAngle(ctx, "idea", { angle: "early" });
    expect(writeBrief(ctx, "idea", brief)).toMatchObject({ errors: [{ path: "tone" }] });
    const warm = { ...brief, tone: ["warm", "calm"] };
    expect(writeBrief(ctx, "idea", warm)).toMatchObject({ saved: true });
  });

  it("give a long film more than six beats, and a short one fewer than four", async () => {
    await film();
    await askBasics(ctx, "idea", understood);
    chooseBasics(ctx, "idea", { length: 60 });
    await upToBrief();
    const boards = (n: number) => [board("clock", n), board("hand", n)];
    expect(await proposeStory(ctx, "idea", boards(12))).toMatchObject({ proposed: true });
    expect(await proposeStory(ctx, "idea", boards(MOST_BEATS + 1))).toMatchObject({
      proposed: false,
    });
    expect(await proposeStory(ctx, "idea", boards(2))).toMatchObject({ proposed: false });
    chooseBasics(ctx, "idea", { length: 8 });
    expect(await proposeStory(ctx, "idea", boards(2))).toMatchObject({ proposed: true });
  });

  it("drop, when one changes, only what came from it", async () => {
    await film();
    await askBasics(ctx, "idea", understood);
    chooseBasics(ctx, "idea", {});
    await upToBrief();
    await proposeStory(ctx, "idea", [board("clock", 4), board("hand", 4)]);
    const story = join(ctx.workDir, ".stories", "idea");
    const had = existsSync(story);
    chooseBasics(ctx, "idea", { music: true });
    expect(existsSync(story)).toBe(had);
    expect(chooseBasics(ctx, "idea", { length: 90 }).chosen).toBe(true);
    expect(existsSync(story)).toBe(false);
    const again = chooseBasics(ctx, "idea", { audience: "Nurses on a night shift" }) as {
      next: string;
    };
    expect(again.next).toContain("propose_angles");
  });
});
