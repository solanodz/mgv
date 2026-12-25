/* eslint-disable @typescript-eslint/no-non-null-assertion -- every index here is worked out
   from the size of what it goes into, and a check for each would run millions of times a frame. */
// What the portable cutter does with pixels, apart from the models: masks (a byte a pixel, 255 is
// all of it), the boxes they fill, and the pictures made with them. native/cutout.swift has the
// same steps for macOS: what changes in one is likely to be wanted in the other.

export type Mask = Uint8Array;
export type Size = { w: number; h: number };
/** [x, y, w, h], as parts of the frame from its top left. */
export type Box = [number, number, number, number];

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

type Taps = { from: Int32Array; weight: Float32Array; taps: number };

/** Which pixels of a line make each pixel of a longer or shorter one, and how much of each. */
function tapsFor(from: number, to: number): Taps {
  const ratio = from / to;
  const reach = Math.max(1, ratio);
  const taps = Math.ceil(reach) * 2 + 1;
  const start = new Int32Array(to);
  const weight = new Float32Array(to * taps);
  for (let i = 0; i < to; i++) {
    const middle = (i + 0.5) * ratio;
    const first = Math.floor(middle - reach);
    start[i] = first;
    let sum = 0;
    for (let k = 0; k < taps; k++) {
      const n = first + k;
      const w = n < 0 || n >= from ? 0 : Math.max(0, 1 - Math.abs(n + 0.5 - middle) / reach);
      weight[i * taps + k] = w;
      sum += w;
    }
    for (let k = 0; k < taps; k++) weight[i * taps + k]! /= sum;
  }
  return { from: start, weight, taps };
}

/**
 * A picture at another size, its pixels averaged when it gets smaller. `step` is how many numbers
 * a pixel takes in `src` and `channels` how many of them are kept.
 */
export function resized(
  src: ArrayLike<number>,
  a: Size,
  b: Size,
  channels = 1,
  step = channels,
): Float32Array {
  const across = tapsFor(a.w, b.w);
  const down = tapsFor(a.h, b.h);
  const lines = new Float32Array(b.w * a.h * channels);
  const { from, weight, taps } = across;
  for (let y = 0; y < a.h; y++)
    for (let x = 0; x < b.w; x++) {
      const start = (y * a.w + from[x]!) * step;
      for (let c = 0; c < channels; c++) {
        let sum = 0;
        for (let k = 0; k < taps; k++) {
          const w = weight[x * taps + k]!;
          if (w !== 0) sum += src[start + k * step + c]! * w;
        }
        lines[(y * b.w + x) * channels + c] = sum;
      }
    }
  const out = new Float32Array(b.w * b.h * channels);
  const row = b.w * channels;
  for (let y = 0; y < b.h; y++) {
    for (let k = 0; k < down.taps; k++) {
      const w = down.weight[y * down.taps + k]!;
      if (w === 0) continue;
      const p = (down.from[y]! + k) * row;
      const q = y * row;
      for (let i = 0; i < row; i++) out[q + i]! += lines[p + i]! * w;
    }
  }
  return out;
}

/** Numbers as a mask: 0 to 255, rounded. */
export const asMask = (m: ArrayLike<number>): Mask => Uint8Array.from(new Uint8ClampedArray(m));

/** Stretches a mask so `low` is nothing and `high` is all. */
export function leveled(m: Mask, low: number, high: number): Mask {
  const to = Uint8Array.from({ length: 256 }, (_, i) =>
    Math.round(clamp((i / 255 - low) / (high - low), 0, 1) * 255),
  );
  return m.map((v) => to[v]!);
}

/** Every pixel as the average of those `r` around it, twice: near enough to a soft lens. */
export function soft(m: Mask, { w, h }: Size, r: number): Mask {
  const across = r * 2 + 1;
  const pass = (src: Mask, n: number, lines: number, next: number, line: number) => {
    const out = new Uint8Array(src.length);
    // The line with its ends drawn out, so the window never leaves it.
    const long = new Uint8Array(n + across);
    for (let l = 0; l < lines; l++) {
      const o = l * line;
      for (let i = 0; i < n; i++) long[i + r] = src[o + i * next]!;
      long.fill(long[r]!, 0, r);
      long.fill(long[n + r - 1]!, n + r);
      let sum = 0;
      for (let i = 0; i < across; i++) sum += long[i]!;
      for (let i = 0; i < n; i++) {
        out[o + i * next] = (sum + r) / across;
        sum += long[i + across]! - long[i]!;
      }
    }
    return out;
  };
  const both = (src: Mask) => pass(pass(src, w, h, 1, w), h, w, w, 1);
  return both(both(m));
}

/** Every pixel takes the most of those `r` around it: the mask, larger by that much. */
export function wider(m: Mask, { w, h }: Size, r: number): Mask {
  const across = r * 2 + 1;
  // Each line goes in runs as long as the window: the most so far in its run, and the most from
  // there to the run's end. A window is always the end of one run and the start of the next.
  const pass = (src: Mask, n: number, lines: number, next: number, line: number) => {
    const out = new Uint8Array(src.length);
    const long = Math.ceil((n + r * 2) / across) * across;
    const value = new Uint8Array(long);
    const before = new Uint8Array(long);
    const after = new Uint8Array(long);
    for (let l = 0; l < lines; l++) {
      const o = l * line;
      for (let i = 0; i < n; i++) value[i + r] = src[o + i * next]!;
      for (let i = 0; i < long; i++)
        before[i] = i % across === 0 ? value[i]! : Math.max(before[i - 1]!, value[i]!);
      for (let i = long - 1; i >= 0; i--)
        after[i] = i % across === across - 1 ? value[i]! : Math.max(after[i + 1]!, value[i]!);
      for (let i = 0; i < n; i++) out[o + i * next] = Math.max(after[i]!, before[i + r * 2]!);
    }
    return out;
  };
  return pass(pass(m, w, h, 1, w), h, w, w, 1);
}

/** The mask, smaller by `r` all around. */
export const narrower = (m: Mask, size: Size, r: number): Mask =>
  wider(
    m.map((v) => 255 - v),
    size,
    r,
  ).map((v) => 255 - v);

/** Where a mask is and how much of the frame it fills; null if nowhere. */
export function boxOf(m: Mask, { w, h }: Size): { box: Box; area: number } | null {
  let [x0, y0, x1, y1, n] = [w, h, -1, -1, 0];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (m[y * w + x]! <= 127) continue;
      n++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      y1 = y;
    }
  if (!n) return null;
  return {
    box: [x0 / w, y0 / h, (x1 - x0 + 1) / w, (y1 - y0 + 1) / h],
    area: n / (w * h),
  };
}

/** How much two boxes are the same one: what they share over what they take up together. */
export function alike(a: Box, b: Box): number {
  const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]);
  const h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]);
  return w <= 0 || h <= 0 ? 0 : (w * h) / (a[2] * a[3] + b[2] * b[3] - w * h);
}

/** The box that holds both. */
export function both(a: Box, b: Box): Box {
  const [x, y] = [Math.min(a[0], b[0]), Math.min(a[1], b[1])];
  return [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y];
}

/** How much of `a` is inside `b`. */
export function shared(a: Mask, b: Mask): number {
  let [n, both] = [0, 0];
  for (let i = 0; i < a.length; i++) {
    if (a[i]! <= 127) continue;
    n++;
    if (b[i]! > 127) both++;
  }
  return n ? both / n : 0;
}

/** How much two masks are the same one: what they share over what they take up together. */
export function overlap(a: Mask, b: Mask): number {
  let [one, two] = [0, 0];
  for (let i = 0; i < a.length; i++) {
    const n = Number(a[i]! > 127) + Number(b[i]! > 127);
    if (n > 0) one++;
    if (n > 1) two++;
  }
  return one ? two / one : 0;
}

const CELL = 4;

/** Every patch of the mask's cells alike: which is whose, and what each one is. */
function patched(m: Mask, { w, h }: Size) {
  const [cw, ch] = [Math.ceil(w / CELL), Math.ceil(h / CELL)];
  const middle = (n: number, most: number) => Math.min(most - 1, n * CELL + CELL / 2);
  const on = Uint8Array.from({ length: cw * ch }, (_, i) =>
    m[middle(Math.floor(i / cw), h) * w + middle(i % cw, w)]! > 127 ? 1 : 0,
  );
  const of = new Int32Array(cw * ch).fill(-1);
  const patches: { on: boolean; size: number; edge: boolean }[] = [];
  for (let start = 0; start < of.length; start++) {
    if (of[start]! >= 0) continue;
    const id = patches.length;
    const patch = { on: on[start] === 1, size: 0, edge: false };
    const stack = [start];
    of[start] = id;
    for (let c = stack.pop(); c !== undefined; c = stack.pop()) {
      patch.size++;
      const [x, y] = [c % cw, Math.floor(c / cw)];
      if (x === 0 || y === 0 || x === cw - 1 || y === ch - 1) patch.edge = true;
      const go = (n: number) => {
        if (of[n]! >= 0 || on[n] !== on[start]) return;
        of[n] = id;
        stack.push(n);
      };
      if (x > 0) go(c - 1);
      if (x < cw - 1) go(c + 1);
      if (y > 0) go(c - cw);
      if (y < ch - 1) go(c + cw);
    }
    patches.push(patch);
  }
  return {
    patches,
    cells: cw * ch,
    at: (x: number, y: number) => of[((y / CELL) | 0) * cw + ((x / CELL) | 0)]!,
  };
}

/**
 * The mask without what isn't the thing: crumbs apart from it, and holes in it smaller than one
 * part in `pinhole` of it.
 */
export function whole(m: Mask, size: Size, pinhole = 40): Mask {
  const { patches, at } = patched(m, size);
  const most = patches.reduce((n, p) => (p.on ? Math.max(n, p.size) : n), 0);
  if (!most) return m;
  const out = m.slice();
  for (let y = 0; y < size.h; y++)
    for (let x = 0; x < size.w; x++) {
      const it = patches[at(x, y)]!;
      if (it.on && it.size * 12 < most) out[y * size.w + x] = 0;
      if (!it.on && !it.edge && it.size * pinhole < most) out[y * size.w + x] = 255;
    }
  return out;
}

/** The pieces of a mask that don't touch each other, the largest first, without specks. */
export function pieces(m: Mask, size: Size, least: number): { mask: Mask; box: Box }[] {
  const { patches, cells, at } = patched(m, size);
  return patches
    .map((p, id) => ({ ...p, id }))
    .filter((p) => p.on && p.size / cells > least)
    .sort((a, b) => b.size - a.size)
    .flatMap(({ id }) => {
      const mask = new Uint8Array(m.length);
      for (let y = 0; y < size.h; y++)
        for (let x = 0; x < size.w; x++)
          if (at(x, y) === id) mask[y * size.w + x] = m[y * size.w + x]!;
      const it = boxOf(mask, size);
      return it ? [{ mask, box: it.box }] : [];
    });
}

/** Pixel by pixel, what two of the three looks say. */
export function voted(looks: Mask[]): Mask {
  const [a, b, c] = looks;
  if (!a || !b || !c) return a ?? new Uint8Array(0);
  return a.map((v, p) => Math.max(Math.min(v, b[p]!), Math.min(Math.max(v, b[p]!), c[p]!)));
}

/** How bright each pixel is, softened so a video's own noise doesn't count as movement. */
export function brightness(rgb: ArrayLike<number>, size: Size): Mask {
  const out = new Uint8Array(size.w * size.h);
  for (let p = 0; p < out.length; p++)
    out[p] = (rgb[p * 3]! * 77 + rgb[p * 3 + 1]! * 150 + rgb[p * 3 + 2]! * 29) / 256;
  return soft(out, size, 2);
}

/**
 * What is known of a mask after another frame. The models look at each frame by itself and change
 * their mind about a reflection or a shadow: where the picture stood still, what was known weighs
 * more, and where it moved only the new frame knows.
 */
export function steadied(was: Mask, fresh: Mask, before: Mask, now: Mask): Mask {
  const out = new Uint8Array(was.length);
  for (let p = 0; p < out.length; p++) {
    // Up to 3 of 255 it is still; from 12 it moved.
    const moved = clamp(Math.abs(now[p]! - before[p]!) - 3, 0, 9);
    const weight = 26 + (moved * 230) / 9;
    const mixed = was[p]! * (256 - weight) + fresh[p]! * weight;
    // Rounded towards what is new, or it would never arrive.
    out[p] = Math.min(255, (mixed + (fresh[p]! > was[p]! ? 255 : 0)) / 256);
  }
  return out;
}

type Level = Size & { c: Float32Array };

/**
 * Paints into `out` every pixel that isn't `known` from what is around it: the known colors are
 * averaged into smaller and smaller pictures, and each hole filled from the first that reaches it.
 * Soft inside, right at the edges, which is where it shows.
 */
export function fill(out: Uint8Array, known: (p: number) => boolean, { w: W, h: H }: Size): void {
  const half = (n: number) => (n + 1) >> 1;
  const first: Level = { w: half(W), h: half(H), c: new Float32Array(half(W) * half(H) * 4) };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      if (!known(p)) continue;
      const q = ((y >> 1) * first.w + (x >> 1)) * 4;
      for (let k = 0; k < 3; k++) first.c[q + k]! += out[p * 4 + k]!;
      first.c[q + 3]! += 1;
    }
  const share = (c: Float32Array, i: number, by: number) => {
    for (let k = 0; k < 4; k++) c[i + k]! /= by;
  };
  for (let i = 0; i < first.c.length; i += 4)
    if (first.c[i + 3]!) share(first.c, i, first.c[i + 3]!);
  const levels = [first];
  for (let last = first; last.w > 1 || last.h > 1; last = levels.at(-1)!) {
    const next: Level = { w: half(last.w), h: half(last.h), c: new Float32Array(0) };
    next.c = new Float32Array(next.w * next.h * 4);
    for (let y = 0; y < last.h; y++)
      for (let x = 0; x < last.w; x++) {
        const p = (y * last.w + x) * 4;
        const q = ((y >> 1) * next.w + (x >> 1)) * 4;
        for (let k = 0; k < 4; k++) next.c[q + k]! += last.c[p + k]!;
      }
    // A corner that knows one pixel of four says less than a full one.
    for (let i = 0; i < next.c.length; i += 4)
      if (next.c[i + 3]! > 1) share(next.c, i, next.c[i + 3]!);
    levels.push(next);
  }
  const top = levels.at(-1)!;
  if (top.c[3]!) share(top.c, 0, top.c[3]);
  /** The colors of a level where a pixel of the one twice its size falls, one channel. */
  const between = (l: Level, x: number, y: number) => {
    const u = clamp(x / 2 - 0.25, 0, l.w - 1);
    const v = clamp(y / 2 - 0.25, 0, l.h - 1);
    const [x0, y0] = [u | 0, v | 0];
    const [fx, fy] = [u - x0, v - y0];
    const right = x0 + 1 < l.w ? 4 : 0;
    const under = y0 + 1 < l.h ? l.w * 4 : 0;
    const p = (y0 * l.w + x0) * 4;
    return (k: number) =>
      (l.c[p + k]! * (1 - fx) + l.c[p + right + k]! * fx) * (1 - fy) +
      (l.c[p + under + k]! * (1 - fx) + l.c[p + under + right + k]! * fx) * fy;
  };
  for (let i = levels.length - 2; i >= 0; i--) {
    const [l, up] = [levels[i]!, levels[i + 1]!];
    for (let y = 0; y < l.h; y++)
      for (let x = 0; x < l.w; x++) {
        const p = (y * l.w + x) * 4;
        const missing = 1 - l.c[p + 3]!;
        if (missing <= 0) continue;
        const color = between(up, x, y);
        for (let k = 0; k < 4; k++) l.c[p + k]! += color(k) * missing;
      }
  }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      if (known(p)) continue;
      const color = between(first, x, y);
      for (let k = 0; k < 3; k++) out[p * 4 + k] = clamp(color(k), 0, 255);
    }
}

/** The frame without what `hole` covers, filled in from around it. */
export function without(frame: Uint8Array, hole: Mask, size: Size): Uint8Array {
  const out = frame.slice();
  fill(out, (p) => hole[p]! <= 10, size);
  return out;
}

/**
 * A subject alone. Its soft edges carry some of the wall it was in front of: they take the
 * subject's own color instead, so nothing glows around it over another ground.
 */
export function alone(frame: Uint8Array, mask: Mask, size: Size): Uint8Array {
  const out = frame.slice();
  fill(out, (p) => mask[p]! > 242, size);
  for (let p = 0; p < mask.length; p++) {
    const a = mask[p]!;
    if (a > 150 && a <= 242) {
      const t = (a - 150) / 92;
      for (let k = p * 4; k < p * 4 + 3; k++) out[k] = out[k]! * (1 - t) + frame[k]! * t;
    }
    out[p * 4 + 3] = a;
  }
  return out;
}

/**
 * What a thing keeps of its mask once people are in front of it. The model for people takes a cup
 * for somebody, on some frames and not on others: who really comes in front of the thing changes
 * the picture there, however slowly, so only that is theirs.
 */
export function infront(mask: Mask, people: Mask[], light: Mask, clear: Mask | null) {
  const kept = mask.slice();
  const next = clear ? clear.slice() : light.slice();
  for (let p = 0; p < mask.length; p++) {
    let theirs = 0;
    for (const m of people) theirs = Math.max(theirs, m[p]!);
    if (mask[p]! > 127 && (!clear || Math.abs(light[p]! - clear[p]!) <= 12)) theirs = 0;
    kept[p] = Math.min(mask[p]!, 255 - theirs);
    if (theirs === 0) next[p] = light[p]!;
  }
  return { mask: kept, clear: next };
}
