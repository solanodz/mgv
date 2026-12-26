// The story: after the angle and the brief, before any motion. Two storyboards of four to six
// beats, each beat one thing the viewer watches, made of the page's own material, and the part of
// the angle it carries. The person picks one and edits it: reorders, deletes, rewrites beats.
// The film is told from the story they kept, and only the components its beats need are cast.
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { normText } from "@repo/schema";
import { z } from "zod";
import type { Angle } from "./angles.ts";
import { seal, sealed } from "./seal.ts";
import { MOST_BEATS } from "./basics.ts";
import { writeWhole } from "./files.ts";

const line = (min: number, max: number) => z.string().trim().min(min).max(max);

export const ROLES = ["hook", "product", "proof", "payoff"] as const;
export const CARRIES = ["message", "remember", "audience", "ask"] as const;
export type Carries = (typeof CARRIES)[number];

const Material = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("component"),
    name: z.string().describe('One of the page\'s components with an HTML copy: "card-ax3".'),
  }),
  z.strictObject({
    kind: z.literal("image"),
    src: z
      .string()
      .describe(
        'One of the page\'s images, as the extraction has it: "images/globe.png". Or a picture the person gave: "footage/shop-1a2b3c4d-picture.jpg".',
      ),
  }),
  z.strictObject({
    kind: z.literal("video"),
    src: z
      .string()
      .describe(
        'One of the page\'s moving graphics or videos, as the extraction has it: "videos/canvas-ax1.mp4". Or a video the person gave: "footage/talk-1a2b3c4d.mp4".',
      ),
  }),
  z.strictObject({
    kind: z.literal("words"),
    quote: line(2, 160).describe(
      "The page's own words, as it writes them. With no page, the words the film puts on screen: the person's, or yours for them to read here and change.",
    ),
  }),
]);
export type Material = z.infer<typeof Material>;

export const Beat = z.strictObject({
  id: z
    .string()
    .regex(/^[a-z][a-z0-9-]{1,23}$/)
    .describe('A short name to call it by: "the-queue".'),
  role: z
    .enum(ROLES)
    .describe(
      "What the beat does for the film: hook (makes them look), product (the product acting), proof (why to believe it), payoff (what they get).",
    ),
  shows: line(8, 160).describe(
    "What the viewer watches, in one line a person can picture: 'The queue empties itself, one row at a time'. Not a camera move, not an effect name.",
  ),
  carries: z
    .enum(CARRIES)
    .describe(
      "Which part of the angle the person picked this beat carries: its message, what the viewer remembers, its audience, or what it asks them to do.",
    ),
  material: z
    .array(Material)
    .min(1)
    .max(3)
    .describe(
      "What of the page is on screen: the components, images and videos the person picked, or the page's words. Nothing else.",
    ),
  handsOn: z
    .string()
    .optional()
    .describe(
      "The component (its name) or moving graphic (its src) that stays on screen into the next beat, travelling from where it is to where the next beat wants it: the film's thread from one beat to the next. In the material of both beats. Left out when the next beat starts on other material.",
    ),
});
export type Beat = z.infer<typeof Beat>;

export const Storyboard = z.strictObject({
  id: z
    .string()
    .regex(/^[a-z][a-z0-9-]{1,23}$/)
    .describe('A short name: "queue-first".'),
  title: line(4, 60).describe(
    "Named by what the viewer sees, not by a genre: 'The queue empties itself'.",
  ),
  beats: z
    .array(Beat)
    .min(1)
    .max(MOST_BEATS)
    .describe(
      "Four to six beats, in the order they play; as many as next says when the person asked for a length. For an edit of a video, from one.",
    ),
});
export type Storyboard = z.infer<typeof Storyboard>;

export const Storyboards = z
  .array(Storyboard)
  .min(1)
  .max(2)
  .describe(
    "One for an edit of the person's video. For any other film, two storyboards that differ in what the viewer watches: other material, or the same material in another order with another beat first.",
  );

export const StoryChoice = z.strictObject({
  story: z.string().describe("The id of the storyboard the person picked."),
  beats: z
    .array(
      z.strictObject({
        id: z.string().describe("A beat of that storyboard, by its id."),
        shows: line(8, 160)
          .optional()
          .describe("The beat's line in the person's own words, when they rewrote it."),
      }),
    )
    .min(1)
    .max(MOST_BEATS)
    .describe("The beats they kept, in the order they want them. Leaving one out deletes it."),
});
export type StoryChoice = z.infer<typeof StoryChoice>;

export type StoryBy = "page" | "chat";
type Picked = StoryChoice & { at: string; by: StoryBy; seal?: string };
export type SavedStories = {
  reference: string;
  at: string;
  angle: string;
  /** What else it was told from: the angle's sentence, and what the person had picked. */
  from?: { message: string; material: string[] };
  stories: Storyboard[];
  chosen?: Picked;
};

type Errors = { path: string; message: string }[];

/** What a storyboard can be made of: the extraction's components, files and words. */
export type PageMaterial = {
  /** The fewest beats that hold the length they asked for: four, when they asked for none. */
  least?: number;
  components: string[];
  files: string[];
  /** Its words; null for a film with no page, whose words the person reads on the story itself. */
  text: string | null;
  /** The person's own video, edited: one plan, as long as it needs, with no product to show. */
  edit?: boolean;
  /** What the person picked for the film, by id: only it goes in. Words are free. */
  picked?: string[];
};

export const storyDir = (workDir: string, reference: string) =>
  join(workDir, ".stories", reference);
const record = (workDir: string, reference: string) =>
  join(storyDir(workDir, reference), "stories.json");

const key = (m: Material) =>
  m.kind === "component"
    ? `c:${m.name}`
    : m.kind === "image"
      ? `i:${m.src}`
      : m.kind === "video"
        ? `v:${m.src}`
        : `w:${normText(m.quote).toLowerCase()}`;

/**
 * Checks two storyboards: their shape, that every beat is made of the page's material and carries
 * a part of the angle, that each lands what the viewer remembers and shows the product, and that
 * the two differ in what the viewer watches.
 */
export function checkStories(
  input: unknown,
  page: PageMaterial,
  angle: Angle,
): { ok: true; stories: Storyboard[] } | { ok: false; errors: Errors } {
  const r = Storyboards.safeParse(input);
  if (!r.success)
    return {
      ok: false,
      errors: r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  const text = page.text === null ? null : normText(page.text);
  const errors: Errors = [];
  if (!page.edit && r.data.length < 2)
    errors.push({ path: "", message: "Two storyboards, for the person to pick one." });
  r.data.forEach((s, i) => {
    const at = String(i);
    const least = page.least ?? 4;
    if (!page.edit && s.beats.length < least)
      errors.push({
        path: `${at}.beats`,
        message: `"${s.id}" needs ${String(least)} beats at least.`,
      });
    s.beats.forEach((b, j) => {
      const p = `${at}.beats.${String(j)}`;
      if (s.beats.findIndex((x) => x.id === b.id) < j)
        errors.push({ path: `${p}.id`, message: `Two beats of "${s.id}" are called "${b.id}".` });
      if (b.carries === "ask" && !angle.ask)
        errors.push({
          path: `${p}.carries`,
          message: `The angle "${angle.id}" asks nothing of the viewer: this beat carries its message, what they remember, or its audience.`,
        });
      if (b.handsOn !== undefined) {
        const next = s.beats[j + 1];
        if (!next)
          errors.push({
            path: `${p}.handsOn`,
            message: `"${b.id}" is the last beat: there is no next beat to hand ${b.handsOn} on to.`,
          });
        else if (!holds(b, b.handsOn) || !holds(next, b.handsOn))
          errors.push({
            path: `${p}.handsOn`,
            message: `"${b.id}" hands on ${b.handsOn}, and it isn't a component or moving graphic of both "${b.id}" and "${next.id}": what carries on is on screen in both beats.`,
          });
      }
      b.material.forEach((m, k) => {
        const mp = `${p}.material.${String(k)}`;
        if (m.kind === "component" && !page.components.includes(m.name))
          errors.push({
            path: `${mp}.name`,
            message: `The page has no component "${m.name}" with an HTML copy: ${page.components.slice(0, 12).join(", ") || "it has none"}.`,
          });
        if ((m.kind === "image" || m.kind === "video") && !page.files.includes(m.src))
          errors.push({
            path: `${mp}.src`,
            message: `There is no file "${m.src}". ${m.kind === "image" ? 'Images are named as the extraction has them: "images/<file>", or "footage/<file>" for the person\'s own.' : 'Videos are named as the extraction has them: "videos/<file>", or "footage/<file>" for the person\'s own.'}`,
          });
        const id = m.kind === "component" ? m.name : m.kind === "words" ? null : m.src;
        if (id && page.picked && !page.picked.includes(id))
          errors.push({
            path: mp,
            message: `The person didn't pick "${id}" for the film. It is made of ${page.picked.length ? `what they picked: ${page.picked.join(", ")}` : "words alone"}.`,
          });
        if (m.kind === "words" && text !== null && !text.includes(normText(m.quote)))
          errors.push({
            path: `${mp}.quote`,
            message: `The page doesn't say "${m.quote}". Words on screen are the page's own, as it writes them.`,
          });
      });
    });
    if (page.picked) {
      const used = new Set(s.beats.flatMap((b) => b.material.map(key)).map((k) => k.slice(2)));
      const left = page.picked.filter((id) => !used.has(id));
      if (left.length)
        errors.push({
          path: `${at}.beats`,
          message: `"${s.id}" leaves out what the person picked for the film: ${left.join(", ")}. Everything they picked is in each storyboard.`,
        });
    }
    if (!s.beats.some((b) => b.carries === "remember"))
      errors.push({
        path: `${at}.beats`,
        message: `No beat of "${s.id}" lands what the viewer must remember: "${angle.remember}". One beat carries it.`,
      });
    if (text !== null && !page.edit && !s.beats.some((b) => b.role === "product"))
      errors.push({
        path: `${at}.beats`,
        message: `"${s.id}" never shows the product: one beat at least is the product acting.`,
      });
    const other = r.data[i - 1];
    if (other) {
      if (other.id === s.id)
        errors.push({ path: `${at}.id`, message: `Both storyboards are called "${s.id}".` });
      const seen = (x: Storyboard) => x.beats.map((b) => b.material.map(key).sort().join("+"));
      const [a, b] = [seen(other), seen(s)];
      const same = new Set(a).size === new Set(b).size && a.every((m) => b.includes(m));
      if (same && a[0] === b[0])
        errors.push({
          path: at,
          message: `"${s.id}" shows what "${other.id}" shows, opening on the same thing: the two storyboards differ in what the viewer watches. Use other material, or open on another beat.`,
        });
    }
  });
  return errors.length ? { ok: false, errors } : { ok: true, stories: r.data };
}

export function saveStories(
  workDir: string,
  reference: string,
  angle: string,
  stories: Storyboard[],
  from?: NonNullable<SavedStories["from"]>,
): SavedStories {
  mkdirSync(storyDir(workDir, reference), { recursive: true });
  const saved: SavedStories = {
    reference,
    at: new Date().toISOString(),
    angle,
    ...(from ? { from } : {}),
    stories,
  };
  writeWhole(record(workDir, reference), JSON.stringify(saved, null, 2) + "\n");
  return saved;
}

export function loadStories(workDir: string, reference: string): SavedStories | null {
  const file = record(workDir, reference);
  if (!existsSync(file)) return null;
  try {
    const v = JSON.parse(readFileSync(file, "utf8")) as SavedStories;
    return Storyboards.safeParse(v.stories).success ? v : null;
  } catch {
    return null;
  }
}

export function dropStories(workDir: string, reference: string) {
  rmSync(storyDir(workDir, reference), { recursive: true, force: true });
}

const statement = (reference: string, at: string, c: StoryChoice) =>
  `story:${reference}:${at}:${JSON.stringify([c.story, c.beats.map((b) => [b.id, b.shows ?? ""])])}`;

/** Records the storyboard the person picked, as they edited it. */
export function saveStoryChoice(
  workDir: string,
  reference: string,
  input: unknown,
  by: StoryBy = "chat",
): { ok: true; story: Storyboard; by: StoryBy } | { ok: false; errors: Errors } {
  const saved = loadStories(workDir, reference);
  if (!saved)
    return {
      ok: false,
      errors: [
        {
          path: "reference",
          message: `No story was proposed for "${reference}": propose_story first.`,
        },
      ],
    };
  const parsed = StoryChoice.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  const c = parsed.data;
  const board = saved.stories.find((s) => s.id === c.story);
  if (!board)
    return {
      ok: false,
      errors: [
        {
          path: "story",
          message: `No storyboard "${c.story}" was proposed: ${saved.stories.map((s) => s.id).join(", ")}.`,
        },
      ],
    };
  const errors: Errors = [];
  if (c.beats.length < Math.min(3, board.beats.length))
    errors.push({
      path: "beats",
      message: "A story keeps three beats at least, or all of them when it has fewer.",
    });
  c.beats.forEach((b, i) => {
    if (!board.beats.some((x) => x.id === b.id))
      errors.push({
        path: `beats.${String(i)}.id`,
        message: `"${c.story}" has no beat "${b.id}": ${board.beats.map((x) => x.id).join(", ")}.`,
      });
    else if (c.beats.findIndex((x) => x.id === b.id) < i)
      errors.push({ path: `beats.${String(i)}.id`, message: `The beat "${b.id}" is kept twice.` });
  });
  if (errors.length) return { ok: false, errors };
  const story = edited(board, c);
  if (!story.beats.some((b) => b.carries === "remember"))
    return {
      ok: false,
      errors: [
        {
          path: "beats",
          message:
            "The beat that lands what the viewer must remember was deleted: keep it, or the film forgets its point.",
        },
      ],
    };
  const chosen: Picked = {
    story: c.story,
    beats: c.beats.map((b) => (b.shows ? { id: b.id, shows: b.shows } : { id: b.id })),
    at: new Date().toISOString(),
    by,
    ...(by === "page" ? { seal: seal(statement(reference, saved.at, c)) } : {}),
  };
  writeWhole(record(workDir, reference), JSON.stringify({ ...saved, chosen }, null, 2) + "\n");
  const back = chosenStory(workDir, reference);
  if (!back) throw new Error("The story just picked can't be read back.");
  return { ok: true, story: back.story, by: back.by };
}

const holds = (b: Beat | undefined, what: string) =>
  b?.material.some(
    (m) => (m.kind === "component" && m.name === what) || (m.kind === "video" && m.src === what),
  ) ?? false;

/** A storyboard as the person kept it: their beats, in their order, in their words. */
function edited(board: Storyboard, c: StoryChoice): Storyboard {
  const beats = c.beats.flatMap((k) => {
    const b = board.beats.find((x) => x.id === k.id);
    return b ? [k.shows ? { ...b, shows: k.shows } : b] : [];
  });
  return {
    ...board,
    // Moved or with a beat gone between, two that carried something on may no longer meet.
    beats: beats.map(({ handsOn, ...b }, i) =>
      handsOn && holds(beats[i + 1], handsOn) ? { ...b, handsOn } : b,
    ),
  };
}

/** Whether the stories proposed are for the angle and the material the person has picked now. */
export const storiesStand = (saved: SavedStories, now: StoryBasis): boolean =>
  saved.angle === now.angle.id &&
  (!saved.from ||
    (saved.from.message === now.angle.message &&
      // Nothing picked now is the page read again, not another pick.
      (now.material === null ||
        [...saved.from.material].sort().join("\n") === [...now.material].sort().join("\n"))));

/** What a story is told from: the angle as the person left it, and what they picked by id. */
export type StoryBasis = { angle: Angle; material: string[] | null };

/** The story the person kept; null if none, or if what it was told from changed since. */
export function chosenStory(
  workDir: string,
  reference: string,
  now?: StoryBasis,
): { story: Storyboard; by: StoryBy } | null {
  const saved = loadStories(workDir, reference);
  const c = saved?.chosen;
  if (!saved || !c) return null;
  if (now && !storiesStand(saved, now)) return null;
  const board = saved.stories.find((s) => s.id === c.story);
  if (!board) return null;
  const by: StoryBy =
    c.by === "page" && sealed(statement(reference, saved.at, c), c.seal) ? "page" : "chat";
  return { story: edited(board, c), by };
}

/** The components the story casts: the only ones the film's proposal may animate. */
export const castOf = (story: Storyboard) => [
  ...new Set(
    story.beats.flatMap((b) => b.material.flatMap((m) => (m.kind === "component" ? [m.name] : []))),
  ),
];

/** The storyboards, for the person: what each shows, beat by beat. */
export function storiesInWords(stories: Storyboard[]): string[] {
  return stories.map(
    (s, i) =>
      `${String(i + 1)}. ${s.title}: ${s.beats.map((b) => b.shows.replace(/\.$/, "")).join(" → ")}.`,
  );
}
