// What each frame of a draft is made of, as the film said it while it rendered: packed small,
// next to the page that marks it under the pointer.
import type { PointedAt } from "./sheet.js";

/** Its name in the film's page: kept equal to the host's. */
export const LAYERS_LOG = "__layers__";

export type Layers = {
  names: [PointedAt["kind"], string][];
  /**
   * Per frame, bottom to top: [name, x, y, w, h], then how round its corners are, how far it is
   * turned and its size as if it weren't, when it is.
   * A number is the earlier frame it is equal to.
   */
  at: (Layer[] | number)[];
  /** The shape of what isn't its box: by frame, then by its place in that frame. */
  outlines?: Record<number, Record<number, number[][]>>;
};
type Layer = [number, number, number, number, number, ...number[]];

export function packLayers(byFrame: Map<number, PointedAt[]>, total: number): Layers {
  const names: Layers["names"] = [];
  const known = new Map<string, number>();
  const seen = new Map<string, number>();
  const outlines: NonNullable<Layers["outlines"]> = {};
  const at = Array.from({ length: total }, (_, frame) => {
    const shapes = Object.fromEntries(
      (byFrame.get(frame) ?? []).flatMap((l, i) => (l.outline ? [[i, l.outline]] : [])),
    );
    const list = (byFrame.get(frame) ?? []).map((l): Layer => {
      const key = `${l.kind}:${l.name}`;
      const i = known.get(key) ?? names.push([l.kind, l.name]) - 1;
      known.set(key, i);
      const at: Layer = [i, l.box.x, l.box.y, l.box.w, l.box.h];
      if (l.radius || l.turn) at.push(l.radius ?? 0);
      if (l.turn) at.push(l.turn, ...(l.size ? [l.size.w, l.size.h] : []));
      return at;
    });
    const some = Object.keys(shapes).length > 0;
    const key = JSON.stringify(some ? [list, shapes] : list);
    const before = seen.get(key);
    if (before !== undefined) return before;
    seen.set(key, frame);
    if (some) outlines[frame] = shapes;
    return list;
  });
  return { names, at, ...(Object.keys(outlines).length ? { outlines } : {}) };
}

/** What is on one frame, bottom to top. */
export function layersOn({ names, at }: Layers, frame: number): PointedAt[] {
  const v = at[frame];
  const list = typeof v === "number" ? at[v] : v;
  return (Array.isArray(list) ? list : []).flatMap(([i, x, y, w, h, , turn, sw, sh]) => {
    const n = names[i];
    if (!n) return [];
    const size = sw && sh ? { size: { w: sw, h: sh } } : {};
    return [{ kind: n[0], name: n[1], box: { x, y, w, h }, ...(turn ? { turn, ...size } : {}) }];
  });
}

/** What the person did to a thing of the draft: each part of it only when they did it. */
export type Change = {
  /** How far its middle went, in frame pixels: right and down. */
  move?: { dx: number; dy: number };
  /** Its new width and height, as parts of what they were. */
  resize?: { x: number; y: number };
  /** How far they turned it from how it was, in degrees to the right. */
  rotate?: number;
};
/** Things the person changed on the draft before: what each was, where, and how they left it. */
export type Moved = {
  frame: number;
  /** Where its beat began on that draft: the film may have been re-timed since. */
  from?: number;
  things: { picked: PointedAt; change: Change }[];
};

const middle = ({ box }: PointedAt) => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 });
const sizeOf = ({ box, size }: PointedAt) => size ?? { w: box.w, h: box.h };
const around = (turn: number) => Math.round((turn - 360 * Math.round(turn / 360)) * 10) / 10;

/** A thing as it was, or as they left it: a straight box, and how far to turn it. */
export function shapeOf(p: PointedAt, { move, resize, rotate }: Change = {}) {
  const c = middle(p);
  const was = sizeOf(p);
  const w = Math.round(was.w * (resize?.x ?? 1));
  const h = Math.round(was.h * (resize?.y ?? 1));
  const x = Math.round(c.x + (move?.dx ?? 0) - w / 2);
  const y = Math.round(c.y + (move?.dy ?? 0) - h / 2);
  const turn = around((p.size ? (p.turn ?? 0) : 0) + (rotate ?? 0));
  return { box: { x, y, w, h }, ...(turn ? { turn } : {}) };
}

/** How far, in pixels, a side may be from where they left it. */
const NEAR = 6;
/** The part of a box that is on the frame. */
const shown = (b: PointedAt["box"], { width, height }: { width: number; height: number }) => {
  const x = Math.max(0, b.x);
  const y = Math.max(0, b.y);
  return {
    x,
    y,
    w: Math.max(0, Math.min(width, b.x + b.w) - x),
    h: Math.max(0, Math.min(height, b.y + b.h) - y),
  };
};

/**
 * How each thing is now against how it was, at the same moment of its beat. The nearest of its
 * kind and name to where they put it; null when nothing there has its name.
 */
export function landed(
  layers: Layers,
  { frame, from, things }: Moved,
  beat: { from: number; to: number } | undefined,
  frameSize?: { width: number; height: number },
): (Change | null)[] {
  const at =
    beat && from !== undefined
      ? Math.min(Math.max(beat.from, beat.from + frame - from), beat.to - 1)
      : frame;
  const on = layersOn(layers, at);
  return things.map(({ picked, change }) => {
    const { move = { dx: 0, dy: 0 }, resize, rotate } = change;
    const was = middle(picked);
    const off = (p: PointedAt) =>
      Math.hypot(middle(p).x - was.x - move.dx, middle(p).y - was.y - move.dy);
    const now = on
      .filter((l) => l.kind === picked.kind && l.name === picked.name)
      .sort((a, b) => off(a) - off(b))[0];
    if (!now) return null;
    // Left partly out of the frame, only what shows is measured: it is there if that part is.
    if (frameSize && !change.rotate && !picked.turn && !now.turn) {
      const { box: left } = shapeOf(picked, change);
      const seen = shown(left, frameSize);
      const sides = [
        [seen.x, now.box.x],
        [seen.y, now.box.y],
        [seen.x + seen.w, now.box.x + now.box.w],
        [seen.y + seen.h, now.box.y + now.box.h],
      ];
      const cut = seen.w < left.w || seen.h < left.h;
      if (cut && sides.every(([a = 0, b = 0]) => Math.abs(a - b) <= NEAR)) return change;
    }
    if (resize || rotate) {
      // Turned near 45 degrees, words don't say how big they are.
      if (resize && now.turn && !now.size) return null;
      const a = sizeOf(picked);
      const b = sizeOf(now);
      return {
        move: { dx: Math.round(middle(now).x - was.x), dy: Math.round(middle(now).y - was.y) },
        ...(resize ? { resize: { x: b.w / a.w, y: b.h / a.h } } : {}),
        ...(rotate ? { rotate: around((now.turn ?? 0) - (picked.turn ?? 0)) } : {}),
      };
    }
    // Its size may have changed with it, when a letter that rose no longer does: it is there if a
    // side or its middle is.
    const along = (was: number, size: number, is: number, length: number, asked: number) =>
      [is - was, is + length / 2 - was - size / 2, is + length - was - size]
        .map(Math.round)
        .sort((a, b) => Math.abs(a - asked) - Math.abs(b - asked))[0] ?? 0;
    const a = picked.box;
    const b = now.box;
    return {
      move: { dx: along(a.x, a.w, b.x, b.w, move.dx), dy: along(a.y, a.h, b.y, b.h, move.dy) },
    };
  });
}

/** Whether it is how they left it, as far as an eye can tell. */
export function inPlace(asked: Change, now: Change): boolean {
  const a = asked.move ?? { dx: 0, dy: 0 };
  const b = now.move ?? { dx: 0, dy: 0 };
  const near = asked.resize || asked.rotate ? 6 : 4;
  const sized =
    !asked.resize ||
    (now.resize !== undefined &&
      Math.abs(now.resize.x / asked.resize.x - 1) <= 0.04 &&
      Math.abs(now.resize.y / asked.resize.y - 1) <= 0.04);
  const turned = !asked.rotate || Math.abs(around((now.rotate ?? 0) - asked.rotate)) <= 1;
  return Math.hypot(a.dx - b.dx, a.dy - b.dy) <= near && sized && turned;
}

/** A change in words: "120 px right and 40 px up, 70% of its size, turned 5° to the right". */
export function wayOf({ move, resize, rotate }: Change): string {
  const { dx, dy } = move ?? { dx: 0, dy: 0 };
  const part = (n: number) => `${String(Math.round(n * 100))}%`;
  const even = resize && Math.abs(resize.x - resize.y) < 0.02;
  return (
    [
      [
        dx ? `${String(Math.abs(dx))} px ${dx > 0 ? "right" : "left"}` : "",
        dy ? `${String(Math.abs(dy))} px ${dy > 0 ? "down" : "up"}` : "",
      ]
        .filter(Boolean)
        .join(" and "),
      resize && even ? `${part(resize.x)} of its size` : "",
      resize && !even && part(resize.x) !== "100%" ? `${part(resize.x)} as wide` : "",
      resize && !even && part(resize.y) !== "100%" ? `${part(resize.y)} as tall` : "",
      rotate !== undefined
        ? `turned ${String(Math.abs(rotate))}° to the ${rotate < 0 ? "left" : "right"}`
        : "",
    ]
      .filter(Boolean)
      .join(", ") || "0 px"
  );
}

/** Reads what the film logged for one frame, if that is what the line is. */
export function readLayers(text: string, into: Map<number, PointedAt[]>) {
  if (!text.startsWith(LAYERS_LOG)) return;
  const r = JSON.parse(text.slice(LAYERS_LOG.length)) as { frame: number; layers: PointedAt[] };
  into.set(r.frame, r.layers);
}
