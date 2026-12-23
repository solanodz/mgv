import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { brandModule } from "../src/code.ts";
import {
  addTranscript,
  chooseTranscript,
  keepTranscript,
  waitForChoice,
  type ToolContext,
} from "../src/tools.ts";
import {
  captionAccent,
  captionsFor,
  checkWords,
  chosenTranscript,
  linesOf,
  readSubtitles,
  retime,
  saveTranscriptChoice,
  type Said,
} from "../src/transcript.ts";

process.env.CUTSIDE_SEAL_KEY = join(mkdtempSync(join(tmpdir(), "seal-")), "seal.key");

/** Words said one after another, a third of a second each. */
const say = (text: string, from = 0): Said[] =>
  text.split(" ").map((t, i) => ({ text: t, from: from + i / 3, to: from + (i + 1) / 3 }));
const texts = (lines: Said[][]) => lines.map((l) => l.map((w) => w.text).join(" "));
const SRC = "footage/talk-1a2b3c4d.mp4";

function setup() {
  const workDir = mkdtempSync(join(tmpdir(), "cutside-said-"));
  const ref = join(workDir, ".references", "acme");
  mkdirSync(join(ref, "footage"), { recursive: true });
  writeFileSync(join(ref, SRC), "a video");
  writeFileSync(
    join(ref, "footage", "footage.json"),
    JSON.stringify([{ file: SRC, poster: null, label: "Ana", w: 1080, h: 1920, seconds: 6 }]),
  );
  writeFileSync(
    join(ref, "dna.json"),
    JSON.stringify({ media: { images: [], svgs: [], videos: [] }, fonts: [], components: [] }),
  );
  const ctx = {
    workDir,
    publicDir: () => Promise.resolve(join(workDir, "public")),
  } as unknown as ToolContext;
  return { workDir, ref, ctx };
}

describe("lines of what is said", () => {
  it("break where the voice does, and leave no word alone for being long", () => {
    expect(
      texts(linesOf(say("Why did they learn this? Because they work from home, you know."))),
    ).toEqual(["Why did they learn this?", "Because they work from home,", "you know."]);
    for (const l of linesOf(say("one two three four five six seven eight nine ten eleven")))
      expect(l.length).toBeGreaterThan(1);
    // A pause is a break too.
    expect(texts(linesOf([...say("we wait"), ...say("and go", 3)]))).toEqual(["we wait", "and go"]);
  });

  it("keep their times when a word is corrected, added or taken out", () => {
    const was = say("we help you open an ese");
    expect(retime(was, "we help you open an LLC").at(-1)).toMatchObject({
      text: "LLC",
      from: was[5]?.from,
    });
    const joined = retime(was, "we help you open LLCs");
    expect(joined.slice(0, 4)).toEqual(was.slice(0, 4));
    const more = retime(was, "today we help you to open an ese");
    expect(more.map((w) => w.text).join(" ")).toBe("today we help you to open an ese");
    expect(more.find((w) => w.text === "open")?.from).toBe(was[3]?.from);
    for (const line of [
      joined,
      more,
      retime(was, "nothing alike here"),
      retime(was, "we help you open an ese right now"),
    ])
      line.forEach((w, i) => {
        expect(w.to).toBeGreaterThanOrEqual(w.from);
        expect(w.from).toBeGreaterThanOrEqual(line[i - 1]?.from ?? 0);
      });
    expect(retime(was, "  ")).toEqual([]);
  });

  it("come out of an .srt and a .vtt", () => {
    const srt =
      "\uFEFF1\r\n00:00:01,000 --> 00:00:02,000\r\n<i>Hello</i> there\r\n\r\n2\r\n00:00:02,500 --> 00:00:03,000\r\nBye.\r\n";
    const [first, second] = readSubtitles(srt);
    expect(texts([first ?? [], second ?? []])).toEqual(["Hello there", "Bye."]);
    expect([first?.[0]?.from, first?.at(-1)?.to, second?.[0]?.from]).toEqual([1, 2, 2.5]);
    expect(texts(readSubtitles("WEBVTT\n\n00:01.000 --> 00:02.000 align:start\nHello"))).toEqual([
      "Hello",
    ]);
  });
});

describe("a transcript", () => {
  it("is refused when its times can't be the video's", () => {
    expect(checkWords([], 6)).toMatchObject({ ok: false });
    expect(checkWords(say("way after the end", 7), 6)).toMatchObject({ ok: false });
    expect(checkWords([{ text: "a", from: 900, to: 1200 }], 6)).toMatchObject({
      errors: [{ message: expect.stringContaining("milliseconds") as string }],
    });
    expect(checkWords([...say("later", 2), ...say("sooner")], 6)).toMatchObject({ ok: false });
    // A word that runs into the next one is only cut there.
    const near = checkWords(
      [
        { text: "a", from: 0, to: 0.6 },
        { text: "b", from: 0.5, to: 1 },
      ],
      6,
    );
    expect(near).toMatchObject({ ok: true, words: [{ to: 0.5 }, { from: 0.5 }] });
  });

  it("reaches the film as the person corrected it, in the look they picked", async () => {
    const { ref, ctx } = setup();
    expect(await addTranscript(ctx, "acme", SRC, {})).toHaveProperty("error");
    expect(
      await addTranscript(ctx, "acme", "videos/none.mp4", { words: say("hi") }),
    ).toHaveProperty("error");
    const words = say("Open an ese today.");
    const added = await addTranscript(ctx, "acme", SRC, {
      words: words.map((w) => (w.text === "ese" ? { ...w, sure: 0.2 } : w)),
    });
    expect(added).toMatchObject({ saved: true, lines: ["Open an ese today."], unsure: ["ese"] });
    expect(await waitForChoice(ctx, "acme", { step: "transcript", within: 0 })).toMatchObject({
      waiting: true,
    });

    expect(saveTranscriptChoice(ref, { src: SRC, style: "pop", lines: [] }, "page")).toMatchObject({
      ok: false,
    });
    expect(
      saveTranscriptChoice(ref, { src: SRC, style: "pop", lines: ["Open an LLC today."] }, "page"),
    ).toMatchObject({ ok: true });
    expect(await waitForChoice(ctx, "acme", { step: "transcript", within: 0 })).toMatchObject({
      chosen: true,
      by: "page",
      style: "pop",
      corrected: [{ was: "Open an ese today.", now: "Open an LLC today." }],
    });
    expect(brandModule(ref, "acme")).toContain('"style":"pop"');
    expect(brandModule(ref, "acme")).toContain('"text":"LLC"');

    // Changed by hand, it isn't the person's.
    const file = join(ref, "transcripts", "transcripts.json");
    writeFileSync(file, readFileSync(file, "utf8").replaceAll("LLC", "SRL"));
    expect(chosenTranscript(ref, SRC)?.by).toBe("chat");
    // An empty line has no captions.
    expect(chooseTranscript(ctx, "acme", { src: SRC, style: "plain", lines: [""] })).toMatchObject({
      lines: [],
    });
    expect(captionsFor(ref, { font: "Inter", weight: 700, accent: null })[SRC]).toMatchObject({
      style: "plain",
      lines: [],
    });
  });

  it("keeps what the person cut from the video apart from its captions", async () => {
    const { ref, ctx } = setup();
    const words = say("Open um an LLC today.");
    expect(await addTranscript(ctx, "acme", SRC, { words })).toMatchObject({
      couldGo: { pauses: 1, fillers: 1, repeats: 0 },
      next: expect.stringContaining("they take each one or leave it there") as string,
    });
    // Offered, never done.
    expect(brandModule(ref, "acme")).toContain('"out":[]');

    const cut = { src: SRC, style: "plate", cuts: [[0.33, 0.67]] };
    expect(chooseTranscript(ctx, "acme", cut)).toMatchObject({
      chosen: true,
      cut: [{ words: "um" }],
      seconds: { was: 6, now: 5.7 },
      corrected: [],
      lines: [{ text: "Open an LLC today." }],
    });
    // Emptied, a line has no caption and the video keeps it: what was cut before stays cut.
    expect(
      keepTranscript(ctx.workDir, "acme", { src: SRC, style: "pop", lines: [""] }, "page"),
    ).toMatchObject({
      ok: true,
      chosen: { lines: [[]], cuts: [[0.33333, 0.66667]] },
    });
    expect(chosenTranscript(ref, SRC)?.by).toBe("page");
    // Their cuts are sealed like their words.
    const file = join(ref, "transcripts", "transcripts.json");
    const kept = readFileSync(file, "utf8");
    writeFileSync(file, kept.replace("0.66667", "2.5"));
    expect(chosenTranscript(ref, SRC)?.by).toBe("chat");
    writeFileSync(file, kept);

    for (const cuts of [[[2, 1]], [[7, 8]], [[0, 6]]])
      expect(chooseTranscript(ctx, "acme", { src: SRC, style: "pop", cuts })).toMatchObject({
        chosen: false,
      });
    // Put back.
    const back = chooseTranscript(ctx, "acme", { src: SRC, style: "pop", cuts: [] });
    expect(back).toMatchObject({ chosen: true });
    expect(back).not.toHaveProperty("cut");
  });

  it("from a subtitle file, has the times of its lines only", async () => {
    const { workDir, ref, ctx } = setup();
    const srt = join(workDir, "talk.srt");
    writeFileSync(srt, "1\n00:00:01,000 --> 00:00:02,000\nHello there\n");
    expect(await addTranscript(ctx, "acme", SRC, { subtitles: srt })).toMatchObject({
      saved: true,
      lines: ["Hello there"],
    });
    expect(captionsFor(ref, { font: "Inter", weight: 700, accent: null })[SRC]).toMatchObject({
      timed: "line",
    });
    expect(await addTranscript(ctx, "acme", SRC, { subtitles: "talk.srt" })).toHaveProperty(
      "error",
    );
  });
});

it("the word being said reads on the captions' plate, in the page's accent when it can", () => {
  expect(captionAccent("#ffd84d")).toBe("#ffd84d");
  expect(captionAccent("#101080")).not.toBe("#101080");
  // Black, white or gray: it wouldn't stand out from the other words.
  for (const gray of ["rgb(255, 255, 255)", "#14140f", "#888888"])
    expect(captionAccent(gray)).toBe("#ffd84d");
  expect(captionAccent(null)).toMatch(/^#/);
});
