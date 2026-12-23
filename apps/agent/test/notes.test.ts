import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { choicePages } from "../src/choice-server.ts";
import {
  answeredNotes,
  noteBeats,
  notesOn,
  removedBeats,
  saidRemoved,
  saveAnswers,
  saveNotes,
  shownDraft,
  unanswered,
} from "../src/notes.ts";
import { appsOf } from "../src/publish.ts";
import {
  chooseApps,
  renderBlockers,
  renderStills,
  waitForNotes,
  type ToolContext,
} from "../src/tools.ts";

process.env.CUTSIDE_SEAL_KEY = join(mkdtempSync(join(tmpdir(), "seal-")), "seal.key");

const STAMP = "0123456789abcdef";
const NEWER = "ffffffffffffffff";
const FILM = JSON.stringify({ kind: "code", reference: "example", code: "film-ab.js" });
let workDir: string;
let ctx: ToolContext;

const drafted = (over: Record<string, unknown> = {}) => {
  writeFileSync(
    join(workDir, "promo", "stills.json"),
    JSON.stringify({
      hash: createHash("sha256").update(FILM).digest("hex").slice(0, 16),
      at: "",
      sheet: join(workDir, "promo", "sheet", "index.html"),
      stills: [],
      findings: [],
      unmeasured: 0,
      draft: "draft.mp4",
      stamp: STAMP,
      frames: 120,
      beats: [
        { id: "hook", from: 0, to: 60 },
        { id: "ending", from: 60, to: 120 },
      ],
      ...over,
    }),
  );
};
const slower = { frame: 70, point: { x: 0.25, y: 0.5 }, text: "Slower" };

beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), "notes-"));
  mkdirSync(join(workDir, "promo", "sheet"), { recursive: true });
  writeFileSync(join(workDir, "promo", "sheet", "index.html"), "<!doctype html>");
  mkdirSync(join(workDir, ".references", "example"), { recursive: true });
  writeFileSync(join(workDir, "promo", "agent-promo.json"), FILM);
  writeFileSync(join(workDir, "promo", "film-ab.js"), "");
  drafted();
  ctx = { workDir, command: (a: string) => a } as ToolContext;
});

describe("notes on a draft", () => {
  it("sent from the page, they reach the agent with their beat and the place pointed at", async () => {
    const pages = choicePages((key, body) => saveNotes(workDir, key.split(":")[1] ?? "", body));
    try {
      const address = await pages.serve("notes:promo", join(workDir, "promo", "sheet"));
      const waiting = waitForNotes(ctx, "promo", { within: 5000, every: 10 });
      const sent = await fetch(`${address}choice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stamp: STAMP,
          notes: [slower, { frame: 3, point: null, text: " Start sooner " }],
        }),
      });
      expect(await sent.json()).toMatchObject({ ok: true });
      expect(await waiting).toMatchObject({
        sent: true,
        notes: [
          { note: 1, frame: 70, beat: "ending", point: { x: 0.25, y: 0.5 }, text: "Slower" },
          { note: 2, frame: 3, beat: "hook", point: null, text: "Start sooner" },
        ],
      });
    } finally {
      await pages.close();
    }
  });

  it("come with what was pointed at and its picture, and with the words alone if it can't be drawn", async () => {
    saveNotes(workDir, "promo", {
      stamp: STAMP,
      notes: [slower, { frame: 3, point: null, text: "Sooner" }],
    });
    const title = { kind: "words", name: '"Save both."', box: { x: 1, y: 2, w: 3, h: 4 } };
    const drawn: ToolContext = {
      ...ctx,
      publicDir: () => Promise.resolve(mkdtempSync(join(tmpdir(), "public-"))),
      showNotes: (_file, notes) =>
        Promise.resolve(
          notes.map((n) => ({
            note: n.note,
            picture: `${String(n.frame)}.jpg`,
            on: n.point ? [title] : [],
          })),
        ),
    };
    const r = (await waitForNotes(drawn, "promo", { within: 0 })) as {
      notes: Record<string, unknown>[];
    };
    expect(r.notes[0]).toMatchObject({ text: "Slower", picture: "70.jpg", on: [title] });
    expect(r.notes[1]).toMatchObject({ text: "Sooner", picture: "3.jpg" });
    expect(r.notes[1]).not.toHaveProperty("on");
    const broken = { ...drawn, showNotes: () => Promise.reject(new Error("no browser")) };
    const words = await waitForNotes(broken, "promo", { within: 0 });
    expect(words).toMatchObject({ sent: true, notes: [{ text: "Slower" }, { text: "Sooner" }] });
    expect(JSON.stringify(words)).not.toContain("picture");
  });

  it("are for one draft: older ones are refused, and answered ones dropped with a new draft", () => {
    expect(saveNotes(workDir, "promo", { stamp: "f".repeat(16), notes: [slower] }).ok).toBe(false);
    expect(saveNotes(workDir, "promo", { stamp: STAMP, notes: [slower] }).ok).toBe(true);
    expect(notesOn(workDir, "promo")?.notes).toHaveLength(1);
    drafted({ stamp: "f".repeat(16) });
    // Not answered yet, they are still owed: a draft with findings in between doesn't lose them.
    expect(notesOn(workDir, "promo")).toMatchObject({
      current: false,
      notes: [{ beat: "ending" }],
    });
    expect(saveAnswers(workDir, "promo", [{ note: 1, done: true, did: "Twice as long." }]).ok).toBe(
      true,
    );
    expect(notesOn(workDir, "promo")).toBeNull();
    expect(answeredNotes(workDir, "promo")).toEqual([
      {
        note: 1,
        done: true,
        did: "Twice as long.",
        text: "Slower",
        beat: { id: "ending", frames: 60 },
      },
    ]);
    // Measured, so an answer that says more than the film does shows.
    expect(noteBeats(workDir, "promo", [{ id: "ending", from: 60, to: 135 }])).toEqual([
      "ending: 60 frames, now 75 (+15)",
    ]);
  });

  it("the open page hears of a newer draft once it is ready, and not before", async () => {
    const pages = choicePages(
      () => ({ ok: true }),
      undefined,
      undefined,
      (key) => ({ stamp: shownDraft(workDir, key.split(":")[1] ?? "") }),
    );
    try {
      const at = await pages.serve("notes:promo", join(workDir, "promo", "sheet"));
      const last = async () =>
        ((await (await fetch(`${at}draft`)).json()) as { stamp: unknown }).stamp;
      expect(await last()).toBe(STAMP);
      // One with something to fix isn't for them yet.
      drafted({ stamp: NEWER, findings: [{ rule: "clipped" }] });
      expect(await last()).toBeNull();
      drafted({ stamp: NEWER });
      expect(await last()).toBe(NEWER);
      // Nor one made before their last notes were answered.
      expect(saveNotes(workDir, "promo", { stamp: NEWER, notes: [slower] })).toMatchObject({
        ok: true,
      });
      drafted({ stamp: "eeeeeeeeeeeeeeee" });
      expect(await last()).toBeNull();
      // Notes on an older one say where to go.
      expect(saveNotes(workDir, "promo", { stamp: NEWER, notes: [slower] })).toMatchObject({
        errors: [{ message: expect.stringContaining("Show it") as string }],
      });
      rmSync(join(workDir, "promo", "stills.json"));
      expect(await last()).toBeNull();
    } finally {
      await pages.close();
    }
  });

  it("about one thing picked in the frame, reach the agent with what it is", () => {
    const at = Array.from({ length: 120 }, (_, i) => (i === 70 ? 60 : []) as unknown);
    at[60] = [[0, 160, 690, 220, 8]];
    writeFileSync(
      join(workDir, "promo", "sheet", "layers.json"),
      JSON.stringify({ names: [["drawing", "a shape in rgb(99, 82, 228)"]], at }),
    );
    const picked = {
      kind: "drawing",
      name: "a shape in rgb(99, 82, 228)",
      box: { x: 160, y: 690, w: 220, h: 8 },
    };
    const sent = {
      stamp: STAMP,
      notes: [
        { ...slower, picks: [{ layer: 0 }] },
        { ...slower, picks: [{ layer: 9 }] },
      ],
    };
    expect(saveNotes(workDir, "promo", sent)).toMatchObject({ ok: true });
    const notes = notesOn(workDir, "promo")?.notes;
    expect(notes?.[0]).toMatchObject({ picked: [picked] });
    // Nothing there by that number: the place they clicked still says it.
    expect(notes?.[1]).not.toHaveProperty("picked");
    // What it is about is part of what they sent.
    const file = join(workDir, "promo", "notes.json");
    writeFileSync(file, readFileSync(file, "utf8").replace("690", "10"));
    expect(notesOn(workDir, "promo")).toBeNull();
  });

  it("about several things picked together, reach the agent with each, and only the moved ones move", () => {
    const at = Array.from({ length: 120 }, (_, i) =>
      i === 70
        ? [
            [0, 160, 690, 220, 8],
            [1, 10, 20, 30, 40, 6],
          ]
        : [],
    );
    writeFileSync(
      join(workDir, "promo", "sheet", "layers.json"),
      JSON.stringify({
        names: [
          ["words", "Hi"],
          ["media", "images/a.png"],
        ],
        at,
      }),
    );
    const move = { dx: 5, dy: 0 };
    const picks = [{ layer: 0, move }, { layer: 1 }];
    const notes = [{ ...slower, picks }];
    expect(saveNotes(workDir, "promo", { stamp: STAMP, notes })).toMatchObject({ ok: true });
    expect(notesOn(workDir, "promo")?.notes[0]).toMatchObject({
      picked: [
        { name: "Hi", move },
        { name: "images/a.png", box: { x: 10, y: 20, w: 30, h: 40 } },
      ],
    });
    saveAnswers(workDir, "promo", [{ note: 1, done: true, did: "Done." }]);
    expect(answeredNotes(workDir, "promo")[0]?.moved?.things).toHaveLength(1);
  });

  it("that drag a thing reach the agent, and the next draft, with how far", () => {
    const at = Array.from({ length: 120 }, (_, i) => (i === 70 ? [[0, 160, 690, 220, 8]] : []));
    writeFileSync(
      join(workDir, "promo", "sheet", "layers.json"),
      JSON.stringify({ names: [["words", "Hi"]], at }),
    );
    const move = { dx: 120, dy: -40 };
    const drag = (layer?: number) => ({
      stamp: STAMP,
      notes: [{ ...slower, text: "Move it here.", picks: [{ layer, move }] }],
    });
    // A move of nothing is refused: the page says which note.
    expect(saveNotes(workDir, "promo", drag())).toMatchObject({ ok: false });
    expect(saveNotes(workDir, "promo", drag(9))).toMatchObject({ ok: false });
    expect(saveNotes(workDir, "promo", drag(0))).toMatchObject({ ok: true });
    expect(notesOn(workDir, "promo")?.notes[0]).toMatchObject({ picked: [{ name: "Hi", move }] });
    saveAnswers(workDir, "promo", [{ note: 1, done: true, did: "Moved." }]);
    expect(answeredNotes(workDir, "promo")[0]).toMatchObject({
      moved: { frame: 70, from: 60, things: [{ picked: { name: "Hi" }, change: { move } }] },
    });
    // How far is part of what they sent.
    const file = join(workDir, "promo", "notes.json");
    writeFileSync(file, readFileSync(file, "utf8").replaceAll('"dx": 120', '"dx": 12'));
    expect(notesOn(workDir, "promo")).toBeNull();
  });

  it("about a whole scene or some frames, reach the agent with the stretch and its beats", async () => {
    const send = (note: object) =>
      saveNotes(workDir, "promo", { stamp: STAMP, notes: [{ frame: 70, point: null, ...note }] });
    const night = { span: { from: 60, to: 120 }, text: "At night" };
    expect(send(night)).toMatchObject({ ok: true });
    expect(await waitForNotes(ctx, "promo", { within: 0 })).toMatchObject({
      notes: [{ span: { from: 60, to: 120, beats: [{ id: "ending", whole: true }] } }],
    });

    expect(send({ span: { from: 30, to: 120 }, text: "Faster" })).toMatchObject({ ok: true });
    expect(await waitForNotes(ctx, "promo", { within: 0 })).toMatchObject({
      notes: [
        {
          span: {
            beats: [
              { id: "hook", whole: false },
              { id: "ending", whole: true },
            ],
          },
        },
      ],
    });
    // The next draft measures every beat under it.
    saveAnswers(workDir, "promo", [{ note: 1, done: true, did: "Both are shorter." }]);
    const now = [
      { id: "hook", from: 0, to: 60 },
      { id: "ending", from: 60, to: 100 },
    ];
    expect(noteBeats(workDir, "promo", now)).toEqual([
      "hook: 60 frames, now the same",
      "ending: 60 frames, now 40 (-20)",
    ]);

    for (const span of [
      { from: 60, to: 121 },
      { from: 80, to: 80 },
      { from: 0, to: 60 },
    ])
      expect(send({ span, text: "Faster" }).ok).toBe(false);
  });

  it("that take a scene out reach the agent as that, and last after the next notes", () => {
    const hook = { frame: 0, point: null, text: "Remove this scene", remove: true };
    const send = (stamp: string, ...notes: unknown[]) =>
      saveNotes(workDir, "promo", { stamp, notes });
    expect(send(STAMP, { ...hook, span: { from: 0, to: 60 } })).toMatchObject({ ok: true });
    expect(notesOn(workDir, "promo")?.notes).toMatchObject([
      { remove: true, span: { from: 0, to: 60, beats: [{ id: "hook", whole: true }] } },
    ]);
    // Said to be done, it is checked on the film.
    expect(saidRemoved(workDir, "promo").size).toBe(0);
    saveAnswers(workDir, "promo", [{ note: 1, done: true, did: "It is out." }]);
    expect([...saidRemoved(workDir, "promo")]).toEqual(["hook"]);
    // The notes on the next draft replace these, and the scene stays out.
    const next = "fedcba9876543210";
    drafted({ stamp: next, beats: [{ id: "ending", from: 0, to: 60 }], frames: 60 });
    expect(send(next, { frame: 3, point: null, text: "Slower" })).toMatchObject({ ok: true });
    expect([...removedBeats(workDir, "promo")]).toEqual(["hook"]);
    // Written by hand, it isn't the person's.
    const file = join(workDir, "promo", "removed.json");
    writeFileSync(file, readFileSync(file, "utf8").replace("hook", "ending"));
    expect(removedBeats(workDir, "promo").size).toBe(0);
  });

  it("take out whole scenes only, never all of them, and what was sent last on a draft counts", () => {
    const out = (from: number, to: number) => ({
      frame: from,
      point: null,
      text: "Remove this scene",
      remove: true,
      span: { from, to },
    });
    const send = (...notes: unknown[]) => saveNotes(workDir, "promo", { stamp: STAMP, notes });
    expect(send(out(0, 30))).toMatchObject({ ok: false });
    expect(send({ frame: 0, point: null, text: "Out", remove: true })).toMatchObject({ ok: false });
    expect(send(out(0, 60), out(60, 120))).toMatchObject({ ok: false });
    expect(send(out(0, 120))).toMatchObject({ ok: false });
    expect(send(out(60, 120))).toMatchObject({ ok: true });
    expect([...removedBeats(workDir, "promo")]).toEqual(["ending"]);
    expect(send()).toMatchObject({ ok: true });
    expect(removedBeats(workDir, "promo").size).toBe(0);
  });

  it("that resize and turn a thing reach the agent with both, and how it was already turned", () => {
    const at = Array.from({ length: 120 }, (_, i) =>
      i === 70 ? [[0, 100, 100, 173, 173, 30, 5, 160, 160]] : [],
    );
    writeFileSync(
      join(workDir, "promo", "sheet", "layers.json"),
      JSON.stringify({ names: [["media", "a.jpg"]], at }),
    );
    const change = { resize: { x: 0.7, y: 0.7 }, rotate: -5 };
    const send = (layer: number, over = {}) =>
      saveNotes(workDir, "promo", {
        stamp: STAMP,
        notes: [{ ...slower, text: "Make it like this.", picks: [{ layer, ...change, ...over }] }],
      });
    expect(send(9)).toMatchObject({ ok: false });
    expect(send(0, { resize: { x: 0, y: 1 } })).toMatchObject({ ok: false });
    expect(send(0, { rotate: 400 })).toMatchObject({ ok: false });
    expect(send(0)).toMatchObject({ ok: true });
    const thing = { name: "a.jpg", turn: 5, size: { w: 160, h: 160 } };
    expect(notesOn(workDir, "promo")?.notes[0]).toMatchObject({
      picked: [{ ...thing, ...change }],
    });
    saveAnswers(workDir, "promo", [{ note: 1, done: true, did: "Smaller." }]);
    expect(answeredNotes(workDir, "promo")[0]?.moved?.things).toMatchObject([
      { picked: thing, change },
    ]);
  });

  it("are each answered before the next draft, and not as done on the same film", async () => {
    saveNotes(workDir, "promo", {
      stamp: STAMP,
      notes: [slower, { frame: 3, point: null, text: "Sooner" }],
    });
    const one = { note: 1, done: false, did: "It would cut the line." };
    expect(saveAnswers(workDir, "promo", [{ ...one, note: 3 }]).ok).toBe(false);
    expect(await renderStills(ctx, "promo", [{ ...one, done: true }])).toMatchObject({
      error: expect.stringContaining("same one") as string,
    });
    expect(await renderStills(ctx, "promo", [one])).toMatchObject({
      error: expect.stringContaining('2 ("Sooner")') as string,
    });
    expect(unanswered(workDir, "promo").map((n) => n.note)).toEqual([2]);
    // New notes start over: the answers were to the ones before.
    saveNotes(workDir, "promo", { stamp: STAMP, notes: [slower] });
    expect(answeredNotes(workDir, "promo")).toEqual([]);
    expect(unanswered(workDir, "promo")).toHaveLength(1);
  });

  it("changed or written by hand, without the person's seal, they don't count", () => {
    saveNotes(workDir, "promo", { stamp: STAMP, notes: [slower] });
    const file = join(workDir, "promo", "notes.json");
    writeFileSync(file, readFileSync(file, "utf8").replace("Slower", "Faster"));
    expect(notesOn(workDir, "promo")).toBeNull();
  });

  it("refuses an empty note, a place outside the frame and a moment after the end", () => {
    for (const bad of [
      { ...slower, text: "  " },
      { ...slower, point: { x: 1.2, y: 0 } },
      { ...slower, frame: 120 },
    ])
      expect(saveNotes(workDir, "promo", { stamp: STAMP, notes: [bad] }).ok).toBe(false);
  });

  it("nothing to change is an answer, and never an approval", async () => {
    saveNotes(workDir, "promo", { stamp: STAMP, notes: [] });
    expect(await waitForNotes(ctx, "promo", { within: 0 })).toMatchObject({
      sent: true,
      notes: [],
    });
    expect(renderBlockers(ctx, "promo").join(" ")).toMatch(/approv/i);
  });

  it("waits only on a clean draft of the film as it is now", async () => {
    expect(await waitForNotes(ctx, "promo", { within: 0 })).toMatchObject({ waiting: true });
    drafted({ findings: [{ frame: 1, label: "", rule: "cut", message: "" }] });
    expect(await waitForNotes(ctx, "promo", { within: 0 })).toHaveProperty("error");
    drafted({ hash: "older" });
    expect(await waitForNotes(ctx, "promo", { within: 0 })).toHaveProperty("error");
  });
});

describe("where a film is published", () => {
  const send = (apps: unknown, notes: unknown[] = []) =>
    saveNotes(workDir, "promo", { stamp: STAMP, notes, apps });

  it("is nowhere in particular until the person says so", async () => {
    expect(appsOf(workDir, "promo")).toEqual([]);
    expect(await waitForNotes(ctx, "promo", { within: 0 })).toMatchObject({ waiting: true });
  });

  it("sent from the page alone, reaches the agent, and isn't an answer to the draft", async () => {
    const waiting = waitForNotes(ctx, "promo", { within: 5000, every: 10 });
    expect(send(["tiktok", "instagram"])).toMatchObject({ ok: true });
    const got = await waiting;
    expect(got).toMatchObject({
      sent: true,
      notes: [],
      publish: { apps: ["Instagram Reels", "TikTok"] },
    });
    expect((got as { next: string }).next).toContain("render_stills");
    expect(notesOn(workDir, "promo")).toBeNull();
    // The final video waits for a draft made for it.
    expect(renderBlockers(ctx, "promo", false).join()).toContain("Where the film is published");
    drafted({ apps: ["instagram", "tiktok"] });
    expect(renderBlockers(ctx, "promo", false)).toEqual([]);
    expect(await waitForNotes(ctx, "promo", { within: 0 })).toMatchObject({ waiting: true });
    // And back to the whole frame.
    expect(send([])).toMatchObject({ ok: true });
    expect(await waitForNotes(ctx, "promo", { within: 0 })).toMatchObject({
      sent: true,
      publish: { apps: [] },
    });
  });

  it("comes with the notes sent at the same time", async () => {
    expect(send(["youtube"], [slower])).toMatchObject({ ok: true });
    expect(await waitForNotes(ctx, "promo", { within: 0 })).toMatchObject({
      notes: [{ text: "Slower" }],
      publish: { apps: ["YouTube Shorts"] },
    });
  });

  it("said in the chat, is kept, before the film is written too", () => {
    expect(chooseApps(ctx, "promo", ["tiktok"])).toMatchObject({ chosen: true, apps: ["TikTok"] });
    expect(appsOf(workDir, "promo")).toEqual(["tiktok"]);
    expect(chooseApps(ctx, "later", ["youtube"])).toMatchObject({ chosen: true });
    expect(appsOf(workDir, "later")).toEqual(["youtube"]);
    expect(chooseApps(ctx, "promo", ["myspace"])).toMatchObject({ chosen: false });
    expect(chooseApps(ctx, "../out", ["tiktok"])).toMatchObject({ chosen: false });
  });

  it("written by hand, without the person's seal, doesn't count", () => {
    send(["tiktok"]);
    const file = join(workDir, "promo", "publish.json");
    writeFileSync(file, readFileSync(file, "utf8").replace("tiktok", "youtube"));
    expect(appsOf(workDir, "promo")).toEqual([]);
  });

  it("an app that doesn't exist is refused", () => {
    expect(send(["myspace"])).toMatchObject({ ok: false });
  });
});
