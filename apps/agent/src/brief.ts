import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { normText } from "@repo/schema";
import { z } from "zod";
import { writeWhole } from "./files.ts";

/**
 * The brief: what the agent read in the page before writing its film. What the page tells its
 * visitor, to whom, in what tone, with the page's own words as evidence, and what the film has
 * to make the viewer notice. It is written once per extraction, checked against the page, kept
 * next to it, and handed back with every later answer, so the film is written and looked at
 * against it. A person reads it too: it is how they see what the agent understood.
 */

/** How a tone moves. Where to start, not rules: nothing here is checked. */
export const TONES = {
  calm: {
    when: "The page reassures: few words, room around them, nothing in a hurry.",
    moves:
      "Long entrances (24 to 36 frames) and slow camera pushes that stay under 1.15. One thing moves at a time, and scenes hold after they land.",
    handoffs: "cover, morph, scroll, iris",
    avoid: "Whips, blinds, words entering faster than 6 frames apart, a sound on every landing.",
  },
  precise: {
    when: "The page sells control and exactness: tools for people who care how it is built.",
    moves:
      "Short, sharp entrances (10 to 16 frames) that land exactly and stay put, on the beat. The camera goes close (1.6 or more) to the detail that proves it, then back.",
    handoffs: "zoom, morph, push",
    avoid: "Bounce, drift, blur that lingers, anything that wobbles after landing.",
  },
  playful: {
    when: "The page jokes, shows off or plays: bright color, round shapes, a wink in its words.",
    moves:
      "Staggered entrances with a small pop (scale 0.9 to 1), words swapping in place, rows added and moved by a pointer. Something small is always moving.",
    handoffs: "deck, whip, iris, grow",
    avoid: "Long holds, slow fades, a camera that only pushes in.",
  },
  bold: {
    when: "The page makes one loud claim in large type and expects to be believed.",
    moves:
      "Type that fills the frame (160px or more) and lands hard, short scenes (1.5 to 2.5 s), grounds that flip between its darkest and lightest color.",
    handoffs: "blinds, cover, whip",
    avoid: "Small type, soft fades into soft fades, more than one claim in a scene.",
  },
  technical: {
    when: "The page speaks to builders: code, commands, logs, numbers with units.",
    moves:
      "Lines written out letter by letter, fields typed into, figures rolling to their value, quick cuts. Real code and real data on screen, in its monospace face where it has one.",
    handoffs: "push, whip, zoom",
    avoid: "Vague words over an empty ground, a product shown without it working.",
  },
  warm: {
    when: "The page is about people: faces, names, their words, a friendly voice.",
    moves:
      "Photos and quotes with their faces, entrances that fade and rise a little, a camera that drifts. Scenes long enough to read a sentence twice.",
    handoffs: "cover, iris, morph",
    avoid: "Hard cuts on every beat, figures without the people behind them.",
  },
  premium: {
    when: "The page shows little and charges for it: lots of ground, few elements, one detail at a time.",
    moves:
      "One element per scene with ground around it, a slow camera, long holds, the accent only once. The product large and whole, lit by its own shadow.",
    handoffs: "morph, grow, cover",
    avoid: "Walls of things, fast swaps, more than two things moving at once.",
  },
  fast: {
    when: "The page sells speed or momentum: instant, now, in seconds, shipped today.",
    moves:
      "Scenes of 2.5 s or less, words entering 3 or 4 frames apart, counts that race, handoffs on the beat. The product acts as soon as it appears.",
    handoffs: "whip, push, zoom",
    avoid: "A product scene that waits before anything happens, long fades.",
  },
  serious: {
    when: "The page asks for trust: money, health, security, companies that can't afford a mistake.",
    moves:
      "Proof first: figures counting, its customers' logos, a quote with its face. A steady camera and an even rhythm; nothing shows off.",
    handoffs: "scroll, cover, push",
    avoid: "Pops, wobble, jokes in the motion, a claim the page doesn't back.",
  },
} as const;

export type Tone = keyof typeof TONES;
const TONE_NAMES = Object.keys(TONES) as [Tone, ...Tone[]];

/** The tones in one line each, for the agent choosing among them. */
export const TONE_LIST = TONE_NAMES.map((t) => `${t}: ${TONES[t].when}`).join("\n");

export const Brief = z
  .object({
    message: z
      .string()
      .min(12)
      .max(200)
      .describe(
        "What the page tells its visitor, in one sentence of yours. Not its headline copied.",
      ),
    audience: z.string().min(3).max(140).describe("Who it speaks to, as the page shows it."),
    promise: z
      .string()
      .min(8)
      .max(200)
      .describe("What changes for them: the result the page promises, in one sentence."),
    tone: z
      .array(z.enum(TONE_NAMES))
      .min(1)
      .max(3)
      .describe(`How it speaks, the strongest first. One to three of:\n${TONE_LIST}`),
    evidence: z
      .array(
        z.object({
          quote: z
            .string()
            .min(2)
            .max(200)
            .describe(
              "The page's own words, as it writes them. With no page: what the person said, or what is seen in what they gave.",
            ),
          shows: z
            .string()
            .min(4)
            .max(160)
            .describe("What they tell about the brand, or about the video."),
        }),
      )
      .min(3)
      .max(6)
      .describe(
        "What on the page the reading stands on: its words, each with what it shows. From its headline, its headings, the words it repeats, its figures, its buttons.",
      ),
    attention: z
      .array(z.string().min(4).max(160))
      .min(2)
      .max(5)
      .describe(
        "What the film must make the viewer notice, the most important first: the moment, the figure, the feeling. Each one a thing that can be seen on screen.",
      ),
    avoid: z
      .array(z.string().min(4).max(160))
      .max(4)
      .default([])
      .describe("What would not be this brand: a move, a pace, a kind of scene."),
  })
  .strict();

export type Brief = z.infer<typeof Brief>;

const briefFile = (dir: string) => join(dir, "brief.json");

export type BriefCheck =
  { ok: true; brief: Brief } | { ok: false; errors: { path: string; message: string }[] };

/** Checks a brief's shape, and that each piece of evidence is words the page has, when there is one. */
export function checkBrief(input: unknown, pageText: string | null): BriefCheck {
  const r = Brief.safeParse(input);
  if (!r.success) {
    return {
      ok: false,
      errors: r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  }
  const page = pageText === null ? null : normText(pageText);
  const errors = r.data.evidence.flatMap((e, i) =>
    page === null || page.includes(normText(e.quote))
      ? []
      : [
          {
            path: `evidence.${String(i)}.quote`,
            message: `The page doesn't say "${e.quote}". Evidence is the page's own words, as it writes them.`,
          },
        ],
  );
  return errors.length ? { ok: false, errors } : { ok: true, brief: r.data };
}

export function dropBrief(dir: string) {
  rmSync(briefFile(dir), { force: true });
}

export function saveBrief(dir: string, brief: Brief) {
  writeWhole(briefFile(dir), JSON.stringify(brief, null, 2) + "\n");
}

/**
 * The brief written for an extraction, if it still stands: one whose evidence the page no
 * longer has (the page was read again and changed) is dropped, to be written again.
 */
export function loadBrief(dir: string, pageText: string | null): Brief | null {
  const file = briefFile(dir);
  if (!existsSync(file)) return null;
  try {
    const r = checkBrief(JSON.parse(readFileSync(file, "utf8")), pageText);
    if (r.ok) return r.brief;
  } catch {
    // Not a brief: dropped below.
  }
  rmSync(file, { force: true });
  return null;
}

/** How the brief's tones move: what the agent starts the film's motion from. */
export const motionFor = (brief: Brief) =>
  brief.tone.map((t) => ({
    tone: t,
    moves: TONES[t].moves,
    handoffs: TONES[t].handoffs,
    avoid: TONES[t].avoid,
  }));

/** The brief as later answers carry it: what the film is held against, in a few lines. */
export const briefInShort = (brief: Brief) => ({
  message: brief.message,
  tone: brief.tone,
  attention: brief.attention,
  ...(brief.avoid.length ? { avoid: brief.avoid } : {}),
});

/** The brief as a person reads it: a few plain lines, each with what it is. */
export function briefForPerson(brief: Brief): { label: string; text: string }[] {
  return [
    { label: "It says", text: brief.message },
    { label: "To", text: brief.audience },
    { label: "It promises", text: brief.promise },
    { label: "Its tone", text: brief.tone.join(", ") },
    { label: "The film must show", text: brief.attention.join("; ") },
    ...(brief.avoid.length ? [{ label: "Not this brand", text: brief.avoid.join("; ") }] : []),
  ];
}

export const briefInWords = (brief: Brief) =>
  briefForPerson(brief).map((l) => `${l.label}: ${l.text}`);
