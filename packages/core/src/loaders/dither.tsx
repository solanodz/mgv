import type { ReactElement } from "react";
import { clamp01 } from "../easing.js";
import { round3 } from "../motion.js";
import { phase, type LoaderKindProps } from "./types.js";

const N = 8;
// 4×4 Bayer matrix: ordered dithering thresholds (0..15).
// prettier-ignore
const BAYER: readonly number[] = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];
const OFF = 0.1;

/**
 * 8×8 pixel box: a linear gradient that turns once per cycle, quantized with a
 * Bayer threshold into on or off pixels.
 */
export function DitherLoader({ box, color, progress }: LoaderKindProps): ReactElement {
  const cell = box / N;
  const size = round3(cell * 0.82);
  const inset = round3((cell - cell * 0.82) / 2);
  // phase: at progress 1 the angle is exactly 0 again.
  const angle = phase(progress) * Math.PI * 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const pixels: ReactElement[] = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      // Coordinates -1..1 from the center of the box.
      const u = ((x + 0.5) / N) * 2 - 1;
      const v = ((y + 0.5) / N) * 2 - 1;
      const g = clamp01(0.5 + 0.5 * (u * cos + v * sin));
      const on = g > ((BAYER[(y % 4) * 4 + (x % 4)] ?? 0) + 0.5) / 16;
      pixels.push(
        <rect
          key={`${y}-${x}`}
          x={round3(x * cell + inset)}
          y={round3(y * cell + inset)}
          width={size}
          height={size}
          fill={color}
          style={{ opacity: on ? 1 : OFF }}
        />,
      );
    }
  }
  return (
    <svg
      aria-hidden="true"
      width={box}
      height={box}
      viewBox={`0 0 ${box} ${box}`}
      shapeRendering="crispEdges"
      style={{ display: "block", flexShrink: 0 }}
    >
      {pixels}
    </svg>
  );
}
