// Pure easing curves. Same input => same output: they work the same on web and in video.

export type Bezier = readonly [x1: number, y1: number, x2: number, y2: number];
export type EasingFn = (t: number) => number;

export const clamp01 = (v: number): number => (v <= 0 ? 0 : v >= 1 ? 1 : v);

/**
 * Evaluates a CSS cubic-bezier (P0 = 0,0 and P3 = 1,1) for an x in [0, 1].
 * Newton-Raphson with a bisection fallback: stable result and no dependencies.
 */
export function cubicBezier([x1, y1, x2, y2]: Bezier): EasingFn {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

  const solveT = (x: number): number => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-7) return t;
      const d = slopeX(t);
      if (Math.abs(d) < 1e-7) break;
      t -= err / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 32; i++) {
      const v = sampleX(t);
      if (Math.abs(v - x) < 1e-7) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return t;
  };

  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    return sampleY(solveT(x));
  };
}

/**
 * Local progress of element i of n in a stagger: each element starts
 * `stagger` (a fraction of progress) after the previous one and all finish at progress = 1.
 */
export function staggeredProgress(
  progress: number,
  index: number,
  count: number,
  stagger: number,
): number {
  const span = 1 - stagger * Math.max(0, count - 1);
  return clamp01((progress - index * stagger) / span);
}
