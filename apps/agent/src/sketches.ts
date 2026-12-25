// How the film moves, proposed as code: for every beat of the person's story two or three
// sketches of a few seconds, each written as a small film.tsx, and two or three endings. One
// page, one pick per row; the film the agent then writes is those picks, one after another,
// handed on without a cut.
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { compileFilm } from "./code.ts";
import { applyEdits, Edit } from "./edits.ts";
import { Choice } from "./proposal.ts";
import { seal, sealed } from "./seal.ts";
import type { Material, Storyboard } from "./story.ts";
import { MOST_BEATS } from "./basics.ts";
import { DNA_AGAIN, readJson, writeWhole } from "./files.ts";

const id = z
  .string()
  .regex(/^[a-z][a-z0-9-]{1,31}$/)
  .describe('Names the sketch, unique on the page: "claim-floods".');

const Way = z.strictObject({
  id,
  title: z
    .string()
    .trim()
    .min(3)
    .max(80)
    .describe("What the viewer sees happen, a few words: 'The highlight floods the frame'."),
  moves: z
    .array(z.string().trim().min(8).max(160))
    .min(1)
    .max(4)
    .describe(
      "What moves, in order, in plain words the person reads under the clip: what sets this way apart from the beat's others.",
    ),
  code: z
    .string()
    .min(60)
    .max(60_000)
    .describe(
      "The sketch as film.tsx: a small film of three to eight seconds, with meta and beats exported like a film's.",
    ),
});
export type Way = z.infer<typeof Way>;

export const Sketches = z.strictObject({
  beats: z
    .array(
      z.strictObject({
        beat: z.string().describe("The id of a beat of the person's story."),
        ways: z
          .array(Way)
          .min(1)
          .max(3)
          .describe("Two or three. One is enough in a story of more than six beats."),
      }),
    )
    .min(1)
    .max(MOST_BEATS)
    .describe("Every beat of the story, in its order, each in two or three ways."),
  endings: z
    .array(Way)
    .max(3)
    .describe(
      "Two or three ways the film ends: the last thing the viewer sees and keeps. Empty for an edit that ends where its video does.",
    ),
});
export type Sketches = z.infer<typeof Sketches>;

/** A change to one of the sketches already sent: the others stay as they are. */
export const SketchChange = z
  .strictObject({
    id: z.string().describe("The id of the sketch to change, one you already sent."),
    edits: z
      .array(Edit)
      .min(1)
      .max(60)
      .optional()
      .describe("Pieces of its code to replace: the way to fix something small."),
    code: Way.shape.code.optional().describe("Its whole code again, for a sketch done anew."),
    title: Way.shape.title.optional(),
    moves: Way.shape.moves.optional(),
  })
  .refine((c) => !(c.edits && c.code !== undefined), {
    error: "Give edits or the whole code, not both.",
  })
  .refine((c) => c.edits ?? c.code ?? c.title ?? c.moves, {
    error: "Say what changes: edits, code, title or moves.",
  });
export type SketchChange = z.infer<typeof SketchChange>;

/** What the person picked: one sketch for every beat, and an ending. */
export const SketchChoice = Choice.extend({
  ways: z
    .array(z.string())
    .min(1)
    .max(MOST_BEATS + 1)
    .describe("The id of the sketch the person picked for each beat, and for the ending."),
});

/** The id of the row the endings are picked in. */
export const ENDING = "ending";

/** Whether the film closes with an ending of its own: an edit can end where its video does. */
export const hasEnding = (s: { ways: { beat: string }[] }) => s.ways.some((w) => w.beat === ENDING);

/** A beat of the story, as the sketches answer it. */
export type SketchBeat = { id: string; role: string; shows: string; material: Material[] };

export type CompiledWay = Way & { beat: string; module: string };

export type SketchesCheck =
  | { ok: true; sketches: Sketches; ways: CompiledWay[] }
  | { ok: false; errors: { path: string; message: string }[] };

export const sketchesDir = (workDir: string, reference: string) =>
  join(workDir, ".sketches", reference);
const record = (workDir: string, reference: string) =>
  join(sketchesDir(workDir, reference), "sketches.json");

// ── What was sent, to change a part of it ──────────────────────────────────────

const sentFile = (workDir: string, reference: string) =>
  join(sketchesDir(workDir, reference), "sent.json");

/** Enough of a set to change a part of it, however wrong the rest is. */
const Sent = z.looseObject({
  beats: z.array(
    z.looseObject({
      beat: z.string(),
      ways: z.array(z.looseObject({ id: z.string(), code: z.string() })),
    }),
  ),
  endings: z.array(z.looseObject({ id: z.string(), code: z.string() })),
});
type Sent = z.infer<typeof Sent>;
const sentWays = (s: Sent) => [...s.beats.flatMap((b) => b.ways), ...s.endings];

/** Keeps a whole set as it was sent, even one with errors: fixing it takes only what changes. */
export function keepSent(
  workDir: string,
  reference: string,
  input: unknown,
  story: SketchBeat[],
): boolean {
  const s = Sent.safeParse(input);
  if (!s.success) return false;
  const ids = sentWays(s.data).map((w) => w.id);
  if (
    new Set(ids).size !== ids.length ||
    s.data.beats.map((b) => b.beat).join() !== story.map((b) => b.id).join()
  )
    return false;
  mkdirSync(sketchesDir(workDir, reference), { recursive: true });
  writeWhole(sentFile(workDir, reference), JSON.stringify(s.data) + "\n");
  return true;
}

/** The set last sent, with some of its sketches changed. All the changes or none. */
export function changeSent(
  workDir: string,
  reference: string,
  changes: SketchChange[],
): { ok: true; sketches: unknown } | { ok: false; errors: { path: string; message: string }[] } {
  const file = sentFile(workDir, reference);
  const s = Sent.safeParse(existsSync(file) ? readJson(file, "Send every sketch again.") : null);
  if (!s.success)
    return {
      ok: false,
      errors: [
        { path: "changes", message: "There are no sketches to change yet: send them all first." },
      ],
    };
  const ways = sentWays(s.data);
  const errors: { path: string; message: string }[] = [];
  changes.forEach((c, i) => {
    const path = `changes.${String(i)}`;
    const w = ways.find((x) => x.id === c.id);
    if (!w) {
      errors.push({
        path: `${path}.id`,
        message: `There is no sketch "${c.id}": ${ways.map((x) => x.id).join(", ")}.`,
      });
      return;
    }
    if (c.edits) {
      const r = applyEdits(w.code, c.edits);
      if (r.ok) w.code = r.source;
      else errors.push(...r.errors.map((e) => ({ ...e, path: `${path}.${e.path}` })));
    }
    if (c.code !== undefined) w.code = c.code;
    if (c.title !== undefined) w.title = c.title;
    if (c.moves !== undefined) w.moves = c.moves;
  });
  return errors.length ? { ok: false, errors } : { ok: true, sketches: s.data };
}

/**
 * Checks the sketches against the story the person kept, and compiles each with the page's
 * brand. Every error has the path of the way it is in.
 */
export async function checkSketches(
  workDir: string,
  reference: string,
  dir: string,
  input: unknown,
  story: SketchBeat[],
  edit = false,
): Promise<SketchesCheck> {
  const parsed = Sketches.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  const s = parsed.data;
  const errors: { path: string; message: string }[] = [];
  if (s.endings.length < 2 && !(edit && s.endings.length === 0))
    errors.push({ path: "endings", message: "Two or three endings, for the person to pick one." });
  const order = story.map((b) => b.id);
  if (s.beats.map((b) => b.beat).join() !== order.join())
    errors.push({
      path: "beats",
      message: `The sketches follow the person's story, every beat in its order: ${order.join(", ")}.`,
    });
  if (story.length <= 6)
    s.beats.forEach((b, i) => {
      if (b.ways.length < 2)
        errors.push({
          path: `beats.${String(i)}.ways`,
          message: `Two or three ways for "${b.beat}", for the person to pick one.`,
        });
    });
  const all = [
    ...s.beats.flatMap((b, i) =>
      b.ways.map((w, j) => ({ w, beat: b.beat, path: `beats.${String(i)}.ways.${String(j)}` })),
    ),
    ...s.endings.map((w, j) => ({ w, beat: ENDING, path: `endings.${String(j)}` })),
  ];
  all.forEach(({ w, path }, k) => {
    if (all.slice(0, k).some((x) => x.w.id === w.id))
      errors.push({ path: `${path}.id`, message: `"${w.id}" names two sketches: one name each.` });
  });
  for (const row of [...s.beats.map((b) => b.ways), s.endings]) {
    row.forEach((w, j) => {
      const twin = row.slice(0, j).find((x) => x.title.toLowerCase() === w.title.toLowerCase());
      if (twin)
        errors.push({
          path: all.find((x) => x.w === w)?.path ?? "",
          message: `"${w.id}" has the title of "${twin.id}": the ways of a row each do something else, and say so.`,
        });
    });
  }
  if (errors.length) return { ok: false, errors };

  const at = sketchesDir(workDir, reference);
  rmSync(join(at, "src"), { recursive: true, force: true });
  mkdirSync(join(at, "src"), { recursive: true });
  const ways: CompiledWay[] = [];
  for (const { w, beat, path } of all) {
    const entry = join(at, "src", `${w.id}.tsx`);
    writeWhole(entry, w.code);
    const r = await compileFilm(entry, dir, reference);
    if (!r.ok) {
      errors.push(
        ...r.errors.map((e) => ({
          path: `${path}.code`,
          message: `${e.at.replace("film.tsx", `${w.id}.tsx`)}: ${e.message}`,
        })),
      );
      continue;
    }
    const module = join(at, "src", `${w.id}.js`);
    writeWhole(module, r.code);
    ways.push({ ...w, beat, module });
  }
  return errors.length ? { ok: false, errors } : { ok: true, sketches: s, ways };
}

// ── What a frame shows of the page ─────────────────────────────────────────────

const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9$%. ]+/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^\.+|\.+$/g, ""))
    .filter(Boolean);

/** A component's own words, from the extraction. */
function componentWords(dir: string, name: string): string[] {
  const dna = readJson(join(dir, "dna.json"), DNA_AGAIN) as {
    components?: { id: string; kind: string; text?: string }[];
  };
  const c = (dna.components ?? []).find((x) => `${x.kind}-${x.id}` === name);
  return [...new Set(wordsOf(c?.text ?? "").filter((w) => w.length >= 4))];
}

/** Whether frames that saw `seen` show the material: its file, or enough of its words. */
export function shows(
  dir: string,
  m: Material,
  seen: { words: string; media: string[] }[],
): boolean {
  const media = seen.flatMap((s) => s.media);
  const said = new Set(seen.flatMap((s) => wordsOf(s.words)));
  if (m.kind === "image" || m.kind === "video")
    return media.some((f) => f === m.src || f.endsWith(`/${m.src}`));
  if (m.kind === "words") {
    const quote = wordsOf(m.quote);
    return quote.filter((w) => said.has(w)).length >= Math.ceil(quote.length * 0.7);
  }
  // Its picture, or itself redrawn in code under <Drawn from="name">.
  const file = `components/${m.name}`;
  if (media.some((f) => f === file || f.startsWith(`${file}.`))) return true;
  // Redrawn in code, a component is known by its words.
  const own = componentWords(dir, m.name);
  return own.length > 0 && own.filter((w) => said.has(w)).length >= Math.min(3, own.length);
}

/** How a material is named to the agent. */
export const materialName = (m: Material) =>
  m.kind === "component" ? m.name : m.kind === "words" ? `"${m.quote}"` : m.src;

// ── Saved, and chosen ──────────────────────────────────────────────────────────

export type SketchesChosen = Choice & { at: string; by: "page" | "chat"; seal?: string };
export type SavedSketches = {
  reference: string;
  at: string;
  story: SketchBeat[];
  storyId: string;
  ways: (Omit<CompiledWay, "code" | "module"> & { source: string })[];
  chosen?: SketchesChosen;
};

const statement = (reference: string, at: string, c: Choice) =>
  `sketches:${reference}:${at}:${JSON.stringify([c.ways, c.changes ?? ""])}`;

export function saveSketches(
  workDir: string,
  reference: string,
  story: Storyboard,
  beats: SketchBeat[],
  ways: CompiledWay[],
): SavedSketches {
  const saved: SavedSketches = {
    reference,
    at: new Date().toISOString(),
    story: beats,
    storyId: story.id,
    ways: ways.map((w) => ({
      id: w.id,
      title: w.title,
      moves: w.moves,
      beat: w.beat,
      source: `src/${w.id}.tsx`,
    })),
  };
  writeWhole(record(workDir, reference), JSON.stringify(saved, null, 2) + "\n");
  return saved;
}

export function loadSketches(workDir: string, reference: string): SavedSketches | null {
  const file = record(workDir, reference);
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as SavedSketches;
  } catch {
    return null;
  }
}

/** What was sketched for a story that is no longer theirs, or a page read again, goes. */
export function dropSketches(workDir: string, reference: string) {
  rmSync(record(workDir, reference), { force: true });
  rmSync(sentFile(workDir, reference), { force: true });
}

/** The person's picks, said to them: one line per beat, and the ending. */
export const sketchesForPerson = (c: NonNullable<ReturnType<typeof chosenSketches>>) =>
  c.picked.map((w) => ({ label: w.beat === ENDING ? "Ending" : w.beat, text: w.title }));

/** The sketches as chosen, with where each choice came from by its seal. */
export function chosenSketches(workDir: string, reference: string) {
  const saved = loadSketches(workDir, reference);
  if (!saved?.chosen) return null;
  const c = saved.chosen;
  const by = c.by === "page" && sealed(statement(reference, saved.at, c), c.seal) ? "page" : "chat";
  const picked = c.ways
    .map((w) => saved.ways.find((x) => x.id === w))
    .filter((w) => w !== undefined);
  return {
    saved,
    by,
    picked,
    ...(c.changes ? { changes: c.changes } : {}),
  };
}

/** Records the person's pick: one way for every beat, and one ending. */
export function saveSketchesChoice(
  workDir: string,
  reference: string,
  input: unknown,
  by: "page" | "chat" = "chat",
): { ok: true; saved: SavedSketches } | { ok: false; errors: { path: string; message: string }[] } {
  const saved = loadSketches(workDir, reference);
  if (!saved)
    return {
      ok: false,
      errors: [{ path: "reference", message: `Nothing was sketched for "${reference}" yet.` }],
    };
  const parsed = SketchChoice.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  const ends = hasEnding(saved);
  const rows = [...saved.story.map((b) => b.id), ...(ends ? [ENDING] : [])];
  const rowOf = (w: string) => saved.ways.find((x) => x.id === w)?.beat;
  const errors: { path: string; message: string }[] = [];
  parsed.data.ways.forEach((w, i) => {
    const row = rowOf(w);
    if (!row)
      errors.push({
        path: `ways.${String(i)}`,
        message: `No sketch "${w}" was proposed: ${rows
          .map(
            (r) =>
              `${r} (${saved.ways
                .filter((x) => x.beat === r)
                .map((x) => x.id)
                .join(", ")})`,
          )
          .join("; ")}.`,
      });
    else if (parsed.data.ways.slice(0, i).some((x) => rowOf(x) === row))
      errors.push({
        path: `ways.${String(i)}`,
        message: `Two sketches were picked for "${row}": one each.`,
      });
  });
  const missing = rows.filter((r) => !parsed.data.ways.some((w) => rowOf(w) === r));
  if (errors.length === 0 && missing.length)
    errors.push({
      path: "ways",
      message: `Nothing was picked for ${missing.map((r) => `"${r}"`).join(", ")}: one sketch for every beat${ends ? ", and an ending" : ""}.`,
    });
  if (errors.length) return { ok: false, errors };
  const ordered = rows.flatMap((r) => parsed.data.ways.filter((w) => rowOf(w) === r));
  const choice: Choice = {
    ways: ordered,
    ...(parsed.data.changes ? { changes: parsed.data.changes } : {}),
  };
  const chosen: SketchesChosen = {
    ...choice,
    at: new Date().toISOString(),
    by,
    ...(by === "page" ? { seal: seal(statement(reference, saved.at, choice)) } : {}),
  };
  const next = { ...saved, chosen };
  writeWhole(record(workDir, reference), JSON.stringify(next, null, 2) + "\n");
  return { ok: true, saved: next };
}
