// The basics: before the film is thought of, what the person needs from it. Where it will be
// published, how long it is, how it is heard, for whom. They answer on a page, one question at a
// time, starting from what the agent understood of their request; every step after goes by it.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PUBLISH_APP_IDS } from "@repo/tokens";
import { z } from "zod";
import { TONES, type Tone } from "./brief.ts";
import { writeWhole } from "./files.ts";
import { seal, sealed } from "./seal.ts";
import { SHAPES, type Shape } from "./shapes.ts";

/** Where a film may go, and the shape its screen has there. The first three put things over it. */
export const PLACES = {
  instagram: { name: "Instagram Reels", shape: "9:16" },
  tiktok: { name: "TikTok", shape: "9:16" },
  youtube: { name: "YouTube Shorts", shape: "9:16" },
  video: { name: "YouTube", shape: "16:9" },
  site: { name: "a website", shape: "16:9" },
  feed: { name: "the LinkedIn or Instagram feed", shape: "1:1" },
} as const satisfies Record<string, { name: string; shape: Shape }>;
export type Place = keyof typeof PLACES;
const PLACE_IDS = Object.keys(PLACES) as [Place, ...Place[]];

/** What can be done to a video that is edited. */
export const EDITS = {
  captions: "captions",
  behind: "words behind the people and things in it",
  graphics: "graphics and data",
  silences: "its silences cut out",
} as const;
type EditKind = keyof typeof EDITS;
const EDIT_IDS = Object.keys(EDITS) as [EditKind, ...EditKind[]];

/** The most beats a story can have: past them, there is more to draw than anyone would pick from. */
export const MOST_BEATS = 16;
/** Seconds of film: the shortest that says something, and the longest that can be made at once. */
const SHORTEST = 3;
const LONGEST = 600;

const SHAPE_IDS = Object.keys(SHAPES) as [Shape, ...Shape[]];
const text = (max: number) => z.string().trim().max(max);
const seconds = z.number().int().min(SHORTEST).max(LONGEST);

export const Basics = z.strictObject({
  statement: text(300)
    .min(8)
    .describe(
      "What will be made, in one or two sentences, in the person's language: they read it first and correct it.",
    ),
  places: z
    .array(z.enum(PLACE_IDS))
    .max(PLACE_IDS.length)
    .describe(
      "Where they will publish it: instagram (Reels), tiktok, youtube (Shorts), video (YouTube, wide), site (a website), feed (LinkedIn or Instagram feed). Empty if they haven't said.",
    ),
  other: z
    .strictObject({
      name: text(60).min(1),
      shape: z.enum(SHAPE_IDS),
    })
    .optional()
    .describe("Another place they named, and the shape of its screen."),
  fit: z
    .enum(["whole", "crop"])
    .optional()
    .describe(
      "For an edit going to a screen of another shape: whole on a ground, or cropped to fill it.",
    ),
  edits: z.array(z.enum(EDIT_IDS)).optional().describe("For an edit: what is done to their video."),
  length: z
    .union([z.enum(["auto", "own"]), seconds, z.array(seconds).length(2)])
    .describe(
      'In seconds: 45, or a range, [20, 30]. "own" is the length of the video being edited, "auto" what the story needs.',
    ),
  sound: z
    .enum(["muted", "voice", "own"])
    .describe(
      "muted: it is understood with no sound. voice: someone narrates it. own: the sound of the video being edited.",
    ),
  voice: z
    .enum(["any", "woman", "man", "mine"])
    .optional()
    .describe("Whose voice narrates. mine: the person records it."),
  music: z.boolean().describe("Whether the person has a track of their own for it."),
  language: text(40)
    .min(2)
    .describe("The language of everything read and heard, in English: Spanish."),
  audience: text(140).optional().describe("Who it is for."),
  tone: z
    .array(z.enum(Object.keys(TONES) as [Tone, ...Tone[]]))
    .max(2)
    .describe("How it feels, the one that leads first."),
  must: text(300).optional().describe("What can't be left out."),
  ask: text(120).optional().describe("What the viewer should do at the end."),
  avoid: text(300).optional().describe("What they don't want to see."),
});
export type Basics = z.infer<typeof Basics>;

/** What can already be answered from the request. */
const SAID = [
  "places",
  "fit",
  "edits",
  "length",
  "sound",
  "voice",
  "music",
  "language",
  "audience",
  "tone",
  "must",
  "ask",
  "avoid",
] as const;

/** What the agent understood of the request: a start for the person, never an answer. */
export const Understood = Basics.partial().extend({
  statement: Basics.shape.statement,
  language: Basics.shape.language,
  said: z
    .array(z.enum(SAID))
    .default([])
    .describe(
      "What the person themself already said in their request, by field: it isn't asked again, only shown at the end. Never what you guessed.",
    ),
  line: text(60)
    .optional()
    .describe(
      "A few words to picture the film with on the page: a line of the web page, or of what they said.",
    ),
});
export type Understood = z.infer<typeof Understood>;

/** From the chat: only what the person answered. The rest stays as it was understood. */
export const BasicsChoice = Basics.partial();

/** The film the questions are for. */
export type Facts = { edit: boolean; own: { w: number; h: number; seconds: number } | null };

export type BasicsBy = "page" | "chat";
type Chosen = { basics: Basics; at: string; by: BasicsBy; seal?: string };
export type SavedBasics = {
  reference: string;
  at: string;
  start: Basics;
  said: Understood["said"];
  line?: string;
  facts: Facts;
  chosen?: Chosen;
};

type Errors = { path: string; message: string }[];
const errorsOf = (e: z.ZodError): Errors =>
  e.issues.map((i) => ({ path: i.path.join("."), message: i.message }));

export const basicsDir = (workDir: string, reference: string) =>
  join(workDir, ".basics", reference);
const record = (workDir: string, reference: string) =>
  join(basicsDir(workDir, reference), "basics.json");

/** The shape a size is nearest to. */
export const nearest = (w: number, h: number): Shape =>
  w / h > 1.2 ? "16:9" : w / h < 0.85 ? "9:16" : "1:1";

/** Every shape it is needed in, the one made first in front. */
export function shapesFor(b: Basics, facts: Facts): Shape[] {
  const all: Shape[] = [
    ...b.places.map((p) => PLACES[p].shape),
    ...(b.other ? [b.other.shape] : []),
  ];
  if (!all.length) return [facts.own ? nearest(facts.own.w, facts.own.h) : "16:9"];
  return (["9:16", "16:9", "1:1"] as const).filter((s) => all.includes(s));
}

/** The frame the film is made in: an edit keeps its video's own when the shape is the same. */
export function frameFor(b: Basics, facts: Facts): { width: number; height: number } {
  const [shape = "16:9"] = shapesFor(b, facts);
  if (facts.edit && facts.own && nearest(facts.own.w, facts.own.h) === shape)
    return { width: facts.own.w, height: facts.own.h };
  return { width: SHAPES[shape].width, height: SHAPES[shape].height };
}

/** Whether an edited video goes to a screen of another shape than its own. */
export const refits = (b: Basics, facts: Facts) =>
  facts.edit && facts.own !== null && nearest(facts.own.w, facts.own.h) !== shapesFor(b, facts)[0];

/** The seconds asked for, from and to; null when it is what the story needs. */
export function spanOf(b: Basics, facts: Facts): [number, number] | null {
  if (b.length === "auto") return null;
  if (b.length === "own") return facts.own ? [facts.own.seconds, facts.own.seconds] : null;
  if (typeof b.length === "number") return [b.length, b.length];
  const [from = SHORTEST, to = from] = b.length;
  return [from, to];
}

/** How many beats those seconds hold: enough to be told, each long enough to be seen. */
export function beatsFor(span: [number, number]): [number, number] {
  const from = Math.min(MOST_BEATS - 4, Math.max(1, Math.round(span[0] / 7)));
  return [from, Math.min(MOST_BEATS, Math.max(from + 1, Math.round(span[1] / 4.5)))];
}

/** Only what has to do with this film: an answer whose question went away goes with it. */
function fitting(b: Basics, facts: Facts): Basics {
  const { fit, edits, voice, ...rest } = b;
  const kept = Object.fromEntries(
    Object.entries(rest).filter(([, v]) => v !== "" && v !== undefined),
  ) as typeof rest;
  return {
    ...kept,
    ...(facts.edit ? { edits: edits ?? [] } : {}),
    ...(refits(b, facts) ? { fit: fit ?? "whole" } : {}),
    ...(b.sound === "voice" ? { voice: voice ?? "any" } : {}),
  };
}

function check(
  input: unknown,
  facts: Facts,
): { ok: true; basics: Basics } | { ok: false; errors: Errors } {
  const r = Basics.safeParse(input);
  if (!r.success) return { ok: false, errors: errorsOf(r.error) };
  const b = r.data;
  const errors: Errors = [];
  if (Array.isArray(b.length) && (b.length[1] ?? 0) <= (b.length[0] ?? 0))
    errors.push({
      path: "length",
      message: "A range goes from the shorter to the longer: [20, 30].",
    });
  if (!facts.edit && (b.length === "own" || b.sound === "own"))
    errors.push({
      path: b.length === "own" ? "length" : "sound",
      message: '"own" is for a video that is edited: this film is made anew.',
    });
  return errors.length ? { ok: false, errors } : { ok: true, basics: fitting(b, facts) };
}

/** Saves what was understood, for the person to answer. What they answered before is asked again. */
export function saveUnderstood(
  workDir: string,
  reference: string,
  input: unknown,
  facts: Facts,
): { ok: true; saved: SavedBasics } | { ok: false; errors: Errors } {
  const r = Understood.safeParse(input);
  if (!r.success) return { ok: false, errors: errorsOf(r.error) };
  const { said, line, ...guess } = r.data;
  const c = check(
    {
      places: [],
      length: facts.edit ? "own" : "auto",
      sound: facts.edit ? "own" : "muted",
      music: false,
      tone: [],
      ...guess,
    },
    facts,
  );
  if (!c.ok) return c;
  const saved: SavedBasics = {
    reference,
    at: new Date().toISOString(),
    start: c.basics,
    said: said.filter((f) => f in guess),
    ...(line ? { line } : {}),
    facts,
  };
  mkdirSync(basicsDir(workDir, reference), { recursive: true });
  writeWhole(record(workDir, reference), JSON.stringify(saved, null, 2) + "\n");
  return { ok: true, saved };
}

export function loadBasics(workDir: string, reference: string): SavedBasics | null {
  const file = record(workDir, reference);
  if (!existsSync(file)) return null;
  try {
    const v = JSON.parse(readFileSync(file, "utf8")) as SavedBasics;
    return Basics.safeParse(v.start).success ? v : null;
  } catch {
    return null;
  }
}

const statement = (reference: string, at: string, b: Basics) =>
  `basics:${reference}:${at}:${JSON.stringify(b)}`;

/** Records what the person answered: all of it from the page, or only what they said in the chat. */
export function saveBasicsChoice(
  workDir: string,
  reference: string,
  input: unknown,
  by: BasicsBy = "chat",
): { ok: true; basics: Basics; by: BasicsBy } | { ok: false; errors: Errors } {
  const saved = loadBasics(workDir, reference);
  if (!saved)
    return {
      ok: false,
      errors: [
        {
          path: "reference",
          message: `Nothing was asked for "${reference}" yet: ask_basics first.`,
        },
      ],
    };
  let whole = input;
  if (by === "chat") {
    const part = BasicsChoice.safeParse(input);
    if (!part.success) return { ok: false, errors: errorsOf(part.error) };
    whole = { ...(saved.chosen?.basics ?? saved.start), ...part.data };
  }
  const c = check(whole, saved.facts);
  if (!c.ok) return c;
  const chosen: Chosen = {
    basics: c.basics,
    at: new Date().toISOString(),
    by,
    ...(by === "page" ? { seal: seal(statement(reference, saved.at, c.basics)) } : {}),
  };
  writeWhole(record(workDir, reference), JSON.stringify({ ...saved, chosen }, null, 2) + "\n");
  return { ok: true, basics: c.basics, by };
}

/** What the person answered, with the film it is for; null while they haven't. */
export function chosenBasics(
  workDir: string,
  reference: string,
): { basics: Basics; by: BasicsBy; at: string; facts: Facts } | null {
  const saved = loadBasics(workDir, reference);
  const c = saved?.chosen;
  if (!saved || !c || !Basics.safeParse(c.basics).success) return null;
  const by: BasicsBy =
    c.by === "page" && sealed(statement(reference, saved.at, c.basics), c.seal) ? "page" : "chat";
  return { basics: c.basics, by, at: c.at, facts: saved.facts };
}

/** What the person wrote themself there: words the film may say. */
export function basicsWords(workDir: string, reference: string): string[] {
  const b = chosenBasics(workDir, reference)?.basics;
  return b ? [b.statement, b.must ?? "", b.ask ?? ""].filter(Boolean) : [];
}

/** The apps among the places that put things over the film. */
export const appsIn = (b: Basics) => PUBLISH_APP_IDS.filter((id) => b.places.includes(id));

/**
 * The first step that has to be done again when an answer changes; null when only the film itself
 * follows, or nothing changed.
 */
export function redoneBy(
  was: Basics,
  now: Basics,
  facts: Facts,
): "message" | "story" | "brief" | "sketches" | null {
  const differs = (...fields: (keyof Basics)[]) =>
    fields.some((f) => JSON.stringify(was[f] ?? null) !== JSON.stringify(now[f] ?? null));
  if (differs("statement", "audience", "must", "ask")) return "message";
  if (differs("length", "edits", "language") || (was.sound === "voice") !== (now.sound === "voice"))
    return "story";
  if (differs("tone", "avoid")) return "brief";
  const frame = (b: Basics) => JSON.stringify([frameFor(b, facts), b.fit ?? null]);
  return frame(was) !== frame(now) ? "sketches" : null;
}

// ── In words, for each step ────────────────────────────────────────────────────

const listed = (a: readonly string[]) =>
  a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1) ?? ""}`;
const placesIn = (b: Basics) =>
  listed([...b.places.map((p) => PLACES[p].name), ...(b.other ? [b.other.name] : [])]);
const spanInWords = ([from, to]: [number, number]) =>
  from === to ? `${String(from)} seconds` : `${String(from)} to ${String(to)} seconds`;

const VOICES = {
  any: "a voice that suits it",
  woman: "a woman's voice",
  man: "a man's voice",
  mine: "the person's own voice",
};

export type For = "message" | "brief" | "story" | "sketches" | "film";

/** What the person answered that counts in a step, said to the agent; empty when they weren't asked. */
export function askedOf(workDir: string, reference: string, step: For): string {
  const c = chosenBasics(workDir, reference);
  if (!c) return "";
  const { basics: b, facts } = c;
  const span = spanOf(b, facts);
  const { width, height } = frameFor(b, facts);
  const lines: Record<string, string | null> = {
    what: `What is made: ${b.statement}`,
    audience: b.audience ? `For: ${b.audience}` : null,
    language: `Everything read and heard in ${b.language}`,
    must: b.must ? `It can't leave out: ${b.must}` : null,
    ask: b.ask ? `At the end the viewer should: ${b.ask}` : null,
    avoid: b.avoid ? `They don't want to see: ${b.avoid}` : null,
    tone: b.tone.length ? `Tone, the first one leading: ${b.tone.join(", ")}` : null,
    edits: facts.edit
      ? `Done to their video: ${listed((b.edits ?? []).map((e) => EDITS[e])) || "nothing they marked"}, and nothing else`
      : null,
    length: !span
      ? null
      : b.length === "own"
        ? "It lasts what their video lasts"
        : `It lasts ${spanInWords(span)}${facts.edit ? `, and their video ${String(facts.own?.seconds ?? 0)}: say in the plan what is cut or added` : `: ${beatsFor(span).join(" to ")} beats`}`,
    frame: `The frame is ${String(width)} by ${String(height)}, in meta${b.fit === "whole" ? ". Their video goes whole, on a ground" : b.fit === "crop" ? ". Their video is cropped to fill it, with who or what matters kept in" : ""}`,
    covered: appsIn(b).length
      ? `It is published on ${placesIn(b)}: words and what matters stay inside useSafeArea()`
      : null,
    sound:
      b.sound === "voice"
        ? `It is narrated by ${VOICES[b.voice ?? "any"]}. ${b.voice === "mine" ? "Ask them for the recording now" : "You make the recording with your own tools (tell them now if you have none)"}, and give it to write_film_code as voice. What is said is short, and the film is timed to it`
        : b.sound === "own"
          ? "Their video keeps its own sound"
          : "It is understood with no sound: nothing depends on being heard",
    music: b.music
      ? "They have a track of their own: ask for its file if they haven't given it, and give it to write_film_code as music"
      : "No music",
  };
  const by: Record<For, string[]> = {
    message: ["what", "audience", "language", "must", "ask", "avoid"],
    brief: ["what", "audience", "tone", "must", "ask", "avoid", "edits"],
    story: ["length", "edits", "language", "must", "ask", "avoid", "sound", "frame"],
    sketches: ["frame", "covered", "language", "tone", "avoid", "sound"],
    film: ["frame", "length", "covered", "sound", "music", "language", "must"],
  };
  const said = by[step].map((k) => lines[k]).filter(Boolean);
  return ` What the person answered before starting, which this step goes by: ${said.map((t) => (/[.!?]$/.test(t ?? "") ? t : `${t ?? ""}.`)).join(" ")}`;
}

/** What is still to be made in another shape, once this one is approved. */
export const otherShapes = (b: Basics, facts: Facts): Shape[] => shapesFor(b, facts).slice(1);

/** The answers, said back to the person in the chat. */
export function basicsInWords(b: Basics, facts: Facts): string[] {
  const span = spanOf(b, facts);
  const shape = SHAPES[shapesFor(b, facts)[0] ?? "16:9"].called;
  return [
    b.statement,
    `Published on: ${placesIn(b) || "not said"} (${shape}).`,
    `Length: ${b.length === "own" ? "the video's own" : span ? spanInWords(span) : "what the story needs"}.`,
    `Sound: ${b.sound === "voice" ? "narrated" : b.sound === "own" ? "the video's own" : "understood without it"}, ${b.music ? "with their music" : "no music"}, in ${b.language}.`,
    ...(b.audience ? [`For: ${b.audience}.`] : []),
    ...(b.tone.length ? [`It feels: ${b.tone.join(", ")}.`] : []),
  ];
}
