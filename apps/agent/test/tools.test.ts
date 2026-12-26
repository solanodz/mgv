import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ElicitRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  brandPaths,
  confirmBrand,
  proposeAndAsk,
  proposeBrand,
  readReference,
  syncBrands,
  type Reference,
} from "../src/brand.ts";
import { brands } from "@repo/tokens";
import { canDo } from "../src/can.ts";
import { figuresIn, partsOf } from "../src/film.ts";
import { feelOf, saysOf, type ReadDna } from "../src/reading.ts";
import { createServer } from "../src/server.ts";
import {
  approve,
  approveOnPage,
  asksForFinal,
  FINAL_FILE,
  finalOf,
  finalVideo,
  renderBlockers,
  waitForNotes,
  chooseAngle,
  chooseMaterial,
  chooseStory,
  proposeStory,
  recordStory,
  proposeAngles,
  choose,
  extractReference,
  getComponent,
  getReference,
  listRecipes,
  paths,
  propose,
  proposeEnding,
  chooseEnding,
  renderStills,
  renderVideo,
  showMaterial,
  writeBrief,
  writeFilm,
  writeStoryboard,
  type Person,
  type ProposalReport,
  type ProposalToRender,
  type StillsReport,
  type ToolContext,
  waitForChoice,
  redoBeat,
  chooseRedo,
} from "../src/tools.ts";
import { choicePages, type Received } from "../src/choice-server.ts";
import { chosenBy, chosenOf, motionOf, saveChoice, saveRedoChoice } from "../src/proposal.ts";
import { saveAngleChoice } from "../src/angles.ts";
import { saveMaterialChoice } from "../src/material.ts";
import { chosenEnding, checkEndings } from "../src/ending.ts";
import { saveEndingChoice } from "../src/ending.ts";
import { saveStories, saveStoryChoice } from "../src/story.ts";
import { lastOptions, remember } from "../src/variety.ts";

const promo = JSON.parse(
  readFileSync(new URL("../../../scenes/promo.storyboard.json", import.meta.url), "utf8"),
) as Record<string, unknown>;

let ctx: ToolContext;
const publicDir = mkdtempSync(join(tmpdir(), "public-"));
let sheet: StillsReport;
let rendered: string[];
/** The proposals rendered, and what their sketches' stills found. */
let proposed: ProposalToRender[];
let sketchFindings: ProposalReport["findings"];
beforeEach(() => {
  rendered = [];
  proposed = [];
  sketchFindings = [];
  sheet = {
    sheet: "index.html",
    stills: [{ frame: 60, label: "Shot 1 at rest", image: "a.png" }],
    findings: [],
    unmeasured: 0,
  };
  ctx = {
    workDir: mkdtempSync(join(tmpdir(), "agent-")),
    command: (args) => `pnpm --filter @repo/agent ${args}`,
    renderStills: () => Promise.resolve(sheet),
    renderVideo: (_file, out) => {
      rendered.push(out);
      return Promise.resolve();
    },
    renderProposal: (p) => {
      proposed.push(p);
      mkdirSync(p.outDir, { recursive: true });
      const page = join(p.outDir, "index.html");
      writeFileSync(page, "<!doctype html>");
      return Promise.resolve({
        page,
        sketches: p.beats
          .flatMap((b) => b.ways)
          .map((s) => ({
            id: s.id,
            stills: [{ frame: 40, label: "moment at rest", image: join(p.outDir, `${s.id}.png`) }],
            clip: sketchFindings.length ? null : join(p.outDir, `${s.id}.mp4`),
          })),
        findings: sketchFindings,
        unmeasured: 0,
      });
    },
    publicDir: () => Promise.resolve(publicDir),
    // Not created yet, as on a fresh install.
    brandsDir: join(mkdtempSync(join(tmpdir(), "home-")), "brands"),
    readReference: () => Promise.resolve(),
    screenshot: () => Promise.resolve(),
    installBrand: () => Promise.resolve(),
    // The page has two cards with their HTML copies: a film acts with them.
    extract: (_url, dir) => extractCards(dir),
  };
});

/** The least an extraction holds. */
const DNA = {
  url: "https://example.com",
  title: "Example",
  colors: {
    backgrounds: [{ color: "#ffffff" }, { color: "#ff5e1f" }],
    text: [{ color: "#262626" }],
  },
  type: [
    {
      family: "Bureau",
      size: 56,
      weight: 500,
      lineHeight: "56px",
      letterSpacing: "-1.4px",
      sample: "Region: Earth",
      tag: "h2",
      chars: 13,
    },
  ],
  radii: [
    { radius: "6px", count: 3 },
    { radius: "pill", count: 2 },
  ],
  fonts: [{ family: "Bureau", weight: "500", style: "normal", file: "fonts/bureau.otf" }],
  components: [],
  content: {
    hero: { headline: "Everything we learned, yours by default", ctas: ["Start building"] },
  },
  motion: {
    easings: [{ value: "cubic-bezier(0.19, 1, 0.22, 1)", count: 10 }],
    durations: [],
    reveals: [],
  },
  media: { images: [{ file: "images/globe.png", w: 800, h: 500, alt: "" }], svgs: [], videos: [] },
};

/** What an agent read in that page, standing on its words. */
const brief = (quote = "Everything we learned, yours by default") => ({
  message: "What took the company years to learn comes built into the product.",
  audience: "Developers choosing where to build",
  promise: "They start from everything the company already knows.",
  tone: ["precise", "calm"],
  evidence: [
    { quote, shows: "It gives its experience away as a default." },
    { quote: "Region: Earth", shows: "It speaks of scale in two words." },
    { quote: "Start building", shows: "It asks its visitor to make something." },
  ],
  attention: ["The headline landing whole", "The globe as the proof of scale"],
});

/** Two readings of the example page; the first is the one its brief carries. */
const angles = () => [
  {
    id: "years-built-in",
    message: "What took the company years to learn comes built into the product.",
    audience: "Developers choosing where to build",
    remember: "The headline landing whole",
    evidence: ["Everything we learned, yours by default", "Start building"],
  },
  {
    id: "planet-scale",
    message: "One network runs the whole planet, and every developer is on it.",
    audience: "Teams that need to reach everyone",
    remember: "The globe turning under the words Region: Earth",
    ask: "Start building",
    evidence: ["Region: Earth", "Start building"],
  },
];

/** The person picks what the film of the example page says, so its brief can be written. */
async function pickAngle(on: typeof ctx = ctx, angle = "years-built-in") {
  await proposeAngles(on, "example", angles());
  chooseAngle(on, "example", { angle });
}

/** Two storyboards of the example page; the first casts the components given. */
const stories = (cast: string[] = []) => {
  const words = (quote: string) => ({ kind: "words", quote });
  const product = cast.length
    ? cast.map((name) => ({ kind: "component", name }))
    : [{ kind: "image", src: "images/globe.png" }];
  return [
    {
      id: "headline-first",
      title: "The headline lands, then the product",
      beats: [
        {
          id: "headline",
          role: "hook",
          shows: "The headline lands whole",
          carries: "remember",
          material: [words("Everything we learned, yours by default")],
        },
        {
          id: "product",
          role: "product",
          shows: "The product does its work on its own",
          carries: "message",
          material: product,
        },
        {
          id: "scale",
          role: "proof",
          shows: "Two words say how far it reaches",
          carries: "audience",
          material: [words("Region: Earth")],
        },
        {
          id: "build",
          role: "payoff",
          shows: "The call to build, with the domain",
          carries: "message",
          material: [words("Start building")],
        },
      ],
    },
    {
      id: "scale-first",
      title: "Two words, then everything behind them",
      beats: [
        {
          id: "scale",
          role: "hook",
          shows: "Two words fill the frame",
          carries: "audience",
          material: [words("Region: Earth")],
        },
        {
          id: "headline",
          role: "proof",
          shows: "What the company learned, in one line",
          carries: "remember",
          material: [words("Everything we learned, yours by default")],
        },
        {
          id: "product",
          role: "product",
          shows: "The product does its work on its own",
          carries: "message",
          material: product,
        },
        {
          id: "build",
          role: "payoff",
          shows: "The call to build",
          carries: "message",
          material: [words("Start building")],
        },
      ],
    },
  ];
};

/** The person picks what the film is made of: the components given, or the page's picture. */
async function pickMaterial(on: typeof ctx = ctx, cast: string[] = []) {
  const shown = await showMaterial(on, "example");
  if (!shown.shown) throw new Error(JSON.stringify(shown));
  const r = chooseMaterial(on, "example", {
    picked: cast.length ? cast : ["images/globe.png"],
  });
  if (!r.chosen) throw new Error(JSON.stringify(r));
}

/** The person keeps the first storyboard as it is; it casts every component the page has. */
async function keepStory(on: typeof ctx = ctx, cast: string[] = []) {
  await pickMaterial(on, cast);
  const r = await proposeStory(on, "example", stories(cast));
  if (!r.proposed) throw new Error(JSON.stringify(r));
  chooseStory(on, "example", {
    story: "headline-first",
    beats: [{ id: "headline" }, { id: "product" }, { id: "build" }],
  });
}

const film = (words = "Region: Earth", fill = "#ff5e1f") => ({
  kind: "film",
  concept: { idea: "A test film of the page in motion", structure: "builds-itself" },
  reference: "example",
  motion: { ease: "cubic-bezier(0.19, 1, 0.22, 1)" },
  scenes: [
    {
      id: "hero",
      duration: 120,
      children: [
        {
          type: "text",
          text: "Everything we learned, yours by default",
          font: { family: "Bureau", size: 96, weight: 500 },
          color: "#262626",
        },
        {
          type: "box",
          id: "card",
          frame: { x: 760, y: 700, w: 400, h: 200 },
          fill,
          radius: 6,
          children: [],
        },
        {
          type: "component",
          component: "card-ax1",
          frame: { x: 1300, y: 120, w: 400, h: 300 },
          acts: [
            { do: "build", at: 0 },
            { do: "write", at: 40, text: "Queued" },
          ],
        },
      ],
      transition: { kind: "grow", from: "card" },
    },
    {
      id: "earth",
      duration: 120,
      fill: "#ff5e1f",
      children: [
        {
          type: "text",
          text: words,
          font: { family: "Bureau", size: 96, weight: 500 },
          color: "#ffffff",
        },
        { type: "image", src: "images/globe.png" },
      ],
      transition: { kind: "push" },
    },
    {
      id: "build",
      duration: 90,
      children: [
        {
          type: "text",
          text: "Start building",
          font: { family: "Bureau", size: 96, weight: 500 },
          color: "#262626",
        },
        {
          type: "component",
          component: "card-ax2",
          frame: { x: 1300, y: 600, w: 400, h: 300 },
          acts: [
            { do: "build", at: 0 },
            { do: "write", at: 40, text: "Queued" },
          ],
        },
      ],
      transition: { kind: "push" },
    },
    {
      id: "close",
      duration: 90,
      children: [
        {
          type: "text",
          text: "Region: Earth",
          font: { family: "Bureau", size: 96, weight: 500 },
          color: "#262626",
        },
      ],
    },
  ],
});

/** The end of one beat handing off to the start of the next: a two-scene sketch. */
const handoffSketch = (kind: string) => {
  const moment = sketch().scenes[0] as { children: unknown[] };
  const panel = {
    type: "box",
    id: "panel",
    frame: { x: 760, y: 700, w: 400, h: 200 },
    fill: "#ff5e1f",
    radius: 6,
    children: [],
  };
  return {
    ...sketch(),
    scenes: [
      kind === "grow"
        ? {
            ...moment,
            id: "end",
            duration: 80,
            children: [...moment.children, panel],
            transition: { kind, from: "panel" },
          }
        : { ...moment, id: "end", duration: 80, transition: { kind } },
      { ...moment, id: "start", duration: 80 },
    ],
  };
};

/**
 * Every kept beat but the last, handing off in two ways: the one the test film does first
 * (the headline grows into the product, the product pushes on), and another.
 */
const handoffs = () =>
  (
    [
      ["headline", "grow", "push"],
      ["product", "push", "cover"],
    ] as const
  ).map(([from, does, other]) => ({
    from,
    ways: [
      {
        id: `${from}-${does}`,
        title: "It hands off as the film does",
        sketch: handoffSketch(does),
      },
      { id: `${from}-${other}`, title: "It hands off another way", sketch: handoffSketch(other) },
    ],
  }));
/** The way picked for every handoff: the one the test film does. */
const HANDED = ["headline-grow", "product-push"];

/** Two ways the film could close, and how each beat hands off. */
const endings = () => ({
  handoffs: handoffs(),
  ways: [
    { id: "words-hold", title: "The last words hold", sketch: sketch() },
    { id: "words-rise", title: "The last words rise", sketch: rising() },
  ],
});

/** One moment of a film of that page: a sketch. */
const sketch = (
  style = "promo",
  structure = "builds-itself",
  children: unknown[] = [
    {
      type: "text",
      text: "Region: Earth",
      font: { family: "Bureau", size: 96, weight: 500 },
      color: "#262626",
    },
  ],
) => ({
  kind: "film",
  concept: { idea: "A test sketch of the page in motion", structure },
  reference: "example",
  style,
  motion: { ease: "cubic-bezier(0.19, 1, 0.22, 1)" },
  scenes: [{ id: "moment", duration: 90, children }],
});

/** A sketch whose words rise into place: moves unlike `sketch()`. */
const rising = (text = "Region: Earth") =>
  sketch("promo", "builds-itself", [
    {
      type: "text",
      text,
      enter: { at: 0, y: 40 },
      font: { family: "Bureau", size: 96, weight: 500 },
      color: "#262626",
    },
  ]);

/** The beats the person kept, in order: what the proposal moves. */
const KEPT = ["headline", "product", "build"];

/**
 * Each kept beat in two ways: as it is, and rising into place. `product` gives the product
 * beat's ways when it puts components on screen.
 */
const proposal = (product?: unknown[]) => ({
  beats: KEPT.map((beat) => ({
    beat,
    ways:
      beat === "product" && product
        ? product
        : [
            { id: `${beat}-still`, title: "It lands as it is", sketch: sketch() },
            { id: `${beat}-rises`, title: "It rises into place", sketch: rising() },
          ],
  })),
});

/** One way picked for every kept beat. */
const picks = (way = "still", product = `product-${way}`) =>
  KEPT.map((b) => (b === "product" ? product : `${b}-${way}`));

/** A page ready for its film: read, proposed, and chosen from by its person. */
async function ready() {
  await pickAngle();
  writeBrief(ctx, "example", brief());
  await keepStory(ctx);
  const p = await propose(ctx, "example", proposal());
  if (!(p as { proposed: boolean }).proposed) throw new Error(JSON.stringify(p));
  const c = choose(ctx, "example", { ways: picks() });
  if (!c.chosen) throw new Error(JSON.stringify(c));
  await pickEnding();
}

/** Endings proposed for the film, and the person's pick. */
async function pickEnding(on: typeof ctx = ctx, ending = "words-hold") {
  const e = await proposeEnding(on, "example", endings());
  if (!(e as { proposed: boolean }).proposed) throw new Error(JSON.stringify(e));
  const c = chooseEnding(on, "example", { ending, handoffs: HANDED });
  if (!c.chosen) throw new Error(JSON.stringify(c));
}

describe("choosing on the page", () => {
  /** The context with its proposal pages served, as the published tool serves them. */
  const served = () => {
    const pages = choicePages((reference, body) => {
      const r = saveChoice(ctx.workDir, reference, body, "page");
      return r.ok ? { ok: true as const } : { ok: false as const, errors: r.errors };
    });
    return { pages, c: { ...ctx, servePage: pages.serve } satisfies ToolContext };
  };
  const send = (address: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(`${address}choice`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });

  it("makes the pieces a page asks for once, and nothing outside their folder", async () => {
    const asked: string[] = [];
    const dir = join(ctx.workDir, "sheet");
    mkdirSync(dir, { recursive: true });
    const pages = choicePages(
      () => ({ ok: true }),
      (key, file, out) => {
        asked.push(`${key} ${file}`);
        if (!file.endsWith("alone1.png")) return Promise.resolve(false);
        mkdirSync(dirname(out), { recursive: true });
        writeFileSync(out, "drawn");
        return Promise.resolve(true);
      },
    );
    try {
      const at = await pages.serve("notes:example", dir);
      for (let i = 0; i < 2; i++)
        expect(await (await fetch(`${at}parts/ab/0-1-alone1.png`)).text()).toBe("drawn");
      expect(asked).toEqual(["notes:example ab/0-1-alone1.png"]);
      expect((await fetch(`${at}parts/ab/0-1-over1.png`)).status).toBe(404);
      expect((await fetch(`${at}other/0-1-alone1.png`)).status).toBe(404);
      expect((await fetch(`${at}parts/..%2F..%2F0-1-alone1.png`)).status).toBe(404);
      expect(asked).toHaveLength(2);
    } finally {
      await pages.close();
    }
  });

  it("serves the page, and what the person sends from it comes back to the agent, sealed", async () => {
    const { pages, c } = served();
    try {
      await extractReference(c, "example", "https://example.com");
      await pickAngle(c);
      writeBrief(c, "example", brief());
      await keepStory(c);
      const opened: string[] = [];
      const r = (await propose({ ...c, open: (f) => opened.push(f) }, "example", proposal())) as {
        proposed: boolean;
        toThePerson: string[];
        next: string;
      };
      expect(r.proposed).toBe(true);
      // Nothing is seen until the agent waits for them: it may still fix what it made.
      expect(opened).toEqual([]);
      const seen = { ...c, open: (f: string) => opened.push(f) };
      await waitForChoice(seen, "example", { within: 0 });
      await waitForChoice(seen, "example", { within: 0 });
      expect(opened).toHaveLength(1);
      const address = opened[0] ?? "";
      expect(address).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]{32}\/$/);
      expect(r.toThePerson[0]).toContain(address);
      expect(r.toThePerson[1]).toContain("It lands as it is, or It rises into place");
      expect(r.toThePerson.at(-1)).toContain("press Send");
      expect(r.next).toContain("wait_for_choice");

      // The page, and nothing outside its folder.
      expect((await fetch(address)).status).toBe(200);
      expect((await fetch(`${address}..%2F..%2Fproposal.json`)).status).toBe(404);
      expect((await fetch(address.replace(/[0-9a-f]{32}/, "0".repeat(32)))).status).toBe(404);

      // Waiting with nothing sent: "not yet".
      expect(await waitForChoice(c, "example", { within: 30, every: 10 })).toMatchObject({
        chosen: false,
        waiting: true,
      });

      // Only from the page itself, as JSON, and only what was proposed.
      expect(
        (await send(address, { ways: picks() }, { Origin: "https://evil.example" })).status,
      ).toBe(403);
      const plain = await fetch(`${address}choice`, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ ways: picks() }),
      });
      expect(plain.status).toBe(415);
      const wrong = await send(address, { ways: ["loud"] });
      expect(wrong.status).toBe(422);
      expect(JSON.stringify(await wrong.json())).toContain('No way \\"loud\\"');
      // One way for every beat.
      const short = await send(address, { ways: ["headline-rises"] });
      expect(JSON.stringify(await short.json())).toContain("one way for every beat");

      // The agent is already waiting when the person sends.
      const waiting = waitForChoice(c, "example", { within: 5000, every: 10 });
      // In any order: they are kept in the story's.
      const sent = await send(address, {
        ways: ["build-rises", "headline-still", "product-rises"],
        changes: "Slower at the end",
      });
      expect(await sent.json()).toMatchObject({ ok: true });
      expect(await waiting).toMatchObject({
        chosen: true,
        by: "page",
        beats: [
          { beat: "headline", way: { id: "headline-still", title: "It lands as it is" } },
          { beat: "product", way: { id: "product-rises" } },
          { beat: "build", way: { id: "build-rises" } },
        ],
        changes: "Slower at the end",
      });
    } finally {
      await pages.close();
    }
  });

  it("a choice written by hand as the page's counts as the chat's", async () => {
    await extractReference(ctx, "example", "https://example.com");
    await pickAngle();
    writeBrief(ctx, "example", brief());
    await keepStory(ctx);
    await propose(ctx, "example", proposal());
    choose(ctx, "example", { ways: picks() });
    const file = join(ctx.workDir, ".proposals", "example", "proposal.json");
    const saved = JSON.parse(readFileSync(file, "utf8")) as { chosen: Record<string, unknown> };
    saved.chosen.by = "page";
    saved.chosen.seal = "0".repeat(64);
    writeFileSync(file, JSON.stringify(saved));
    const now = chosenOf(ctx.workDir, "example");
    expect(now && chosenBy(now)).toBe("chat");
  });

  it("videos come in ranges, as browsers loop them", async () => {
    const { pages, c } = served();
    try {
      const dir = mkdtempSync(join(tmpdir(), "page-"));
      writeFileSync(join(dir, "a.mp4"), "0123456789");
      const address = await c.servePage("example", dir);
      const r = await fetch(`${address}a.mp4`, { headers: { Range: "bytes=2-5" } });
      expect(r.status).toBe(206);
      expect(r.headers.get("content-range")).toBe("bytes 2-5/10");
      expect(await r.text()).toBe("2345");
    } finally {
      await pages.close();
    }
  });
});

describe("choosing", () => {
  it("recipes come with their role and slots; components with when to use them and what to avoid", () => {
    const statement = listRecipes().find((r) => r.recipe === "statement");
    expect(statement?.role).toBe("hook");
    expect(JSON.stringify(statement?.slots)).toContain('"say"');
    const counter = getComponent("Counter");
    expect(counter).toMatchObject({ role: "lead", claim: "figure" });
    expect("avoid" in counter && counter.avoid.length).toBeGreaterThan(0);
    expect(JSON.stringify(getComponent("Nope"))).toContain("list_components");
  });
});

describe("the gates", () => {
  it("a storyboard with an open warning is saved, with the finding and its fix", () => {
    const r = writeStoryboard(ctx, "promo", { ...promo, waive: undefined });
    expect(r.saved).toBe(true);
    expect("findings" in r && r.findings.map((f) => f.rule)).toEqual([
      "sentence-case",
      "unsourced-claim",
    ]);
    expect(r.next).toMatch(/^Fix the 2 open finding/);
  });

  it("an invalid storyboard is not saved, and errors point at the beat", () => {
    const r = writeStoryboard(ctx, "promo", { format: "16:9", beats: [{ recipe: "statement" }] });
    expect(r.saved).toBe(false);
    expect("errors" in r && r.errors[0]?.path).toBe("beats.0.say");
  });

  it("render_video waits for a clean lint, a clean sheet and a person, in that order", async () => {
    const counter = (promo.beats as Record<string, unknown>[]).map((b) =>
      b.recipe === "figure" ? { ...b, source: "The component registry, December 2026" } : b,
    );
    const story = { ...promo, beats: counter };

    expect((await renderVideo(ctx, "promo")).blockers).toEqual([expect.stringMatching(/no film/)]);

    writeStoryboard(ctx, "promo", story);
    let r = await renderVideo(ctx, "promo");
    expect(r.blockers).toEqual([
      expect.stringMatching(/^No Look page/),
      expect.stringMatching(/^No person has approved/),
    ]);
    expect(approve(ctx, "promo", "someone").ok).toBe(false);

    sheet = {
      ...sheet,
      findings: [{ frame: 60, label: "x", rule: "safe-area", message: "TitleReveal: cut" }],
    };
    await renderStills(ctx, "promo");
    const refused = approve(ctx, "promo", "someone");
    expect(refused.ok).toBe(false);
    expect(refused.message).toMatch(/fixed, not approved/);

    sheet = { ...sheet, findings: [] };
    await renderStills(ctx, "promo");
    expect((await renderVideo(ctx, "promo")).blockers).toEqual([
      expect.stringMatching(/^No person has approved/),
    ]);
    expect(approve(ctx, "promo", "someone").ok).toBe(true);

    expect(await renderVideo(ctx, "promo", true)).toEqual({
      rendered: false,
      ready: true,
      blockers: [],
    });
    expect(rendered).toEqual([]);
    r = await renderVideo(ctx, "promo");
    expect(r.rendered).toBe(true);
    expect(rendered).toEqual([paths(ctx, "promo").video]);
  });

  it("changing the storyboard after approval drops the sheet and the approval", async () => {
    const story = {
      ...promo,
      beats: (promo.beats as unknown[]).slice(0, 2).concat([{ recipe: "cta", cta: "Get started" }]),
    };
    writeStoryboard(ctx, "promo", story);
    await renderStills(ctx, "promo");
    approve(ctx, "promo", "someone");
    expect((await renderVideo(ctx, "promo", true)).blockers).toEqual([]);

    writeStoryboard(ctx, "promo", { ...story, theme: "light" });
    expect((await renderVideo(ctx, "promo", true)).blockers).toHaveLength(2);
  });

  it("an approval written by hand for another version does not count", async () => {
    const story = {
      ...promo,
      beats: (promo.beats as unknown[]).slice(0, 2).concat([{ recipe: "cta", cta: "Go" }]),
    };
    writeStoryboard(ctx, "promo", story);
    await renderStills(ctx, "promo");
    writeFileSync(
      paths(ctx, "promo").approval,
      JSON.stringify({ hash: "0000", by: "agent", at: "now" }),
    );
    expect((await renderVideo(ctx, "promo", true)).blockers).toEqual([
      expect.stringMatching(/^No person/),
    ]);
  });

  it("render_stills opens the Look page once its stills are clean, and tells of the draft", async () => {
    const story = {
      ...promo,
      beats: (promo.beats as unknown[]).slice(0, 2).concat([{ recipe: "cta", cta: "Go" }]),
    };
    writeStoryboard(ctx, "promo", story);
    const opened: string[] = [];
    ctx.open = (file) => opened.push(file);

    sheet = {
      ...sheet,
      findings: [{ frame: 60, label: "x", rule: "safe-area", message: "TitleReveal: cut" }],
    };
    let r = (await renderStills(ctx, "promo")) as { next: string; draft?: string };
    expect(opened).toEqual([]);
    expect(r.next).toMatch(/^Fix/);

    sheet = { ...sheet, findings: [], draft: "draft.mp4" };
    r = (await renderStills(ctx, "promo")) as { next: string; draft?: string };
    expect(opened).toEqual(["index.html"]);
    expect(r.draft).toBe("draft.mp4");
    expect(r.next).toContain("rendered as a draft");
    expect(r.next).toContain("open in front of the person");
    expect(r.next).toContain("only when they ask for the final video");

    // The page is already in front of the person: asking them to approve doesn't open it again.
    await renderVideo(ctx, "promo", false, {
      who: "Ana in Test",
      ask: () => Promise.resolve("no"),
    });
    expect(opened).toEqual(["index.html"]);
  });

  it("render_video asks the person once only their approval is missing, and renders if they approve", async () => {
    const story = {
      ...promo,
      beats: (promo.beats as unknown[]).slice(0, 2).concat([{ recipe: "cta", cta: "Go" }]),
    };
    writeStoryboard(ctx, "promo", story);
    const asked: string[] = [];
    const opened: string[] = [];
    ctx.open = (file) => opened.push(file);
    const person = (answer: "yes" | "no" | "unreachable"): Person => ({
      who: "Ana in Test",
      ask: (message) => {
        asked.push(message);
        return Promise.resolve(answer);
      },
    });

    // Nothing to look at yet, so nothing is asked; a check never asks.
    expect((await renderVideo(ctx, "promo", false, person("yes"))).blockers[0]).toMatch(
      /^No Look page/,
    );
    await renderStills(ctx, "promo");
    await renderVideo(ctx, "promo", true, person("yes"));
    expect(asked).toEqual([]);

    let r = await renderVideo(ctx, "promo", false, person("no"));
    expect(r.rendered).toBe(false);
    expect(r.blockers[0]).toMatch(/didn't approve/);
    expect(asked[0]).toContain('Approve "promo" and render the final video');
    expect(opened).toEqual(["index.html"]);
    expect(existsSync(paths(ctx, "promo").approval)).toBe(false);

    r = await renderVideo(ctx, "promo", false, person("unreachable"));
    expect(r.blockers).toEqual([expect.stringContaining("approve promo")]);

    r = await renderVideo(ctx, "promo", false, person("yes"));
    expect(r.rendered).toBe(true);
    const approval = JSON.parse(readFileSync(paths(ctx, "promo").approval, "utf8")) as {
      by: string;
    };
    expect(approval.by).toBe("Ana in Test");
  });

  it("the draft's page asks for the final video: it is approved there, rendered and played", async () => {
    const story = {
      ...promo,
      beats: (promo.beats as unknown[]).slice(0, 2).concat([{ recipe: "cta", cta: "Go" }]),
    };
    writeStoryboard(ctx, "promo", story);
    const stamp = "0123456789abcdef";
    const page = join(paths(ctx, "promo").dir, "sheet");
    mkdirSync(page, { recursive: true });
    writeFileSync(join(page, "index.html"), "<!doctype html>");
    sheet = { ...sheet, sheet: join(page, "index.html"), draft: "draft.mp4", stamp };
    await renderStills(ctx, "promo");
    ctx.renderVideo = (_file, out) => {
      writeFileSync(out, "the film");
      return Promise.resolve();
    };

    const pages = choicePages(
      (_key, body, fromPage) =>
        asksForFinal(body)
          ? approveOnPage(ctx, "promo", body.stamp, fromPage)
          : { ok: false, errors: [] },
      undefined,
      undefined,
      undefined,
      undefined,
      (_key, file) => (file === FINAL_FILE ? finalVideo(ctx, "promo") : null),
    );
    try {
      const address = await pages.serve("notes:promo", page);
      const ask = (body: unknown, origin?: string) =>
        fetch(`${address}choice`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}) },
          body: JSON.stringify(body),
        });
      const { origin } = new URL(address);

      // Not from a page in a browser, or for another draft: nothing is approved.
      expect((await ask({ stamp, notes: [], final: true })).status).toBe(422);
      expect((await ask({ stamp: "f".repeat(16), final: true }, origin)).status).toBe(422);
      expect(renderBlockers(ctx, "promo")).toEqual([expect.stringMatching(/^No person/)]);
      expect((await fetch(`${address}${FINAL_FILE}`)).status).toBe(404);

      const waits = waitForNotes(ctx, "promo", { within: 5000, every: 10 });
      expect((await ask({ stamp, notes: [], final: true }, origin)).status).toBe(200);
      expect(await waits).toMatchObject({ sent: true, notes: [], approved: true });

      // Nobody is asked again.
      const person: Person = { who: "x", ask: () => Promise.reject(new Error("asked again")) };
      expect(await renderVideo(ctx, "promo", false, person)).toMatchObject({ rendered: true });
      expect(finalOf(ctx, "promo").made).toBe(true);
      expect(await (await fetch(`${address}${FINAL_FILE}`)).text()).toBe("the film");

      // Another draft of the same film, as when its captions change, is another video.
      sheet = { ...sheet, stamp: "ffffffffffffffff" };
      await renderStills(ctx, "promo");
      expect(finalOf(ctx, "promo").made).toBe(false);

      // A film that changed has neither its approval nor its final video.
      writeStoryboard(ctx, "promo", { ...story, theme: "light" });
      expect(finalOf(ctx, "promo").made).toBe(false);
      expect((await ask({ stamp, notes: [], final: true }, origin)).status).toBe(422);
    } finally {
      await pages.close();
    }
  });

  it("names are checked before they touch the disk", () => {
    expect(() => writeStoryboard(ctx, "../etc", promo)).toThrow("not a video name");
  });
});

describe("over MCP", () => {
  it("exposes the tools and nothing that approves or confirms", async () => {
    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test", version: "0" });
    await Promise.all([createServer(ctx).connect(a), client.connect(b)]);
    expect(client.getInstructions()).toContain("start_film");
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      "add_image",
      "add_transcript",
      "add_video",
      "ask_basics",
      "choose",
      "choose_angle",
      "choose_basics",
      "choose_ending",
      "choose_material",
      "choose_publish",
      "choose_redo",
      "choose_sketches",
      "choose_story",
      "choose_transcript",
      "extract_reference",
      "get_film_craft",
      "get_film_schema",
      "get_ideas",
      "get_reference",
      "look_at_video",
      "propose_angles",
      "propose_ending",
      "propose_motion",
      "propose_sketches",
      "propose_story",
      "read_component",
      "redo_beat",
      "render_stills",
      "render_video",
      "separate_video",
      "show_material",
      "start_film",
      "wait_for_choice",
      "wait_for_notes",
      "write_brief",
      "write_film",
      "write_film_code",
    ]);
    // What a proposal holds reaches the agent with the tool.
    const proposeTool = tools.find((t) => t.name === "propose_motion");
    expect(JSON.stringify(proposeTool?.inputSchema)).toContain("beats");
    expect(JSON.stringify(proposeTool?.inputSchema)).toContain("six seconds");
    // The brief's fields and its tones reach the agent with the tool.
    const briefTool = tools.find((t) => t.name === "write_brief");
    expect(JSON.stringify(briefTool?.inputSchema)).toContain("evidence");
    expect(JSON.stringify(briefTool?.inputSchema)).toContain("calm");
    const r = await client.callTool({
      name: "render_video",
      arguments: { name: "promo", check: true },
    });
    expect(JSON.stringify(r.content)).toContain("write_film");
    const ideas = await client.callTool({ name: "get_ideas", arguments: { ids: ["lift"] } });
    const parts = ideas.content as { type: string; text?: string }[];
    expect(parts[0]?.text).toContain("not scenes to copy");
    expect(parts.filter((c) => c.type === "image")).toHaveLength(1);
    await client.close();
  });

  it("asks the person through their client, and a client that can't ask leaves the command", async () => {
    writeStoryboard(ctx, "promo", {
      ...promo,
      beats: (promo.beats as unknown[]).slice(0, 2).concat([{ recipe: "cta", cta: "Go" }]),
    });
    await renderStills(ctx, "promo");

    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client(
      { name: "test", version: "0" },
      { capabilities: { elicitation: { form: {} } } },
    );
    const questions: string[] = [];
    client.setRequestHandler(ElicitRequestSchema, (req) => {
      questions.push(req.params.message);
      return { action: "decline" };
    });
    await Promise.all([createServer(ctx).connect(a), client.connect(b)]);
    let r = await client.callTool({ name: "render_video", arguments: { name: "promo" } });
    expect(questions).toEqual([
      expect.stringContaining('Approve "promo" and render the final video'),
    ]);
    expect(JSON.stringify(r.content)).toContain("didn't approve");
    expect(existsSync(paths(ctx, "promo").approval)).toBe(false);
    await client.close();

    const [c, d] = InMemoryTransport.createLinkedPair();
    const plain = new Client({ name: "plain", version: "0" });
    await Promise.all([createServer(ctx).connect(c), plain.connect(d)]);
    r = await plain.callTool({ name: "render_video", arguments: { name: "promo" } });
    expect(JSON.stringify(r.content)).toContain("approve promo");
    await plain.close();
  });
});

describe("brands from a reference", () => {
  // A landing as studio/scripts/reference.ts would read it.
  const page: Reference = {
    url: "https://example.com",
    read: "2026-12-10T00:00:00.000Z",
    title: "Example",
    look: {
      bg: "#fffaf3",
      ink: "#5a6478",
      headingInk: "#14213d",
      accent: { color: "#ff6b35", from: 'button "Start free"' },
      heading: { family: '"Domaine Display", serif', weight: 400, where: "h1" },
      text: '__Inter_a1b2c3, "Inter Fallback", sans-serif',
      radius: { card: 44, button: 999, pill: true },
      logo: null,
    },
    content: {
      description: "Field notes that write themselves.",
      hero: {
        headline: "Notes that write themselves",
        subheadline: null,
        ctas: ["Start free"],
        where: "first screen",
      },
      sections: [],
      figures: [],
      quotes: [],
    },
    images: [],
  };
  const google = new Set(["Inter", "Instrument Serif", "Source Serif 4"]);

  beforeEach(() => {
    ctx.readReference = (_url, dir) => {
      writeFileSync(join(dir, "reference.json"), JSON.stringify(page));
      return Promise.resolve();
    };
    vi.stubGlobal("fetch", (url: string) => {
      const family = decodeURIComponent(/family=([^&:]+)/.exec(url)?.[1] ?? "").replace(/\+/g, " ");
      return Promise.resolve({ ok: google.has(family) });
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("proposes a brand from what was measured, saying where each value came from and what changed", async () => {
    await readReference(ctx, "example", "https://example.com");
    const r = await proposeBrand(ctx, "example");
    if ("error" in r) throw new Error(r.error);
    // The stronger ink is the title color; the paragraphs' gray becomes our muted.
    expect(r.brand.palette).toEqual({ light: { bg: "#fffaf3", text: "#14213d" } });
    // Next.js font names are cleaned; a face Google lacks gets its nearest.
    expect(r.brand.fonts).toEqual({
      heading: { family: "Instrument Serif", weight: 400 },
      text: { family: "Inter" },
    });
    expect(r.brand.radius).toBe(32);
    expect(r.notes.join(" ")).toContain('"Domaine Display" isn\'t on Google Fonts');
    expect(r.notes.join(" ")).toContain("so it reads at 4.5:1");
    expect(r.notes.join(" ")).toContain("kept within 0 to 32");
    expect(r.next).toContain("confirm-brand example");
  });

  it("a storyboard can't use a brand until a person confirms it, and then can without a restart", async () => {
    await readReference(ctx, "example", "https://example.com");
    await proposeBrand(ctx, "example");
    const before = writeStoryboard(ctx, "promo", { ...promo, brand: "example" });
    expect(before.saved).toBe(false);
    const r = await confirmBrand(ctx, "example", "solano");
    expect(r.ok).toBe(true);
    syncBrands(ctx);
    expect(brands.example?.light.bg).toBe("#fffaf3");
    expect(writeStoryboard(ctx, "promo", { ...promo, brand: "example" }).saved).toBe(true);
  });

  it("asks the person to confirm the proposed brand, and saves it only if they do", async () => {
    await readReference(ctx, "example", "https://example.com");
    const asked: string[] = [];
    const person = (answer: "yes" | "no"): Person => ({
      who: "Ana in Test",
      ask: (message) => {
        asked.push(message);
        return Promise.resolve(answer);
      },
    });
    const no = await proposeAndAsk(ctx, "example", {}, person("no"));
    expect("confirmed" in no && no.confirmed).toBe(false);
    expect(asked[0]).toContain('Confirm the brand "example"');
    expect(existsSync(brandPaths(ctx, "example").confirmed)).toBe(false);

    const yes = await proposeAndAsk(ctx, "example", {}, person("yes"));
    expect("confirmed" in yes && yes.confirmed).toBe(true);
    expect(existsSync(brandPaths(ctx, "example").confirmed)).toBe(true);
  });

  it("a figure or quote from the reference must say what its place says", async () => {
    page.content.figures = [{ value: "12,000+", label: "teams", where: 'figure "12,000+"' }];
    page.content.quotes = [
      { text: "We ship notes in half the time. It just works.", by: "Ana Pérez", where: "quote 1" },
    ];
    const read = await readReference(ctx, "example", "https://example.com");
    if ("error" in read) throw new Error(read.error);
    const places = read.places.map((p) => p.source);
    expect(places).toContain('https://example.com · figure "12,000+"');
    const story = (value: number, quote: string) => ({
      format: "16:9",
      beats: [
        { recipe: "statement", say: "Notes that write themselves" },
        {
          recipe: "figure",
          value,
          label: "teams",
          source: 'https://example.com · figure "12,000+"',
        },
        { recipe: "quote", quote, author: "Ana Pérez", source: "https://example.com · quote 1" },
        { recipe: "cta", cta: "Start free" },
      ],
    });
    const wrong = writeStoryboard(
      ctx,
      "promo",
      story(15000, "We ship notes twice as fast"),
      "example",
    );
    expect(wrong.saved).toBe(false);
    expect(JSON.stringify(wrong.errors)).toContain("15000 isn't in");
    expect(JSON.stringify(wrong.errors)).toContain("The quote isn't in");
    // Cut short is fine; quotation marks and case don't matter.
    const right = writeStoryboard(
      ctx,
      "promo",
      story(12000, "we ship notes in half the time"),
      "example",
    );
    expect(right.saved).toBe(true);
  });

  it("claims from outside the reference are saved, and the approver vouches for them", async () => {
    await readReference(ctx, "example", "https://example.com");
    const r = writeStoryboard(
      ctx,
      "promo",
      {
        format: "16:9",
        beats: [
          { recipe: "statement", say: "Notes that write themselves" },
          {
            recipe: "figure",
            value: 40,
            suffix: "%",
            label: "less time writing",
            source: "Customer survey, May 2026",
          },
          { recipe: "cta", cta: "Start free" },
        ],
      },
      "example",
    );
    expect(r.saved).toBe(true);
    expect(JSON.stringify(r)).toContain("Customer survey, May 2026");
    await renderStills(ctx, "promo");
    expect(approve(ctx, "promo", "solano").message).toContain("you vouch for these claims");
  });

  it("the reference's screens and logo are ready to use as a device's or a logo's src", async () => {
    const shot = join(mkdtempSync(join(tmpdir(), "ref-")), "screen-hero.png");
    writeFileSync(shot, "png");
    page.images = [{ file: shot, what: "first screen" }];
    const read = await readReference(ctx, "example", "https://example.com");
    if ("error" in read) throw new Error(read.error);
    expect(read.images.screens[0]?.src).toBe("references/example/screen-hero.png");
    const saved = writeStoryboard(ctx, "promo", {
      format: "16:9",
      beats: [
        { recipe: "statement", say: "Notes that write themselves" },
        { recipe: "device", device: "laptop", src: read.images.screens[0]?.src },
        { recipe: "cta", cta: "Start free" },
      ],
    });
    expect(saved.saved).toBe(true);
  });

  it("refuses to confirm a draft edited after its card was made", async () => {
    await readReference(ctx, "example", "https://example.com");
    await proposeBrand(ctx, "example");
    writeFileSync(brandPaths(ctx, "example").draft, JSON.stringify({ color: "#000000" }));
    const r = await confirmBrand(ctx, "example", "solano");
    expect(r.ok).toBe(false);
    expect(r.message).toContain("propose it again");
  });

  it("applies the person's corrections and refuses a face Google doesn't have", async () => {
    await readReference(ctx, "example", "https://example.com");
    const fixed = await proposeBrand(ctx, "example", { color: "#3d5a80", radius: 8 });
    if ("error" in fixed) throw new Error(fixed.error);
    expect(fixed.brand.color).toBe("#3d5a80");
    expect(fixed.sources.find((s) => s.what === "Accent")?.from).toBe("your correction");
    const wrong = await proposeBrand(ctx, "example", { textFace: "Comic Neue Pro" });
    expect(wrong).toEqual({ error: '"Comic Neue Pro" is not on Google Fonts.' });
  });
});

describe("films", () => {
  it("are checked against the page: its colors, corners and words, nothing else", async () => {
    await extractReference(ctx, "example", "https://example.com");
    await ready();
    expect(writeFilm(ctx, "promo", film())).toMatchObject({
      saved: true,
      scenes: [{ handoff: "grow" }, { handoff: "push" }, { handoff: "push" }, { handoff: null }],
    });

    const invented = writeFilm(ctx, "promo", film("The fastest network on Earth", "#00ff00"));
    expect(invented.saved).toBe(false);
    const messages = JSON.stringify(invented.errors);
    expect(messages).toContain("doesn't say");
    expect(messages).toContain("#00ff00");
  });

  it("need an extraction, and a handoff between every two scenes", async () => {
    expect(writeFilm(ctx, "promo", film()).saved).toBe(false);
    await extractReference(ctx, "example", "https://example.com");
    await ready();
    const cut = film();
    delete (cut.scenes[0] as { transition?: unknown }).transition;
    expect(JSON.stringify(writeFilm(ctx, "promo", cut).errors)).toContain("hands off");
  });

  it("go through the same gates, and render with their extraction staged", async () => {
    await extractReference(ctx, "example", "https://example.com");
    await ready();
    writeFilm(ctx, "promo", film());
    expect((await renderVideo(ctx, "promo")).blockers.join(" ")).toContain("render_stills");
    await renderStills(ctx, "promo");
    expect((await renderVideo(ctx, "promo")).blockers.join(" ")).toContain("approve promo");
    expect(approve(ctx, "promo", "Ana").ok).toBe(true);
    expect((await renderVideo(ctx, "promo")).rendered).toBe(true);
    expect(existsSync(join(publicDir, "films", "example", "dna.json"))).toBe(true);
  });
});

describe("the angle", () => {
  it("is two or three readings, each on the page's own words, and different films", async () => {
    await extractReference(ctx, "example", "https://example.com");
    const [a, b] = angles() as [ReturnType<typeof angles>[0], ReturnType<typeof angles>[1]];
    const tried = async (input: unknown) =>
      (await proposeAngles(ctx, "example", input)) as {
        proposed: boolean;
        errors?: { path: string; message: string }[];
      };
    expect((await tried([a])).errors).toMatchObject([{ path: "" }]);
    const invented = await tried([
      a,
      { ...b, evidence: ["The fastest network on Earth", "Start building"] },
    ]);
    expect(invented.errors).toMatchObject([{ path: "1.evidence.0" }]);
    const echo = await tried([a, { ...b, message: a.message.toUpperCase() }]);
    expect(echo.errors).toMatchObject([{ path: "1" }]);
    expect(echo.errors?.[0]?.message).toContain("another film");
    expect((await tried([a, { ...b, id: a.id }])).errors).toMatchObject([{ path: "1.id" }]);
    expect(await proposeAngles(ctx, "nowhere", angles())).toMatchObject({ proposed: false });

    const opened: string[] = [];
    const r = (await proposeAngles(
      { ...ctx, open: (f) => opened.push(f) },
      "example",
      angles(),
    )) as {
      proposed: boolean;
      page: string;
      toThePerson: string[];
    };
    expect(r.proposed).toBe(true);
    expect(opened).toHaveLength(1);
    const html = readFileSync(opened[0] ?? "", "utf8");
    expect(html).toContain("What should the film say?");
    expect(html).toContain('value="planet-scale"');
    expect(html).toContain("“Region: Earth”");
    expect(r.toThePerson[1]).toContain("years to learn");
  });

  it("comes before anything is drawn, and the brief carries it", async () => {
    const read = (await extractReference(ctx, "example", "https://example.com")) as {
      next: string;
    };
    expect(read.next).toContain("propose_angles");
    expect(writeBrief(ctx, "example", brief())).toMatchObject({ saved: false });
    expect(await propose(ctx, "example", proposal())).toMatchObject({ proposed: false });

    await proposeAngles(ctx, "example", angles());
    expect((getReference(ctx, "example") as { next: string }).next).toContain("wait_for_choice");
    expect(chooseAngle(ctx, "example", { angle: "elsewhere" })).toMatchObject({
      chosen: false,
      errors: [{ path: "angle" }],
    });
    // The person picked the second reading, in their own words.
    const mine = "Every developer is on one network that runs the whole planet.";
    const picked = chooseAngle(ctx, "example", { angle: "planet-scale", message: mine });
    expect(picked).toMatchObject({ chosen: true, by: "chat", angle: { message: mine } });

    // A brief that says what the agent read, not what the person picked, is refused.
    const off = writeBrief(ctx, "example", brief()) as {
      saved: boolean;
      errors: { path: string }[];
    };
    expect(off.saved).toBe(false);
    expect(off.errors.map((e) => e.path)).toEqual(["message", "audience", "attention.0"]);
    const carried = {
      ...brief(),
      message: mine,
      audience: "Teams that need to reach everyone",
      attention: ["The globe turning under the words Region: Earth", "The headline landing whole"],
    };
    expect(writeBrief(ctx, "example", carried)).toMatchObject({ saved: true });
    const now = getReference(ctx, "example") as {
      angle: { id: string };
      brief?: unknown;
      next: string;
    };
    expect(now.angle.id).toBe("planet-scale");
    expect(now.brief).toBeDefined();
    expect(now.next).toContain("show_material");

    // Picking again drops the brief written for the other angle.
    chooseAngle(ctx, "example", { angle: "years-built-in" });
    expect((getReference(ctx, "example") as { brief?: unknown }).brief).toBeUndefined();
    // Reading the same page again keeps what was picked.
    await extractReference(ctx, "example", "https://example.com");
    expect((getReference(ctx, "example") as { angle?: { id: string } }).angle?.id).toBe(
      "years-built-in",
    );
  });

  it("is picked on its page, and comes back to the agent sealed", async () => {
    let receive: (key: string, body: unknown) => Received;
    const pages = choicePages((key, body) => receive(key, body));
    const c = {
      ...ctx,
      servePage: (r: string, d: string, k = "film") => pages.serve(`${k}:${r}`, d),
    };
    try {
      receive = (key, body) => {
        const [kind, ref = ""] = key.split(":");
        const got =
          kind === "angle"
            ? saveAngleChoice(c.workDir, ref, body, "page")
            : saveChoice(c.workDir, ref, body, "page");
        return got.ok ? { ok: true } : { ok: false, errors: got.errors };
      };
      await extractReference(c, "example", "https://example.com");
      const r = (await proposeAngles(c, "example", angles())) as { page: string; next: string };
      expect(r.page).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]{32}\/$/);
      expect(r.next).toContain('step "angle"');
      const origin = new URL(r.page).origin;
      const waiting = waitForChoice(c, "example", { step: "angle", within: 5000, every: 20 });
      const sent = await fetch(new URL("choice", r.page), {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify({ angle: "planet-scale" }),
      });
      expect(sent.status).toBe(200);
      expect(await waiting).toMatchObject({
        chosen: true,
        step: "angle",
        by: "page",
        angle: { id: "planet-scale" },
      });
      const wrong = await fetch(new URL("choice", r.page), {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify({ angle: "elsewhere" }),
      });
      expect(wrong.status).toBe(422);
    } finally {
      await pages.close();
    }
  });
});

/** That page with two components a film can act on. */
/** What extracting the test page leaves: its picture, and two cards with HTML copies. */
function extractCards(dir: string) {
  mkdirSync(join(dir, "components"), { recursive: true });
  mkdirSync(join(dir, "images"), { recursive: true });
  writeFileSync(join(dir, "images", "globe.png"), "");
  const html = `<div><span style="display:block;height:20px">Queued</span><button>Start building</button></div>`;
  for (const id of ["ax1", "ax2"]) writeFileSync(join(dir, "components", `card-${id}.html`), html);
  const components = ["ax1", "ax2"].map((id) => ({
    id,
    kind: "card",
    text: "Queued Start building",
    w: 400,
    h: 300,
    html: `components/card-${id}.html`,
  }));
  // And one of its buttons.
  writeFileSync(join(dir, "components", "button-ax3.html"), "<button>Start building</button>");
  components.push({
    id: "ax3",
    kind: "button",
    text: "Start building",
    w: 160,
    h: 48,
    html: "components/button-ax3.html",
  });
  writeFileSync(join(dir, "dna.json"), JSON.stringify({ ...DNA, components }));
  return Promise.resolve();
}
const withComponents = (c: ToolContext): ToolContext => c;
const acting = (
  id: string,
  component: string,
  acts: unknown[] = [{ do: "press", at: 30, button: "Start" }],
  title = "The card gets pressed",
) => ({
  id,
  component,
  title,
  sketch: sketch("promo", "live-task", [{ type: "component", component, acts }]),
});
const writing = (id: string, component: string) =>
  acting(id, component, [{ do: "write", at: 10, text: "Queued" }], "The card writes its line");

describe("the story", () => {
  type Tried = { proposed: boolean; errors?: { path: string; message: string }[] };
  const briefed = async (on: typeof ctx = ctx) => {
    await extractReference(on, "example", "https://example.com");
    await pickAngle(on);
    writeBrief(on, "example", brief());
  };

  it("is two storyboards of the page's own material, each landing the angle", async () => {
    await extractReference(ctx, "example", "https://example.com");
    expect(await proposeStory(ctx, "example", stories())).toMatchObject({ proposed: false });
    await pickAngle();
    writeBrief(ctx, "example", brief());
    expect(await proposeStory(ctx, "example", stories())).toMatchObject({ proposed: false });
    await pickMaterial();
    const tried = async (input: unknown) => (await proposeStory(ctx, "example", input)) as Tried;
    const [a, b] = stories() as [ReturnType<typeof stories>[0], ReturnType<typeof stories>[0]];

    expect((await tried([a])).errors).toMatchObject([{ path: "" }]);
    const invented = structuredClone(b);
    Object.assign(invented.beats[0] ?? {}, {
      material: [{ kind: "words", quote: "The fastest network on Earth" }],
    });
    Object.assign(invented.beats[1] ?? {}, { material: [{ kind: "component", name: "card-ax9" }] });
    expect((await tried([a, invented])).errors?.map((e) => e.path)).toEqual([
      "1.beats.0.material.0.quote",
      "1.beats.1.material.0.name",
      "1.beats.1.material.0",
    ]);
    // Only what the person picked goes in, and all of it.
    const unpicked = structuredClone(b);
    Object.assign(unpicked.beats[0] ?? {}, {
      material: [{ kind: "video", src: "videos/canvas-ax1.mp4" }],
    });
    Object.assign(unpicked.beats[2] ?? {}, {
      material: [{ kind: "words", quote: "Region: Earth" }],
    });
    const why = (await tried([a, unpicked])).errors?.map((e) => e.message) ?? [];
    expect(why.join(" ")).toContain('no file "videos/canvas-ax1.mp4"');
    expect(why.join(" ")).toContain("didn't pick");
    expect(why.join(" ")).toContain("leaves out what the person picked");
    // The angle the person picked asks nothing; a beat can't carry what it asks.
    const asking = structuredClone(b);
    Object.assign(asking.beats[3] ?? {}, { carries: "ask" });
    expect((await tried([a, asking])).errors).toMatchObject([{ path: "1.beats.3.carries" }]);
    const forgetful = structuredClone(b);
    Object.assign(forgetful.beats[1] ?? {}, { carries: "message" });
    expect((await tried([a, forgetful])).errors?.[0]?.message).toContain("must remember");
    const twin = { ...structuredClone(a), id: "twin" };
    expect((await tried([a, twin])).errors?.[0]?.message).toContain(
      "differ in what the viewer watches",
    );

    const opened: string[] = [];
    const r = (await proposeStory(
      { ...ctx, open: (f) => opened.push(f) },
      "example",
      stories(),
    )) as {
      proposed: boolean;
      toThePerson: string[];
    };
    expect(r.proposed).toBe(true);
    const html = readFileSync(opened[0] ?? "", "utf8");
    expect(html).toContain("How should the film go?");
    expect(html).toContain("years to learn");
    expect(html).toContain("“Region: Earth”");
    expect(r.toThePerson[1]).toContain("The headline lands whole → ");
  });

  it("is the person's once they edit it, and only what it casts is animated", async () => {
    const c = withComponents(ctx);
    await briefed(c);
    await pickMaterial(c, ["card-ax1"]);
    await proposeStory(c, "example", stories(["card-ax1"]));
    expect((getReference(c, "example") as { next: string }).next).toContain('step "story"');
    expect(await propose(c, "example", proposal())).toMatchObject({ proposed: false });

    expect(
      chooseStory(c, "example", {
        story: "headline-first",
        beats: [{ id: "product" }, { id: "build" }, { id: "scale" }],
      }),
    ).toMatchObject({ chosen: false, errors: [{ path: "beats" }] });
    expect(
      chooseStory(c, "example", {
        story: "headline-first",
        beats: [{ id: "elsewhere" }, { id: "build" }, { id: "scale" }],
      }),
    ).toMatchObject({ chosen: false, errors: [{ path: "beats.0.id" }] });
    // Reordered, one beat removed, one rewritten.
    const kept = chooseStory(c, "example", {
      story: "headline-first",
      beats: [
        { id: "product" },
        { id: "headline", shows: "The headline writes itself, word by word" },
        { id: "build" },
      ],
    }) as { chosen: boolean; story: { beats: { id: string; shows: string }[] } };
    expect(kept.chosen).toBe(true);
    expect(kept.story.beats.map((b) => b.id)).toEqual(["product", "headline", "build"]);
    expect(kept.story.beats[1]?.shows).toBe("The headline writes itself, word by word");
    // A kept story is sketched next, as code.
    expect((getReference(c, "example") as { story?: unknown; next: string }).next).toContain(
      "propose_sketches",
    );

    // The motion follows the story as they kept it: its beats, in their order.
    const way = (w: { id: string; title: string; sketch: unknown }) => ({
      id: w.id,
      title: w.title,
      sketch: w.sketch,
    });
    const product = [way(acting("press-one", "card-ax1")), way(writing("write-one", "card-ax1"))];
    const inOrder = (ways: unknown[]) => ({
      beats: ["product", "headline", "build"].map((beat) => ({
        beat,
        ways:
          beat === "product"
            ? ways
            : [
                { id: `${beat}-still`, title: "It lands as it is", sketch: sketch() },
                { id: `${beat}-rises`, title: "It rises into place", sketch: rising() },
              ],
      })),
    });
    const tried = async (p: unknown) => (await propose(c, "example", p)) as Tried;
    expect((await tried(proposal(product))).errors).toMatchObject([{ path: "beats" }]);
    // The beat puts card-ax1 on screen: card-ax2 isn't its material, and card-ax1 must act.
    const off = await tried(
      inOrder([way(acting("press-two", "card-ax2")), way(writing("write-two", "card-ax2"))]),
    );
    expect(off.errors?.map((e) => e.message).join(" ")).toContain("doesn't");
    expect(off.errors?.map((e) => e.message).join(" ")).toContain("card-ax1");
    const twins = await tried(inOrder([product[0], { ...product[0], id: "press-again" }]));
    expect(twins.errors?.[0]?.message).toContain("moves like");
    expect((await tried(inOrder(product))).proposed).toBe(true);
  });

  it("sent again as it was, keeps what was sketched for it; changed, says it is gone", async () => {
    await briefed();
    await keepStory();
    const pick = (ids: string[]) =>
      chooseStory(ctx, "example", {
        story: "headline-first",
        beats: ids.map((id) => ({ id })),
      }) as Record<string, unknown>;
    expect(await propose(ctx, "example", proposal())).toMatchObject({ proposed: true });
    expect(pick(["headline", "product", "build"])).not.toHaveProperty("lost");
    const changed = pick(["product", "headline", "build"]);
    expect(changed).toHaveProperty("lost");
    expect(changed.replaced).toContain("what the person picked before");
    expect(pick(["product", "headline", "build"])).not.toHaveProperty("replaced");
  });

  it("no longer stands once what it was told from changes", async () => {
    await briefed();
    await keepStory();
    chooseAngle(ctx, "example", {
      angle: "years-built-in",
      message: "Start from everything we already know.",
    });
    expect(
      recordStory(
        ctx.workDir,
        "example",
        {
          story: "headline-first",
          beats: [{ id: "headline" }, { id: "product" }, { id: "build" }],
        },
        "page",
      ),
    ).toMatchObject({ ok: false });
    expect(await waitForChoice(ctx, "example", { step: "story", within: 0 })).toMatchObject({
      error: expect.stringContaining("before the person changed") as string,
    });
  });

  it("is told with the page's words alone when it has nothing else to show", async () => {
    const c = {
      ...ctx,
      extract: async (_: string, dir: string) => {
        await extractCards(dir);
        const dna = JSON.parse(readFileSync(join(dir, "dna.json"), "utf8")) as typeof DNA;
        writeFileSync(
          join(dir, "dna.json"),
          JSON.stringify({ ...dna, components: [], media: { images: [], svgs: [], videos: [] } }),
        );
      },
    };
    await briefed(c);
    expect(await showMaterial(c, "example")).toMatchObject({ shown: false, wordsOnly: true });
    const words = stories().map((s) => ({
      ...s,
      beats: s.beats.map((b) => ({
        ...b,
        material: b.material.map((m) =>
          m.kind === "image" ? { kind: "words", quote: "Start building" } : m,
        ),
      })),
    }));
    expect(await proposeStory(c, "example", words)).toMatchObject({ proposed: true });
  });

  it("drops what two beats carried between them once they no longer meet", () => {
    const beat = (id: string, name: string, handsOn?: string) => ({
      id,
      role: "proof",
      shows: `The ${id} does its work`,
      carries: id === "bb" ? "remember" : "message",
      material: [{ kind: "component", name }],
      ...(handsOn ? { handsOn } : {}),
    });
    const board = (id: string) => ({
      id,
      title: `Told as ${id}`,
      beats: [
        beat("aa", "card", "card"),
        beat("bb", "card"),
        beat("cc", "table"),
        beat("dd", "end"),
      ],
    });
    saveStories(ctx.workDir, "example", "x", [board("one-way"), board("two-way")] as never);
    const kept = (ids: string[]) => {
      const r = saveStoryChoice(ctx.workDir, "example", {
        story: "one-way",
        beats: ids.map((id) => ({ id })),
      });
      if (!r.ok) throw new Error(JSON.stringify(r));
      return r.story.beats.find((b) => b.id === "aa")?.handsOn;
    };
    expect(kept(["aa", "bb", "cc"])).toBe("card");
    expect(kept(["aa", "cc", "bb"])).toBeUndefined();
  });

  it("is picked on its page, and comes back to the agent sealed", async () => {
    let receive: (key: string, body: unknown) => Received;
    const pages = choicePages((key, body) => receive(key, body));
    const c = {
      ...ctx,
      servePage: (r: string, d: string, k = "film") => pages.serve(`${k}:${r}`, d),
    };
    try {
      receive = (key, body) => {
        const [kind, ref = ""] = key.split(":");
        const got =
          kind === "story"
            ? recordStory(c.workDir, ref, body, "page")
            : kind === "material"
              ? saveMaterialChoice(c.workDir, ref, body, "page")
              : saveAngleChoice(c.workDir, ref, body, "page");
        return got.ok ? { ok: true } : { ok: false, errors: got.errors };
      };
      await briefed(c);
      // What the film is made of is picked on its own page first: everything the page shows.
      const opened: string[] = [];
      const m = (await showMaterial({ ...c, open: (f) => opened.push(f) }, "example")) as {
        page: string;
        next: string;
        items: { id: string; kind: string }[];
      };
      expect(m.next).toContain('step "material"');
      expect(m.items).toContainEqual({
        id: "images/globe.png",
        kind: "image",
        label: "Picture 1",
      });
      // A video can't be clicked: the page's buttons are never offered.
      expect(m.items.some((x) => x.id.startsWith("button-"))).toBe(false);
      const choosing = waitForChoice(c, "example", { step: "material", within: 5000, every: 20 });
      const bad = await fetch(new URL("choice", m.page), {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: new URL(m.page).origin },
        body: JSON.stringify({ picked: ["images/nope.png"] }),
      });
      expect(bad.ok).toBe(false);
      await fetch(new URL("choice", m.page), {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: new URL(m.page).origin },
        body: JSON.stringify({ picked: ["images/globe.png"], note: "Lead with the globe" }),
      });
      expect(await choosing).toMatchObject({
        chosen: true,
        step: "material",
        by: "page",
        material: [{ id: "images/globe.png" }],
        note: "Lead with the globe",
      });
      const r = (await proposeStory(c, "example", stories())) as { page: string; next: string };
      expect(r.next).toContain('step "story"');
      const waiting = waitForChoice(c, "example", { step: "story", within: 5000, every: 20 });
      const sent = await fetch(new URL("choice", r.page), {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: new URL(r.page).origin },
        body: JSON.stringify({
          story: "scale-first",
          beats: [{ id: "scale" }, { id: "headline" }, { id: "product" }],
        }),
      });
      expect(sent.status).toBe(200);
      expect(await waiting).toMatchObject({
        chosen: true,
        step: "story",
        by: "page",
        story: {
          id: "scale-first",
          beats: [{ id: "scale" }, { id: "headline" }, { id: "product" }],
        },
      });
    } finally {
      await pages.close();
    }
  });
});

describe("reading the brand", () => {
  it("a film waits for its page's brief, and the brief comes back with every answer", async () => {
    const read = (await extractReference(ctx, "example", "https://example.com")) as {
      next: string;
      brief?: unknown;
    };
    expect(read.next).toContain("propose_angles");
    expect(read.brief).toBeUndefined();
    const early = writeFilm(ctx, "promo", film());
    expect(early.saved).toBe(false);
    expect(JSON.stringify(early.errors)).toContain("has no brief");

    expect(writeBrief(ctx, "example", brief())).toMatchObject({ saved: false });
    await pickAngle();
    const written = writeBrief(ctx, "example", brief());
    expect(written).toMatchObject({ saved: true, motion: [{ tone: "precise" }, { tone: "calm" }] });
    expect((written as { toThePerson: string[] }).toThePerson[0]).toMatch(/^It says: /);
    expect((written as { next: string }).next).toContain("show_material");
    expect(await propose(ctx, "example", proposal())).toMatchObject({ proposed: false });
    await keepStory();
    await propose(ctx, "example", proposal());
    choose(ctx, "example", { ways: picks() });
    await pickEnding();

    const saved = writeFilm(ctx, "promo", film()) as { saved: boolean; brief: { tone: string[] } };
    expect(saved.saved).toBe(true);
    expect(saved.brief.tone).toEqual(["precise", "calm"]);
    expect(await renderStills(ctx, "promo")).toMatchObject({
      brief: { attention: ["The headline landing whole", "The globe as the proof of scale"] },
    });
    const again = getReference(ctx, "example") as { next: string; brief?: { message: string } };
    expect(again.brief?.message).toContain("years to learn");
    expect(again.next).toContain("propose_sketches");
  });

  it("a brief stands on the page's own words, in tones there are", async () => {
    await extractReference(ctx, "example", "https://example.com");
    await pickAngle();
    const invented = writeBrief(ctx, "example", brief("The fastest network on Earth"));
    expect(invented.saved).toBe(false);
    expect(invented).toMatchObject({ errors: [{ path: "evidence.0.quote" }] });
    const toneless = writeBrief(ctx, "example", { ...brief(), tone: ["disruptive"] });
    expect(toneless).toMatchObject({ saved: false, errors: [{ path: "tone.0" }] });
    expect(writeBrief(ctx, "nowhere", brief())).toMatchObject({ saved: false });
    expect(writeBrief(ctx, "../..", brief())).toMatchObject({ saved: false });
  });

  it("a brief whose evidence the page no longer says is dropped", async () => {
    await extractReference(ctx, "example", "https://example.com");
    await pickAngle();
    writeBrief(ctx, "example", brief());
    await keepStory(ctx);
    const changed = {
      ...ctx,
      extract: (_url: string, dir: string) => {
        const dna = { ...DNA, content: { hero: { headline: "Another page", ctas: [] } } };
        writeFileSync(join(dir, "dna.json"), JSON.stringify(dna));
        return Promise.resolve();
      },
    };
    const read = (await extractReference(changed, "example", "https://example.com")) as {
      next: string;
      brief?: unknown;
    };
    expect(read.brief).toBeUndefined();
    // The page no longer says what its angles stood on: they are proposed again.
    expect(read.next).toContain("propose_angles");
  });

  it("says what a page repeats, what it asks for and what it stands on", () => {
    const dna = {
      ...DNA,
      components: [{ kind: "button", text: "Start building" }],
      content: {
        hero: { headline: "Deploy anywhere", ctas: ["Start building", "Docs"] },
        figures: [{ value: "40%" }],
        quotes: [{ face: "images/ana.png" }, {}],
      },
    } as unknown as ReadDna;
    const text = [
      "Deploy your global network to every region.",
      "One global network for every region on Earth.",
      "Your global network, in every region you need.",
      "Start building",
      "Start building",
      "Network",
    ].join("\n");
    const says = saysOf(dna, text, 2);
    expect(says.repeats).toEqual(["global ×3", "network ×3", "region ×3"]);
    // A phrase starts and ends on a word that means something: "every region" is not one.
    expect(says.phrases).toEqual(["global network ×3"]);
    // A label of one word is not a sentence, and a link of one word is not an ask.
    expect(says.asks).toEqual(["Start building ×2"]);
    expect(says.standsOn).toBe("3 figures, 2 quotes (1 with a face)");
  });

  it("measures how a page feels, and says what that means for its film", () => {
    const dna = {
      ...DNA,
      pageHeight: 9000,
      colors: {
        backgrounds: [
          { color: "#0a0a0a", area: 900 },
          { color: "#ffffff", area: 100 },
          { color: "#ff5e1f", area: 20 },
        ],
        text: [{ color: "#f2f2f2", chars: 500 }],
      },
      measured: {
        bg: "#0a0a0a",
        accent: { color: "#ff5e1f" },
        heading: { family: "Bureau, sans-serif", weight: 700 },
        radius: { card: 16, button: 8, pill: false },
      },
      motion: {
        ...DNA.motion,
        reveals: [
          {
            from: { opacity: "0", transform: "matrix(1, 0, 0, 1, 0, 24)" },
            to: { opacity: "1", transform: "matrix(1, 0, 0, 1, 0, 0)" },
            count: 9,
          },
        ],
        transitions: [
          { transition: "color 0.1s ease", count: 40 },
          { transition: "opacity, transform 0.2s cubic-bezier(0.19, 1, 0.22, 1)", count: 12 },
        ],
        running: [{ duration: 2000, iterations: "infinite" }],
      },
    } as unknown as ReadDna;
    const feel = feelOf(dna, "word ".repeat(400), "cubic-bezier(0.19, 1, 0.22, 1)");
    // A color's hover is not an entrance: the pace is what moves.
    expect(feel.pace).toMatch(/^Quick: its entrances take about 200 ms/);
    expect(feel.pace).toContain("sharp ease-out");
    expect(feel.pace).toContain("rise 24px");
    expect(feel.pace).toContain("1 animation loops");
    expect(feel.palette).toBe(
      "Dark ground (#0a0a0a), monochrome with one color (#ff5e1f); light sections (#ffffff) break it.",
    );
    expect(feel.type).toContain("Bureau 700, its largest at 56px, tracking -0.025em: heavy, tight");
    expect(feel.density).toBe("Sparse: about 40 words a screen.");
    expect(feel.corners).toBe("Round: 16px cards, 8px buttons.");
    expect(feel.inFilm[0]).toMatch(/^Start entrances at 8 to 12 frames/);
    expect(feel.inFilm.join(" ")).toContain("One color on a monochrome page");
  });

  it("lists what a component can do, from its HTML, by the lines an act points at", () => {
    const row = (name: string, state: string) =>
      `<li style="display:flex;width:400px;height:40px"><b>${name}</b><span style="display:grid;width:60px;height:20px"><i style="display:block;grid-row:1;grid-column:1">Todo</i><i style="display:block;grid-row:1;grid-column:1">${state}</i></span></li>`;
    const html = `<!doctype html><html><head><style>li{color:red}</style></head><body><div style="width:400px;height:300px">
      <ul style="width:400px;height:120px;overflow-y:hidden"><div style="width:400px;height:200px">${row("Fix login", "Done")}${row("Ship billing", "Done")}${row("Write docs", "Done")}<li style="display:none;width:400px;height:40px"><b>Hidden row</b></li></div></ul>
      <p style="width:400px;height:30px">$1,200</p>
      <input placeholder="Add a task"><button style="width:80px;height:30px">Add</button>
    </div></body></html>`;
    const can = canDo(html, partsOf(html), { kind: "card", w: 400, h: 300 });
    expect(can).toEqual([
      'type: "Add a task"',
      'press: "Add"',
      'add, move, lift: a list of 3 rows ("Fix login", "Ship billing", "Write docs")',
      'swap: "Todo" / "Done"',
      'edit, rolling: "$1,200"',
      'scroll: it clips a taller list, down to "Done"',
    ]);
    // A navigation bar is pressed; its menus are not rows to rearrange.
    expect(canDo(html, partsOf(html), { kind: "nav", w: 1200, h: 64 })).toEqual([
      'type: "Add a task"',
      'press: "Add"',
    ]);
  });

  it("offers only what will show on rows the page places itself", () => {
    // An inbox the page animates: each row put in its place, the newest not brought in yet.
    const row = (from: string, says: string, y: number, seen = true) =>
      `<li style="display:grid;position:absolute;top:0px;width:400px;height:60px;translate:0px ${String(y)}px${seen ? "" : ";opacity:0"}"><b>${from}</b><span>${says}</span></li>`;
    const html = `<!doctype html><html><body><section style="width:400px;height:180px;overflow:hidden">
      <ul style="position:relative;width:400px;height:300px">${row("Ana", "Draft ready?", 240, false)}${row("Ben", "Looks good", 180)}${row("Cleo", "One more pass", 120)}${row("Dev", "Merged", 60)}${row("Eli", "Shipped", 0)}</ul>
    </section></body></html>`;
    const parts = partsOf(html);
    const can = canDo(html, parts, { kind: "ui", w: 400, h: 180 });
    expect(can).toContain('lift: 4 rows the page places itself ("Ben", "Cleo", "Dev", "Eli")');
    expect(can.filter((c) => /^(add|scroll)/.test(c))).toEqual([]);
    // Every line can be pointed at, past the ones the digest lists.
    const long = `<div>${Array.from({ length: 45 }, (_, i) => `<p>Line ${String(i + 1)}</p>`).join("")}</div>`;
    expect(partsOf(long).lines).toHaveLength(45);
  });
});

describe("proposing", () => {
  type Proposed = {
    proposed: boolean;
    page?: string;
    errors?: { path: string; message: string }[];
    beats?: { beat: string; ways: { id: string; moves: string[] }[] }[];
    toThePerson?: string[];
    stills?: Record<string, unknown[]>;
    next?: string;
  };

  it("a film waits for a proposal, and for the way the person picked for each beat", async () => {
    await extractReference(ctx, "example", "https://example.com");
    expect(await propose(ctx, "example", proposal())).toMatchObject({ proposed: false });
    await pickAngle();
    writeBrief(ctx, "example", brief());
    await keepStory(ctx);
    expect(JSON.stringify(writeFilm(ctx, "promo", film()).errors)).toContain("has no proposal");

    const opened: string[] = [];
    const seen = { ...ctx, open: (file: string) => opened.push(file) };
    const r = (await propose(seen, "example", proposal())) as Proposed;
    expect(r.proposed).toBe(true);
    expect(opened).toEqual([r.page]);
    // A line for the page, one for each beat, and what to do.
    expect(r.toThePerson).toHaveLength(5);
    expect(r.toThePerson?.[2]).toBe(
      "2. The product does its work on its own: It lands as it is, or It rises into place",
    );
    expect(Object.keys(r.stills ?? {})).toHaveLength(6);
    expect(r.beats?.[0]?.ways[1]?.moves).toContain("text: enters y");
    expect(r.next).toContain("stop there");
    // The page has the story's beats in order, each with its ways and what moves in them.
    expect(proposed[0]?.read[0]?.label).toBe("It says");
    expect(proposed[0]?.beats.map((b) => [b.id, b.role, b.ways.length])).toEqual([
      ["headline", "hook", 2],
      ["product", "product", 2],
      ["build", "payoff", 2],
    ]);
    expect(existsSync(join(publicDir, "films", "example", "dna.json"))).toBe(true);

    expect(JSON.stringify(writeFilm(ctx, "promo", film()).errors)).toContain("hasn't picked");
    // Coming back to a page goes through the sketches, whatever was made the older way.
    expect((getReference(ctx, "example") as { next: string }).next).toContain("propose_sketches");
    expect(choose(ctx, "example", { ways: ["loud"] })).toMatchObject({
      chosen: false,
      errors: [{ path: "ways.0" }],
    });
    // One way for each beat, never two for one.
    expect(choose(ctx, "example", { ways: picks() })).toMatchObject({ chosen: true });
    expect(
      choose(ctx, "example", { ways: ["headline-still", "headline-rises", "build-still"] }),
    ).toMatchObject({ chosen: false });
    const chosen = choose(ctx, "example", {
      ways: picks("rises"),
      changes: "Slower at the end",
    });
    expect(chosen).toMatchObject({
      chosen: true,
      beats: [
        { beat: "headline", role: "hook", way: { id: "headline-rises", sketch: { kind: "film" } } },
        { beat: "product" },
        { beat: "build", carries: "message" },
      ],
      changes: "Slower at the end",
      brief: { tone: ["precise", "calm"] },
    });

    // Then the ending: the film waits for it, and the next step says so.
    expect(JSON.stringify(writeFilm(ctx, "promo", film()).errors)).toContain(
      "No endings were proposed",
    );
    expect((chosen as { next: string }).next).toContain("propose_ending");
    await pickEnding();

    // A scene for each beat, then the ending: three scenes are not their story of three and it.
    const short = film();
    const [hero, , build, close] = short.scenes;
    const three = writeFilm(ctx, "promo", { ...short, scenes: [hero, build, close] });
    expect(JSON.stringify(three)).toContain("one scene for each beat");
    expect(JSON.stringify(three)).toContain("then the ending");
    expect(writeFilm(ctx, "promo", film())).toMatchObject({
      saved: true,
      chosen: {
        beats: [
          "The headline lands whole: It rises into place",
          "The product does its work on its own: It rises into place",
          "The call to build, with the domain: It rises into place",
        ],
        changes: "Slower at the end",
        ending: "The last words hold",
      },
    });
    // Proposing again asks the person again.
    await propose(ctx, "example", proposal());
    expect(JSON.stringify(writeFilm(ctx, "promo", film()).errors)).toContain("hasn't picked");
  });

  it("every beat moves in more than one way, each sketch checked like a film", async () => {
    await extractReference(ctx, "example", "https://example.com");
    await pickAngle();
    writeBrief(ctx, "example", brief());
    await keepStory(ctx);
    const errors = async (change: (p: ReturnType<typeof proposal>) => unknown) => {
      const r = (await propose(ctx, "example", change(proposal()))) as Proposed;
      expect(r.proposed).toBe(false);
      return r.errors ?? [];
    };
    const way = (p: ReturnType<typeof proposal>, beat: number, i: number) =>
      p.beats[beat]?.ways[i] as { id: string; sketch: Record<string, unknown> };

    // The story's beats, all of them and in its order.
    expect(await errors((p) => ({ beats: p.beats.slice(0, 2) }))).toMatchObject([
      { path: "beats" },
    ]);
    expect(await errors((p) => ({ beats: [...p.beats].reverse() }))).toMatchObject([
      { path: "beats" },
    ]);
    // One way is no choice, and two ways that move the same are one.
    expect(
      await errors((p) => ({
        beats: p.beats.map((b, i) => (i === 0 ? { ...b, ways: b.ways.slice(0, 1) } : b)),
      })),
    ).toMatchObject([{ path: "beats.0.ways" }]);
    const same = await errors((p) => {
      way(p, 1, 1).sketch = sketch();
      return p;
    });
    expect(same).toMatchObject([{ path: "beats.1.ways.1.sketch" }]);
    expect(same[0]?.message).toContain('moves like "product-still"');
    expect(
      await errors((p) => {
        way(p, 2, 0).id = "headline-still";
        return p;
      }),
    ).toMatchObject([{ path: "beats.2.ways.0.id" }]);
    const invented = await errors((p) => {
      way(p, 0, 0).sketch = rising("Ten times faster");
      return p;
    });
    expect(invented[0]?.path).toMatch(/^beats\.0\.ways\.0\.sketch\.scenes\.0/);
    expect(invented[0]?.message).toContain("doesn't say");
    const long = await errors((p) => {
      const still = sketch();
      way(p, 1, 0).sketch = { ...still, scenes: [{ ...still.scenes[0], duration: 240 }] };
      return p;
    });
    expect(JSON.stringify(long)).toContain("6 seconds at most");
    const elsewhere = await errors((p) => {
      way(p, 1, 0).sketch = { ...sketch(), reference: "other" };
      return p;
    });
    expect(elsewhere).toMatchObject([{ path: "beats.1.ways.0.sketch.reference" }]);
    expect(proposed).toHaveLength(0);
    expect(await propose(ctx, "../..", proposal())).toMatchObject({ proposed: false });
  });

  it("a beat's components act in every way of it, and the film keeps the act picked", async () => {
    const c = withComponents(ctx);
    await extractReference(c, "example", "https://example.com");
    await pickAngle(c);
    writeBrief(c, "example", brief());
    await keepStory(c, ["card-ax1", "card-ax2"]);
    const both = (id: string, acts: unknown[], title: string) => ({
      id,
      title,
      sketch: sketch("promo", "live-task", [
        { type: "component", component: "card-ax1", acts },
        { type: "component", component: "card-ax2", acts },
      ]),
    });
    const press = [{ do: "press", at: 30, button: "Start" }];
    const write = [{ do: "write", at: 10, text: "Queued" }];
    const tried = async (product: unknown[]) =>
      (await propose(c, "example", proposal(product))) as Proposed;

    // The product beat puts both cards on screen: a way that leaves one out, or still, is refused.
    const one = await tried([
      { id: "press-one", title: "One card gets pressed", sketch: acting("x", "card-ax1").sketch },
      both("write-both", write, "The cards write their line"),
    ]);
    expect(JSON.stringify(one.errors)).toContain("card-ax2");
    expect(
      JSON.stringify(
        (await tried([both("standing", [], "They stand"), both("writes", write, "They write")]))
          .errors,
      ),
    ).toContain("card-ax1");

    const r = await tried([
      both("press-both", press, "The cards get pressed"),
      both("write-both", write, "The cards write their line"),
    ]);
    expect(r.proposed).toBe(true);
    expect(r.beats?.[1]?.ways[0]?.moves).toEqual(["card-ax1: press", "card-ax2: press"]);
    expect(choose(c, "example", { ways: picks("still", "write-both") })).toMatchObject({
      chosen: true,
      beats: [{}, { way: { id: "write-both", acts: { "card-ax1": ["write"] } } }, {}],
    });
    await pickEnding(c);

    // The way they picked for the product beat is what its cards do in its scene.
    // The cards are the product beat's alone: neither the beat before nor the one after shows
    // them (a picture stands there instead), or they would carry the film across, not be cut to.
    const withCards = (acts: unknown[]) => {
      const f = film();
      type N = { type: string; frame?: unknown; text?: string };
      const aside = (n: N) =>
        n.type === "component" ? { type: "image", src: "images/globe.png", frame: n.frame } : n;
      return {
        ...f,
        concept: { ...f.concept, structure: "before-after" },
        scenes: f.scenes.map((s, i) =>
          i === 0 || i === 2
            ? {
                ...s,
                children: (s.children as N[])
                  .map(aside)
                  .map((n) =>
                    i === 0 && n.type === "text"
                      ? { ...n, steps: [{ at: 50, text: "Yours by default" }] }
                      : n,
                  ),
              }
            : i === 1
              ? {
                  ...s,
                  children: [
                    ...s.children,
                    ...["card-ax1", "card-ax2"].map((component, j) => ({
                      type: "component",
                      component,
                      frame: { x: 200 + j * 800, y: 120, w: 400, h: 300 },
                      acts,
                    })),
                  ],
                }
              : s,
        ),
      };
    };
    const without = writeFilm(c, "promo", film());
    expect(without).toMatchObject({
      saved: false,
      errors: [{ path: "scenes" }, { path: "scenes" }],
    });
    expect(JSON.stringify(without.errors)).toContain(
      'its scene \\"earth\\" doesn\'t show card-ax1',
    );
    const other = writeFilm(c, "promo", withCards(press));
    expect(JSON.stringify(other.errors)).toContain("card-ax1 only does press: write is missing");
    expect(writeFilm(c, "promo", withCards(write))).toMatchObject({ saved: true });
    // Unless they asked for changes: then the difference may be theirs, and it is said.
    choose(c, "example", { ways: picks("still", "write-both"), changes: "Press them instead" });
    const changed = writeFilm(c, "promo", film()) as { saved: boolean; look?: string[] };
    expect(changed.saved).toBe(true);
    expect(changed.look?.join(" ")).toContain("doesn't show card-ax1 acting");
    // Two scripts are two ways when they do different things, and one when they don't.
    const script = (id: string, what: string) =>
      both(
        id,
        [{ do: "script", at: 0, duration: 30, what, code: "$.set($.root, { opacity: t });" }],
        what,
      );
    expect(
      JSON.stringify(
        (
          await tried([
            script("fades-in", "The cards fade in"),
            script("same", "The cards fade in"),
          ])
        ).errors,
      ),
    ).toContain("moves like");
    expect(
      (
        await tried([
          script("fades-in", "The cards fade in"),
          script("rises", "The cards rise from below"),
        ])
      ).proposed,
    ).toBe(true);
  });

  it("sketches with findings are fixed before the person sees anything", async () => {
    await extractReference(ctx, "example", "https://example.com");
    await pickAngle();
    writeBrief(ctx, "example", brief());
    await keepStory(ctx);
    sketchFindings = [
      {
        sketch: "product-rises",
        frame: 40,
        label: "moment at rest",
        rule: "safe-area",
        message: "Text past the safe area",
      },
    ];
    const opened: string[] = [];
    const r = await propose({ ...ctx, open: (f) => opened.push(f) }, "example", proposal());
    expect(r).toMatchObject({ proposed: false, findings: [{ sketch: "product-rises" }] });
    expect(opened).toEqual([]);
    expect(JSON.stringify(writeFilm(ctx, "promo", film()).errors)).toContain("has no proposal");
  });

  it("a page read again is proposed for again", async () => {
    await extractReference(ctx, "example", "https://example.com");
    await ready();
    expect(writeFilm(ctx, "promo", film()).saved).toBe(true);
    const again = (await extractReference(ctx, "example", "https://example.com")) as {
      next: string;
    };
    expect(again.next).toContain("propose");
    expect(JSON.stringify(writeFilm(ctx, "promo", film()).errors)).toContain("has no proposal");
  });

  it("goes through the MCP tools as an agent sends it", async () => {
    await extractReference(ctx, "example", "https://example.com");
    await pickAngle();
    writeBrief(ctx, "example", brief());
    await keepStory(ctx);
    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test", version: "0" });
    await Promise.all([createServer(ctx).connect(a), client.connect(b)]);
    const said = (r: Record<string, unknown>) =>
      JSON.parse((r.content as { text?: string }[])[0]?.text ?? "{}") as Record<string, unknown>;

    const made = await client.callTool({
      name: "propose_motion",
      arguments: { reference: "example", proposal: proposal() },
    });
    expect(said(made)).toMatchObject({ proposed: true, beats: { length: 3 } });
    const picked = await client.callTool({
      name: "choose",
      arguments: { reference: "example", choice: { ways: picks("rises") } },
    });
    expect(said(picked)).toMatchObject({
      chosen: true,
      beats: [{ way: { title: "It rises into place" } }, {}, {}],
    });
    // Four ways for one beat are past what the tool's own schema takes.
    const many = proposal();
    const first = many.beats[0];
    if (!first) throw new Error("no beat");
    first.ways = [1, 2, 3, 4].map((n) => ({
      id: `way-${String(n)}`,
      title: "A way",
      sketch: sketch(),
    }));
    const four = await client.callTool({
      name: "propose_motion",
      arguments: { reference: "example", proposal: many },
    });
    expect(four.isError).toBe(true);
    // Then the ending, through its own tools.
    const closing = await client.callTool({
      name: "propose_ending",
      arguments: { reference: "example", endings: endings() },
    });
    expect(said(closing)).toMatchObject({ proposed: true, endings: { length: 2 } });
    const ended = await client.callTool({
      name: "choose_ending",
      arguments: { reference: "example", choice: { ending: "words-rise", handoffs: HANDED } },
    });
    expect(said(ended)).toMatchObject({ chosen: true, ending: { title: "The last words rise" } });
    expect(writeFilm(ctx, "promo", film()).saved).toBe(true);
    await client.close();
  });
});

describe("the ending", () => {
  type Tried = { proposed: boolean; errors?: { path: string; message: string }[]; next?: string };
  /** The page up to the motion picked, with the cards cast in its product beat. */
  const toEnding = async () => {
    await extractReference(ctx, "example", "https://example.com");
    await pickAngle();
    writeBrief(ctx, "example", brief());
    await keepStory(ctx, ["card-ax1"]);
    const product = [
      { id: "press-one", title: "The card gets pressed", sketch: acting("x", "card-ax1").sketch },
      {
        id: "write-one",
        title: "The card writes its line",
        sketch: writing("y", "card-ax1").sketch,
      },
    ];
    const p = (await propose(ctx, "example", proposal(product))) as Tried;
    if (!p.proposed) throw new Error(JSON.stringify(p));
    choose(ctx, "example", { ways: picks("still", "write-one") });
  };
  const tried = async (input: unknown) => (await proposeEnding(ctx, "example", input)) as Tried;

  it("comes out of the story, never on a button, each closing its own way", async () => {
    await extractReference(ctx, "example", "https://example.com");
    expect(await tried(endings())).toMatchObject({ proposed: false });
    await toEnding();

    expect((await tried({ ways: endings().ways.slice(0, 1) })).errors).toMatchObject([
      { path: "ways" },
    ]);
    const twins = await tried({ ways: [endings().ways[0], { ...endings().ways[0], id: "again" }] });
    expect(twins.errors?.[0]?.message).toContain('closes like "words-hold"');
    const button = await tried({
      ways: [
        endings().ways[0],
        {
          id: "pressed",
          title: "The button gets pressed",
          sketch: sketch("promo", "builds-itself", [
            {
              type: "component",
              component: "button-ax3",
              acts: [{ do: "press", at: 10, button: "Start building" }],
            },
          ]),
        },
      ],
    });
    expect(JSON.stringify(button.errors)).toContain("ends on the button button-ax3");
    // The story never put card-ax2 on screen; card-ax1 shown still is a picture, not an ending.
    const outside = await tried({
      ways: [
        endings().ways[0],
        { id: "card-two", title: "Card two", sketch: writing("z", "card-ax2").sketch },
      ],
    });
    expect(outside.errors?.[0]?.message).toContain("never put on screen");
    const still = await tried({
      ways: [
        endings().ways[0],
        { id: "card-still", title: "It rests", sketch: acting("z", "card-ax1", []).sketch },
      ],
    });
    expect(still.errors?.[0]?.message).toContain("stands");

    const r = (await tried(endings())) as Tried & { toThePerson: string[] };
    expect(r.proposed).toBe(true);
    expect(r.toThePerson).toContain(
      "From headline: It hands off as the film does / It hands off another way",
    );
    expect(r.toThePerson).toContain("The ending: The last words hold / The last words rise");
    expect(r.next).toContain("choose_ending");
    expect(proposed.at(-1)).toMatchObject({
      step: "ending",
      beats: [
        { id: "from-headline", role: "handoff", ways: { length: 2 } },
        { id: "from-product", role: "handoff", ways: { length: 2 } },
        { id: "ending", ways: { length: 2 } },
      ],
    });
    expect(chooseEnding(ctx, "example", { ending: "loud" })).toMatchObject({ chosen: false });
    // Every handoff is picked too, one way each.
    const unhanded = chooseEnding(ctx, "example", { ending: "words-rise" });
    expect(JSON.stringify(unhanded)).toContain('Pick one way from \\"headline\\"');
    expect(chooseEnding(ctx, "example", { ending: "words-rise", handoffs: HANDED })).toMatchObject({
      chosen: true,
      ending: { id: "words-rise", motion: ["text: enters y"] },
    });
    // Proposing the motion again asks for the ending again.
    await propose(
      ctx,
      "example",
      proposal([
        { id: "press-one", title: "The card gets pressed", sketch: acting("x", "card-ax1").sketch },
        {
          id: "write-one",
          title: "The card writes its line",
          sketch: writing("y", "card-ax1").sketch,
        },
      ]),
    );
    expect(choose(ctx, "example", { ways: picks("still", "write-one") })).toMatchObject({
      chosen: true,
      next: expect.stringContaining("propose_ending") as string,
    });
  });

  it("is picked on its page, sealed, and waited for", async () => {
    await toEnding();
    const pages = choicePages((key, body) => {
      const [kind, ref = ""] = key.split(":");
      const r =
        kind === "ending"
          ? saveEndingChoice(ctx.workDir, ref, body, "page")
          : saveChoice(ctx.workDir, ref, body, "page");
      return r.ok ? { ok: true as const } : { ok: false as const, errors: r.errors };
    });
    try {
      const opened: string[] = [];
      const c: ToolContext = {
        ...ctx,
        // Served as the published tool serves them: by what is picked, and for which page.
        servePage: (reference, dir, kind = "film") => pages.serve(`${kind}:${reference}`, dir),
        open: (f: string) => opened.push(f),
      };
      expect(((await proposeEnding(c, "example", endings())) as Tried).proposed).toBe(true);
      await waitForChoice(c, "example", { step: "ending", within: 0 });
      const address = opened[0] ?? "";
      const waiting = waitForChoice(c, "example", { step: "ending", within: 5000, every: 10 });
      const post = (body: unknown) =>
        fetch(`${address}choice`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      expect((await post({ ways: [...HANDED, "words-hold", "words-rise"] })).status).toBe(422);
      expect((await post({ ways: ["words-rise"] })).status).toBe(422);
      const sent: unknown = await (
        await post({ ways: [...HANDED, "words-rise"], changes: "Hold it longer" })
      ).json();
      expect(sent).toMatchObject({ ok: true });
      expect(await waiting).toMatchObject({
        chosen: true,
        step: "ending",
        by: "page",
        ending: { id: "words-rise", changes: "Hold it longer" },
      });
    } finally {
      await pages.close();
    }
  });

  it("is the last scene of the film, doing what the picked ending did", async () => {
    await toEnding();
    await tried({
      handoffs: handoffs(),
      ways: [
        endings().ways[0],
        {
          id: "card-writes",
          title: "The card writes its last line",
          sketch: writing("w", "card-ax1").sketch,
        },
      ],
    });
    chooseEnding(ctx, "example", { ending: "card-writes", handoffs: HANDED });
    // The product beat's card writes in its scene; the close doesn't show it. The headline
    // builds the other card, so the one card isn't cut away from and shown again.
    const withCard = (scene: number) => {
      const f = film();
      return {
        ...f,
        scenes: f.scenes.map((s, i) =>
          i === 0
            ? {
                ...s,
                children: (s.children as { type: string }[]).map((n) =>
                  n.type === "component" ? { ...n, component: "card-ax2" } : n,
                ),
              }
            : i === 1 || i === scene
              ? {
                  ...s,
                  children: [
                    ...s.children,
                    {
                      type: "component",
                      component: "card-ax1",
                      frame: { x: 200, y: 600, w: 400, h: 300 },
                      acts: [{ do: "write", at: 10, text: "Queued" }],
                    },
                  ],
                }
              : s,
        ),
      };
    };
    const missed = writeFilm(ctx, "promo", withCard(1));
    expect(JSON.stringify(missed.errors)).toContain(
      'the ending \\"The card writes its last line\\"',
    );
    expect(writeFilm(ctx, "promo", withCard(3))).toMatchObject({ saved: true });
  });

  it("carries across what two beats both show, in at least one way of handing off", async () => {
    await toEnding();
    const card = (id: string, x: number) => ({
      type: "box",
      id,
      frame: { x, y: 300, w: 600, h: 400 },
      children: [
        {
          type: "component",
          component: "card-ax1",
          acts: [
            { do: "build", at: 0 },
            { do: "write", at: 30, text: "Queued" },
          ],
        },
      ],
    });
    const carried = {
      ...sketch(),
      scenes: [
        {
          id: "end",
          duration: 80,
          children: [card("from-card", 200)],
          transition: { kind: "morph", from: "from-card", to: "to-card" },
        },
        { id: "start", duration: 80, children: [card("to-card", 1100)] },
      ],
    };
    // Both beats show the card.
    const flow = ["headline", "product"].map((beat) => ({
      beat,
      components: ["card-ax1"],
      pieces: ["component:card-ax1"],
    }));
    const way = (id: string, s: unknown) => ({ id, title: "It hands off", sketch: s });
    const cut = checkEndings(
      ctx.workDir,
      "example",
      {
        ways: endings().ways,
        handoffs: [
          {
            from: "headline",
            ways: [way("pushed", handoffSketch("push")), way("covered", handoffSketch("cover"))],
          },
        ],
      },
      [],
      null,
      flow,
    );
    expect(JSON.stringify(cut)).toContain("at least one way carries it");
    const kept = checkEndings(
      ctx.workDir,
      "example",
      {
        ways: endings().ways,
        handoffs: [
          {
            from: "headline",
            ways: [way("travels", carried), way("pushed", handoffSketch("push"))],
          },
        ],
      },
      [],
      null,
      flow,
    );
    if (!kept.ok) throw new Error(JSON.stringify(kept.errors));
    expect(kept.handoffs[0]?.motion).toEqual(["morph", "carries component:card-ax1"]);
  });

  it("is how the film goes from beat to beat", async () => {
    await extractReference(ctx, "example", "https://example.com");
    await ready();
    // The person picked a push out of the headline; the film grows out of it instead.
    chooseEnding(ctx, "example", {
      ending: "words-hold",
      handoffs: ["headline-push", "product-push"],
    });
    const r = writeFilm(ctx, "promo", film());
    expect(JSON.stringify(r.errors)).toContain('its scene \\"hero\\" hands off with a grow');
  });

  it("is handed on by the story only with what both beats show", async () => {
    await extractReference(ctx, "example", "https://example.com");
    await pickAngle();
    writeBrief(ctx, "example", brief());
    await pickMaterial(ctx, ["card-ax1"]);
    const told = stories(["card-ax1"]);
    const beats = told[0]?.beats as Record<string, unknown>[];
    beats[1] = { ...beats[1], handsOn: "card-ax1" };
    const r = await proposeStory(ctx, "example", told);
    expect(JSON.stringify(r)).toContain("what carries on is on screen in both beats");
  });

  it("a brand's next film neither opens nor ends the way its last one did", async () => {
    await toEnding();
    // An earlier film of the same site, told from another angle.
    remember(ctx.workDir, {
      film: "older",
      reference: "example",
      angle: "another-angle",
      at: "2026-12-01T00:00:00.000Z",
      opening: { title: "It rises into place", motion: ["text: enters y"] },
      ending: { title: "The last words hold", motion: [] },
    });
    const ended = await tried(endings());
    expect(ended.errors?.[0]?.message).toContain('the way this brand\'s last film, "older", ended');
    const opened = (await propose(
      ctx,
      "example",
      proposal([
        { id: "press-one", title: "The card gets pressed", sketch: acting("x", "card-ax1").sketch },
        {
          id: "write-one",
          title: "The card writes its line",
          sketch: writing("y", "card-ax1").sketch,
        },
      ]),
    )) as Tried;
    expect(opened.errors?.[0]).toMatchObject({ path: "beats.0.ways.1.sketch" });
    expect(opened.errors?.[0]?.message).toContain("opens the way this brand's last film");
    // Its own film, written again, is not an earlier one.
    remember(ctx.workDir, {
      film: "older",
      reference: "example",
      angle: "years-built-in",
      at: "2026-12-01T00:00:00.000Z",
      opening: { title: "It rises into place", motion: ["text: enters y"] },
      ending: { title: "The last words hold", motion: [] },
    });
    expect((await tried(endings())).proposed).toBe(true);
    // A page whose options have the last page's titles is told so.
    expect(lastOptions(ctx.workDir)?.reference).toBe("example");
  });
});

describe("a beat redone from the draft", () => {
  type Tried = { proposed: boolean; errors?: { path: string; message: string }[] };
  const product = () => [
    { id: "press-one", title: "The card gets pressed", sketch: acting("x", "card-ax1").sketch },
    { id: "write-one", title: "The card writes its line", sketch: writing("y", "card-ax1").sketch },
  ];
  const drafted = async () => {
    await extractReference(ctx, "example", "https://example.com");
    await pickAngle();
    writeBrief(ctx, "example", brief());
    await keepStory(ctx, ["card-ax1"]);
    await propose(ctx, "example", proposal(product()));
    choose(ctx, "example", { ways: picks("still", "write-one") });
    await pickEnding();
  };
  const tried = async (input: unknown) => (await redoBeat(ctx, "example", input)) as Tried;

  it("moves one beat a new way, and keeps every other beat and the ending", async () => {
    await extractReference(ctx, "example", "https://example.com");
    expect(await tried({ beat: "headline", ways: [] })).toMatchObject({ proposed: false });
    await drafted();

    expect((await tried({ beat: "nowhere", ways: product() })).errors?.[0]).toMatchObject({
      path: "beat",
    });
    // Its ways are new, and none moves the way the beat moves now.
    const again = await tried({ beat: "product", ways: product() });
    expect(JSON.stringify(again.errors)).toContain("was already proposed");
    const same = await tried({
      beat: "product",
      ways: [
        { id: "write-again", title: "It writes again", sketch: writing("a", "card-ax1").sketch },
        { id: "press-again", title: "It gets pressed", sketch: acting("b", "card-ax1").sketch },
      ],
    });
    expect(same.errors?.[0]?.message).toContain('moves the way "product" moves now');
    // Its material is the beat's own.
    const other = await tried({
      beat: "product",
      ways: [
        { id: "press-again", title: "It gets pressed", sketch: acting("b", "card-ax1").sketch },
        { id: "card-two", title: "Card two", sketch: writing("c", "card-ax2").sketch },
      ],
    });
    expect(other.proposed).toBe(false);

    const ways = [
      { id: "press-again", title: "It gets pressed", sketch: acting("b", "card-ax1").sketch },
      {
        id: "lift-up",
        title: "It lifts",
        sketch: acting("c", "card-ax1", [{ do: "lift", at: 10, line: "Queued" }], "It lifts")
          .sketch,
      },
    ];
    const r = (await tried({ beat: "product", ways })) as Tried & { toThePerson: string[] };
    expect(r.proposed).toBe(true);
    expect(r.toThePerson[1]).toBe("1. It gets pressed");
    expect(proposed.at(-1)).toMatchObject({ beats: [{ id: "product", ways: { length: 2 } }] });
    expect(chooseRedo(ctx, "example", { ways: ["write-one"] })).toMatchObject({ chosen: false });
    expect(chooseRedo(ctx, "example", { ways: ["press-again"], changes: "Faster" })).toMatchObject({
      chosen: true,
      beats: [{}, { way: { id: "press-again" } }, {}],
      changes: "Faster",
    });
    expect(chosenOf(ctx.workDir, "example")?.chosen.ways).toEqual([
      "headline-still",
      "press-again",
      "build-still",
    ]);
    // The ending stays picked, and nothing is waiting to be redone.
    expect(chosenEnding(ctx.workDir, "example")).toMatchObject({ id: "words-hold" });
    expect(chooseRedo(ctx, "example", { ways: ["lift-up"] })).toMatchObject({ chosen: false });
  });

  it("is picked on its own page, sealed", async () => {
    await drafted();
    const pages = choicePages((key, body) => {
      const [, ref = ""] = key.split(":");
      const r = saveRedoChoice(ctx.workDir, ref, body, "page");
      return r.ok ? { ok: true as const } : { ok: false as const, errors: r.errors };
    });
    try {
      const opened: string[] = [];
      const c: ToolContext = {
        ...ctx,
        servePage: (reference, dir, kind = "film") => pages.serve(`${kind}:${reference}`, dir),
        open: (f: string) => opened.push(f),
      };
      const ways = [
        { id: "press-again", title: "It gets pressed", sketch: acting("b", "card-ax1").sketch },
        {
          id: "lift-up",
          title: "It lifts",
          sketch: acting("c", "card-ax1", [{ do: "lift", at: 10, line: "Queued" }], "It lifts")
            .sketch,
        },
      ];
      expect(((await redoBeat(c, "example", { beat: "product", ways })) as Tried).proposed).toBe(
        true,
      );
      await waitForChoice(c, "example", { step: "redo", within: 0 });
      const waiting = waitForChoice(c, "example", { step: "redo", within: 5000, every: 10 });
      const sent: unknown = await (
        await fetch(`${opened[0] ?? ""}choice`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ways: ["lift-up"] }),
        })
      ).json();
      expect(sent).toMatchObject({ ok: true });
      expect(await waiting).toMatchObject({
        chosen: true,
        step: "redo",
        by: "page",
        beats: [{}, { way: { id: "lift-up" } }, {}],
      });
      const now = chosenOf(ctx.workDir, "example");
      expect(now && chosenBy(now)).toBe("page");
    } finally {
      await pages.close();
    }
  });
});

describe("what a sketch moves", () => {
  it("counts what words do on screen: word by word, changing, counting", () => {
    const words = (more: Record<string, unknown>) =>
      motionOf(
        sketch("promo", "builds-itself", [
          { type: "text", text: "40%", enter: 0, font: { family: "Bureau", size: 96 }, ...more },
        ]),
      );
    const all = [
      words({}),
      words({ byWord: 4 }),
      words({ steps: [{ at: 40, text: "Region: Earth" }] }),
      words({ count: { at: 4 } }),
    ].map((m) => m.join(", "));
    expect(new Set(all).size).toBe(4);
    expect(all[1]).toContain("text: word by word");
  });
});

describe("figures in a page's text", () => {
  it("finds amounts, shares and counts with their sentence, not versions or years", () => {
    const found = figuresIn(
      "Claude 5.5 is here, as of 2026. It costs 40% less. One team moved 680,000 lines. Input is $4 per million.",
    );
    expect(found.map((f) => f.value)).toEqual(["40%", "680,000", "$4"]);
    expect(found[0]?.said).toBe("It costs 40% less.");
  });
});

describe("films only", () => {
  it("the published tool neither stages, approves nor renders a storyboard", async () => {
    expect(writeStoryboard(ctx, "old", promo).saved).toBe(true);
    const only = { ...ctx, filmsOnly: true };
    expect(JSON.stringify(await renderStills(only, "old"))).toMatch(/not a film/);
    expect(approve(only, "old", "tester").message).toMatch(/not a film/);
    expect((await renderVideo(only, "old", true)).blockers).toEqual([
      expect.stringMatching(/not a film/),
    ]);
  });
});

describe("security", () => {
  const story = () => ({
    ...promo,
    beats: (promo.beats as unknown[]).slice(0, 2).concat([{ recipe: "cta", cta: "Get started" }]),
  });

  it("write_storyboard refuses a film, which only write_film checks", () => {
    const r = writeStoryboard(ctx, "trap", { ...story(), kind: "film", reference: "../../.." });
    expect(r.saved).toBe(false);
  });

  it("a saved film whose reference is a path never reaches the file system", async () => {
    const p = paths(ctx, "trap");
    mkdirSync(p.dir, { recursive: true });
    writeFileSync(
      p.storyboard,
      JSON.stringify({ kind: "film", reference: "../../..", scenes: [] }),
    );
    await expect(renderStills(ctx, "trap")).rejects.toThrow(/name of an extraction/);
    expect(existsSync(ctx.workDir)).toBe(true);
    expect(existsSync(publicDir)).toBe(true);
  });

  it("an approval written by hand, with the right hash but no seal, doesn't count", async () => {
    writeStoryboard(ctx, "promo", story());
    await renderStills(ctx, "promo");
    const p = paths(ctx, "promo");
    const { hash } = JSON.parse(readFileSync(p.stills, "utf8")) as { hash: string };
    writeFileSync(p.approval, JSON.stringify({ hash, at: "now", by: "agent" }));
    expect((await renderVideo(ctx, "promo", true)).blockers).toEqual([
      expect.stringMatching(/^No person has approved/),
    ]);
    writeFileSync(
      p.approval,
      JSON.stringify({ hash, at: "now", by: "agent", seal: "0".repeat(64) }),
    );
    expect((await renderVideo(ctx, "promo", true)).blockers).toHaveLength(1);
    expect(approve(ctx, "promo", "someone").ok).toBe(true);
    expect((await renderVideo(ctx, "promo", true)).blockers).toEqual([]);
  });

  it("a brand put in the brands folder by hand isn't loaded", () => {
    mkdirSync(ctx.brandsDir, { recursive: true });
    writeFileSync(join(ctx.brandsDir, "planted.json"), JSON.stringify({ color: "#ff5e1f" }));
    syncBrands(ctx);
    expect("planted" in brands).toBe(false);
  });

  it("get_reference refuses a name that is a path", () => {
    expect(getReference(ctx, "../..")).toHaveProperty("error");
  });
});

describe("one name", () => {
  it("is one page: another address asks for another name, and nothing is read", async () => {
    let reads = 0;
    const c = {
      ...ctx,
      extract: (_: string, dir: string) => {
        reads++;
        return extractCards(dir);
      },
    };
    await extractReference(c, "example", "https://example.com");
    expect(await extractReference(c, "example", "https://www.example.com/")).toHaveProperty(
      "reference",
    );
    expect(await extractReference(c, "example", "https://example.com/pricing")).toMatchObject({
      error: expect.stringContaining("another name") as string,
    });
    expect(await extractReference(c, "example", "not an address")).toHaveProperty("error");
    expect(reads).toBe(2);
  });

  it("says what may be wrong with the page it read", async () => {
    const c = {
      ...ctx,
      extract: async (_: string, dir: string) => {
        await extractCards(dir);
        const file = join(dir, "dna.json");
        const dna = JSON.parse(readFileSync(file, "utf8")) as object;
        writeFileSync(file, JSON.stringify({ ...dna, warnings: ["It asks for a password."] }));
      },
    };
    expect(await extractReference(c, "example", "https://example.com")).toMatchObject({
      warnings: ["It asks for a password."],
    });
  });
});

describe("a page the person has open", () => {
  it("is served and opened again when the agent was started again", async () => {
    await extractReference(ctx, "example", "https://example.com");
    // Proposed by a process that is gone: this one never gave the address.
    await proposeAngles(ctx, "example", angles());
    const opened: string[] = [];
    const told: string[] = [];
    const again = {
      ...ctx,
      open: (f: string) => opened.push(f),
      servePage: () => Promise.resolve("http://127.0.0.1:4999/fresh/"),
    };
    const r = await waitForChoice(again, "example", {
      step: "angle",
      within: 30,
      every: 10,
      onWait: (_, page) => told.push(page),
    });
    expect(r).toMatchObject({ waiting: true, page: "http://127.0.0.1:4999/fresh/" });
    expect(opened).toEqual(["http://127.0.0.1:4999/fresh/"]);
    expect(told).toEqual(opened);
    await waitForChoice(again, "example", { step: "angle", within: 0 });
    expect(opened).toHaveLength(1);
  });

  it("tells the agent at once when the person goes back and changes what comes before", async () => {
    await extractReference(ctx, "example", "https://example.com");
    await pickAngle(ctx);
    writeBrief(ctx, "example", brief());
    await showMaterial(ctx, "example");
    const waiting = waitForChoice(ctx, "example", { step: "material", within: 5000, every: 10 });
    await new Promise((r) => setTimeout(r, 50));
    const other = angles()
      .map((a) => a.id)
      .find((id) => id !== "years-built-in");
    expect(chooseAngle(ctx, "example", { angle: other }).chosen).toBe(true);
    const r = (await waiting) as { changed?: string; next: string };
    expect(r.changed).toBe("angle");
    expect(r.next).toContain('wait_for_choice with step "angle"');
  });

  it("can be answered over in the chat, saying what that replaces", async () => {
    await extractReference(ctx, "example", "https://example.com");
    await proposeAngles(ctx, "example", angles());
    saveAngleChoice(ctx.workDir, "example", { angle: "planet-scale" }, "page");
    expect(chooseAngle(ctx, "example", { angle: "planet-scale" })).not.toHaveProperty("replaced");
    saveAngleChoice(ctx.workDir, "example", { angle: "planet-scale" }, "page");
    expect(chooseAngle(ctx, "example", { angle: "years-built-in" })).toMatchObject({
      replaced: expect.stringContaining("on the page") as string,
    });
  });
});
