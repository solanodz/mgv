// Geometry utilities for charts: pure and rounded for stable snapshots.
import { round3 } from "./motion.js";

export type Point = readonly [x: number, y: number];

/** Points of a series in a width × height rectangle (y grows downward, as in SVG). */
export function seriesPoints(
  values: readonly number[],
  width: number,
  height: number,
  pad = 2,
): Point[] {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  return values.map((v, i) => [
    round3(i * step),
    round3(pad + (1 - (v - min) / range) * (height - pad * 2)),
  ]);
}

/**
 * Smooth curve through every point (Catmull-Rom converted to cubic Bézier).
 * `tension` 0 = straight lines, 1 = very curved; 0.5 reads natural without overshooting the values.
 */
export function smoothPath(points: readonly Point[], tension = 0.5): string {
  const [first] = points;
  if (!first) return "";
  if (points.length === 1) return `M${first[0]} ${first[1]}`;
  const t = tension / 3;
  let d = `M${first[0]} ${first[1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)] ?? first;
    const p1 = points[i] ?? first;
    const p2 = points[i + 1] ?? p1;
    const p3 = points[Math.min(points.length - 1, i + 2)] ?? p2;
    const c1x = round3(p1[0] + (p2[0] - p0[0]) * t);
    const c1y = round3(p1[1] + (p2[1] - p0[1]) * t);
    const c2x = round3(p2[0] - (p3[0] - p1[0]) * t);
    const c2y = round3(p2[1] - (p3[1] - p1[1]) * t);
    d += ` C${c1x} ${c1y} ${c2x} ${c2y} ${p2[0]} ${p2[1]}`;
  }
  return d;
}
