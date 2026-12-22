import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { choicePages } from "../src/choice-server.ts";
import { notesOn, saveNotes } from "../src/notes.ts";
import { renderBlockers, waitForNotes, type ToolContext } from "../src/tools.ts";

process.env.MGV_SEAL_KEY = join(mkdtempSync(join(tmpdir(), "seal-")), "seal.key");

const STAMP = "0123456789abcdef";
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
      expect(await sent.json()).toEqual({ ok: true });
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

  it("are for one draft: older ones are refused, and dropped once there is a new draft", () => {
    expect(saveNotes(workDir, "promo", { stamp: "f".repeat(16), notes: [slower] }).ok).toBe(false);
    expect(saveNotes(workDir, "promo", { stamp: STAMP, notes: [slower] }).ok).toBe(true);
    expect(notesOn(workDir, "promo")?.notes).toHaveLength(1);
    drafted({ stamp: "f".repeat(16) });
    expect(notesOn(workDir, "promo")).toBeNull();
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
