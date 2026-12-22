// What each frame of a draft is made of, as the film said it while it rendered: packed small,
// next to the page that marks it under the pointer.
import type { PointedAt } from "./sheet.js";

/** Its name in the film's page: kept equal to the host's. */
export const LAYERS_LOG = "__layers__";

export type Layers = {
  names: [PointedAt["kind"], string][];
  /** Per frame, bottom to top: [name, x, y, w, h]. A number is the earlier frame it is equal to. */
  at: ([number, number, number, number, number][] | number)[];
};

export function packLayers(byFrame: Map<number, PointedAt[]>, total: number): Layers {
  const names: Layers["names"] = [];
  const known = new Map<string, number>();
  const seen = new Map<string, number>();
  const at = Array.from({ length: total }, (_, frame) => {
    const list = (byFrame.get(frame) ?? []).map((l): [number, number, number, number, number] => {
      const key = `${l.kind}:${l.name}`;
      const i = known.get(key) ?? names.push([l.kind, l.name]) - 1;
      known.set(key, i);
      return [i, l.box.x, l.box.y, l.box.w, l.box.h];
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

/** A thing the person dragged on the draft before: what it was, where, and how far they took it. */
export type Moved = {
  frame: number;
  /** Where its beat began on that draft: the film may have been re-timed since. */
  from?: number;
  picked: PointedAt;
  move: { dx: number; dy: number };
};

/**
 * How far that thing is now from where it was, at the same moment of its beat. The nearest of
 * its kind and name to where they put it; null when nothing there has its name.
 */
export function landed(
  layers: Layers,
  { frame, from, picked, move }: Moved,
  beat: { from: number; to: number } | undefined,
): { dx: number; dy: number } | null {
  const at =
    beat && from !== undefined
      ? Math.min(Math.max(beat.from, beat.from + frame - from), beat.to - 1)
      : frame;
  const off = (b: PointedAt["box"]) =>
    Math.hypot(b.x - picked.box.x - move.dx, b.y - picked.box.y - move.dy);
  const now = layersOn(layers, at)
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
}

/** Whether it is where they put it, as far as an eye can tell. */
export const inPlace = (asked: Moved["move"], now: Moved["move"]): boolean =>
  Math.hypot(asked.dx - now.dx, asked.dy - now.dy) <= 4;

/** A move in words: "120 px right and 40 px up". */
export const wayOf = ({ dx, dy }: Moved["move"]): string =>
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
