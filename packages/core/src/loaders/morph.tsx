import type { ReactElement } from "react";
import { easeInOut, round3 } from "../motion.js";
import type { LoaderKindProps } from "./types.js";

// Polygon points: a multiple of 8 so the corners of the square and the diamond land on them.
const POINTS = 32;
// Fraction of each stretch that holds still before morphing.
const HOLD = 0.3;

type Shape = (a: number) => number;
// Radius (in half-boxes) along the ray at angle `a`, for each shape.
const square: Shape = (a) => 0.78 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
const circle: Shape = () => 0.88;
const diamond: Shape = (a) => 1 / (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)));
const shapes: Shape[] = [square, circle, diamond, square];

/** Shape that goes from square to circle to diamond and back, rotating gently. */
export function MorphLoader({ box, color, progress }: LoaderKindProps): ReactElement {
  const steps = shapes.length - 1;
  const v = Math.min(Math.max(progress, 0), 1) * steps;
  const i = Math.min(Math.floor(v), steps - 1);
  const e = easeInOut(Math.max(0, (v - i - HOLD) / (1 - HOLD)));
  const from = shapes[i] ?? square;
  const to = shapes[i + 1] ?? square;
  const pts: string[] = [];
  for (let k = 0; k < POINTS; k++) {
    const a = (2 * Math.PI * k) / POINTS - Math.PI / 2;
    const r = from(a) + (to(a) - from(a)) * e;
    pts.push(`${round3(50 + 50 * r * Math.cos(a))}% ${round3(50 + 50 * r * Math.sin(a))}%`);
  }
  // 30° per stretch: 90° in total, and the square is symmetric at 90°, so 0 and 1 look the same.
  const rotate = round3((30 * (i + e)) % 90);
  return (
    <div
      aria-hidden="true"
      style={{
        width: box,
        height: box,
        flexShrink: 0,
        background: color,
        clipPath: `polygon(${pts.join(", ")})`,
        transform: `rotate(${rotate}deg) scale(0.8)`,
      }}
    />
  );
}
