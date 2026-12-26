import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { allowedFor, brandModule, compileFilm } from "../src/code.ts";
import { anglesDir, saveAngleChoice, saveAngles } from "../src/angles.ts";
import { saveBrief } from "../src/brief.ts";
import { saveNotes } from "../src/notes.ts";
import { saveStories, storyDir } from "../src/story.ts";
import {
  checkSketches,
  chosenSketches,
  ENDING,
  sketchesDir,
  saveSketches,
  saveSketchesChoice,
  shows,
  type SketchBeat,
} from "../src/sketches.ts";
import {
  approve,
  askBasics,
  chooseBasics,
  chooseSketches,
  renderStills,
  renderVideo,
  paths,
  renderBlockers,
  waitForNotes,
  editCodeFilm,
  proposeSketches,
  writeCodeFilm,
  addTranscript,
  captionsPage,
  chosenOn,
  stepPage,
  stepsOf,
  keepTranscript,
  type ToolContext,
} from "../src/tools.ts";
import { choicePages } from "../src/choice-server.ts";
import { appsOf } from "../src/publish.ts";
import { shapesAsked } from "../src/shapes.ts";
import { saveTranscriptChoice } from "../src/transcript.ts";

process.env.CUTSIDE_SEAL_KEY = join(mkdtempSync(join(tmpdir(), "seal-")), "seal.key");

const FILM = `import { AbsoluteFill } from "remotion";
import { Rise } from "cutside:kit";
import { colors, asset } from "cutside:brand";
export const meta = { durationInFrames: 60, fps: 30, width: 1920, height: 1080 };
export const beats = [{ id: "claim", from: 0, to: 60 }];
export default function Film() {
  return (
    <AbsoluteFill style={{ background: colors.ground }}>
      <Rise text="Save both." from={0} />
      <img src={asset("logo.svg")} />
    </AbsoluteFill>
  );
}
`;

function setup() {
  const workDir = mkdtempSync(join(tmpdir(), "gtv-code-"));
  const ref = join(workDir, ".references", "acme");
  mkdirSync(join(ref, "videos"), { recursive: true });
  writeFileSync(join(ref, "videos", "a.webm"), "");
  writeFileSync(
    join(ref, "dna.json"),
    JSON.stringify({
      url: "https://acme.test",
      measured: {
        bg: "#ffffff",
        ink: "#0c0a08",
        accent: { color: "#e4f222", from: 'button "Get started"' },
        heading: { family: "Acme Sans, Arial" },
        text: "Acme Sans, Arial",
      },
      content: {
        hero: {
          headline: "Save both. Time is money.",
          paragraph: "The card that closes your books on its own.",
        },
      },
      type: [],
      media: { images: [], svgs: [], videos: [] },
      fonts: [
        { family: "Acme Sans", weight: "400", style: "normal", file: "fonts/acme-400.woff2" },
      ],
      components: [
        { id: "ax1", kind: "button", text: "Book a demo", html: null, png: null },
        {
          id: "ax2",
          kind: "card",
          text: "Receipt added for $44.76 at Target. Your transaction is complete!",
          html: "components/card-ax2.html",
          png: "components/card-ax2.png",
        },
      ],
    }),
  );
  const ctx = { workDir, command: (a: string) => a } as unknown as ToolContext;
  return { workDir, ref, ctx };
}

const STORY: SketchBeat[] = [
  {
    id: "the-claim",
    role: "hook",
    shows: "The claim lands",
    material: [{ kind: "words", quote: "Save both." }],
  },
  {
    id: "the-receipt",
    role: "product",
    shows: "The receipt arrives",
    material: [{ kind: "component", name: "card-ax2" }],
  },
];
const way = (id: string, title: string) => ({
  id,
  title,
  moves: ["The words rise out of their line"],
  code: FILM,
});
const SKETCHES = {
  beats: [
    {
      beat: "the-claim",
      ways: [way("claim-rises", "The claim rises"), way("claim-floods", "The highlight floods")],
    },
    {
      beat: "the-receipt",
      ways: [way("receipt-pops", "The bubble pops in"), way("receipt-deals", "The card is dealt")],
    },
  ],
  endings: [way("end-name", "The claim with the name"), way("end-rest", "The card at rest")],
};

/** The angle, the brief and the story behind those sketches, as the person decided them. */
function decided(workDir: string, ref: string) {
  const angle = (id: string, message: string) => ({
    id,
    message,
    audience: "People who close the books",
    remember: "The receipt landing on its card",
    evidence: ["Save both.", "Time is money."],
  });
  saveAngles(workDir, "acme", [
    angle("time-back", "Closing the books takes no time at all."),
    angle("one-card", "One card does the whole back office."),
  ]);
  expect(saveAngleChoice(workDir, "acme", { angle: "time-back" }, "page").ok).toBe(true);
  saveBrief(ref, {
    message: "Closing the books takes no time at all.",
    audience: "People who close the books",
    promise: "Their books close on their own.",
    tone: ["precise", "calm"],
    evidence: ["Save both.", "Time is money.", "closes your books on its own"].map((quote) => ({
      quote,
      shows: "It promises time back.",
    })),
    attention: ["The receipt landing on its card", "The claim, whole"],
  } as Parameters<typeof saveBrief>[1]);
  tellStory(workDir);
}

/** Two storyboards, the first kept with the sketches' own beats. */
function tellStory(workDir: string, shows = STORY[0]?.shows) {
  const beats = ["the-claim", "the-receipt", "the-books", "the-close"].map((id, i) => ({
    id,
    role: STORY[i]?.role ?? "proof",
    shows: i === 0 ? shows : (STORY[i]?.shows ?? "The books close on their own"),
    carries: "message",
    material: STORY[i]?.material ?? [{ kind: "words", quote: "Time is money." }],
  }));
  const board = (id: string, title: string) => ({ id, title, beats }) as never;
  const saved = saveStories(workDir, "acme", "time-back", [
    board("claim-first", "The claim lands first"),
    board("books-first", "The books close first"),
  ]);
  const chosen = {
    story: "claim-first",
    beats: STORY.map((b) => ({ id: b.id })),
    by: "chat",
    at: saved.at,
    seal: "",
  };
  writeFileSync(
    join(storyDir(workDir, "acme"), "stories.json"),
    JSON.stringify({ ...saved, chosen }),
  );
}

/** Sketches proposed and picked, as the person would on the page. */
async function picked(workDir: string, ref: string) {
  decided(workDir, ref);
  const r = await checkSketches(workDir, "acme", ref, SKETCHES, STORY);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  saveSketches(workDir, "acme", { id: "acme-story", title: "Acme", beats: [] }, STORY, r.ways);
  const c = saveSketchesChoice(
    workDir,
    "acme",
    { ways: ["claim-floods", "receipt-deals", "end-name"] },
    "page",
  );
  if (!c.ok) throw new Error(JSON.stringify(c.errors));
}

describe("sketches written as code", () => {
  it("follow the person's story, every beat in its order", async () => {
    const { workDir, ref } = setup();
    const r = await checkSketches(
      workDir,
      "acme",
      ref,
      { ...SKETCHES, beats: [...SKETCHES.beats].reverse() },
      STORY,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors[0]?.message).toContain("the-claim, the-receipt");
  });

  it("each do something else in a row, under a name of their own", async () => {
    const { workDir, ref } = setup();
    const twin = {
      ...SKETCHES,
      beats: [
        {
          beat: "the-claim",
          ways: [way("claim-rises", "The claim rises"), way("claim-rises", "The claim rises")],
        },
        SKETCHES.beats[1],
      ],
    };
    const r = await checkSketches(workDir, "acme", ref, twin, STORY);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.map((e) => e.message).join()).toContain("names two sketches");
    expect(r.errors.map((e) => e.message).join()).toContain("has the title of");
  });

  it("each compile, and say where they don't", async () => {
    const { workDir, ref } = setup();
    const broken = {
      ...SKETCHES,
      endings: [
        way("end-name", "The claim with the name"),
        { ...way("end-rest", "The card at rest"), code: `import x from "three";\nx();\n${FILM}` },
      ],
    };
    const r = await checkSketches(workDir, "acme", ref, broken, STORY);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors).toEqual([
      {
        path: "endings.1.code",
        message: expect.stringMatching(/^end-rest\.tsx:1:\d+: A film may import only/) as string,
      },
    ]);
  });

  it("are picked one in every row, the ending too, and the page's pick is sealed", async () => {
    const { workDir, ref } = setup();
    const r = await checkSketches(workDir, "acme", ref, SKETCHES, STORY);
    if (!r.ok) throw new Error("not ok");
    saveSketches(workDir, "acme", { id: "acme-story", title: "Acme", beats: [] }, STORY, r.ways);
    expect(
      saveSketchesChoice(workDir, "acme", { ways: ["claim-floods", "receipt-deals"] }),
    ).toMatchObject({
      ok: false,
      errors: [{ message: expect.stringContaining(`"${ENDING}"`) as string }],
    });
    expect(
      saveSketchesChoice(workDir, "acme", { ways: ["claim-floods", "claim-rises", "end-name"] }),
    ).toMatchObject({
      ok: false,
    });
    // Sent in any order, kept in the story's.
    expect(
      saveSketchesChoice(
        workDir,
        "acme",
        { ways: ["end-name", "receipt-deals", "claim-floods"] },
        "page",
      ).ok,
    ).toBe(true);
    const c = chosenSketches(workDir, "acme");
    expect(c?.by).toBe("page");
    expect(c?.picked.map((w) => w.id)).toEqual(["claim-floods", "receipt-deals", "end-name"]);
  });

  it("show their beat's material: its file, its words, or a component redrawn by its words", () => {
    const { ref } = setup();
    const card = { kind: "component", name: "card-ax2" } as const;
    expect(shows(ref, card, [{ words: "", media: ["components/card-ax2.png"] }])).toBe(true);
    expect(shows(ref, card, [{ words: "", media: ["components/card-ax2"] }])).toBe(true);
    expect(
      shows(ref, card, [{ words: "Receipt added. Your transaction is complete!", media: [] }]),
    ).toBe(true);
    expect(shows(ref, card, [{ words: "Save both.", media: [] }])).toBe(false);
    expect(
      shows(ref, { kind: "video", src: "videos/a.webm" }, [
        { words: "", media: ["videos/a.webm"] },
      ]),
    ).toBe(true);
    expect(
      shows(ref, { kind: "words", quote: "Time is money. Save both." }, [
        { words: "Time is money.", media: [] },
        { words: "Save both.", media: [] },
      ]),
    ).toBe(true);
    expect(
      shows(ref, { kind: "words", quote: "Time is money. Save both." }, [
        { words: "Save both.", media: [] },
      ]),
    ).toBe(false);
  });
});

describe("changing some of the sketches", () => {
  const made = () => {
    const { ctx, workDir, ref } = setup();
    decided(workDir, ref);
    const src = (id: string) =>
      readFileSync(join(workDir, ".sketches", "acme", "src", `${id}.tsx`), "utf8");
    // Nothing renders here: what matters is what reached the check.
    const propose = (sketches: unknown, changes?: Parameters<typeof proposeSketches>[3]) =>
      proposeSketches(ctx, "acme", sketches, changes);
    return { workDir, src, propose };
  };

  it("needs them all first, and then takes only what changes", async () => {
    const { src, propose } = made();
    const change = { id: "claim-rises", edits: [{ find: "Save both.", replace: "Save time." }] };
    expect(await propose(undefined, [change])).toMatchObject({
      errors: [{ message: expect.stringContaining("send them all first") as string }],
    });
    expect(await propose(undefined)).toHaveProperty("error");
    expect(await propose(SKETCHES, [change])).toHaveProperty("error");
    await propose(SKETCHES);
    await propose(undefined, [change]);
    expect(src("claim-rises")).toContain("Save time.");
    expect(src("claim-floods")).toBe(FILM);
    // Each change is made on the last ones.
    await propose(undefined, [
      { id: "claim-rises", edits: [{ find: "Save time.", replace: "Time is money." }] },
    ]);
    expect(src("claim-rises")).toContain("Time is money.");
  });

  it("fixes a set that never passed, and changes nothing when an edit doesn't fit", async () => {
    const { src, propose } = made();
    const broken = structuredClone(SKETCHES);
    const first = broken.beats[0]?.ways[0];
    if (first) first.code = FILM.replace("</AbsoluteFill>", "</Absolute>");
    expect(await propose(broken)).toMatchObject({
      next: expect.stringContaining("Send only what changes") as string,
    });
    expect(
      await propose(undefined, [
        { id: "claim-floods", edits: [{ find: "Save both.", replace: "Lost." }] },
        { id: "claim-rises", edits: [{ find: "nowhere", replace: "" }] },
        { id: "nobody", title: "Not one of them" },
      ]),
    ).toMatchObject({ errors: [{ path: "changes.1.edits.0.find" }, { path: "changes.2.id" }] });
    const r = await propose(undefined, [
      { id: "claim-rises", edits: [{ find: "</Absolute>", replace: "</AbsoluteFill>" }] },
    ]);
    expect(r).not.toHaveProperty("errors");
    expect(src("claim-rises")).toBe(FILM);
    expect(src("claim-floods")).toBe(FILM);
  });
});

describe("a film written as code", () => {
  it("compiles to one module that takes React, Remotion and the kit from the host", async () => {
    const { workDir, ref } = setup();
    const entry = join(workDir, "film.tsx");
    writeFileSync(entry, FILM);
    const r = await compileFilm(entry, ref, "acme");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.code).toContain("__gtvHost");
    expect(r.code).toContain('"films/" + reference');
    // Nothing of React or Remotion itself is copied in: the host lends them.
    expect(r.code.length).toBeLessThan(20_000);
  });

  // An import nothing uses is dropped by TypeScript before it is resolved: harmless.
  it.each(["mgv:", "gtv:"])(
    "still compiles a film that imports from %s, as the tool was named before",
    async (old) => {
      const { ref } = setup();
      const entry = join(mkdtempSync(join(tmpdir(), "cutside-old-")), "film.tsx");
      writeFileSync(entry, FILM.replaceAll("cutside:", old));
      expect(await compileFilm(entry, ref, "acme")).toMatchObject({ ok: true });
    },
  );

  it("refuses an import the host doesn't lend, with where it is", async () => {
    const { workDir, ref } = setup();
    const entry = join(workDir, "film.tsx");
    writeFileSync(entry, `import fs from "node:fs";\nfs.readFileSync("/etc/passwd");\n${FILM}`);
    const r = await compileFilm(entry, ref, "acme");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors[0]?.at).toBe("film.tsx:1:16");
    expect(r.errors[0]?.message).toContain('not "node:fs"');
  });

  it("says a syntax error by its line", async () => {
    const { workDir, ref } = setup();
    const entry = join(workDir, "film.tsx");
    writeFileSync(entry, FILM.replace("</AbsoluteFill>", "</Absolute>"));
    const r = await compileFilm(entry, ref, "acme");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors[0]?.at).toMatch(/^film\.tsx:\d+:\d+$/);
  });

  it("gets the page's brand: its colors, faces and files", () => {
    const { ref } = setup();
    const m = brandModule(ref, "acme");
    expect(m).toContain('"ground": "#ffffff"');
    expect(m).toContain('"accent": "#e4f222"');
    expect(m).toContain('"heading": "Acme Sans"');
    expect(m).toContain('"a.webm"');
    expect(m).toContain("new FontFace");
  });

  it("loads the page's faces even when it never names the brand", async () => {
    const { workDir, ref } = setup();
    const file = join(workDir, "plain.tsx");
    writeFileSync(
      file,
      `export const meta = { durationInFrames: 30 };\nexport default function F() { return <p>Hi</p>; }`,
    );
    const r = await compileFilm(file, ref, "acme");
    expect(r.ok && r.code).toContain("acme-400.woff2");
  });

  it("may show only the page's faces and never its buttons' words", () => {
    const { ref } = setup();
    expect(allowedFor(ref, "acme")).toEqual({
      base: "/films/acme/",
      fonts: ["Acme Sans"],
      buttons: ["Book a demo", "Get started"],
    });
  });

  it("is written only from the sketches the person picked", async () => {
    const { ctx, workDir, ref } = setup();
    decided(workDir, ref);
    expect(await writeCodeFilm(ctx, "acme-film", "acme", FILM)).toMatchObject({
      error: expect.stringContaining("hasn't picked how") as string,
    });
  });

  it("takes the captions the person sends from its draft", async () => {
    const { ctx, workDir, ref } = setup();
    await picked(workDir, ref);
    const src = "footage/talk-1a2b3c4d.mp4";
    mkdirSync(join(ref, "footage"), { recursive: true });
    writeFileSync(join(ref, src), "a video");
    writeFileSync(
      join(ref, "footage", "footage.json"),
      JSON.stringify([{ file: src, poster: null, label: "Ana", w: 1080, h: 1920, seconds: 6 }]),
    );
    const pages = choicePages(
      (key, body) => {
        const r = saveTranscriptChoice(ref, body, "page");
        return r.ok && key.startsWith("transcript:acme") ? { ok: true } : { ok: false, errors: [] };
      },
      undefined,
      (key, file) => {
        const [kind = "", name = ""] = key.split(":");
        return captionsPage(ctx, kind, name, file);
      },
    );
    ctx.publicDir = () => Promise.resolve(join(workDir, "public"));
    ctx.servePage = (name, dir, kind = "film") => pages.serve(`${kind}:${name}`, dir);
    ctx.renderStills = () =>
      Promise.resolve({
        sheet: join(workDir, "acme-film", "i.html"),
        stills: [],
        findings: [],
        unmeasured: 0,
        draft: "d.mp4",
        stamp: "ab",
        beats: [
          { id: "the-claim", from: 0, to: 10 },
          { id: "the-receipt", from: 10, to: 30 },
          { id: "ending", from: 30, to: 40 },
        ],
        looks: [
          { frame: 0, seen: { words: "Save both.", media: [] } },
          ...[12, 18, 24].map((frame) => ({
            frame,
            seen: { words: "", media: ["components/card-ax2"] },
          })),
        ],
      });
    try {
      await addTranscript(ctx, "acme", src, { words: [{ text: "ese", from: 1, to: 2 }] });
      const film = FILM.replace("import { Rise }", "import { Captions, Rise }")
        .replace("</AbsoluteFill>", `<Captions of={captions["${src}"]} /></AbsoluteFill>`)
        .replace("{ colors, asset }", "{ captions, colors, asset }");
      expect(await writeCodeFilm(ctx, "acme-film", "acme", film)).toMatchObject({ saved: true });
      await renderStills(ctx, "acme-film");
      const p = paths(ctx, "acme-film");
      const compiled = () => {
        const { code } = JSON.parse(readFileSync(p.storyboard, "utf8")) as { code: string };
        return readFileSync(join(p.dir, code), "utf8");
      };
      expect(await waitForNotes(ctx, "acme-film", { within: 0 })).toMatchObject({ waiting: true });

      // The draft's button leads to the captions, and what is sent there reaches who waits for notes.
      const draft = await pages.serve("notes:acme-film", join(workDir, "acme-film"));
      const page = await fetch(`${draft}captions`);
      expect(page.url).not.toContain(draft);
      expect(draft).toContain(new URL(page.url).searchParams.get("back"));
      expect(await page.text()).toContain('value="ese"');
      expect((await fetch(`${draft}captions/1`)).status).toBe(404);
      const waiting = waitForNotes(ctx, "acme-film", { within: 5000, every: 10 });
      const sent = await fetch(new URL("choice", page.url), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ src, style: "plain", lines: ["LLC"] }),
      });
      expect(await sent.json()).toMatchObject({ ok: true });
      expect(await waiting).toMatchObject({
        sent: true,
        notes: [],
        captions: { videos: [{ src, style: "plain", corrected: [{ was: "ese", now: "LLC" }] }] },
      });
      // The final video waits for them, and the next draft has them without writing the film again.
      expect(renderBlockers(ctx, "acme-film", false)).toEqual([
        expect.stringContaining("captions changed"),
      ]);
      expect(compiled()).not.toContain('"LLC"');
      await renderStills(ctx, "acme-film");
      expect(compiled()).toContain("LLC");
      expect(renderBlockers(ctx, "acme-film", false)).toEqual([]);
      expect(await waitForNotes(ctx, "acme-film", { within: 0 })).toMatchObject({ waiting: true });
      // Gone back to, the page has them as they were left.
      expect(await (await fetch(`${draft}captions`)).text()).toContain('value="LLC"');
    } finally {
      await pages.close();
    }
  });

  it("plays without what the person cut from its video, from the next draft on", async () => {
    const { ctx, workDir, ref } = setup();
    await picked(workDir, ref);
    const src = "footage/talk-1a2b3c4d.mp4";
    mkdirSync(join(ref, "footage"), { recursive: true });
    writeFileSync(join(ref, src), "a video");
    writeFileSync(
      join(ref, "footage", "footage.json"),
      JSON.stringify([{ file: src, poster: null, label: "Ana", w: 1080, h: 1920, seconds: 6 }]),
    );
    ctx.publicDir = () => Promise.resolve(join(workDir, "public"));
    const sounds: unknown[] = [];
    ctx.cutSound = (_, cuts, out) => {
      sounds.push(cuts);
      writeFileSync(out, "sound");
      return Promise.resolve(true);
    };
    let emptied: string[] = [];
    ctx.renderStills = () =>
      Promise.resolve({
        sheet: join(workDir, "acme-film", "i.html"),
        stills: [],
        findings: [],
        unmeasured: 0,
        draft: "d.mp4",
        stamp: "ab",
        emptied,
        beats: [
          { id: "the-claim", from: 0, to: 10 },
          { id: "the-receipt", from: 10, to: 30 },
          { id: "ending", from: 30, to: 40 },
        ].filter((b) => !emptied.includes(b.id)),
        looks: [
          { frame: 0, seen: { words: "Save both.", media: [] } },
          ...[12, 18, 24].map((frame) => ({
            frame,
            seen: { words: "", media: ["components/card-ax2"] },
          })),
        ],
      });
    const words = ["so", "um", "taxes"].map((text, i) => ({ text, from: i, to: i + 1 }));
    await addTranscript(ctx, "acme", src, { words });
    const whole = FILM.replace("{ colors, asset }", "{ cuts, colors, asset }").replace(
      "</AbsoluteFill>",
      `{cuts["${src}"].out.length}</AbsoluteFill>`,
    );
    await writeCodeFilm(ctx, "acme-film", "acme", whole);
    expect((await renderStills(ctx, "acme-film")) as object).toMatchObject({ findings: [] });
    expect(sounds).toEqual([]);

    const send = (cuts: number[][]) =>
      keepTranscript(workDir, "acme", { src, style: "plate", cuts }, "page");
    expect(send([[1, 2]])).toMatchObject({ ok: true });
    expect(await waitForNotes(ctx, "acme-film", { within: 0 })).toMatchObject({
      sent: true,
      captions: {
        videos: [{ cut: [{ from: 1, to: 2, words: "um" }], seconds: { was: 6, now: 5 } }],
        next: expect.stringContaining("doesn't take cuts yet") as string,
      },
    });
    // A film that plays the video whole doesn't pass for one with the cuts.
    expect((await renderStills(ctx, "acme-film")) as object).toMatchObject({
      findings: [{ rule: "story", label: "cuts" }],
    });
    expect(sounds).toEqual([[[1, 2]]]);

    const film = whole
      .replace("import { Rise }", "import { cutting, WithCuts, Rise }")
      .replace(
        "</AbsoluteFill>",
        `<WithCuts by={cutting(cuts["${src}"], { durationInFrames: 180 })}>{null}</WithCuts></AbsoluteFill>`,
      );
    expect(await writeCodeFilm(ctx, "acme-film", "acme", film)).toMatchObject({ saved: true });
    const p = paths(ctx, "acme-film");
    const { code } = JSON.parse(readFileSync(p.storyboard, "utf8")) as { code: string };
    expect(readFileSync(join(p.dir, code), "utf8")).toMatch(/transcripts\/footage-talk[^"]*\.wav/);
    expect((await renderStills(ctx, "acme-film")) as object).toMatchObject({ findings: [] });
    // Struck again, render_stills is enough; a scene with nothing left in it may go.
    expect(send([[0, 2]])).toMatchObject({ ok: true });
    expect(await waitForNotes(ctx, "acme-film", { within: 0 })).toMatchObject({
      captions: { next: expect.stringContaining("takes it out of the film by itself") as string },
    });
    emptied = ["the-claim"];
    expect((await renderStills(ctx, "acme-film")) as object).toMatchObject({ findings: [] });
    // With nothing cut, every scene is to be there.
    expect(send([])).toMatchObject({ ok: true });
    expect(await waitForNotes(ctx, "acme-film", { within: 0 })).toMatchObject({
      captions: { next: expect.stringContaining("Nothing is cut out of the video now") as string },
    });
    expect((await renderStills(ctx, "acme-film")) as object).toMatchObject({
      findings: [{ label: "beats" }, { label: "the-claim" }],
    });
  });

  it("is saved with its compiled module, and old ones go", async () => {
    const { ctx, workDir, ref } = setup();
    await picked(workDir, ref);
    const first = await writeCodeFilm(ctx, "acme-film", "acme", FILM);
    expect(first).toMatchObject({ saved: true });
    await writeCodeFilm(ctx, "acme-film", "acme", FILM.replace("Save both.", "Save time."));
    const p = paths(ctx, "acme-film");
    const modules = readdirSync(p.dir).filter((f) => /^film-[0-9a-f]+\.js$/.test(f));
    expect(modules).toHaveLength(1);
    const saved = JSON.parse(readFileSync(p.storyboard, "utf8")) as Record<string, unknown>;
    expect(saved).toMatchObject({ kind: "code", reference: "acme", source: "film.tsx" });
    expect(saved.code).toBe(modules[0]);
    expect(readFileSync(join(p.dir, "film.tsx"), "utf8")).toContain("Save time.");
    // Not looked at yet: nothing renders before its stills are clean.
    expect(renderBlockers(ctx, "acme-film", false)).toEqual([
      "No Look page for this version of the film: render_stills first.",
    ]);
  });

  it("changes by pieces, all of them or none, and keeps its music", async () => {
    const { ctx, workDir, ref } = setup();
    await picked(workDir, ref);
    const edit = (find: string, replace: string) => ({ find, replace });
    expect(await editCodeFilm(ctx, "acme-film", "acme", [edit("a", "b")])).toMatchObject({
      error: expect.stringContaining("no code to edit yet") as string,
    });
    const track = join(workDir, "track.mp3");
    writeFileSync(track, "a track");
    await writeCodeFilm(ctx, "acme-film", "acme", FILM, { music: track });
    const p = paths(ctx, "acme-film");
    const code = () => readFileSync(join(p.dir, "film.tsx"), "utf8");
    const music = () =>
      (JSON.parse(readFileSync(p.storyboard, "utf8")) as { music?: string }).music;
    const had = music();
    // "from" is there more than once, and the first edit alone would have fitted.
    expect(
      await editCodeFilm(ctx, "acme-film", "acme", [
        edit("Save both.", "Save time."),
        edit("from", "to"),
        edit("not there", ""),
      ]),
    ).toMatchObject({
      errors: [
        { path: "edits.1.find", message: expect.stringContaining("times") as string },
        { path: "edits.2.find", message: expect.stringContaining("isn't in the code") as string },
      ],
    });
    expect(code()).toBe(FILM);
    // The replacement is taken as it is written, "$&" included.
    expect(
      await editCodeFilm(ctx, "acme-film", "acme", [edit("Save both.", "Save $& time.")]),
    ).toMatchObject({ saved: true });
    expect(code()).toBe(FILM.replace("Save both.", () => "Save $& time."));
    expect(had).toBeTruthy();
    expect(music()).toBe(had);
    expect(existsSync(join(p.dir, had ?? ""))).toBe(true);
  });

  it("is rendered from film.tsx as it is, changed with the tool or not", async () => {
    const { ctx, workDir, ref } = setup();
    await picked(workDir, ref);
    const publicDir = mkdtempSync(join(tmpdir(), "gtv-public-"));
    ctx.publicDir = () => Promise.resolve(publicDir);
    const rendered: string[] = [];
    ctx.renderStills = (file) => {
      const { code } = JSON.parse(readFileSync(file, "utf8")) as { code: string };
      rendered.push(readFileSync(join(paths(ctx, "acme-film").dir, code), "utf8"));
      return Promise.reject(new Error("seen"));
    };
    await writeCodeFilm(ctx, "acme-film", "acme", FILM);
    const file = join(paths(ctx, "acme-film").dir, "film.tsx");
    writeFileSync(file, FILM.replace("Save both.", "Save time."));
    await renderStills(ctx, "acme-film");
    expect(rendered).toHaveLength(1);
    expect(rendered[0]).toContain("Save time.");
    // One that doesn't compile is never rendered as the version before it.
    writeFileSync(file, "export default (");
    expect(await renderStills(ctx, "acme-film")).toMatchObject({
      error: expect.stringContaining("doesn't compile") as string,
    });
    expect(rendered).toHaveLength(1);
  });

  it("says when the person picked again, before and after it is written", async () => {
    const { ctx, workDir, ref } = setup();
    await picked(workDir, ref);
    const publicDir = mkdtempSync(join(tmpdir(), "gtv-public-"));
    ctx.publicDir = () => Promise.resolve(publicDir);
    // A film that plays clean and shows what its beats hold.
    const look = (frame: number, words: string, media: string[] = []) => ({
      frame,
      seen: { words, media },
    });
    const card = ["components/card-ax2"];
    const looks = [
      look(0, "Save both."),
      look(12, "", card),
      look(18, "", card),
      look(24, "", card),
    ];
    const beats = [
      { id: "the-claim", from: 0, to: 10 },
      { id: "the-receipt", from: 10, to: 30 },
      { id: "ending", from: 30, to: 40 },
    ];
    let flash = false;
    ctx.renderStills = () =>
      Promise.resolve({
        sheet: "index.html",
        stills: [],
        findings: [],
        unmeasured: 0,
        beats,
        looks: flash ? looks.slice(0, 2) : looks,
      });
    await writeCodeFilm(ctx, "acme-film", "acme", FILM);
    const clean = await renderStills(ctx, "acme-film");
    expect(clean).toMatchObject({ findings: [], chosen: expect.any(Array) as unknown[] });
    // What each look saw is for the checks, not for the agent to read.
    expect(clean).not.toHaveProperty("looks");
    flash = true;
    expect(await renderStills(ctx, "acme-film")).toMatchObject({
      findings: [{ label: "the-receipt", rule: "story" }],
    });
    flash = false;

    saveSketchesChoice(
      workDir,
      "acme",
      { ways: ["claim-rises", "receipt-deals", "end-name"] },
      "page",
    );
    expect(await renderStills(ctx, "acme-film")).toMatchObject({
      findings: [{ label: "picks", message: expect.stringContaining("claim-rises") as string }],
    });
    expect(await writeCodeFilm(ctx, "acme-film", "acme", FILM)).toMatchObject({
      changed: expect.stringContaining("the-claim is now claim-rises, not claim-floods") as string,
    });
    expect(await renderStills(ctx, "acme-film")).toMatchObject({ findings: [] });
    // Said in the chat over what came from the page: the agent is told what it replaces.
    expect(
      chooseSketches(ctx, "acme", { ways: ["claim-floods", "receipt-deals", "end-name"] }),
    ).toMatchObject({ replaced: expect.stringContaining("on the page") as string });
  });

  it("is whole without a scene only when the person took it out on a draft", async () => {
    const { ctx, workDir, ref } = setup();
    await picked(workDir, ref);
    const publicDir = mkdtempSync(join(tmpdir(), "gtv-public-"));
    ctx.publicDir = () => Promise.resolve(publicDir);
    const stamp = "0123456789abcdef";
    const card = ["components/card-ax2"];
    const all = [
      { id: "the-claim", from: 0, to: 10 },
      { id: "the-receipt", from: 10, to: 30 },
      { id: "ending", from: 30, to: 40 },
    ];
    let beats = all;
    ctx.renderStills = () =>
      Promise.resolve({
        sheet: "index.html",
        stills: [],
        findings: [],
        unmeasured: 0,
        beats,
        stamp,
        frames: 40,
        looks: [12, 18, 24].map((frame) => ({ frame, seen: { words: "", media: card } })),
      });
    const findings = async (answers: Parameters<typeof renderStills>[2] = []) =>
      ((await renderStills(ctx, "acme-film", answers)) as { findings: { message: string }[] })
        .findings;
    await writeCodeFilm(ctx, "acme-film", "acme", FILM);
    beats = all.slice(1);
    expect((await findings()).length).toBeGreaterThan(0);
    beats = all;
    await findings();
    const remove = {
      frame: 0,
      point: null,
      text: "Remove this scene",
      remove: true,
      span: { from: 0, to: 10 },
    };
    expect(saveNotes(workDir, "acme-film", { stamp, notes: [remove] })).toMatchObject({ ok: true });
    await writeCodeFilm(ctx, "acme-film", "acme", `${FILM}\nexport const cut = 1;`);
    // Said to be out and still there.
    expect(await findings([{ note: 1, done: true, did: "It is out." }])).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ message: expect.stringContaining("still has it") as string }),
      ]),
    );
    beats = all.slice(1);
    expect(await findings()).toEqual([]);
    beats = all.slice(2);
    expect((await findings()).length).toBeGreaterThan(0);
  });

  it("takes the person's track, and only a file that is there", async () => {
    const { ctx, workDir, ref } = setup();
    await picked(workDir, ref);
    expect(
      await writeCodeFilm(ctx, "acme-film", "acme", FILM, { music: "/nowhere/track.mp3" }),
    ).toMatchObject({ error: expect.stringContaining("No track") as string });
    const track = join(workDir, "track.mp3");
    writeFileSync(track, "");
    expect(await writeCodeFilm(ctx, "acme-film", "acme", FILM, { music: track })).toMatchObject({
      saved: true,
    });
    expect(readFileSync(paths(ctx, "acme-film").storyboard, "utf8")).toMatch(
      /music-[0-9a-f]{16}\.mp3/,
    );
    // The film has its own copy: the person can move theirs.
    expect(readdirSync(paths(ctx, "acme-film").dir).filter((f) => f.endsWith(".mp3"))).toHaveLength(
      1,
    );
  });

  it("plays who narrates it, kept by an edit, and says when the person asked for a voice", async () => {
    const { ctx, workDir, ref } = setup();
    await picked(workDir, ref);
    ctx.publicDir = () => Promise.resolve(join(workDir, "public"));
    const asked = { statement: "A film of what they asked.", language: "English" };
    await askBasics(ctx, "acme", asked);
    chooseBasics(ctx, "acme", { places: ["tiktok"], sound: "voice" });
    await picked(workDir, ref);
    expect(await writeCodeFilm(ctx, "acme-film", "acme", FILM)).toMatchObject({
      saved: true,
      missing: expect.stringContaining("voice") as string,
    });
    // Where they said it goes counts from the first draft.
    expect(appsOf(workDir, "acme-film")).toEqual(["tiktok"]);
    const voice = join(workDir, "voice.wav");
    writeFileSync(voice, "someone speaks");
    const r = await writeCodeFilm(ctx, "acme-film", "acme", FILM, { voice });
    expect(r).toMatchObject({ saved: true });
    expect(r).not.toHaveProperty("missing");
    const saved = () => readFileSync(paths(ctx, "acme-film").storyboard, "utf8");
    expect(saved()).toMatch(/voice-[0-9a-f]{16}\.wav/);
    await editCodeFilm(ctx, "acme-film", "acme", [{ find: "Save both.", replace: "Save time." }]);
    expect(saved()).toMatch(/voice-[0-9a-f]{16}\.wav/);
  });

  it("leads back to the steps the person answered, each as they sent it", async () => {
    const { ctx, workDir, ref } = setup();
    const steps = (kind: string, name: string) => stepsOf(ctx, kind, name).map((s) => s.step);
    expect(steps("sketches", "acme")).toEqual([]);
    await picked(workDir, ref);
    const pages = [anglesDir, storyDir, (w: string, r: string) => join(sketchesDir(w, r), "page")];
    // Answered, but with no page to go to yet.
    expect(steps("sketches", "acme")).toEqual([]);
    for (const at of pages) {
      mkdirSync(at(workDir, "acme"), { recursive: true });
      writeFileSync(join(at(workDir, "acme"), "index.html"), "<!doctype html>");
    }
    expect(steps("angle", "acme")).toEqual(["message", "story", "motion"]);
    // A page still waiting for its answer isn't one to go back to.
    expect(steps("transcript", "acme")).toEqual([]);
    expect(steps("angle", "../acme")).toEqual([]);
    expect(chosenOn(ctx, "angle", "acme")).toEqual({ angle: "time-back" });
    expect(chosenOn(ctx, "story", "acme")).toEqual({
      story: "claim-first",
      beats: STORY.map((b) => ({ id: b.id })),
    });
    expect(chosenOn(ctx, "sketches", "acme")).toEqual({
      ways: ["claim-floods", "receipt-deals", "end-name"],
    });
    expect(chosenOn(ctx, "material", "acme")).toBeNull();
    // The page asked for is served; one that can't be gone to isn't.
    const served: string[] = [];
    ctx.servePage = (name, dir, kind = "film") => {
      served.push(`${kind}:${name}:${dir}`);
      return Promise.resolve("http://127.0.0.1:1/x/");
    };
    expect(await stepPage(ctx, "sketches", "acme", "message")).toBe("http://127.0.0.1:1/x/");
    expect(served).toEqual([`angle:acme:${anglesDir(workDir, "acme")}`]);
    expect(await stepPage(ctx, "sketches", "acme", "material")).toBeNull();
  });

  it("is refused when it doesn't compile, and nothing is saved", async () => {
    const { ctx, workDir, ref } = setup();
    await picked(workDir, ref);
    const r = await writeCodeFilm(
      ctx,
      "acme-bad",
      "acme",
      `import x from "lodash";\nx();\n${FILM}`,
    );
    expect(r).toMatchObject({ error: expect.stringContaining("doesn't compile") as string });
    expect(existsSync(paths(ctx, "acme-bad").storyboard)).toBe(false);
  });

  it("is refused without an extraction", async () => {
    const { ctx } = setup();
    expect(await writeCodeFilm(ctx, "acme-film", "nobody", FILM)).toMatchObject({
      error: expect.stringContaining("start_film") as string,
    });
  });

  describe("once the person decides again", () => {
    const written = async () => {
      const { ctx, workDir, ref } = setup();
      await picked(workDir, ref);
      ctx.publicDir = () => Promise.resolve(join(workDir, "public"));
      const track = join(workDir, "track.mp3");
      writeFileSync(track, "a song");
      expect(await writeCodeFilm(ctx, "acme-film", "acme", FILM, { music: track })).toMatchObject({
        saved: true,
      });
      ctx.renderStills = () =>
        Promise.resolve({
          sheet: join(workDir, "acme-film", "i.html"),
          stills: [],
          findings: [],
          unmeasured: 0,
          stamp: "ab",
          beats: [
            { id: "the-claim", from: 0, to: 10 },
            { id: "the-receipt", from: 10, to: 30 },
            { id: "ending", from: 30, to: 40 },
          ],
          looks: [
            ...[0, 3, 6].map((frame) => ({
              frame,
              seen: {
                words: "Save both.",
                media: [],
                lines: ["Save both.", "Trusted by 9000 teams"],
              },
            })),
            ...[12, 18, 24].map((frame) => ({
              frame,
              seen: { words: "", media: ["components/card-ax2"] },
            })),
          ],
        });
      const stills = await renderStills(ctx, "acme-film");
      expect(approve(ctx, "acme-film", "me")).toMatchObject({ ok: true });
      expect(renderBlockers(ctx, "acme-film")).toEqual([]);
      return { ctx, workDir, ref, track, stills };
    };

    it("is held back when its music isn't the one approved", async () => {
      const { ctx, track } = await written();
      // Theirs can move or change: the film keeps its own.
      writeFileSync(track, "another song");
      expect(renderBlockers(ctx, "acme-film")).toEqual([]);
      const { dir } = paths(ctx, "acme-film");
      const own = join(dir, readdirSync(dir).find((f) => f.endsWith(".mp3")) ?? "");
      writeFileSync(own, "another song");
      expect(renderBlockers(ctx, "acme-film")).toEqual([expect.stringContaining("music")]);
      rmSync(own);
      expect(renderBlockers(ctx, "acme-film")).toEqual([expect.stringContaining("music")]);
      expect(await writeCodeFilm(ctx, "acme-film", "acme", FILM, { music: track })).toMatchObject({
        saved: true,
      });
      // Another track is another film: it is looked at and approved again.
      expect(renderBlockers(ctx, "acme-film").length).toBeGreaterThan(0);
    });

    it("goes on to the other shapes the person said they need, once it is approved", async () => {
      const { ctx, workDir } = await written();
      await askBasics(ctx, "acme", { statement: "A film of Acme.", language: "English" });
      chooseBasics(ctx, "acme", { places: ["video", "feed"], tone: [] });
      expect(renderBlockers(ctx, "acme-film")).toEqual([]);
      ctx.renderVideo = (_file, out) => {
        writeFileSync(out, "the film");
        return Promise.resolve();
      };
      expect(await renderVideo(ctx, "acme-film")).toMatchObject({
        rendered: true,
        next: expect.stringContaining("other shape they need") as string,
      });
      expect(shapesAsked(workDir, "acme-film")).toMatchObject([{ shape: "1:1" }]);
    });

    it("waits to be written again: another angle, story or pick", async () => {
      const { ctx, workDir } = await written();
      saveSketchesChoice(
        workDir,
        "acme",
        { ways: ["claim-rises", "receipt-deals", "end-name"] },
        "page",
      );
      expect(renderBlockers(ctx, "acme-film")).toEqual([expect.stringContaining("claim-rises")]);
      expect(approve(ctx, "acme-film", "me")).toMatchObject({ ok: false });
      saveSketchesChoice(
        workDir,
        "acme",
        { ways: ["claim-floods", "receipt-deals", "end-name"] },
        "page",
      );
      expect(renderBlockers(ctx, "acme-film")).toEqual([]);

      tellStory(workDir, "The claim falls into place");
      expect(renderBlockers(ctx, "acme-film")).toEqual([
        expect.stringContaining("The story, or what it is made of, changed"),
      ]);
      expect(await renderStills(ctx, "acme-film")).toHaveProperty("error");
      expect(await writeCodeFilm(ctx, "acme-film", "acme", FILM)).toMatchObject({
        error: expect.stringContaining("another story") as string,
      });
      tellStory(workDir);
      expect(renderBlockers(ctx, "acme-film")).toEqual([]);

      saveAngleChoice(
        workDir,
        "acme",
        { angle: "time-back", message: "Your evenings are yours again." },
        "page",
      );
      expect(renderBlockers(ctx, "acme-film")).toEqual([
        expect.stringContaining("What the film says changed"),
      ]);
    });

    it("says what the page doesn't, for the person to vouch for", async () => {
      const { ctx, stills } = await written();
      expect(stills).toMatchObject({ unsaid: { figures: ["9000"] } });
      expect(approve(ctx, "acme-film", "me").message).toContain("the figure 9000");
    });
  });
});
