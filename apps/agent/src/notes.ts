// What the person asks to change on a draft, said by pointing: each note is a moment of the film,
// maybe a place in the frame, and their words. They send the notes from the draft's page, sealed,
// for that draft only. Sending them never approves the film.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { seal, sealed } from "./seal.ts";

const Sent = z.strictObject({
  /** The draft the notes were written on. */
  stamp: z.string().regex(/^[0-9a-f]{16}$/),
  /** None when the person would change nothing. */
  notes: z
    .array(
      z.strictObject({
        frame: z.number().int().min(0),
        /** Where they pointed, as parts of the frame's width and height from its top left. */
        point: z
          .strictObject({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) })
          .nullable(),
        text: z.string().trim().min(1, "A note says what to change.").max(600),
      }),
    )
    .max(30),
});
export type Notes = z.infer<typeof Sent>;
type Saved = Notes & { at: string; seal: string };

type Drafted = {
  stamp?: string;
  frames?: number;
  beats?: { id: string; from: number; to: number }[];
};

const notesFile = (workDir: string, name: string) => join(workDir, name, "notes.json");
const statement = (name: string, at: string, n: Notes) =>
  `notes:${name}:${at}:${JSON.stringify([n.stamp, n.notes.map((x) => [x.frame, x.point?.x ?? null, x.point?.y ?? null, x.text])])}`;

/** The film's draft as it was last rendered. */
function draftOf(workDir: string, name: string): Drafted | null {
  const file = join(workDir, name, "stills.json");
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Drafted) : null;
}

/** Saves what the person sent from the draft's page. Notes on an older draft are refused. */
export function saveNotes(
  workDir: string,
  name: string,
  input: unknown,
): { ok: true } | { ok: false; errors: { path: string; message: string }[] } {
  const parsed = Sent.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  const draft = draftOf(workDir, name);
  if (!draft?.stamp || draft.stamp !== parsed.data.stamp)
    return {
      ok: false,
      errors: [{ path: "stamp", message: "There is a newer draft: reload the page to see it." }],
    };
  const end = draft.frames;
  const past = parsed.data.notes.findIndex((n) => end !== undefined && n.frame >= end);
  if (past >= 0)
    return {
      ok: false,
      errors: [{ path: `notes.${String(past)}.frame`, message: "That is after the film ends." }],
    };
  const at = new Date().toISOString();
  const saved: Saved = { ...parsed.data, at, seal: seal(statement(name, at, parsed.data)) };
  writeFileSync(notesFile(workDir, name), JSON.stringify(saved, null, 2) + "\n");
  return { ok: true };
}

/** The person's notes on the current draft: null until they send them, or if the seal isn't good. */
export function notesOn(workDir: string, name: string) {
  const file = notesFile(workDir, name);
  const draft = draftOf(workDir, name);
  if (!draft?.stamp || !existsSync(file)) return null;
  let saved: Saved;
  try {
    const { at, seal: mark, ...rest } = JSON.parse(readFileSync(file, "utf8")) as Saved;
    const parsed = Sent.safeParse(rest);
    if (!parsed.success || !sealed(statement(name, at, parsed.data), mark)) return null;
    saved = { ...parsed.data, at, seal: mark };
  } catch {
    return null;
  }
  if (saved.stamp !== draft.stamp) return null;
  return {
    at: saved.at,
    notes: saved.notes.map((n, i) => {
      const beat = draft.beats?.find((b) => n.frame >= b.from && n.frame < b.to)?.id;
      return {
        note: i + 1,
        frame: n.frame,
        ...(beat ? { beat } : {}),
        point: n.point,
        text: n.text,
      };
    }),
  };
}
