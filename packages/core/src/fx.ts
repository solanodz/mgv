// Motion core: pure techniques over `progress`, shared by every component.
// No state, timers or unseeded randomness: same input => same output on web and in video.
import { springs, type SpringName } from "@repo/tokens";
import type { CSSProperties } from "react";
import { clamp01 } from "./easing.js";
import { easeOut, round3 } from "./motion.js";

// ---------------------------------------------------------------------------
// Analytic spring
// ---------------------------------------------------------------------------

/**
 * Position of a spring from 0 to 1 at time `t` (seconds), using the closed-form solution of the
 * damped oscillator. It doesn't integrate frame by frame: it gives the same value on any frame.
 */
export function springAt(t: number, name: SpringName = "base"): number {
  if (t <= 0) return 0;
  const { mass, stiffness, damping } = springs[name];
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-zeta * w0 * t);
    return 1 - decay * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  }
  if (zeta === 1) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  const s = w0 * Math.sqrt(zeta * zeta - 1);
  const r1 = -zeta * w0 + s;
  const r2 = -zeta * w0 - s;
  return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
}

/**
 * Spring over a local 0..1 progress lasting `seconds`. Normalized to end
 * exactly at 1 when local = 1 (the rest of the settling is imperceptible).
 */
export function springProgress(local: number, seconds: number, name: SpringName = "base"): number {
  const l = clamp01(local);
  if (l >= 1) return 1;
  const end = springAt(seconds, name);
  return springAt(l * seconds, name) / end;
}

// ---------------------------------------------------------------------------
// Seeded randomness
// ---------------------------------------------------------------------------

/** Hash from text to a 32-bit integer (FNV-1a). Stable seed for the same content. */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Pseudo-random value in [0, 1) for (seed, index). Pure: no internal state. */
export function random(seed: number, index: number): number {
  let t = (seed + Math.imul(index + 1, 0x9e3779b9)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------------------
// Self-drawing SVG stroke
// ---------------------------------------------------------------------------

/**
 * Props for a `<path pathLength={1}>` that draws from 0 to 1. The stroke is never longer
 * than its path: at local = 0 it's invisible, at local = 1 it's complete.
 */
export function drawStroke(local: number, ease = easeOut): CSSProperties {
  const e = ease(clamp01(local));
  return {
    strokeDasharray: "1 1",
    strokeDashoffset: round3(1 - e),
    opacity: e > 0 ? 1 : 0,
  };
}

// ---------------------------------------------------------------------------
// clip-path: reveal without scaling the content
// ---------------------------------------------------------------------------

export type Side = "left" | "right" | "top" | "bottom";

/** Rectangular wipe: the content appears from `from` toward the opposite side. */
export function clipInset(local: number, from: Side = "left", ease = easeOut): string {
  const hidden = round3((1 - ease(clamp01(local))) * 100);
  const r = { top: 0, right: 0, bottom: 0, left: 0 };
  const opposite: Record<Side, Side> = {
    left: "right",
    right: "left",
    top: "bottom",
    bottom: "top",
  };
  r[opposite[from]] = hidden;
  return `inset(${r.top}% ${r.right}% ${r.bottom}% ${r.left}%)`;
}

/** Iris: circle that grows from (x, y) in %. At local = 1 it covers the whole element. */
export function clipCircle(local: number, x = 50, y = 50, ease = easeOut): string {
  // A radius % resolves against √(w² + h²) / √2. The farthest corner from (x, y)
  // is, for any box aspect ratio, at most √2 · max(dx, dy) in that unit
  // (in a very wide box, the center needs ≈70.7%, not 50%).
  const far = Math.SQRT2 * Math.max(x, 100 - x, y, 100 - y);
  const radius = round3(ease(clamp01(local)) * (far + 1));
  return `circle(${radius}% at ${x}% ${y}%)`;
}

// ---------------------------------------------------------------------------
// Spatial stagger
// ---------------------------------------------------------------------------

/**
 * Local progress of an element based on its distance (0..1) from an origin: nearer ones
 * start first. `spread` is the fraction of progress the whole wave takes up.
 */
export function waveProgress(progress: number, distance: number, spread = 0.5): number {
  const span = 1 - spread;
  return clamp01((progress - clamp01(distance) * spread) / span);
}

/** Normalized distance from cell (col, row) to the center of a cols × rows grid. */
export function centerDistance(col: number, row: number, cols: number, rows: number): number {
  const cx = (cols - 1) / 2;
  const cy = (rows - 1) / 2;
  const max = Math.hypot(cx, cy) || 1;
  return Math.hypot(col - cx, row - cy) / max;
}

/** Normalized diagonal distance (top-left first). */
export function diagonalDistance(col: number, row: number, cols: number, rows: number): number {
  const max = cols + rows - 2;
  return max > 0 ? (col + row) / max : 0;
}

// ---------------------------------------------------------------------------
// Odometer: digits that roll per slot
// ---------------------------------------------------------------------------

export type RollSlot =
  { kind: "digit"; offset: number; blur: number; strip: number } | { kind: "static"; char: string };

/**
 * Computes each slot of a number that rolls to `text` (already formatted). Digits
 * spin from 0, the ones on the left spin fewer times and start earlier; the blur comes from
 * the speed (motion blur), so it fades out on its own as it slows.
 */
export function rollSlots(text: string, progress: number, stagger = 0.06, maxBlur = 4): RollSlot[] {
  const chars = Array.from(text);
  const digitCount = chars.filter((c) => /\d/.test(c)).length;
  let d = 0;
  return chars.map((char) => {
    if (!/\d/.test(char)) return { kind: "static", char };
    const index = d++;
    const target = Number(char);
    // More turns to the right: the units spin faster, like a real counter.
    const spins = 1 + Math.round((index / Math.max(1, digitCount - 1)) * 2);
    const total = target + spins * 10;
    const local = (p: number) =>
      clamp01((p - index * stagger) / Math.max(0.2, 1 - stagger * (digitCount - 1)));
    const at = (p: number) => easeOut(local(p)) * total;
    const offset = at(progress);
    const eps = 0.01;
    const speed = Math.abs(at(Math.min(1, progress + eps)) - offset) / eps;
    return {
      kind: "digit",
      offset: round3(offset),
      blur: round3(Math.min(maxBlur, speed * 0.04)),
      strip: spins + 1,
    };
  });
}
