import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { brandModule } from "../src/code.ts";
import { sizeOf } from "../src/picture-size.ts";
import { namesPage } from "../src/start.ts";
import {
  addImage,
  askBasics,
  chooseAngle,
  chooseBasics,
  chooseMaterial,
  chooseStory,
  getReference,
  proposeAngles,
  proposeStory,
  readPage,
  showMaterial,
  skippedSteps,
  startFilm,
  writeBrief,
  type ToolContext,
} from "../src/tools.ts";

const PNG = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000003200000025808060000009a7682700000000049454e44ae426082",
  "hex",
);

function setup() {
  const home = mkdtempSync(join(tmpdir(), "cutside-start-"));
  const workDir = join(home, "work");
  const fonts = join(home, "bundle", "public", "fonts");
  mkdirSync(fonts, { recursive: true });
  for (const f of ["satoshi-400", "satoshi-500", "funnel-display-latin-700-normal"])
    writeFileSync(join(fonts, `${f}.woff2`), "");
  const video = join(home, "IMG_5288.mov");
  writeFileSync(video, "a video");
  const picture = join(home, "shop.png");
  writeFileSync(picture, PNG);
  const read: string[] = [];
  const ctx = {
    workDir,
    publicDir: () => Promise.resolve(join(home, "bundle", "public")),
    takeVideo: (_: string, to: string, poster: string) => {
      writeFileSync(to, "");
      writeFileSync(poster, "");
      return Promise.resolve({ width: 1080, height: 1920, seconds: 12, sound: true, hdr: false });
    },
    extract: (url: string, dir: string) => {
      read.push(url);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "text.txt"), "Boats by the hour. Leave from the north dock.");
      writeFileSync(
        join(dir, "dna.json"),
        JSON.stringify({
          url,
          colors: { backgrounds: [], text: [] },
          type: [],
          radii: [],
          fonts: [],
          components: [],
          content: null,
          motion: { easings: [], durations: [], reveals: [] },
          media: { images: [], svgs: [], videos: [] },
          measured: null,
          screens: [],
        }),
      );
      return Promise.resolve();
    },
  } as unknown as ToolContext;
  return { ctx, home, video, picture, read, ref: (n: string) => join(workDir, ".references", n) };
}

const EDIT = "Edita este video: subtítulos y la palabra MATE detrás del mate. Usá cutside.";
const brief = {
  message: "A mate is made with patience.",
  audience: "People who drink mate",
  promise: "They see how it is made.",
  tone: ["calm"],
  evidence: [
    { quote: "la palabra MATE detrás del mate", shows: "They want the word behind it" },
    { quote: "A hand pours water into the mate", shows: "What the video is about" },
    { quote: "subtítulos", shows: "They want captions" },
  ],
  attention: ["The water going in", "The word behind the mate"],
};
const beat = (id: string, material: unknown[], carries = "message", role = "hook") => ({
  id,
  role,
  shows: `What is seen in ${id}`,
  carries,
  material,
});

/** The person says what was understood is right, or changes what is given. */
const answer = async (ctx: ToolContext, name: string, choice: object = {}, understood = {}) => {
  const asked = { statement: "A film of what they asked.", language: "English", ...understood };
  expect(await askBasics(ctx, name, asked)).toMatchObject({ proposed: true });
  return chooseBasics(ctx, name, choice) as { chosen: boolean; next: string };
};

describe("what the person asked for", () => {
  it("names a page by its address or its site, and never Cutside's by naming the tool", () => {
    expect(namesPage("a film from https://www.acme.com/pricing", "https://acme.com")).toBe(true);
    expect(namesPage("Make a film of Acme", "https://acme.com")).toBe(true);
    expect(namesPage("un video para Buenos Mates", "https://buenosmates.com.ar")).toBe(true);
    expect(namesPage(EDIT, "https://mgv-films.vercel.app/")).toBe(false);
    expect(namesPage("Use cutside to edit my video", "https://cutside.dev")).toBe(false);
    expect(namesPage("a film of my app on vercel", "https://other.vercel.app")).toBe(false);
    expect(namesPage("a film of cutside.dev", "https://cutside.dev")).toBe(true);
  });

  it("stops at a page nobody named, before reading anything", async () => {
    const { ctx, video, read, ref } = setup();
    const r = await startFilm(ctx, {
      name: "mate",
      goal: "edit",
      asked: EDIT,
      url: "https://mgv-films.vercel.app/",
      videos: [{ path: video }],
    });
    expect(r).toMatchObject({ started: false });
    expect(read).toEqual([]);
    expect(existsSync(ref("mate"))).toBe(false);
  });

  it("asks for the video of an edit, and says which file is wrong", async () => {
    const { ctx, home } = setup();
    expect(await startFilm(ctx, { name: "mate", goal: "edit", asked: EDIT })).toMatchObject({
      started: false,
    });
    const images = [{ path: join(home, "gone.png") }, { path: join(home, "photo.heic") }];
    const r = await startFilm(ctx, { name: "shop", goal: "film", asked: "My shop", images });
    expect(r).toMatchObject({
      started: false,
      errors: [{ path: "images.0" }, { path: "images.1" }],
    });
  });
});

describe("an edit of their video", () => {
  it("goes from what they asked to one plan, with nothing to pick in between", async () => {
    const { ctx, video, ref } = setup();
    const started = (await startFilm(ctx, {
      name: "mate",
      goal: "edit",
      asked: EDIT,
      videos: [{ path: video, label: "El mate" }],
    })) as { media: { videos: { src: string }[] }; format: string; next: string };
    expect(started).toMatchObject({ started: true, goal: "edit", page: null });
    expect(started.format).toContain("1080x1920");
    expect(started.next).toContain("ask_basics");
    expect((await answer(ctx, "mate")).next).toContain("write_brief");
    const src = started.media.videos[0]?.src ?? "";

    expect(await proposeAngles(ctx, "mate", [])).toMatchObject({ proposed: false });
    const saved = writeBrief(ctx, "mate", brief);
    expect(saved).toMatchObject({ saved: true });
    expect(JSON.stringify(saved)).toContain("propose_story");
    expect(await showMaterial(ctx, "mate")).toMatchObject({ shown: false });
    expect(skippedSteps(ctx, "story", "mate")).toEqual(["message", "material"]);

    const story = {
      id: "the-pour",
      title: "The pour, with its words",
      beats: [
        beat("the-mate", [{ kind: "video", src }]),
        beat(
          "the-water",
          [
            { kind: "video", src },
            { kind: "words", quote: "MATE" },
          ],
          "remember",
        ),
      ],
    };
    expect(await proposeStory(ctx, "mate", [story])).toMatchObject({ proposed: true });
    const kept = chooseStory(ctx, "mate", {
      story: "the-pour",
      beats: [{ id: "the-mate" }, { id: "the-water" }],
    });
    expect(kept).toMatchObject({ chosen: true });
    expect(JSON.stringify(kept)).toContain("propose_sketches");
    expect(brandModule(ref("mate"), "mate")).toContain(`"footage": [`);
  });
});

describe("a film with no page", () => {
  it("is told from their pictures, all of them, in two storyboards", async () => {
    const { ctx, picture } = setup();
    const started = (await startFilm(ctx, {
      name: "shop",
      goal: "film",
      asked: "A film for my shop from this photo",
      images: [{ path: picture, label: "The shop" }],
    })) as { media: { images: { src: string; size: string }[] }; next: string };
    expect(started.media.images[0]).toMatchObject({ size: "800x600" });
    expect(started.next).toContain("ask_basics");
    expect((await answer(ctx, "shop")).next).toContain("propose_angles");
    const src = started.media.images[0]?.src ?? "";
    const angle = (id: string) => ({
      id,
      message: `The shop is open, ${id}.`,
      audience: brief.audience,
      remember: `The door of ${id}`,
      evidence: ["The photo shows its open door", "They call it my shop"],
    });
    expect(await proposeAngles(ctx, "shop", [angle("early"), angle("late")])).toMatchObject({
      proposed: true,
    });
    chooseAngle(ctx, "shop", { angle: "early" });
    const its = {
      message: "The shop is open, early.",
      attention: ["The door of early", "The sun"],
    };
    expect(writeBrief(ctx, "shop", { ...brief, ...its })).toMatchObject({ saved: true });

    const words = (quote: string) => ({ kind: "words", quote });
    const photo = { kind: "image", src };
    const board = (id: string, first: unknown, second: unknown) => ({
      id,
      title: `Opens on ${id}`,
      beats: [
        beat("one", [first]),
        beat("two", [second], "remember"),
        beat("three", [words("Come in")]),
        beat("four", [words("See you")]),
      ],
    });
    const good = board("photo", photo, words("Open"));
    expect(await proposeStory(ctx, "shop", [good])).toMatchObject({ proposed: false });
    expect(
      await proposeStory(ctx, "shop", [good, board("words", words("Open"), photo)]),
    ).toMatchObject({ proposed: true });
  });

  it("starts from nothing but what they said, in the colors they asked for", async () => {
    const { ctx, ref } = setup();
    const r = await startFilm(ctx, {
      name: "idea",
      goal: "film",
      asked: "A film about patience, green on black",
      look: { ground: "#000000", ink: "#33cc66" },
    });
    expect(r).toMatchObject({
      started: true,
      asked: expect.stringContaining("patience") as string,
    });
    expect(brandModule(ref("idea"), "idea")).toContain("#33cc66");
    expect(getReference(ctx, "idea")).not.toHaveProperty("guide");
  });

  it("takes a page later only when the person names it, and keeps what they gave", async () => {
    const { ctx, picture, read } = setup();
    await startFilm(ctx, { name: "boats", goal: "film", asked: "A film from my photo" });
    await addImage(ctx, "boats", picture, "The dock");
    expect(await readPage(ctx, "boats", "https://lakeside.com")).toHaveProperty("error");
    expect(read).toEqual([]);
    const r = await readPage(ctx, "boats", "https://lakeside.com", "use lakeside.com too");
    expect(r).not.toHaveProperty("error");
    expect(read).toEqual(["https://lakeside.com"]);
    await answer(ctx, "boats");
    // Now there is a page to pick from.
    expect(skippedSteps(ctx, "story", "boats")).toEqual([]);
    expect(JSON.stringify(chooseMaterial(ctx, "boats", { picked: [] }))).toContain("error");
  });
});

describe("a film from a page and what they gave", () => {
  it("quotes the page or the person, and nobody else", async () => {
    const { ctx, picture } = setup();
    const r = await startFilm(ctx, {
      name: "lakeside",
      goal: "film",
      asked: "A film of lakeside.com with this photo. Say spring sale.",
      url: "https://lakeside.com",
      images: [{ path: picture }],
    });
    expect(r).toMatchObject({ started: true, url: "https://lakeside.com" });
    await answer(ctx, "lakeside");
    const angle = (id: string, quote: string) => ({
      id,
      message: `Boats for everyone, ${id}.`,
      audience: "Families",
      remember: `A boat, ${id}`,
      evidence: ["Boats by the hour.", quote],
    });
    const own = angle("sale", "spring sale");
    expect(
      await proposeAngles(ctx, "lakeside", [own, angle("best", "The best boats")]),
    ).toMatchObject({ proposed: false });
    expect(await proposeAngles(ctx, "lakeside", [own, angle("dock", "north dock")])).toMatchObject({
      proposed: true,
    });
  });
});

describe("the size of a picture", () => {
  it("is what a browser shows, a phone's turned photo included", () => {
    expect(sizeOf(PNG)).toEqual({ w: 800, h: 600 });
    expect(sizeOf(Buffer.from("not a picture at all"))).toBeNull();
    const exif =
      "ffe1001e" + "457869660000" + "49492a0008000000" + "0100" + "120103000100000006000000";
    const frame = "ffc00011080258032003012200021101031101";
    expect(sizeOf(Buffer.from(`ffd8${frame}`, "hex"))).toEqual({ w: 800, h: 600 });
    expect(sizeOf(Buffer.from(`ffd8${exif}${frame}`, "hex"))).toEqual({ w: 600, h: 800 });
  });
});
