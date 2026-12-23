// How the film ends, picked by the person like every other step: two or three endings that come
// out of their story, each a sketch they watch. Not the button every film used to close on, and
// not the way the brand's last film ended.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pieceOf, type Film, type FilmNode } from "@repo/schema";
import { z } from "zod";
import { checkFilm, filmFacts, referenceDir } from "./film.ts";
import {
  actsOf,
  chosenOf,
  motionOf,
  nodesOf,
  proposalDir,
  same,
  type ChosenBy,
} from "./proposal.ts";
import { seal, sealed } from "./seal.ts";
import { repeats, type FilmMarks } from "./variety.ts";
import { writeWhole } from "./files.ts";

const sketch = z
  .record(z.string(), z.unknown())
  .describe(
    "The ending as one scene, six seconds at most (a film: see get_film_schema), made of the page's own material and the components the story put on screen. Its concept.idea says how it closes. Checked like a film.",
  );

const wayId = z
  .string()
  .regex(/^[a-z][a-z0-9-]{1,31}$/)
  .describe(
    'A short name for this way, unique on the page: lowercase letters, digits and dashes. "card-travels".',
  );

const Handoff = z.strictObject({
  from: z
    .string()
    .describe("The beat it hands off from, by id: it hands off to the beat after it."),
  ways: z
    .array(
      z.strictObject({
        id: wayId,
        title: z
          .string()
          .trim()
          .min(3)
          .max(48)
          .describe(
            "What the viewer sees carry the film on, in a few words: 'The card slides aside for the rule'. Not a transition's name.",
          ),
        sketch: z
          .record(z.string(), z.unknown())
          .describe(
            "Two scenes, six seconds at most together: the last moment of this beat as the person picked it, its transition, and the first moment of the next. Checked like a film.",
          ),
      }),
    )
    .min(1)
    .max(3)
    .describe(
      "Two or three ways from this beat into the next, each another transition. When something of the page is on screen in both beats, it carries the film across: a morph from its box in this beat to its box in the next, so it travels instead of being cut away; then one way that does is enough.",
    ),
});

export const Endings = z.strictObject({
  handoffs: z
    .array(Handoff)
    .max(5)
    .default([])
    .describe(
      "How each beat of the person's story hands off to the next, in the story's order: one for every beat but the last.",
    ),
  ways: z
    .array(
      z.strictObject({
        id: z
          .string()
          .regex(/^[a-z][a-z0-9-]{1,31}$/)
          .describe(
            'A short name for this ending: lowercase letters, digits and dashes. "logo-settles".',
          ),
        title: z
          .string()
          .trim()
          .min(3)
          .max(48)
          .describe(
            "What the viewer sees as the film closes, in a few words, for the person: 'The total lands and holds'.",
          ),
        sketch,
      }),
    )
    .min(2)
    .max(3)
    .describe(
      "Two or three endings that come out of the person's story: its figure landing, what it showed settling into the logo, its last line written with the domain, the product at rest after it worked. Each closes another way.",
    ),
});
export type Endings = z.infer<typeof Endings>;

export const EndingChoice = z.strictObject({
  ending: z.string().describe("The id of the ending the person picked."),
  handoffs: z
    .array(z.string())
    .max(5)
    .optional()
    .describe("The id of the way the person picked for each handoff, in the story's order."),
  changes: z
    .string()
    .trim()
    .max(600)
    .optional()
    .describe("What they asked to change, in their words. Left out when they asked for nothing."),
});
export type EndingChoice = z.infer<typeof EndingChoice>;

type EndingChosen = EndingChoice & { at: string; by?: ChosenBy; seal?: string };
export type SavedEndings = Endings & {
  reference: string;
  at: string;
  /** The motion proposal these endings close: a new one asks for an ending again. */
  proposalAt: string;
  chosen?: EndingChosen;
};

export type EndingChecked = { id: string; title: string; film: Film; motion: string[] };
export type HandoffChecked = EndingChecked & { from: string; to: string };
/** A beat as the person picked it to move: what of the page it puts on screen. */
export type FlowBeat = { beat: string; handsOn?: string; components: string[]; pieces: string[] };
export type EndingsCheck =
  | {
      ok: true;
      endings: Endings;
      ways: EndingChecked[];
      handoffs: HandoffChecked[];
      notes: string[];
    }
  | { ok: false; errors: { path: string; message: string }[] };

/**
 * Checks endings against the story the person kept: each a one-scene sketch of the page's own
 * material, no button standing or pressed, each closing differently, and none the way the
 * brand's last film closed.
 */
/** What a sketch's handoff does: its kind, and the piece it carries across, if one. */
export function handoffOf(film: { scenes?: unknown[] }, at = 0): string[] {
  const scenes = (film.scenes ?? []) as {
    children?: FilmNode[];
    transition?: Record<string, unknown>;
  }[];
  const t = scenes[at]?.transition;
  if (!t || typeof t.kind !== "string") return [];
  const top = (i: number, id: unknown) =>
    (scenes[i]?.children ?? []).find((n) => n.id === id && n.type === "box");
  const carried = t.kind === "morph" ? pieceOf(top(at, t.from)) : null;
  return carried && carried === pieceOf(top(at + 1, t.to))
    ? [t.kind, `carries ${carried}`]
    : [t.kind];
}

/** What of the page a sketch puts on screen that can carry on: its components and videos. */
export function piecesOfSketch(sketch: unknown): string[] {
  return [
    ...new Set(
      nodesOf(sketch).flatMap((n) =>
        n.type === "component" && n.component
          ? [`component:${n.component}`]
          : n.type === "video" && n.src
            ? [`video:${n.src}`]
            : [],
      ),
    ),
  ];
}

const keyOf = (handsOn: string, b: FlowBeat) =>
  b.components.includes(handsOn) ? `component:${handsOn}` : `video:${handsOn}`;

export function checkEndings(
  workDir: string,
  reference: string,
  input: unknown,
  cast: string[],
  last: FilmMarks | null,
  flow: FlowBeat[] = [],
): EndingsCheck {
  const parsed = Endings.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  const endings = parsed.data;
  const errors: { path: string; message: string }[] = [];
  const notes = new Set<string>();
  const ways: EndingChecked[] = [];
  const page = filmFacts(referenceDir(workDir, reference), reference).components;
  endings.ways.forEach((w, i) => {
    const p = `ways.${String(i)}`;
    if (endings.ways.slice(0, i).some((x) => x.id === w.id))
      errors.push({ path: `${p}.id`, message: `Two endings are called "${w.id}".` });
    if (w.sketch.reference !== reference) {
      errors.push({
        path: `${p}.sketch.reference`,
        message: `A sketch is made from the page it proposes for: "${reference}".`,
      });
      return;
    }
    const r = checkFilm(workDir, w.sketch, "sketch");
    if (!r.ok) {
      errors.push(...r.errors.map((e) => ({ path: `${p}.sketch.${e.path}`, message: e.message })));
      return;
    }
    for (const n of r.notes) notes.add(n);
    if (r.film.scenes.length !== 1)
      errors.push({
        path: `${p}.sketch.scenes`,
        message: `An ending is one scene: "${w.id}" has ${String(r.film.scenes.length)}.`,
      });
    const shown = [
      ...new Set(
        nodesOf(r.film).flatMap((n) =>
          n.type === "component" && n.component ? [n.component] : [],
        ),
      ),
    ];
    const buttons = shown.filter((c) => c.startsWith("button-"));
    if (buttons.length)
      errors.push({
        path: `${p}.sketch`,
        message: `"${w.id}" ends on the button ${buttons.join(", ")}: a video can't be clicked. Say the call to action in words, with the domain, or close on the story's own payoff.`,
      });
    const stranger = shown.filter((c) => page.includes(c) && !cast.includes(c));
    if (stranger.length)
      errors.push({
        path: `${p}.sketch`,
        message: `"${w.id}" brings in ${stranger.join(", ")}, which the person's story never put on screen: an ending closes the story it ends${cast.length ? ` (${cast.join(", ")})` : ""}.`,
      });
    for (const c of shown.filter((x) => !x.startsWith("button-")))
      if (actsOf(r.film, c).length === 0)
        errors.push({
          path: `${p}.sketch`,
          message: `"${w.id}" shows ${c} standing still: a component on screen acts (its "can" lists what it can do), even as it settles.`,
        });
    const motion = motionOf(r.film);
    const twin = ways.find((x) => same(x.motion, motion));
    if (twin)
      errors.push({
        path: `${p}.sketch`,
        message: `"${w.id}" closes like "${twin.id}" (${motion.join(", ") || "nothing moves"}): two endings are two ways of closing.`,
      });
    if (last && repeats({ title: w.title, motion }, last.ending))
      errors.push({
        path: `${p}.sketch`,
        message: `"${w.id}" ends the way this brand's last film, "${last.film}", ended ("${last.ending.title}"): each of a brand's films closes its own way.`,
      });
    ways.push({ id: w.id, title: w.title, film: r.film, motion });
  });
  // How each beat hands off to the next: what is on screen in both carries the film across.
  const handoffs: HandoffChecked[] = [];
  const pairs = flow.slice(0, -1).map((b, i) => ({ from: b, to: flow[i + 1] as FlowBeat }));
  const told = endings.handoffs.map((h) => h.from);
  if (told.join() !== pairs.map((x) => x.from.beat).join())
    errors.push({
      path: "handoffs",
      message: `The handoffs leave from ${told.join(", ") || "no beat"}; the person's story hands off from ${pairs.map((x) => x.from.beat).join(", ")}, in that order: one for every beat but the last.`,
    });
  const ids = new Set(endings.ways.map((w) => w.id));
  endings.handoffs.forEach((h, i) => {
    const pair = pairs.find((x) => x.from.beat === h.from);
    if (!pair) return;
    // What the story hands on, if the beats the person kept still both show it; or else
    // whatever of the page is on screen in both.
    const handed = pair.from.handsOn ? keyOf(pair.from.handsOn, pair.from) : undefined;
    const want =
      handed && pair.to.pieces.includes(handed)
        ? handed
        : pair.from.pieces.find((x) => pair.to.pieces.includes(x));
    const shown: HandoffChecked[] = [];
    h.ways.forEach((w, j) => {
      const p = `handoffs.${String(i)}.ways.${String(j)}`;
      if (ids.has(w.id))
        errors.push({ path: `${p}.id`, message: `Two ways are called "${w.id}".` });
      ids.add(w.id);
      if (w.sketch.reference !== reference) {
        errors.push({
          path: `${p}.sketch.reference`,
          message: `A sketch is made from the page it proposes for: "${reference}".`,
        });
        return;
      }
      const r = checkFilm(workDir, w.sketch, "sketch");
      if (!r.ok) {
        errors.push(
          ...r.errors.map((e) => ({ path: `${p}.sketch.${e.path}`, message: e.message })),
        );
        return;
      }
      for (const n of r.notes) notes.add(n);
      if (r.film.scenes.length !== 2) {
        errors.push({
          path: `${p}.sketch.scenes`,
          message: `A handoff is two scenes, the end of "${pair.from.beat}" and the start of "${pair.to.beat}": "${w.id}" has ${String(r.film.scenes.length)}.`,
        });
        return;
      }
      const shownHere = nodesOf(r.film).flatMap((n) =>
        n.type === "component" && n.component ? [n.component] : [],
      );
      const stranger = shownHere.filter(
        (c) =>
          page.includes(c) && !pair.from.components.includes(c) && !pair.to.components.includes(c),
      );
      if (stranger.length)
        errors.push({
          path: `${p}.sketch`,
          message: `"${w.id}" brings in ${[...new Set(stranger)].join(", ")}, which neither "${pair.from.beat}" nor "${pair.to.beat}" puts on screen.`,
        });
      const motion = handoffOf(r.film);
      const twin = shown.find((x) => same(x.motion, motion));
      if (twin)
        errors.push({
          path: `${p}.sketch`,
          message: `"${w.id}" hands off like "${twin.id}" (${motion.join(", ")}): two ways of handing off are two transitions.`,
        });
      shown.push({
        id: w.id,
        title: w.title,
        film: r.film,
        motion,
        from: h.from,
        to: pair.to.beat,
      });
    });
    if (!want && h.ways.length < 2)
      errors.push({
        path: `handoffs.${String(i)}.ways`,
        message: `"${pair.from.beat}" and "${pair.to.beat}" show nothing of the page in common: give two or three ways from one into the other, for the person to pick.`,
      });
    if (
      want &&
      shown.length === h.ways.length &&
      !shown.some((x) => x.motion.includes(`carries ${want}`))
    )
      errors.push({
        path: `handoffs.${String(i)}`,
        message: `"${pair.from.beat}" and "${pair.to.beat}" both show ${want.replace(/^\w+:/, "")}${want === handed ? ", and the story hands it on" : ""}: at least one way carries it across. Put it alone in a box with an id and a frame in each scene, and hand off with a morph from the one box to the other.`,
      });
    handoffs.push(...shown);
  });
  if (errors.length) return { ok: false, errors };
  return { ok: true, endings, ways, handoffs, notes: [...notes] };
}

const record = (workDir: string, reference: string) =>
  join(proposalDir(workDir, reference), "ending.json");

/** The page where the person picks the ending. */
export const endingDir = (workDir: string, reference: string) =>
  join(proposalDir(workDir, reference), "ending");

export function saveEndings(
  workDir: string,
  reference: string,
  endings: Endings,
  proposalAt: string,
): SavedEndings {
  const saved: SavedEndings = { reference, at: new Date().toISOString(), proposalAt, ...endings };
  writeWhole(record(workDir, reference), JSON.stringify(saved, null, 2) + "\n");
  return saved;
}

/** The endings proposed for the motion the person picked; none once the motion is proposed again. */
export function loadEndings(workDir: string, reference: string): SavedEndings | null {
  const f = record(workDir, reference);
  const motion = chosenOf(workDir, reference);
  if (!motion || !existsSync(f)) return null;
  try {
    const v = JSON.parse(readFileSync(f, "utf8")) as SavedEndings;
    return v.proposalAt === motion.at &&
      Endings.safeParse({ ways: v.ways, handoffs: v.handoffs }).success
      ? v
      : null;
  } catch {
    return null;
  }
}

const statement = (reference: string, at: string, c: EndingChoice) =>
  `ending:${reference}:${at}:${JSON.stringify([c.ending, c.handoffs ?? [], c.changes ?? ""])}`;

export type EndingChoiceCheck =
  | { ok: true; saved: SavedEndings & { chosen: EndingChosen } }
  | { ok: false; errors: { path: string; message: string }[] };

/**
 * Records the ending the person picked. The page sends what every choice page sends, the ways
 * picked ({"ways": ["id"]}); the chat's answer names it ({"ending": "id"}).
 */
export function saveEndingChoice(
  workDir: string,
  reference: string,
  input: unknown,
  by: ChosenBy = "chat",
): EndingChoiceCheck {
  const endings = loadEndings(workDir, reference);
  if (!endings)
    return {
      ok: false,
      errors: [
        {
          path: "reference",
          message: `No endings were proposed for "${reference}" yet: propose_ending first.`,
        },
      ],
    };
  const page = input as { ways?: unknown; changes?: unknown } | null;
  const ways: unknown[] | null = Array.isArray(page?.ways) ? (page.ways as unknown[]) : null;
  // The page sends every way picked: the ending among them, and one for each handoff.
  const closing = ways?.filter((w) => endings.ways.some((x) => x.id === w)) ?? [];
  const raw: unknown = ways
    ? {
        ending: closing.length === 1 ? closing[0] : undefined,
        ...(endings.handoffs.length ? { handoffs: ways.filter((w) => !closing.includes(w)) } : {}),
        ...(page?.changes ? { changes: page.changes } : {}),
      }
    : input;
  const parsed = EndingChoice.safeParse(raw);
  if (!parsed.success)
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.path[0] === "ending" ? "Pick one ending." : i.message,
      })),
    };
  const c = parsed.data;
  if (!endings.ways.some((w) => w.id === c.ending))
    return {
      ok: false,
      errors: [
        {
          path: "ending",
          message: `No ending "${c.ending}" was proposed: ${endings.ways.map((w) => w.id).join(", ")}.`,
        },
      ],
    };
  const picked = c.handoffs ?? [];
  const off = endings.handoffs.flatMap((h) => {
    const mine = h.ways.filter((w) => picked.includes(w.id));
    return mine.length === 1
      ? []
      : [
          `Pick one way from "${h.from}" into the next beat: ${h.ways.map((w) => w.id).join(", ")}.`,
        ];
  });
  const unknown = picked.filter(
    (id) => !endings.handoffs.some((h) => h.ways.some((w) => w.id === id)),
  );
  if (off.length || unknown.length)
    return {
      ok: false,
      errors: [
        ...off.map((message) => ({ path: "handoffs", message })),
        ...unknown.map((id) => ({ path: "handoffs", message: `No way "${id}" was proposed.` })),
      ],
    };
  const chosen: EndingChosen = {
    ...c,
    at: new Date().toISOString(),
    by,
    ...(by === "page" ? { seal: seal(statement(reference, endings.at, c)) } : {}),
  };
  const saved = { ...endings, chosen };
  writeWhole(record(workDir, reference), JSON.stringify(saved, null, 2) + "\n");
  return { ok: true, saved };
}

/** The ending the person picked, in full: what the last scene of the film does. */
export function chosenEnding(
  workDir: string,
  reference: string,
): {
  id: string;
  title: string;
  idea: string;
  acts: Record<string, string[]>;
  motion: string[];
  sketch: Record<string, unknown>;
  /** How each beat hands off to the next, as the person picked. */
  handoffs: Handed[];
  changes?: string;
  by: ChosenBy;
} | null {
  const saved = loadEndings(workDir, reference);
  const c = saved?.chosen;
  const way = c ? saved.ways.find((w) => w.id === c.ending) : undefined;
  if (!saved || !c || !way) return null;
  const shown = [
    ...new Set(
      nodesOf(way.sketch).flatMap((n) =>
        n.type === "component" && n.component ? [n.component] : [],
      ),
    ),
  ];
  return {
    id: way.id,
    title: way.title,
    idea: ((way.sketch.concept ?? {}) as { idea?: string }).idea ?? "",
    acts: Object.fromEntries(shown.map((x) => [x, actsOf(way.sketch, x)])),
    motion: motionOf(way.sketch),
    sketch: way.sketch,
    handoffs: saved.handoffs.flatMap((h) => {
      const w = h.ways.find((x) => c.handoffs?.includes(x.id));
      if (!w) return [];
      const [kind = "", carried] = handoffOf(w.sketch);
      return [
        {
          from: h.from,
          id: w.id,
          title: w.title,
          kind,
          carries: carried ? carried.replace(/^carries /, "") : null,
          sketch: w.sketch,
        },
      ];
    }),
    ...(c.changes ? { changes: c.changes } : {}),
    by: c.by === "page" && sealed(statement(reference, saved.at, c), c.seal) ? "page" : "chat",
  };
}

/** A handoff the person picked: from which beat, what kind, and the piece it carries, if one. */
export type Handed = {
  from: string;
  id: string;
  title: string;
  kind: string;
  carries: string | null;
  sketch: Record<string, unknown>;
};

/**
 * What the film leaves out of the handoffs the person picked: each beat's scene hands off the way
 * they picked, carrying across what they saw carried.
 */
export function handoffsMissing(handed: Handed[], beats: string[], film: Film): string[] {
  return handed.flatMap((h) => {
    const i = beats.indexOf(h.from);
    const scene = film.scenes[i];
    if (!scene || i < 0) return [];
    const done = handoffOf(film, i);
    const kind = done[0];
    if (kind !== h.kind)
      return [
        `The person picked "${h.title}" from "${h.from}" (a ${h.kind}${h.carries ? ` carrying ${h.carries.replace(/^\w+:/, "")}` : ""}), and its scene "${scene.id}" hands off ${kind ? `with a ${kind}` : "with nothing"}.`,
      ];
    if (h.carries && !done.includes(`carries ${h.carries}`))
      return [
        `The person picked "${h.title}" from "${h.from}", which carries ${h.carries.replace(/^\w+:/, "")} across, and the morph out of "${scene.id}" doesn't: put it alone in a box in both scenes and morph from the one to the other.`,
      ];
    return [];
  });
}
