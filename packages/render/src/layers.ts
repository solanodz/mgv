// What each frame of a draft is made of, as the film said it while it rendered: packed small,
// next to the page that marks it under the pointer.
import type { PointedAt } from "./sheet.js";

/** Its name in the film's page: kept equal to the host's. */
export const LAYERS_LOG = "__layers__";

export type Layers = {
  names: [PointedAt["kind"], string][];
  /**
   * Per frame, bottom to top: [name, x, y, w, h], and how round its corners are when they are.
   * A number is the earlier frame it is equal to.
   */
  at: (Layer[] | number)[];
};
type Layer = [number, number, number, number, number, number?];

export function packLayers(byFrame: Map<number, PointedAt[]>, total: number): Layers {
  const names: Layers["names"] = [];
  const known = new Map<string, number>();
  const seen = new Map<string, number>();
  const at = Array.from({ length: total }, (_, frame) => {
    const list = (byFrame.get(frame) ?? []).map((l): Layer => {
      const key = `${l.kind}:${l.name}`;
      const i = known.get(key) ?? names.push([l.kind, l.name]) - 1;
      known.set(key, i);
      const at: Layer = [i, l.box.x, l.box.y, l.box.w, l.box.h];
      if (l.radius) at.push(l.radius);
      return at;
    });
    const key = JSON.stringify(list);
    const before = seen.get(key);
    if (before !== undefined) return before;
    seen.set(key, frame);
    return list;
  });
  return { names, at };
}

/** What is on one frame, bottom to top. */
export function layersOn({ names, at }: Layers, frame: number): PointedAt[] {
  const v = at[frame];
  const list = typeof v === "number" ? at[v] : v;
  return (Array.isArray(list) ? list : []).flatMap(([i, x, y, w, h]) => {
    const n = names[i];
    return n ? [{ kind: n[0], name: n[1], box: { x, y, w, h } }] : [];
  });
}

/** Things the person dragged on the draft before: what each was, where, and how far it went. */
export type Moved = {
  frame: number;
  /** Where its beat began on that draft: the film may have been re-timed since. */
  from?: number;
  things: { picked: PointedAt; move: Move }[];
};
export type Move = { dx: number; dy: number };

/**
 * How far each thing is now from where it was, at the same moment of its beat. The nearest of
 * its kind and name to where they put it; null when nothing there has its name.
 */
export function landed(
  layers: Layers,
  { frame, from, things }: Moved,
  beat: { from: number; to: number } | undefined,
): (Move | null)[] {
  const at =
    beat && from !== undefined
      ? Math.min(Math.max(beat.from, beat.from + frame - from), beat.to - 1)
      : frame;
  const on = layersOn(layers, at);
  return things.map(({ picked, move }) => {
    const off = (b: PointedAt["box"]) =>
      Math.hypot(b.x - picked.box.x - move.dx, b.y - picked.box.y - move.dy);
    const now = on
      .filter((l) => l.kind === picked.kind && l.name === picked.name)
      .sort((a, b) => off(a.box) - off(b.box))[0];
    if (!now) return null;
    // Its size may have changed with it, when a letter that rose no longer does: it is there if a
    // side or its middle is.
    const along = (was: number, size: number, is: number, length: number, asked: number) =>
      [is - was, is + length / 2 - was - size / 2, is + length - was - size]
        .map(Math.round)
        .sort((a, b) => Math.abs(a - asked) - Math.abs(b - asked))[0] ?? 0;
    const a = picked.box;
    const b = now.box;
    return { dx: along(a.x, a.w, b.x, b.w, move.dx), dy: along(a.y, a.h, b.y, b.h, move.dy) };
  });
}

/** Whether it is where they put it, as far as an eye can tell. */
export const inPlace = (asked: Move, now: Move): boolean =>
  Math.hypot(asked.dx - now.dx, asked.dy - now.dy) <= 4;

/** A move in words: "120 px right and 40 px up". */
export const wayOf = ({ dx, dy }: Move): string =>
  [
    dx ? `${String(Math.abs(dx))} px ${dx > 0 ? "right" : "left"}` : "",
    dy ? `${String(Math.abs(dy))} px ${dy > 0 ? "down" : "up"}` : "",
  ]
    .filter(Boolean)
    .join(" and ") || "0 px";

/** Reads what the film logged for one frame, if that is what the line is. */
export function readLayers(text: string, into: Map<number, PointedAt[]>) {
  if (!text.startsWith(LAYERS_LOG)) return;
  const r = JSON.parse(text.slice(LAYERS_LOG.length)) as { frame: number; layers: PointedAt[] };
  into.set(r.frame, r.layers);
}
