// What the person asks to change on a draft, said by pointing: each note is a moment of the film,
// maybe a place in the frame, and their words. They send the notes from the draft's page, sealed,
// for that draft only. Sending them never approves the film. The agent answers each one before
// the next draft is rendered, and the person reads its answers next to that draft.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { Apps, saveApps } from "./publish.ts";
import { seal, sealed } from "./seal.ts";
import { writeWhole } from "./files.ts";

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
        /** The stretch of the film it is about, a whole scene or some frames: `to` isn't in it. */
        span: z
          .strictObject({ from: z.number().int().min(0), to: z.number().int().min(1) })
          .refine((s) => s.to > s.from, "A stretch ends after it starts.")
          .optional(),
        /** The things on that frame they picked: each by its place in the draft's layers. */
        picks: z
          .array(
            z.strictObject({
              layer: z.number().int().min(0),
              /** How far they dragged it from where it was, in frame pixels: right and down. */
              move: z
                .strictObject({
                  dx: z.number().int().min(-10_000).max(10_000),
                  dy: z.number().int().min(-10_000).max(10_000),
                })
                .optional(),
              /** Its new width and height, as parts of what they were. */
              resize: z
                .strictObject({
                  x: z.number().min(0.01).max(100),
                  y: z.number().min(0.01).max(100),
                })
                .optional(),
              /** How far they turned it from how it was, in degrees to the right. */
              rotate: z.number().min(-180).max(180).optional(),
            }),
          )
          .min(1)
          .max(60)
          .optional(),
        /** The scenes of its stretch are taken out of the film. */
        remove: z.literal(true).optional(),
        text: z.string().trim().min(1, "A note says what to change.").max(600),
      }),
    )
    .max(30),
  /** Where they will publish it, when they changed it on that page; none of the apps is one too. */
  apps: Apps.optional(),
});
export type Notes = Omit<z.infer<typeof Sent>, "apps">;
type Saved = Notes & {
  at: string;
  seal: string;
  /** The beat each note falls in, on the draft it was written on. */
  beats: ({ id: string; frames: number; from?: number } | null)[];
  /** The beats each note's stretch goes over, for those about one. */
  over?: Over[][];
  /** What each note is about, when they picked it: as it was measured on that draft. */
  picked?: Picked[][];
};

/** A beat under a stretch: how long it was, and whether the stretch has all of it. */
type Over = { id: string; frames: number; whole: boolean };

export type Picked = {
  kind: "words" | "media" | "component" | "drawing" | "cutout";
  name: string;
  /** In frame pixels. */
  box: { x: number; y: number; w: number; h: number };
  /** How far it was turned, in degrees to the right, and its size as if it weren't. */
  turn?: number;
  size?: { w: number; h: number };
} & Change;
/** What they did to it: moved its middle, changed its size, turned it. */
type Change = {
  move?: { dx: number; dy: number };
  resize?: { x: number; y: number };
  rotate?: number;
};
type Layers = {
  names: [Picked["kind"], string][];
  at: ([number, number, number, number, number, ...number[]][] | number)[];
};

/** What the agent did with one note. */
export const Answer = z.strictObject({
  note: z.number().int().min(1).describe("The note's number."),
  done: z.boolean().describe("Whether the film changed as the note asks."),
  did: z
    .string()
    .trim()
    .min(1)
    .max(400)
    .describe(
      "What you changed, or why you didn't, in a sentence the person reads next to their note. In their language.",
    ),
  frame: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("A frame of the new film where the change can be seen."),
});
export type Answer = z.infer<typeof Answer>;
/** `to` is the seal of the notes they answer. */
type Answers = { to: string; answers: Answer[] };

type Drafted = {
  stamp?: string;
  frames?: number;
  beats?: { id: string; from: number; to: number }[];
  findings?: unknown[];
  unmeasured?: number;
};

const notesFile = (workDir: string, name: string) => join(workDir, name, "notes.json");
const answersFile = (workDir: string, name: string) => join(workDir, name, "answers.json");
const removedFile = (workDir: string, name: string) => join(workDir, name, "removed.json");
const statement = (name: string, at: string, n: Notes, picked?: Picked[][]) =>
  `notes:${name}:${at}:${JSON.stringify([n.stamp, n.notes.map((x) => [x.frame, x.point?.x ?? null, x.point?.y ?? null, x.text, ...(x.span ? [x.span.from, x.span.to] : []), ...(x.remove ? ["remove"] : [])]), ...(picked ? [picked] : [])])}`;

/** The film's draft as it was last rendered. */
function draftOf(workDir: string, name: string): Drafted | null {
  const file = join(workDir, name, "stills.json");
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Drafted) : null;
}

/**
 * The draft the person is to look at, for a page open on the one before: none while it has
 * something to fix, or notes they sent meanwhile are still to answer.
 */
export function shownDraft(workDir: string, name: string): string | null {
  const draft = draftOf(workDir, name);
  if (!draft?.stamp || draft.findings?.length || draft.unmeasured) return null;
  return unanswered(workDir, name).length ? null : draft.stamp;
}

/** One of the things on a frame of the draft, as it was measured when the draft was rendered. */
function layerOf(workDir: string, name: string, frame: number, layer: number): Picked | null {
  try {
    const all = JSON.parse(
      readFileSync(join(workDir, name, "sheet", "layers.json"), "utf8"),
    ) as Layers;
    const at = all.at[frame];
    const list = typeof at === "number" ? all.at[at] : at;
    const l = Array.isArray(list) ? list[layer] : undefined;
    const known = l && all.names[l[0]];
    if (!l || !known) return null;
    const [, x, y, w, h, , turn, sw, sh] = l;
    return {
      kind: known[0],
      name: known[1],
      box: { x, y, w, h },
      ...(turn ? { turn, ...(sw && sh ? { size: { w: sw, h: sh } } : {}) } : {}),
    };
  } catch {
    return null;
  }
}

/** The beats a stretch goes over. A beat reaches until the next one begins, its handoff included. */
function beatsUnder(
  beats: NonNullable<Drafted["beats"]>,
  span: { from: number; to: number } | undefined,
): Over[] {
  if (!span) return [];
  return beats.flatMap((b, i) => {
    const to = beats[i + 1]?.from ?? b.to;
    return b.from < span.to && to > span.from
      ? [{ id: b.id, frames: b.to - b.from, whole: span.from <= b.from && span.to >= to }]
      : [];
  });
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
  const { apps, ...sent } = parsed.data;
  // Only where it goes: about the film and not one of its drafts, and not "I wouldn't change it".
  if (apps && sent.notes.length === 0) {
    saveApps(workDir, name, apps, "page");
    return { ok: true };
  }
  const draft = draftOf(workDir, name);
  if (!draft)
    return {
      ok: false,
      errors: [
        {
          path: "stamp",
          message:
            "Your agent is already changing the film. Send your notes on the new draft, when it opens.",
        },
      ],
    };
  if (!draft.stamp || draft.stamp !== parsed.data.stamp)
    return {
      ok: false,
      errors: [
        {
          path: "stamp",
          message: "There is a newer draft: press Show it, and send your notes there.",
        },
      ],
    };
  const end = draft.frames;
  const past = parsed.data.notes.findIndex(
    (n) => end !== undefined && (n.frame >= end || (n.span?.to ?? 0) > end),
  );
  if (past >= 0)
    return {
      ok: false,
      errors: [{ path: `notes.${String(past)}.frame`, message: "That is after the film ends." }],
    };
  const apart = parsed.data.notes.findIndex(
    ({ frame, span }) => span && (frame < span.from || frame >= span.to),
  );
  if (apart >= 0)
    return {
      ok: false,
      errors: [{ path: `notes.${String(apart)}.frame`, message: "That is outside its stretch." }],
    };
  const beats = draft.beats ?? [];
  const removals = parsed.data.notes.map((n) => (n.remove ? beatsUnder(beats, n.span) : null));
  const partly = removals.findIndex((r) => r && (r.length === 0 || r.some((b) => !b.whole)));
  if (partly >= 0)
    return {
      ok: false,
      errors: [
        { path: `notes.${String(partly)}.remove`, message: "Only whole scenes can be removed." },
      ],
    };
  const removed = [...new Set(removals.flatMap((r) => (r ?? []).map((b) => b.id)))];
  if (removed.length > 0 && beats.every((b) => removed.includes(b.id)))
    return {
      ok: false,
      errors: [{ path: "notes", message: "The film needs a scene: keep at least one." }],
    };
  const at = new Date().toISOString();
  const found = parsed.data.notes.map((n) =>
    (n.picks ?? []).map(({ layer, move, resize, rotate }) => {
      const thing = layerOf(workDir, name, n.frame, layer);
      const change: Change = {
        ...(move ? { move } : {}),
        ...(resize ? { resize } : {}),
        ...(rotate ? { rotate } : {}),
      };
      return {
        changed: Object.keys(change).length > 0,
        thing: thing ? { ...thing, ...change } : null,
      };
    }),
  );
  const picked = found.map((n) => n.flatMap((p) => (p.thing ? [p.thing] : [])));
  const any = picked.some((p) => p.length) ? picked : undefined;
  // Without what it is about, a change says nothing.
  const lost = found.findIndex((n) => n.some((p) => p.changed && !p.thing));
  if (lost >= 0)
    return {
      ok: false,
      errors: [
        {
          path: `notes.${String(lost)}.picks`,
          message: `Note ${String(lost + 1)} changes something that isn't in this draft: pick it again.`,
        },
      ],
    };
  const saved: Saved = {
    ...sent,
    at,
    seal: seal(statement(name, at, sent, any)),
    beats: parsed.data.notes.map((n) => {
      const b = draft.beats?.find((x) => n.frame >= x.from && n.frame < x.to);
      return b ? { id: b.id, frames: b.to - b.from, from: b.from } : null;
    }),
    ...(parsed.data.notes.some((n) => n.span)
      ? { over: parsed.data.notes.map(({ span }) => beatsUnder(draft.beats ?? [], span)) }
      : {}),
    ...(any ? { picked: any } : {}),
  };
  writeWhole(notesFile(workDir, name), JSON.stringify(saved, null, 2) + "\n");
  keepRemoved(workDir, name, parsed.data.stamp, removed);
  if (apps) saveApps(workDir, name, apps, "page");
  return { ok: true };
}

type Removed = { drafts: { stamp: string; beats: string[] }[]; seal: string };
const removedStatement = (name: string, drafts: Removed["drafts"]) =>
  `removed:${name}:${JSON.stringify(drafts.map((d) => [d.stamp, d.beats]))}`;

function removedDrafts(workDir: string, name: string): Removed["drafts"] {
  const file = removedFile(workDir, name);
  if (!existsSync(file)) return [];
  try {
    const { drafts, seal: mark } = JSON.parse(readFileSync(file, "utf8")) as Removed;
    return sealed(removedStatement(name, drafts), mark) ? drafts : [];
  } catch {
    return [];
  }
}

/** Kept apart from the notes, which the next ones replace: what was sent last on a draft counts. */
function keepRemoved(workDir: string, name: string, stamp: string, beats: string[]) {
  const before = removedDrafts(workDir, name);
  const drafts = [
    ...before.filter((d) => d.stamp !== stamp),
    ...(beats.length ? [{ stamp, beats }] : []),
  ];
  if (before.length === 0 && drafts.length === 0) return;
  const saved: Removed = { drafts, seal: seal(removedStatement(name, drafts)) };
  writeWhole(removedFile(workDir, name), JSON.stringify(saved, null, 2) + "\n");
}

/** The beats the person took out of this film on any of its drafts: it is whole without them. */
export const removedBeats = (workDir: string, name: string) =>
  new Set(removedDrafts(workDir, name).flatMap((d) => d.beats));

/** The beats of their last notes the agent says it took out. */
export function saidRemoved(workDir: string, name: string): Set<string> {
  const sent = lastSent(workDir, name);
  if (!sent) return new Set();
  return new Set(
    answersTo(workDir, name, sent).flatMap((a) =>
      a.done && sent.notes[a.note - 1]?.remove
        ? (sent.over?.[a.note - 1] ?? []).map((b) => b.id)
        : [],
    ),
  );
}

/** What the person last sent, on whichever draft: null with none, or if the seal isn't good. */
function lastSent(workDir: string, name: string): Saved | null {
  const file = notesFile(workDir, name);
  if (!existsSync(file)) return null;
  try {
    const {
      at,
      seal: mark,
      beats,
      over,
      picked,
      ...rest
    } = JSON.parse(readFileSync(file, "utf8")) as Saved;
    const parsed = Sent.safeParse(rest);
    if (!parsed.success || !sealed(statement(name, at, parsed.data, picked), mark)) return null;
    return {
      ...parsed.data,
      at,
      seal: mark,
      beats,
      ...(over ? { over } : {}),
      ...(picked ? { picked } : {}),
    };
  } catch {
    return null;
  }
}

/** The agent's answers to `sent`; none if they are to notes sent before. */
function answersTo(workDir: string, name: string, sent: Saved): Answer[] {
  const file = answersFile(workDir, name);
  if (!existsSync(file)) return [];
  try {
    const saved = JSON.parse(readFileSync(file, "utf8")) as Answers;
    return saved.to === sent.seal ? saved.answers : [];
  } catch {
    return [];
  }
}

const told = (sent: Saved) =>
  sent.notes.map((n, i) => {
    const beat = sent.beats[i];
    const picked = sent.picked?.[i];
    return {
      note: i + 1,
      frame: n.frame,
      ...(beat ? { beat: beat.id } : {}),
      ...(n.span
        ? {
            span: {
              ...n.span,
              beats: (sent.over?.[i] ?? []).map(({ id, whole }) => ({ id, whole })),
            },
          }
        : {}),
      point: n.point,
      ...(picked?.length ? { picked } : {}),
      ...(n.remove ? { remove: true } : {}),
      text: n.text,
    };
  });

/**
 * The person's notes the agent has to look at: those on the current draft, and those it hasn't
 * answered yet, though a newer draft was rendered since. Null when there are none.
 */
export function notesOn(workDir: string, name: string) {
  const sent = lastSent(workDir, name);
  if (!sent) return null;
  const current = draftOf(workDir, name)?.stamp === sent.stamp;
  if (!current && unanswered(workDir, name).length === 0) return null;
  return { at: sent.at, current, notes: told(sent) };
}

/** The notes the agent hasn't said what it did with. */
export function unanswered(workDir: string, name: string) {
  const sent = lastSent(workDir, name);
  if (!sent) return [];
  const answered = new Set(answersTo(workDir, name, sent).map((a) => a.note));
  return told(sent).filter((n) => !answered.has(n.note));
}

/** Keeps what the agent did with the person's last notes; a later answer to a note replaces it. */
export function saveAnswers(
  workDir: string,
  name: string,
  answers: Answer[],
): { ok: true } | { ok: false; error: string } {
  const sent = lastSent(workDir, name);
  const none = answers.find((a) => !sent?.notes[a.note - 1]);
  if (none || !sent)
    return {
      ok: false,
      error: `There is no note ${String(none?.note ?? "")} to answer: the person sent ${String(sent?.notes.length ?? 0)}.`,
    };
  const all = new Map(answersTo(workDir, name, sent).map((a) => [a.note, a]));
  for (const a of answers) all.set(a.note, a);
  const saved: Answers = {
    to: sent.seal,
    answers: [...all.values()].sort((a, b) => a.note - b.note),
  };
  writeWhole(answersFile(workDir, name), JSON.stringify(saved, null, 2) + "\n");
  return { ok: true };
}

/** The person's last notes, each with what the agent did: what the next draft's page shows. */
export function answeredNotes(workDir: string, name: string) {
  const sent = lastSent(workDir, name);
  if (!sent) return [];
  const notes = told(sent);
  return answersTo(workDir, name, sent).flatMap((a) => {
    const n = notes[a.note - 1];
    const beat = sent.beats[a.note - 1];
    if (!n) return [];
    const from = beat?.from;
    const over = (sent.over?.[a.note - 1] ?? []).map(({ id, frames }) => ({ id, frames }));
    const things = (n.picked ?? []).flatMap(({ move, resize, rotate, ...thing }) =>
      move || resize || rotate
        ? [
            {
              picked: thing,
              change: {
                ...(move ? { move } : {}),
                ...(resize ? { resize } : {}),
                ...(rotate ? { rotate } : {}),
              },
            },
          ]
        : [],
    );
    return [
      {
        ...a,
        text: n.text,
        ...(beat ? { beat: { id: beat.id, frames: beat.frames } } : {}),
        ...(n.span ? { span: n.span, over } : {}),
        ...(things.length
          ? { moved: { frame: n.frame, ...(from === undefined ? {} : { from }), things } }
          : {}),
      },
    ];
  });
}

/** How long each beat the person noted was on their draft and is now, in frames: measured. */
export function noteBeats(
  workDir: string,
  name: string,
  beats: { id: string; from: number; to: number }[],
): string[] {
  const noted = new Map(
    answeredNotes(workDir, name).flatMap((n) =>
      (n.over ?? (n.beat ? [n.beat] : [])).map((b) => [b.id, b.frames] as const),
    ),
  );
  return [...noted].map(([id, was]) => {
    const b = beats.find((x) => x.id === id);
    if (!b) return `${id}: ${String(was)} frames, now gone`;
    const now = b.to - b.from;
    return `${id}: ${String(was)} frames, now ${now === was ? "the same" : `${String(now)} (${now > was ? "+" : ""}${String(now - was)})`}`;
  });
}
