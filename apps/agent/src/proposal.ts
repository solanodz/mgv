// What an agent proposes before it writes a film: every beat of the story the person kept, each
// moving in two or three ways, every one a sketch a person watches. And the way they picked for
// each beat: the film is those ways, one after another.
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { Film } from "@repo/schema";
import { z } from "zod";
import { checkFilm, filmFacts, referenceDir } from "./film.ts";
import { seal, sealed } from "./seal.ts";
import { writeWhole } from "./files.ts";

/** How many ways each beat is shown. */
const WAYS = { min: 2, max: 3 };

const sketch = (what: string) => z.record(z.string(), z.unknown()).describe(what);
const title = z.string().trim().min(3).max(80);

export const Proposal = z.strictObject({
  beats: z
    .array(
      z.strictObject({
        beat: z.string().describe("The id of the story's beat these ways move."),
        ways: z
          .array(
            z.strictObject({
              id: z
                .string()
                .regex(/^[a-z][a-z0-9-]{1,31}$/)
                .describe(
                  'A short name for this way of moving the beat, unique in the proposal: lowercase letters, digits and dashes. "rows-arrive".',
                ),
              title: title.describe(
                "What the viewer sees happen, in a few words, for the person: 'The rows arrive one by one'. Not an effect's name.",
              ),
              sketch: sketch(
                "The beat as one scene, six seconds at most (a film: see get_film_schema), made of the beat's own material and nothing else: every component the beat puts on screen, acting. Its concept.idea says what happens in it. Checked like a film.",
              ),
            }),
          )
          .min(WAYS.min)
          .max(WAYS.max)
          .describe(
            "Two or three ways this beat could move, that differ in what happens (what acts, and how), not in camera or timing alone.",
          ),
      }),
    )
    .min(3)
    .max(6)
    .describe(
      "Every beat of the story the person kept, in its order, each in two or three ways. The person picks one way per beat, and the film is those ways, one after another.",
    ),
});
export type Proposal = z.infer<typeof Proposal>;

export const Choice = z.strictObject({
  ways: z
    .array(z.string())
    .min(1)
    .max(6)
    .describe("The id of the way the person picked for each beat, one per beat."),
  changes: z
    .string()
    .trim()
    .max(600)
    .optional()
    .describe("What they asked to change, in their words. Left out when they asked for nothing."),
});
export type Choice = z.infer<typeof Choice>;

type Checked = { film: Film; seconds: number };
/** A way as checked: its beat, the sketch as a film, and what moves in it. */
export type WayChecked = Checked & {
  beat: string;
  id: string;
  title: string;
  /** What happens in it, by node and act kind: what tells two ways of one beat apart. */
  motion: string[];
};
export type ProposalCheck =
  | {
      ok: true;
      proposal: Proposal;
      /** Every way, beat by beat, in the proposal's order. */
      ways: WayChecked[];
      /** What to look at on the page: copies unlike the page's picture, pictures of components. */
      notes: string[];
    }
  | { ok: false; errors: { path: string; message: string }[] };

type Node = {
  type?: string;
  component?: string;
  text?: string;
  src?: string;
  acts?: { do?: string; at?: number; what?: string }[];
  children?: unknown[];
};

export function nodesOf(film: unknown): Node[] {
  const out: Node[] = [];
  const walk = (list: unknown) => {
    if (!Array.isArray(list)) return;
    for (const n of list as Node[]) {
      out.push(n);
      walk(n.children);
    }
  };
  for (const s of (film as { scenes?: { children?: unknown[] }[] }).scenes ?? []) walk(s.children);
  return out;
}

const kindOf = (a: { do?: string; what?: string }) =>
  // A script is told by what it does: two scripts are two different effects.
  a.do === "script" ? `script: ${a.what ?? ""}` : (a.do ?? "");

/**
 * What a component does in a film, by the kinds of its acts in the order they first happen:
 * ["add", "lift"]. Read from a film or from a sketch as written. A swap on a scene's first frame
 * is left out: it sets the state the component starts in, and nobody watches it happen.
 */
export function actsOf(film: unknown, component: string): string[] {
  const kinds: string[] = [];
  for (const n of nodesOf(film))
    if (n.type === "component" && n.component === component)
      for (const a of n.acts ?? []) {
        if (!a.do || (a.do === "swap" && a.at === 0)) continue;
        const kind = kindOf(a);
        if (!kinds.includes(kind)) kinds.push(kind);
      }
  return kinds;
}

/** Everything that moves in a sketch: "card-ax1: press", "text: write". */
export function motionOf(film: unknown): string[] {
  const all = new Set<string>();
  for (const n of nodesOf(film)) {
    const who = n.type === "component" ? (n.component ?? "component") : (n.type ?? "node");
    for (const a of n.acts ?? [])
      if (a.do && !(a.do === "swap" && a.at === 0)) all.add(`${who}: ${kindOf(a)}`);
    // What words do once on screen is motion too: arriving word by word, changing, counting.
    const words = n as { byWord?: unknown; steps?: unknown[]; count?: unknown; becomes?: unknown };
    if (words.byWord !== undefined) all.add(`${who}: word by word`);
    if (words.steps?.length) all.add(`${who}: changes words`);
    if (words.count !== undefined) all.add(`${who}: counts`);
    if (words.becomes !== undefined) all.add(`${who}: becomes a line`);
    // How it enters counts by what it does (rises, slides, grows, sharpens), not by when.
    const enter = (n as { enter?: unknown }).enter;
    if (enter !== undefined)
      all.add(
        `${who}: enters${
          typeof enter === "object" && enter
            ? ` ${Object.keys(enter)
                .filter((k) => k !== "at")
                .sort()
                .join("+")}`
            : ""
        }`,
      );
  }
  return [...all].sort();
}

export const same = (a: string[], b: string[]) =>
  a.length === b.length && a.every((k, i) => k === b[i]);

/** The beats a proposal moves: the person's story, as they kept it. */
export type StoryBeats = {
  id: string;
  role: string;
  shows: string;
  carries: string;
  /** The components the beat puts on screen. */
  components: string[];
  /** The component or moving graphic that stays on screen into the next beat. */
  handsOn?: string;
}[];

/**
 * Checks a proposal against the story the person kept: every beat in its order, each way a
 * sketch checked like a film, of that beat's own material, and two ways of a beat two motions.
 */
export function checkProposal(
  workDir: string,
  reference: string,
  input: unknown,
  story: StoryBeats,
): ProposalCheck {
  const parsed = Proposal.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  }
  const proposal = parsed.data;
  const errors: { path: string; message: string }[] = [];
  const notes = new Set<string>();

  const told = proposal.beats.map((b) => b.beat);
  if (
    !same(
      told,
      story.map((b) => b.id),
    )
  )
    errors.push({
      path: "beats",
      message: `The proposal moves ${told.join(", ")}; the person's story is ${story.map((b) => b.id).join(", ")}, in that order. Every beat of it, in its order, and nothing else.`,
    });

  const ways: WayChecked[] = [];
  const page = filmFacts(referenceDir(workDir, reference), reference).components;
  proposal.beats.forEach((b, i) => {
    const beat = story.find((x) => x.id === b.beat);
    b.ways.forEach((w, j) => {
      const p = `beats.${String(i)}.ways.${String(j)}`;
      const earlier = proposal.beats.flatMap((x, k) =>
        x.ways.filter((y, l) => (k < i || (k === i && l < j)) && y.id === w.id),
      );
      if (earlier.length)
        errors.push({ path: `${p}.id`, message: `Two ways are called "${w.id}".` });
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
      if (r.film.scenes.length !== 1)
        errors.push({
          path: `${p}.sketch.scenes`,
          message: `A beat is one scene: "${w.id}" has ${String(r.film.scenes.length)}.`,
        });
      if (!beat) return;
      const used = [
        ...new Set(
          nodesOf(r.film).flatMap((n) =>
            n.type === "component" && n.component ? [n.component] : [],
          ),
        ),
      ];
      const stranger = used.filter((c) => !beat.components.includes(c) && page.includes(c));
      if (stranger.length)
        errors.push({
          path: `${p}.sketch`,
          message: `"${w.id}" puts ${stranger.join(", ")} on screen, and the beat "${beat.id}" doesn't: a beat shows its own material${beat.components.length ? ` (${beat.components.join(", ")})` : ""}.`,
        });
      for (const c of beat.components)
        if (actsOf(r.film, c).length === 0)
          errors.push({
            path: `${p}.sketch`,
            message: `The beat "${beat.id}" puts ${c} on screen, and "${w.id}" doesn't show it acting: put it in as a component with at least one act (its "can" lists what it can do).`,
          });
      const motion = motionOf(r.film);
      const twin = ways.find((x) => x.beat === b.beat && same(x.motion, motion));
      if (twin)
        errors.push({
          path: `${p}.sketch`,
          message: `"${w.id}" moves like "${twin.id}" (${motion.join(", ") || "nothing moves"}): two ways of a beat are two motions. Change what happens, not its camera or its timing.`,
        });
      ways.push({
        film: r.film,
        seconds: r.seconds,
        beat: b.beat,
        id: w.id,
        title: w.title,
        motion,
      });
    });
  });

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, proposal, ways, notes: [...notes] };
}

// ── Kept next to the work, one per page ────────────────────────────────────────

/**
 * Where a choice came from: "page" when the person sent it from the proposal page (sealed, so
 * no one but the page writes one), "chat" when the agent recorded what they said in the chat.
 */
export type ChosenBy = "page" | "chat";
export type Chosen = Choice & { at: string; by?: ChosenBy; seal?: string };

/** What a page choice's seal vouches for: this choice, from this proposal. */
const choiceStatement = (reference: string, proposedAt: string, c: Choice) =>
  `choose:${reference}:${proposedAt}:${JSON.stringify([c.ways, c.changes ?? ""])}`;

/** Where a recorded choice came from, by its seal: a hand-written "page" counts as the chat. */
export function chosenBy(saved: SavedProposal & { chosen: Chosen }): ChosenBy {
  const c = saved.chosen;
  return c.by === "page" && sealed(choiceStatement(saved.reference, saved.at, c), c.seal)
    ? "page"
    : "chat";
}
export type SavedProposal = Proposal & {
  reference: string;
  at: string;
  /** The story the proposal moves, as the person kept it then. */
  story: StoryBeats;
  chosen?: Chosen;
};

/** Where a page's proposal lives: its record, and the page a person opens. */
export const proposalDir = (workDir: string, reference: string) =>
  join(workDir, ".proposals", reference);
const record = (workDir: string, reference: string) =>
  join(proposalDir(workDir, reference), "proposal.json");

/** Saves a proposal as the page's. Whatever was chosen from an earlier one no longer stands. */
export function saveProposal(
  workDir: string,
  reference: string,
  proposal: Proposal,
  story: StoryBeats,
) {
  mkdirSync(proposalDir(workDir, reference), { recursive: true });
  const saved: SavedProposal = { reference, at: new Date().toISOString(), story, ...proposal };
  writeWhole(record(workDir, reference), JSON.stringify(saved, null, 2) + "\n");
  return saved;
}

export function loadProposal(workDir: string, reference: string): SavedProposal | null {
  const file = record(workDir, reference);
  if (!existsSync(file)) return null;
  try {
    const v = JSON.parse(readFileSync(file, "utf8")) as SavedProposal;
    // One written before motion was proposed beat by beat is proposed again. A beat redone from
    // the draft holds the ways it was shown both times.
    const shaped =
      Array.isArray(v.story) &&
      Array.isArray(v.beats) &&
      v.beats.length > 0 &&
      v.beats.every(
        (b) => typeof b.beat === "string" && Array.isArray(b.ways) && b.ways.length > 0,
      );
    return shaped ? v : null;
  } catch {
    return null;
  }
}

/** A page read again is another page: what was proposed for the earlier reading goes. */
export function dropProposal(workDir: string, reference: string) {
  rmSync(proposalDir(workDir, reference), { recursive: true, force: true });
}

export type ChoiceCheck =
  | { ok: true; saved: SavedProposal & { chosen: Chosen } }
  | { ok: false; errors: { path: string; message: string }[] };

/** Records what the person chose from the page's proposal. */
export function saveChoice(
  workDir: string,
  reference: string,
  input: unknown,
  by: ChosenBy = "chat",
): ChoiceCheck {
  const proposal = loadProposal(workDir, reference);
  if (!proposal)
    return {
      ok: false,
      errors: [
        {
          path: "reference",
          message: `Nothing was proposed for "${reference}" yet: propose first.`,
        },
      ],
    };
  const parsed = Choice.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  const choice = parsed.data;
  const errors: { path: string; message: string }[] = [];
  const beatOf = (way: string) => proposal.beats.find((b) => b.ways.some((w) => w.id === way));
  choice.ways.forEach((w, i) => {
    const beat = beatOf(w);
    if (!beat)
      errors.push({
        path: `ways.${String(i)}`,
        message: `No way "${w}" was proposed: ${proposal.beats.map((b) => `${b.beat} (${b.ways.map((x) => x.id).join(", ")})`).join("; ")}.`,
      });
    else if (choice.ways.slice(0, i).some((x) => beatOf(x) === beat))
      errors.push({
        path: `ways.${String(i)}`,
        message: `Two ways were picked for the beat "${beat.beat}": one way per beat.`,
      });
  });
  const missing = proposal.beats.filter((b) => !choice.ways.some((w) => beatOf(w) === b));
  if (errors.length === 0 && missing.length)
    errors.push({
      path: "ways",
      message: `No way was picked for ${missing.map((b) => `"${b.beat}"`).join(", ")}: one way for every beat.`,
    });
  if (errors.length > 0) return { ok: false, errors };
  // In the story's order, whatever order they came in.
  const ordered = proposal.beats.flatMap((b) =>
    choice.ways.filter((w) => b.ways.some((x) => x.id === w)),
  );
  const chosen: Chosen = {
    ways: ordered,
    ...(choice.changes ? { changes: choice.changes } : {}),
    at: new Date().toISOString(),
    by,
    ...(by === "page"
      ? { seal: seal(choiceStatement(reference, proposal.at, { ...choice, ways: ordered })) }
      : {}),
  };
  const saved = { ...proposal, chosen };
  writeWhole(record(workDir, reference), JSON.stringify(saved, null, 2) + "\n");
  return { ok: true, saved };
}

// ── One beat again, from the draft ─────────────────────────────────────────────

export const Redo = z.strictObject({
  beat: z.string().describe("The id of the beat of the person's story to move another way."),
  ways: Proposal.shape.beats.element.shape.ways.describe(
    "Two or three new ways for that beat, each a one-scene sketch of its own material, none moving the way it moves now.",
  ),
});
export type Redo = z.infer<typeof Redo>;
type SavedRedo = Redo & { reference: string; at: string; proposalAt: string };

const redoRecord = (workDir: string, reference: string) =>
  join(proposalDir(workDir, reference), "redo.json");
/** The page where the person picks the beat's new way. */
export const redoDir = (workDir: string, reference: string) =>
  join(proposalDir(workDir, reference), "redo");

export type RedoCheck =
  | { ok: true; redo: Redo; ways: WayChecked[]; notes: string[] }
  | { ok: false; errors: { path: string; message: string }[] };

/**
 * Checks new ways for one beat of a film already chosen: like a proposal's, against that beat's
 * material, and none moving the way the beat moves now.
 */
export function checkRedo(workDir: string, reference: string, input: unknown): RedoCheck {
  const saved = chosenOf(workDir, reference);
  if (!saved)
    return {
      ok: false,
      errors: [
        {
          path: "reference",
          message: `Nothing was chosen for "${reference}" yet: a beat is redone from a film the person picked.`,
        },
      ],
    };
  const parsed = Redo.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  const redo = parsed.data;
  const at = saved.beats.findIndex((b) => b.beat === redo.beat);
  if (at < 0)
    return {
      ok: false,
      errors: [
        {
          path: "beat",
          message: `The person's story has no beat "${redo.beat}": ${saved.beats.map((b) => b.beat).join(", ")}.`,
        },
      ],
    };
  // Checked as the proposal with this beat's ways replaced: the same rules, the same story.
  const beats = saved.beats.map((b, i) => (i === at ? { beat: b.beat, ways: redo.ways } : b));
  const others = saved.beats.flatMap((b) => b.ways.map((w) => w.id));
  const errors: { path: string; message: string }[] = [];
  redo.ways.forEach((w, j) => {
    if (others.includes(w.id))
      errors.push({
        path: `ways.${String(j)}.id`,
        message: `"${w.id}" was already proposed: name each new way anew.`,
      });
  });
  const r = checkProposal(
    workDir,
    reference,
    { beats: beats.map((b) => ({ beat: b.beat, ways: b.ways.slice(0, WAYS.max) })) },
    saved.story,
  );
  const prefix = `beats.${String(at)}.`;
  if (!r.ok)
    errors.push(
      ...r.errors
        .filter((e) => e.path.startsWith(prefix) || !e.path.startsWith("beats."))
        .map((e) => ({ ...e, path: e.path.replace(prefix, "") })),
    );
  if (errors.length || !r.ok) return { ok: false, errors };
  const now = chosenInFull(saved).beats[at];
  const ways = r.ways.filter((w) => w.beat === redo.beat);
  for (const [j, w] of ways.entries())
    if (now && same(w.motion, motionOf(now.way.sketch)))
      errors.push({
        path: `ways.${String(j)}.sketch`,
        message: `"${w.id}" moves the way "${redo.beat}" moves now ("${now.way.title}"): the person asked for another way.`,
      });
  if (errors.length) return { ok: false, errors };
  return { ok: true, redo, ways, notes: r.notes };
}

export function saveRedo(workDir: string, reference: string, redo: Redo, proposalAt: string) {
  const saved: SavedRedo = { reference, at: new Date().toISOString(), proposalAt, ...redo };
  writeWhole(redoRecord(workDir, reference), JSON.stringify(saved, null, 2) + "\n");
  return saved;
}

/** A beat waiting to be redone: new ways proposed, none picked yet. */
export function loadRedo(workDir: string, reference: string): SavedRedo | null {
  const f = redoRecord(workDir, reference);
  const saved = chosenOf(workDir, reference);
  if (!saved || !existsSync(f)) return null;
  try {
    const v = JSON.parse(readFileSync(f, "utf8")) as SavedRedo;
    return v.proposalAt === saved.at && Redo.safeParse({ beat: v.beat, ways: v.ways }).success
      ? v
      : null;
  } catch {
    return null;
  }
}

/**
 * Records the new way the person picked for the beat redone: it takes that beat's place in what
 * they chose, and every other beat, and the ending, stay as they were.
 */
export function saveRedoChoice(
  workDir: string,
  reference: string,
  input: unknown,
  by: ChosenBy = "chat",
): ChoiceCheck {
  const redo = loadRedo(workDir, reference);
  const saved = chosenOf(workDir, reference);
  if (!redo || !saved)
    return {
      ok: false,
      errors: [{ path: "reference", message: `No beat of "${reference}" is being redone.` }],
    };
  const parsed = Choice.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  const [way, ...more] = parsed.data.ways;
  if (!way || more.length || !redo.ways.some((w) => w.id === way))
    return {
      ok: false,
      errors: [
        {
          path: "ways",
          message: `Pick one of the new ways for "${redo.beat}": ${redo.ways.map((w) => w.id).join(", ")}.`,
        },
      ],
    };
  const beats = saved.beats.map((b) =>
    b.beat === redo.beat
      ? {
          beat: b.beat,
          ways: [...b.ways.filter((w) => saved.chosen.ways.includes(w.id)), ...redo.ways],
        }
      : b,
  );
  const old = saved.beats.find((b) => b.beat === redo.beat)?.ways.map((w) => w.id) ?? [];
  const ways = saved.chosen.ways.map((w) => (old.includes(w) ? way : w));
  const changes = [saved.chosen.changes, parsed.data.changes].filter(Boolean).join(" ");
  const choice: Choice = { ways, ...(changes ? { changes } : {}) };
  const chosen: Chosen = {
    ...choice,
    at: new Date().toISOString(),
    by,
    ...(by === "page" ? { seal: seal(choiceStatement(reference, saved.at, choice)) } : {}),
  };
  const next = { ...saved, beats, chosen };
  writeWhole(record(workDir, reference), JSON.stringify(next, null, 2) + "\n");
  rmSync(redoRecord(workDir, reference), { force: true });
  return { ok: true, saved: next };
}

const conceptOf = (s: Record<string, unknown>) =>
  (s.concept ?? {}) as { idea?: string; structure?: string };

/** What was chosen, in full: the film is these beats, each moving the way picked for it. */
export function chosenInFull(saved: SavedProposal & { chosen: Chosen }) {
  const beats = saved.beats.map((b) => {
    const way = b.ways.find((w) => saved.chosen.ways.includes(w.id));
    if (!way) throw new Error(`No way was picked for the beat "${b.beat}".`);
    const beat = saved.story.find((x) => x.id === b.beat);
    return {
      beat: b.beat,
      role: beat?.role ?? "",
      shows: beat?.shows ?? "",
      carries: beat?.carries ?? "",
      way: {
        id: way.id,
        title: way.title,
        idea: conceptOf(way.sketch).idea ?? "",
        acts: Object.fromEntries((beat?.components ?? []).map((c) => [c, actsOf(way.sketch, c)])),
        sketch: way.sketch,
      },
    };
  });
  return { beats, ...(saved.chosen.changes ? { changes: saved.chosen.changes } : {}) };
}

/**
 * What the film leaves out of the ways the person picked: a scene for each beat, and for each
 * beat's components, the acts they did in the sketch and don't do in the film.
 */
export function missingFromFilm(
  saved: SavedProposal & { chosen: Chosen },
  film: Film,
  ending?: { title: string; acts: Record<string, string[]> },
): string[] {
  const full = chosenInFull(saved);
  const want = full.beats.length + (ending ? 1 : 0);
  const scenes =
    film.scenes.length === want
      ? []
      : [
          `The person's story has ${String(full.beats.length)} beats (${full.beats.map((b) => b.beat).join(", ")})${ending ? ` and the ending "${ending.title}"` : ""}, and the film has ${String(film.scenes.length)} scenes: one scene for each beat, in its order${ending ? ", then the ending" : ""}.`,
        ];
  // The ending they picked is what the last scene does.
  const last = film.scenes.at(-1);
  const closing =
    ending && last && scenes.length === 0
      ? Object.entries(ending.acts).flatMap(([c, acts]) => {
          const done = actsOf({ ...film, scenes: [last] }, c);
          const missing = acts.filter((k) => !done.includes(k));
          return missing.length
            ? [
                `The person picked the ending "${ending.title}" (${c}: ${acts.join(", ")}), and the last scene "${last.id}" ${done.length ? `has ${c} only ${done.join(", ")}` : `doesn't show ${c} acting`}.`,
              ]
            : [];
        })
      : [];
  return scenes.concat(
    closing,
    full.beats.flatMap((b, i) =>
      Object.entries(b.way.acts).flatMap(([c, acts]) => {
        // With a scene for each beat, the beat's components act in its own scene.
        const scene = scenes.length ? undefined : film.scenes[i];
        const done = actsOf(scene ? { ...film, scenes: [scene] } : film, c);
        const missing = acts.filter((k) => !done.includes(k));
        if (missing.length === 0) return [];
        return [
          done.length === 0
            ? `The person picked "${b.way.title}" for "${b.beat}" (${c}: ${acts.join(", ")}), and ${scene ? `its scene "${scene.id}"` : "the film"} doesn't show ${c} acting.`
            : `The person picked "${b.way.title}" for "${b.beat}" (${c}: ${acts.join(", ")}), and in ${scene ? `its scene "${scene.id}"` : "the film"} ${c} only does ${done.join(", ")}: ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} missing.`,
        ];
      }),
    ),
  );
}

/** What was chosen, cut to what every later answer carries: the film, beat by beat. */
export function chosenInShort(saved: SavedProposal & { chosen: Chosen }) {
  const full = chosenInFull(saved);
  return {
    beats: full.beats.map((b) => `${b.shows}: ${b.way.title}`),
    ...(full.changes ? { changes: full.changes } : {}),
  };
}

/** What was chosen, for the person: shown with what was read in their page. */
export function chosenForPerson(
  saved: SavedProposal & { chosen: Chosen },
): { label: string; text: string }[] {
  const full = chosenInFull(saved);
  return [
    { label: "Your film", text: full.beats.map((b) => b.way.title).join(" → ") },
    ...(full.changes ? [{ label: "You asked for", text: full.changes }] : []),
  ];
}

/** The page's proposal with a choice recorded, or null. */
export function chosenOf(workDir: string, reference: string) {
  const saved = loadProposal(workDir, reference);
  return saved?.chosen ? (saved as SavedProposal & { chosen: Chosen }) : null;
}
