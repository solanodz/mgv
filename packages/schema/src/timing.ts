import type { z } from "zod";
import type { ComponentMeta } from "./common.js";
import { components, cutTiming, type ComponentName, type Cut, type Shot } from "./scene.js";

/**
 * Timing from intent. A shot written without `duration` and with items without `from` is timed
 * here, before validation: items are placed by role and the shot lasts what its text takes to
 * read. The author says what the shot shows; the frames follow.
 *
 * - A backdrop starts at frame 0.
 * - Each lead opens a moment: the first at frame 0, the next one when the previous moment has
 *   been read.
 * - Its supporting items enter as it lands, a few frames apart. A supporting item listed
 *   before any lead goes with the first lead.
 * - The shot lasts until every item has been read, plus the cut that takes it out.
 *
 * A shot with a camera or a cursor keeps its frames: that is choreography, timed by hand.
 */

/** Reading time per word, in frames: about four words a second. */
export const FRAMES_PER_WORD = 8;
/** Still time after an entrance, in frames: at least a second, at most three. */
export const HOLD_FRAMES = { min: 30, max: 90 } as const;
/** Frames between two supporting items that enter with the same lead. */
export const SUPPORT_STAGGER = 6;
/** Shortest automatic shot: two seconds. */
export const AUTO_SHOT_MIN = 60;

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);

/** The zod definition behind a schema, unwrapping defaults, optionals and pipes. */
function defOf(schema: z.ZodType): { type: string; [k: string]: unknown } {
  let def = (schema as unknown as { def: { type: string; [k: string]: unknown } }).def;
  for (let i = 0; i < 8; i++) {
    const inner = (def.innerType ?? (def.type === "pipe" ? def.in : undefined)) as
      z.ZodType | undefined;
    if (!inner) break;
    def = (inner as unknown as { def: typeof def }).def;
  }
  return def;
}

/** Words of free text in a value, read through its schema: strings count, enums don't. */
function wordsIn(schema: z.ZodType, value: unknown): number {
  const def = defOf(schema);
  if (def.type === "string")
    return typeof value === "string" ? value.trim().split(/\s+/).filter(Boolean).length : 0;
  if (def.type === "array" && Array.isArray(value)) {
    return value.reduce<number>((n, v) => n + wordsIn(def.element as z.ZodType, v), 0);
  }
  if (def.type === "object" && isObject(value)) {
    const shape = def.shape as Record<string, z.ZodType>;
    return Object.entries(shape).reduce((n, [k, s]) => n + wordsIn(s, value[k]), 0);
  }
  return 0;
}

const metaOf = (component: unknown): ComponentMeta | undefined =>
  typeof component === "string" && component in components
    ? components[component as ComponentName]
    : undefined;

/**
 * Frames an item stays on screen once it has entered. Reading starts as the text starts to
 * appear, so the entrance counts: the item gets its words' worth of time in all, and never less
 * than a second still at the end, nor more than three.
 */
export function holdFrames(component: ComponentName, props: unknown, entranceFrames = 0): number {
  const meta: ComponentMeta = components[component];
  const words = wordsIn(meta.props, props);
  return Math.min(
    HOLD_FRAMES.max,
    Math.max(HOLD_FRAMES.min, words * FRAMES_PER_WORD - entranceFrames),
  );
}

const pace = (it: Raw) => (typeof it.pace === "number" && it.pace > 0 ? it.pace : 1);
const seek = (it: Raw) => (typeof it.seek === "number" && it.seek > 0 ? it.seek : 0);
const entrance = (it: Raw, meta: ComponentMeta) =>
  Math.round(Math.max(0, meta.minDurationInFrames - seek(it)) / pace(it));

/** True if the shot is left to the planner: no duration, no camera, no cursor. */
const isAuto = (shot: Raw) =>
  shot.duration === undefined &&
  !(Array.isArray(shot.camera) && shot.camera.length > 0) &&
  !(Array.isArray(shot.cursor) && shot.cursor.length > 0) &&
  Array.isArray(shot.items) &&
  shot.items.every((it) => isObject(it) && metaOf(it.component) !== undefined);

/** Places the items of an automatic shot and returns where its content ends. */
function placeItems(items: Raw[]): { items: Raw[]; end: number } {
  const placed = items.map((it) => ({ ...it }));
  const role = (it: Raw) => metaOf(it.component)?.role ?? "lead";
  const firstLead = placed.findIndex((it) => role(it) === "lead");
  // Moments: each lead with the supporting items that follow it.
  const moments: { lead: Raw | null; support: Raw[] }[] = [];
  placed.forEach((it, i) => {
    const r = role(it);
    if (r === "backdrop" || r === "overlay") return;
    if (r === "lead") moments.push({ lead: it, support: [] });
    else if (i < firstLead || moments.length === 0) {
      if (moments.length === 0) moments.push({ lead: null, support: [] });
      (moments[0] as { support: Raw[] }).support.push(it);
    } else moments.at(-1)?.support.push(it);
  });
  // A supporting item listed before the first lead waits for it.
  const orphan = moments[0]?.lead === null && moments[1] ? moments.shift() : undefined;
  if (orphan && moments[0]) moments[0].support.unshift(...orphan.support);

  let start = 0;
  let end = 0;
  const at = (it: Raw, from: number) => {
    if (typeof it.from !== "number") it.from = from;
    return it.from as number;
  };
  const readAt = (it: Raw) => {
    const meta = metaOf(it.component) as ComponentMeta;
    const enter = entrance(it, meta);
    return (it.from as number) + enter + holdFrames(it.component as ComponentName, it.props, enter);
  };
  for (const it of placed) if (role(it) === "backdrop" || role(it) === "overlay") at(it, 0);
  for (const m of moments) {
    let landed = start;
    if (m.lead) {
      const meta = metaOf(m.lead.component) as ComponentMeta;
      landed = at(m.lead, start) + entrance(m.lead, meta);
    }
    let momentEnd = m.lead ? readAt(m.lead) : start;
    m.support.forEach((s, k) => {
      at(s, landed + k * SUPPORT_STAGGER);
      momentEnd = Math.max(momentEnd, readAt(s));
    });
    end = Math.max(end, momentEnd);
    start = momentEnd;
  }
  return { items: placed, end };
}

/**
 * Times the automatic shots of a raw scene (before validation). Anything it doesn't
 * understand is left as it is, for the schema to report.
 */
export function placeShots(input: unknown): unknown {
  if (!isObject(input) || !Array.isArray(input.shots)) return input;
  const shots = input.shots as unknown[];
  const out: unknown[] = shots.map((s) => (isObject(s) && isAuto(s) ? { ...s } : s));
  const planned = out.map((s) => (isObject(s) && isAuto(s) ? placeItems(s.items as Raw[]) : null));
  out.forEach((s, i) => {
    const p = planned[i];
    if (!p || !isObject(s)) return;
    s.items = p.items;
    const next = out[i + 1];
    const asShot = (x: Raw) =>
      ({
        items: x.items,
        cut: (x.cut ?? "auto") as Cut,
        cutFrames: x.cutFrames,
        theme: x.theme,
      }) as Pick<Shot, "items" | "cut" | "cutFrames" | "theme">;
    // The cut that takes the shot out: during it the items are already leaving.
    const leaving =
      isObject(next) &&
      Array.isArray(next.items) &&
      next.items.every((it) => isObject(it) && metaOf(it.component))
        ? cutTiming(asShot(s), asShot(next)).frames
        : 0;
    s.duration = Math.max(AUTO_SHOT_MIN, p.end + leaving);
  });
  return { ...input, shots: out };
}
