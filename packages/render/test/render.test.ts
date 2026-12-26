import {
  inPlace,
  landed,
  layersOn,
  packLayers,
  shapeOf,
  wayOf,
  type Change,
} from "../src/layers.js";
import { INSPECT_LOG as fromVideo } from "@repo/video";
import { Script } from "node:vm";
import { describe, expect, it } from "vitest";
import { weightRange } from "../src/font-axes.js";
import { codeFrames, heldFindings, INSPECT_LOG } from "../src/index.js";
import { looksOf } from "../src/code-play.js";
import { anglesPage } from "../src/angles.js";
import { basicsPage } from "../src/basics.js";
import { storyPage } from "../src/story.js";
import { lookPage, type LookInput } from "../src/look.js";
import { stripScenes } from "../src/scenes-strip.js";
import { transcriptPage } from "../src/transcript.js";
import { proposalPage, type ProposalPageInput } from "../src/proposal.js";

describe("render", () => {
  it("listens for the prefix the bundle's inspector logs with", () => {
    expect(INSPECT_LOG).toBe(fromVideo);
  });
});

describe("font axes", () => {
  // A font file with one table, fvar, holding a weight axis from 300 to 800.
  const font = (tag: string) => {
    const fvar = Buffer.alloc(36);
    fvar.writeUInt16BE(1, 0);
    fvar.writeUInt16BE(16, 4);
    fvar.writeUInt16BE(1, 8);
    fvar.writeUInt16BE(20, 10);
    fvar.write(tag, 16, "latin1");
    fvar.writeInt32BE(300 * 65536, 20);
    fvar.writeInt32BE(400 * 65536, 24);
    fvar.writeInt32BE(800 * 65536, 28);
    const head = Buffer.alloc(28);
    head.writeUInt32BE(0x00010000, 0);
    head.writeUInt16BE(1, 4);
    head.write("fvar", 12, "latin1");
    head.writeUInt32BE(28, 20);
    head.writeUInt32BE(fvar.length, 24);
    return Buffer.concat([head, fvar]);
  };

  it("reads the weights a variable font covers", () => {
    expect(weightRange(font("wght"))).toEqual([300, 800]);
  });

  it("finds none in a font without a weight axis", () => {
    expect(weightRange(font("wdth"))).toBeNull();
    expect(weightRange(Buffer.from("not a font"))).toBeNull();
  });
});

describe("the Look page", () => {
  const input: LookInput = {
    name: "promo",
    concept: "A deploy goes from queued to deployed",
    summary: "2 scenes from example",
    madeIn: 12,
    width: 1920,
    height: 1080,
    fps: 30,
    frames: 180,
    stills: [
      { frame: 60, label: "one at rest", kind: "rest", image: "frame-0060.png", report: null },
      { frame: 99, label: "one grows", kind: "cut", image: "frame-0099.png", report: null },
    ],
    lint: [],
    scenes: [
      {
        id: "one",
        index: 0,
        from: 0,
        to: 78,
        lines: ['"Region: Earth" enters.'],
        handoff: { kind: "grow", from: 78, to: 120, line: "The box grows <into> the next." },
      },
      { id: "two", index: 1, from: 78, to: 180, lines: ['"Queued" enters.'], handoff: null },
    ],
    draft: { file: "draft.mp4", width: 960, height: 540 },
    noDraft: "No draft video yet.",
    faces: false,
  };

  it("loops each scene and each handoff over its own stretch of the draft", () => {
    const html = lookPage(input);
    const ranges = [...html.matchAll(/data-from="([\d.]+)" data-to="([\d.]+)"/g)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ]);
    // Scene one, its handoff with air on both sides, scene two.
    expect(ranges).toEqual([
      [0, 2.6],
      [2.2, 4.4],
      [2.6, 6],
    ]);
    expect(html).toContain("The box grows &lt;into&gt; the next.");
    expect(html).toContain("only when you ask for it");
  });

  it("shows what was read in the page, when the film has a brief", () => {
    expect(lookPage(input)).not.toContain('class="read"');
    const html = lookPage({
      ...input,
      read: [
        { label: "It says", text: "One link books the <call>." },
        { label: "Its tone", text: "precise, fast" },
      ],
    });
    expect(html).toContain("<dt>It says</dt><dd>One link books the &lt;call&gt;.</dd>");
    expect(html).toContain("<dt>Its tone</dt><dd>precise, fast</dd>");
  });

  it("takes notes only on a clean draft that says which one it is", () => {
    const clean = { ...input, stills: [], lint: [] };
    const draft = { file: "draft.mp4", width: 640, height: 360 };
    const stamp = "0123456789abcdef";
    expect(lookPage({ ...clean, draft, stamp })).toContain(`STAMP = "${stamp}"`);
    expect(lookPage({ ...clean, draft })).not.toContain('class="notes"');
    // Its captions are a click away, only when there are any.
    expect(lookPage({ ...clean, draft, stamp, captions: true })).toContain('href="captions"');
    expect(lookPage({ ...clean, draft, stamp, captions: true })).toContain('class="capsheet"');
    expect(lookPage({ ...clean, draft, stamp })).not.toContain('href="captions"');
    // What can be picked, by the film's own names: none of them ends the page's script.
    const layers = packLayers(
      new Map([
        [0, [{ kind: "words" as const, name: "</script>", box: { x: 1, y: 2, w: 3, h: 4 } }]],
        [1, [{ kind: "words" as const, name: "</script>", box: { x: 1, y: 2, w: 3, h: 4 } }]],
      ]),
      3,
    );
    expect(layers).toEqual({ names: [["words", "</script>"]], at: [[[0, 1, 2, 3, 4]], 0, []] });
    const picking = lookPage({ ...clean, draft, stamp, layers });
    expect(picking).toContain("\\u003c/script>");
    expect(picking.split("</script>")).toHaveLength(2);
    // The page's script is one text put together here: that it reads as one is checked here too.
    const script = /<script[^>]*>([\s\S]*)<\/script>/.exec(picking)?.[1] ?? "";
    expect(script).toContain("STAMP");
    expect(() => new Script(script)).not.toThrow();
    // The tab stays with the agent, and what they hadn't sent goes with it to the next draft.
    expect(script).toContain('new EventSource("live');
    expect(script).toContain("leave: carry");
    expect(script).toContain("carry(); location.reload()");
    // Each scene can be taken out, unless it is the only one.
    expect(picking.match(/class="cut"/g)).toHaveLength(input.scenes.length);
    const [one] = clean.scenes;
    expect(lookPage({ ...clean, draft, stamp, scenes: one ? [one] : [] })).not.toContain(
      'class="cut"',
    );
    // The scenes under the film leave no gaps, and one not told in scenes is one stretch.
    const two = [
      { id: "a", from: 0, to: 50 },
      { id: "b", from: 40, to: 90 },
    ];
    expect(stripScenes(two, 100)).toEqual([
      { id: "a", from: 0, to: 40 },
      { id: "b", from: 40, to: 100 },
    ]);
    expect(stripScenes([], 100)).toEqual([{ id: "The whole film", from: 0, to: 100 }]);
    // What they dragged, with where it is now: measured, whatever the answer says.
    const dragged = {
      note: 1,
      text: "Move it here.",
      done: true,
      did: "Moved.",
      moved: {
        frame: 3,
        things: [
          {
            picked: { kind: "words" as const, name: "a", box: { x: 0, y: 0, w: 9, h: 9 } },
            change: { move: { dx: 120, dy: -40 } },
          },
        ],
      },
    };
    const placed = (now: Change | null) =>
      lookPage({ ...clean, draft, stamp, earlier: [{ ...dragged, landed: [now] }] });
    expect(placed({ move: { dx: 118, dy: -40 } })).toContain(
      "Now where you put it, 120 px right and 40 px up",
    );
    expect(placed({ move: { dx: 20, dy: 0 } })).toContain(
      "Now it is 20 px right from where it was",
    );
    expect(placed(null)).toContain("be measured in this draft");
    // Several at once: said together when all are there, and by name the one that isn't.
    const [a] = dragged.moved.things;
    if (!a) throw new Error("no thing");
    const both = {
      ...dragged,
      moved: { frame: 3, things: [a, { ...a, picked: { ...a.picked, name: "b" } }] },
    };
    const there: Change = { move: { dx: 120, dy: -40 } };
    const group = (second: Change) =>
      lookPage({ ...clean, draft, stamp, earlier: [{ ...both, landed: [there, second] }] });
    expect(group(there)).toContain("Now where you put them, 120 px right and 40 px up");
    expect(group({ move: { dx: 0, dy: 0 } })).toContain("1 of 2 are where you put them");
    expect(group({ move: { dx: 0, dy: 0 } })).toContain("You moved b 120 px right and 40 px up");
    // Resized and turned: said as it was left, not only where.
    const change: Change = { resize: { x: 0.7, y: 0.7 }, rotate: 5 };
    const shaped = (now: Change) =>
      lookPage({
        ...clean,
        draft,
        stamp,
        earlier: [{ ...dragged, moved: { frame: 3, things: [{ ...a, change }] }, landed: [now] }],
      });
    expect(shaped(change)).toContain("Now as you left it, 70% of its size, turned 5° to the right");
    expect(shaped({ resize: { x: 1, y: 1 }, rotate: 5 })).toContain(
      "Now it is 100% of its size, turned 5° to the right, against how it was",
    );
    // The notes before, with what was done: words from the person and the agent, escaped.
    const earlier = [
      { note: 1, text: "Hold <b>", done: true, did: "One second more.", frame: 99999 },
      { note: 2, text: "Bigger", done: false, did: "It would be cut." },
    ];
    const html = lookPage({ ...clean, draft, stamp, earlier });
    expect(html).toContain("Hold &lt;b&gt;");
    expect(html).toContain("<b>Not changed.</b> It would be cut.");
    expect(html).toContain(`data-see="${String(input.frames - 1)}"`);
    // What they drag past the edge of the frame is cut there, as in the film.
    expect(html).toMatch(/\.lifted, \.copies \{ overflow: hidden;/);
    expect(html).toContain("copies.append(e)");
    // In the same stack as the new notes, and each can be asked again where it was.
    expect(html).toContain('<div class="stack"><ol class="mine"></ol><div class="last">');
    expect(html).toContain(`data-again="${String(input.frames - 1)}"`);
    // A frame of another beat isn't where the change is: the middle of the note's own beat is.
    const [first] = clean.scenes;
    if (!first) throw new Error("no beats");
    const moved = {
      note: 1,
      text: "Hold",
      done: true,
      did: "Held.",
      frame: first.to,
      beat: { id: first.id, frames: 1 },
    };
    expect(lookPage({ ...clean, draft, stamp, earlier: [moved] })).toContain(
      `data-see="${String(Math.floor((first.from + first.to) / 2))}"`,
    );
    expect(lookPage({ ...clean, draft, stamp })).not.toContain("Your last notes");
    expect(lookPage({ ...clean, draft: null, stamp })).not.toContain('class="notes"');
  });

  it("asks where a vertical film goes, and draws what is covered only on the page", () => {
    const clean = { ...input, stills: [], lint: [], stamp: "0123456789abcdef" };
    const tall = { ...clean, width: 1080, height: 1920, apps: ["tiktok"] };
    const html = lookPage(tall);
    for (const name of ["Instagram Reels", "TikTok", "YouTube Shorts"])
      expect(html).toContain(`>${name}</label>`);
    expect(html).toContain('toldApps = ["tiktok"]');
    const script = /<script[^>]*>([\s\S]*)<\/script>/.exec(html)?.[1] ?? "";
    expect(() => new Script(script)).not.toThrow();
    // A click goes through it, to what is under.
    expect(html).toMatch(/\.covers \{[^}]*pointer-events: none/);
    // Not for a film no app shows whole, nor for one with no choice to keep.
    expect(lookPage({ ...clean, apps: [] })).not.toContain('class="goes"');
    expect(lookPage({ ...clean, width: 1080, height: 1920 })).not.toContain('class="goes"');
  });

  it("without a draft, shows the frames and says why nothing moves", () => {
    const html = lookPage({ ...input, draft: null });
    expect(html).not.toContain("<video");
    expect(html).toContain("No draft video yet.");
    expect(html).toContain('src="frame-0060.png"');
  });
});

describe("the proposal page", () => {
  const shown = (id: string, title: string) => ({
    id,
    title,
    idea: "A blank page becomes a <report>.",
    style: "kinetic",
    structure: "before-after",
    width: 1920,
    height: 1080,
    seconds: 5.2,
    scenes: [
      {
        id: "moment",
        index: 0,
        from: 0,
        to: 156,
        lines: ['"Reports" enters, word by word.'],
        handoff: null,
      },
    ],
    clip: `${id}.mp4`,
    poster: `${id}-0040.png`,
    findings: [],
  });
  const input: ProposalPageInput = {
    name: "example",
    message: "A report stops being a weekly chore.",
    faces: false,
    beats: [
      {
        id: "blank",
        role: "hook",
        shows: "The page is blank",
        ways: [
          shown("quiet-build", "Words land one by one"),
          shown("the-number", "One number fills it"),
        ],
      },
      {
        id: "writes",
        role: "product",
        shows: "The report writes itself",
        ways: [
          { ...shown("row-arrives", "A row gets added"), motion: ["card-ax1: add"] },
          { ...shown("rows-reorder", "The rows change places"), motion: ["card-ax1: move"] },
          { ...shown("form-fills", "The form fills itself"), width: 1080, height: 1920 },
        ],
      },
    ],
    read: [{ label: "It says", text: "The report writes itself." }],
  };

  it("plays every way of every beat, grouped by beat, to pick one way each", () => {
    const html = proposalPage(input);
    const groups = html.split('<section class="group"').slice(1);
    expect(groups).toHaveLength(2);
    expect(groups[0]).toContain("<h3>1 · hook</h3><h2>The page is blank</h2>");
    expect(groups[0]).toContain("2 ways: pick one.");
    expect(groups[1]).toContain("3 ways: pick one.");
    expect(groups[1]).toContain('component tall" id="form-fills">');
    expect(html).toContain('style="aspect-ratio: 1080 / 1920"');
    // The sketch loops by itself, muted, from its own file.
    expect(html).toContain(
      '<video loop muted playsinline preload="metadata" poster="the-number-0040.png" src="the-number.mp4"',
    );
    expect(html).toContain("A blank page becomes a &lt;report&gt;.");
    expect(html).toContain("2 beats in 5 ways");
    // One way per beat, picked in its group, and sent back from the page.
    expect(groups[1]).toContain('<input type="radio" name="b:writes" value="rows-reorder"');
    expect(html).not.toContain('value="" checked');
    expect(html).toContain('<form id="choice" novalidate>');
    expect(html).toContain('fetch("choice"');
    expect(html).toContain("ways: p.ways.map");
    expect(html).toContain("<dt>It says</dt><dd>The report writes itself.</dd>");
  });

  it("shows the endings as one choice, the last thing picked before the film", () => {
    const ending = input.beats[0];
    if (!ending) throw new Error("no beat");
    const html = proposalPage({
      ...input,
      step: "ending",
      beats: [{ ...ending, id: "ending", role: "ending", shows: "How the film closes" }],
    });
    expect(html).toContain("2 endings: pick one.");
    expect(html).toContain("How your film ends.");
    expect(html).toContain('<input type="radio" name="b:ending" value="quiet-build"');
    expect(html).not.toContain("2 beats in");
  });

  it("with findings, shows the stills and what to fix instead of asking for a choice", () => {
    const html = proposalPage({
      ...input,
      beats: input.beats.map((b, i) => ({
        ...b,
        ways: b.ways.map((w, j) => ({
          ...w,
          clip: null,
          findings: i === 0 && j === 0 ? ["Text past the safe area"] : [],
        })),
      })),
    });
    expect(html).not.toContain("<video");
    expect(html).toContain('<img loading="lazy" src="quiet-build-0040.png"');
    expect(html).toContain("1 finding to fix before these are shown.");
    // Nothing to pick until every sketch is clean.
    expect(html).not.toContain('<form id="choice"');
    expect(html).toContain("<li>Text past the safe area</li>");
  });
});

describe("the page before a film", () => {
  const page = (over = {}) =>
    basicsPage({
      name: "example",
      edit: false,
      own: null,
      start: { statement: "</script><b>", places: [], length: "auto", language: "English" },
      said: ["length"],
      made: ["Your page"],
      line: "Boats",
      ground: "#fff",
      ink: "#000",
      faces: false,
      ...over,
    });
  it("asks one question at a time, and can be sent to the agent", () => {
    const html = page();
    expect(html).toContain("Where will you publish it?");
    expect(html).toContain('fetch("choice"');
    expect(html).toContain('"said":["length"]');
    // What the person wrote can't close the page's script.
    expect(html.match(/<\/script>/g)).toHaveLength(1);
  });
  it("has a script that a browser can read", () => {
    const script = /<script>([\s\S]*)<\/script>/.exec(page())?.[1] ?? "";
    expect(() => new Script(script)).not.toThrow();
  });
});

describe("the angle page", () => {
  const angle = (id: string, message: string) => ({
    id,
    message,
    audience: "Developers",
    remember: "The headline landing whole",
    evidence: ["Start building", "Region: <Earth>"],
  });
  it("shows each reading with its words, to pick one and send it", () => {
    const html = anglesPage({
      name: "example",
      faces: false,
      angles: [
        angle("one", "It says one thing."),
        { ...angle("two", "It says another."), ask: "Sign up" },
      ],
    });
    expect(html).toContain("What should the film say?");
    expect(html.match(/type="radio" name="angle"/g)).toHaveLength(2);
    expect(html).toContain('data-message="It says another."');
    expect(html).toContain("It asks them to");
    expect(html).toContain("“Region: &lt;Earth&gt;”");
    expect(html).toContain('fetch("choice"');
    // The table every decision shares with the draft's notes: its step, its side and its Send.
    expect(html).toContain(
      '<li data-step="message" aria-current="step" data-of="2 of 6">Message</li><li data-step="material">Material</li>',
    );
    expect(html).toContain('<aside class="notes"');
    expect(html).toContain('<button class="key main send" disabled>Send</button>');
  });
});

describe("the story page", () => {
  it("shows each storyboard beat by beat, with the page's material, to edit and send", () => {
    const beat = (id: string) => ({
      id,
      role: "product",
      shows: `The ${id} acts`,
      carries: "its message",
      material: [
        {
          kind: "component" as const,
          label: "card-ax1",
          picture: "material/components-card-ax1.png",
        },
        { kind: "words" as const, label: "Region: <Earth>" },
        { kind: "image" as const, label: "images/missing.png" },
      ],
    });
    const html = storyPage({
      name: "example",
      angle: "The film says one thing.",
      faces: false,
      stories: [
        { id: "a", title: "First", beats: ["one", "two", "three", "four"].map(beat) },
        { id: "b", title: "Second", beats: ["one", "two", "three", "four"].map(beat) },
      ],
    });
    expect(html.match(/type="radio" name="story"/g)).toHaveLength(2);
    expect(html.match(/class="beat"/g)).toHaveLength(8);
    expect(html).toContain('src="material/components-card-ax1.png"');
    expect(html).toContain("“Region: &lt;Earth&gt;”");
    expect(html).toContain('class="m none"');
    expect(html).toContain("The film says one thing.");
    expect(html).toContain('data-do="up"');
    expect(html).toContain('fetch("choice"');
  });
});

describe("the frames of a film written as code", () => {
  it("looks at each beat settled, before it hands on, and at each handoff", () => {
    const frames = codeFrames(
      [
        { id: "claim", from: 0, to: 120 },
        { id: "card", from: 120, to: 150 },
      ],
      150,
      30,
    );
    expect(frames).toEqual([
      { frame: 66, label: "claim", kind: "hold" },
      { frame: 108, label: "claim, before it hands on", kind: "hold" },
      { frame: 120, label: "claim into card", kind: "cut" },
      { frame: 137, label: "card", kind: "hold" },
    ]);
  });

  it("looks every two seconds when the film names no beats", () => {
    expect(codeFrames([], 120, 30).map((f) => f.frame)).toEqual([33, 60, 93]);
  });
});

describe("a code film played through", () => {
  const at = (frame: number, rule: string, x: number, item = '"Save both."') => ({
    frame,
    findings: [{ rule, item, message: "is cut.", box: { x, y: 0, w: 100, h: 40 } }],
    underCamera: [],
  });
  const nothing = (frame: number) => ({ frame, findings: [], underCamera: [] });

  it("is looked at every few frames, and on its last", () => {
    expect(looksOf(20)).toEqual([0, 6, 12, 18, 19]);
  });

  it("keeps a cut that holds still, once, with its stretch", () => {
    expect(
      heldFindings([nothing(0), at(6, "cut", 0), at(12, "cut", 2), at(18, "cut", 2)]),
    ).toMatchObject([{ rule: "cut", from: 6, to: 18, at: 12 }]);
  });

  it("lets words leave the frame, and a highlight cross them", () => {
    expect(heldFindings([at(0, "cut", 0), at(6, "cut", 60), at(12, "cut", 160)])).toEqual([]);
    expect(heldFindings([nothing(0), at(6, "ink", 0), nothing(12)])).toEqual([]);
  });

  it("keeps two lines crossing for longer than a moment, even as they move", () => {
    expect(heldFindings([at(0, "overlap", 0), at(6, "overlap", 60)])).toMatchObject([
      { rule: "overlap", from: 0, to: 6 },
    ]);
  });

  it("keeps a button however briefly it shows", () => {
    expect(heldFindings([nothing(0), at(6, "button", 0), nothing(12)])).toHaveLength(1);
  });
});

describe("where a thing the person dragged is now", () => {
  const words = (x: number, y: number, name = "Hi") => ({
    kind: "words" as const,
    name,
    box: { x, y, w: 100, h: 40 },
  });
  const layers = packLayers(
    new Map([
      [10, [words(10, 10)]],
      [40, [words(10, 10), words(131, 60), words(130, 60, "Other")]],
    ]),
    60,
  );
  const move = { dx: 120, dy: 50 };
  const change = { move };
  const asked = { frame: 10, things: [{ picked: words(10, 10), change }] };

  it("is measured at the same moment of its beat, though the beat starts later", () => {
    expect(landed(layers, asked, undefined)).toEqual([{ move: { dx: 0, dy: 0 } }]);
    const [now] = landed(layers, { ...asked, from: 0 }, { from: 30, to: 60 });
    expect(now).toEqual({ move: { dx: 121, dy: 50 } });
    expect(now && inPlace(change, now)).toBe(true);
    expect(inPlace(change, { move: { dx: 100, dy: 50 } })).toBe(false);
  });
  it("is there by any of its sides, when its size changed with it", () => {
    const risen = { ...words(10, -6), box: { x: 10, y: -6, w: 100, h: 56 } };
    const things = [{ picked: risen, change: { move: { dx: 121, dy: 50 } } }];
    expect(landed(layers, { frame: 40, things }, undefined)).toEqual([
      { move: { dx: 121, dy: 50 } },
    ]);
  });
  it("is there when what shows of it is, left partly out of the frame", () => {
    const frame = { width: 200, height: 100 };
    const card = (x: number, y: number, w: number, h: number) => ({
      ...words(x, y),
      box: { x, y, w, h },
    });
    const put = { move: { dx: 90, dy: 30 }, resize: { x: 1.5, y: 1.5 } };
    const things = [{ picked: card(50, 30, 100, 40), change: put }];
    // Left at 115, 50, 150 by 60: the frame shows 85 by 50 of it.
    const on = (box: ReturnType<typeof card>) => packLayers(new Map([[0, [box]]]), 1);
    const now = (box: ReturnType<typeof card>) =>
      landed(on(box), { frame: 0, things }, undefined, frame)[0];
    expect(now(card(115, 50, 85, 50))).toEqual(put);
    const off = now(card(140, 50, 60, 50));
    expect(off && inPlace(put, off)).toBe(false);
  });
  it("is unknown when nothing there has its name", () => {
    expect(landed(layers, { ...asked, frame: 20 }, undefined)).toEqual([null]);
  });
  it("is measured for each thing of a group", () => {
    const things = [
      { picked: words(10, 10), change },
      { picked: words(10, 10, "Gone"), change },
    ];
    expect(landed(layers, { frame: 40, things }, undefined)).toEqual([
      { move: { dx: 121, dy: 50 } },
      null,
    ]);
  });
  it("keeps how round a thing is", () => {
    const card = {
      kind: "drawing" as const,
      name: "a",
      box: { x: 1, y: 2, w: 3, h: 4 },
      radius: 8,
    };
    expect(packLayers(new Map([[0, [card]]]), 1).at).toEqual([[[0, 1, 2, 3, 4, 8]]]);
  });
  it("keeps the shape of someone cut out of a video, once for the frames alike", () => {
    const body = (outline: number[][]) => ({
      kind: "cutout" as const,
      name: "layers/talk/person-1.webm",
      box: { x: 1, y: 2, w: 3, h: 4 },
      outline,
    });
    const line = [[0, 0, 1000, 0, 500, 1000]];
    const other = [[0, 0, 1000, 0, 0, 1000]];
    const packed = packLayers(
      new Map([
        [0, [body(line)]],
        [1, [body(line)]],
        [2, [body(other)]],
      ]),
      3,
    );
    expect(packed.at[1]).toBe(0);
    expect(packed.outlines).toEqual({ 0: { 0: line }, 2: { 0: other } });
  });
  it("is said in words", () => {
    expect(wayOf({ move: { dx: -5, dy: 12 } })).toBe("5 px left and 12 px down");
    expect(wayOf({ move: { dx: 0, dy: 0 } })).toBe("0 px");
    expect(wayOf({ resize: { x: 1.5, y: 1 }, rotate: -8 })).toBe(
      "150% as wide, turned 8° to the left",
    );
  });

  // A photo of 160 by 160, a little turned: what it takes up isn't its size.
  const photo = (x: number, y: number, side: number, turn: number) => {
    const c = Math.cos((turn * Math.PI) / 180) + Math.abs(Math.sin((turn * Math.PI) / 180));
    const w = Math.round(side * c);
    const box = { x: Math.round(x - w / 2), y: Math.round(y - w / 2), w, h: w };
    return { kind: "media" as const, name: "a.jpg", box, turn, size: { w: side, h: side } };
  };
  const shaped = (now: ReturnType<typeof photo>, change: Change) =>
    landed(
      packLayers(new Map([[0, [now]]]), 1),
      { frame: 0, things: [{ picked: photo(500, 400, 160, 5), change }] },
      undefined,
    )[0];
  it("keeps how far a thing is turned, and its own size", () => {
    const p = photo(500, 400, 160, 5);
    expect(layersOn(packLayers(new Map([[0, [p]]]), 1), 0)).toEqual([p]);
  });
  it("measures the size and the turn asked for, about its middle", () => {
    const change = { move: { dx: 40, dy: 0 }, resize: { x: 0.5, y: 0.5 }, rotate: 10 };
    const right = shaped(photo(540, 400, 80, 15), change);
    expect(right && inPlace(change, right)).toBe(true);
    for (const wrong of [
      photo(540, 400, 100, 15),
      photo(540, 400, 80, 5),
      photo(500, 400, 80, 15),
    ]) {
      const now = shaped(wrong, change);
      expect(now && inPlace(change, now)).toBe(false);
    }
  });
  it("turns the short way round", () => {
    const now = shaped(photo(500, 400, 160, -175), { rotate: 180 });
    expect(now && inPlace({ rotate: 180 }, now)).toBe(true);
  });
  it("draws a thing as it was left: straight, and how far to turn it", () => {
    // Its middle is at half a pixel: what it takes up measures 173.
    const p = photo(500, 400, 160, 5);
    expect(shapeOf(p)).toEqual({ box: { x: 421, y: 321, w: 160, h: 160 }, turn: 5 });
    expect(shapeOf(p, { resize: { x: 0.5, y: 0.5 }, rotate: -5 })).toEqual({
      box: { x: 461, y: 361, w: 80, h: 80 },
    });
  });
});

describe("the captions page", () => {
  it("shows them at the height they have on the film, out of what the apps cover", () => {
    const over = (size: { width: number; height: number }, apps?: string[]) =>
      /\.over \{ position: absolute; (.*?) text-align/.exec(
        transcriptPage({
          ...size,
          name: "acme",
          src: "a.mp4",
          clip: "a.mp4",
          timed: "word",
          version: "1",
          seconds: 1,
          lines: [[{ text: "a", from: 0, to: 1 }]],
          accent: "#fff",
          style: "plate",
          faces: false,
          ...(apps ? { apps } : {}),
        }),
      )?.[1];
    const tall = { width: 1080, height: 1920 };
    expect(over(tall)).toBe("left: 7%; right: 7%; bottom: 20%;");
    expect(over(tall, [])).toBe(over(tall));
    expect(over(tall, ["tiktok"])).toBe("left: 7.00%; right: 18.52%; bottom: 22.92%;");
    const wide = { width: 1920, height: 1080 };
    expect(over(wide, ["tiktok"])).toBe(over(wide));
  });

  it("plays a video's captions to be corrected, whatever words are in them", () => {
    const html = transcriptPage({
      name: "acme",
      src: "footage/talk-1.mp4",
      clip: "video.mp4",
      width: 1080,
      height: 1920,
      timed: "word",
      version: "1",
      seconds: 1,
      lines: [
        [
          { text: '"Open"', from: 0, to: 0.4 },
          { text: "</script>", from: 0.4, to: 1, sure: 0.3 },
        ],
      ],
      accent: "#7fdcff",
      style: "pop",
      faces: false,
    });
    expect(html).toContain("Not sure of: &lt;/script&gt;");
    expect(html).toContain("One word was hard to hear");
    expect(html.split("</script>")).toHaveLength(3);
    const script = /<main[\s\S]*<script>([\s\S]*)<\/script>/.exec(html)?.[1] ?? "";
    expect(() => new Script(script)).not.toThrow();
  });

  const talk = (over: Partial<Parameters<typeof transcriptPage>[0]> = {}) =>
    transcriptPage({
      name: "acme",
      src: "footage/talk-1.mp4",
      clip: "video.mp4",
      width: 1080,
      height: 1920,
      timed: "word",
      version: "1",
      seconds: 6,
      lines: [
        [
          { text: "So", from: 1, to: 1.3 },
          { text: "um", from: 1.3, to: 1.7 },
        ],
        [{ text: "<hello>", from: 3, to: 3.5 }],
      ],
      cuts: [[1.3, 1.7]],
      proposals: [
        { kind: "filler", words: [1] },
        { kind: "pause", words: [], pause: 2 },
      ],
      accent: "#7fdcff",
      style: "pop",
      faces: false,
      ...over,
    });
  it("lets the person strike words, pauses and lines, apart from what is written", () => {
    const html = talk();
    // Two things to change, each under its name and saying what it does.
    expect(html).toContain('aria-controls="write"');
    expect(html).toContain('aria-controls="cut"');
    expect(html).toContain("Empty a line and it has no caption: the video still says it.");
    expect(html).toContain("What you strike leaves the video, picture and sound.");
    expect(html).toContain('placeholder="No caption here. The video still says it."');
    expect(html.match(/class="w"/g)).toHaveLength(3);
    expect(html).toContain(">&lt;hello&gt;</button>");
    // The pauses before, between and after, each by the word after it.
    expect([...html.matchAll(/data-p="(\d)"[^>]*>([^<]*)/g)].map((m) => [m[1], m[2]])).toEqual([
      ["0", "1.0 s pause"],
      ["2", "1.3 s pause"],
      ["3", "2.5 s pause"],
    ]);
    // It opens as they left it.
    expect(html).toContain("CUTS = [[1.3,1.7]]");
    const script = /<main[\s\S]*<script>([\s\S]*)<\/script>/.exec(html)?.[1] ?? "";
    expect(() => new Script(script)).not.toThrow();
  });
  it("offers what could go, each to take or to leave", () => {
    const html = talk();
    expect(html).toContain("Nothing goes unless you say so.");
    expect(html.match(/class="[^"]*\btake"/g)).toHaveLength(2);
    expect(html).toContain("So <s>um</s> &lt;hello&gt;");
    expect(html).toContain("1.3 s, after “So um”");
    expect(talk({ proposals: [] })).not.toContain("You could cut these");
  });
  it("of a subtitle file, strikes whole lines", () => {
    const html = talk({ timed: "line" });
    expect(html).not.toContain('<button type="button" class="w"');
    expect(html.match(/class="[^"]*\bwhole"/g)).toHaveLength(2);
  });
});
