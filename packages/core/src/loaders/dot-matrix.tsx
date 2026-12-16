import type { ReactElement } from "react";
import { clamp01 } from "../easing.js";
import { centerDistance } from "../fx.js";
import { easeInOut, round3, segment } from "../motion.js";
import { phase, type LoaderKindProps } from "./types.js";

const N = 5;
// Fraction of the cycle the wave takes to travel from the center to the corners.
const SPREAD = 0.45;
const BASE = 0.15;

/** 0..1 intensity of a dot given its local phase: rises fast, falls gently, rests. */
function pulse(t: number): number {
  const up = easeInOut(segment(t, 0, 0.22));
  const down = easeInOut(segment(t, 0.22, 0.62));
  return clamp01(up * (1 - down));
}

/** 5×5 dot grid: a radial wave leaves the center and lights them up with opacity. */
export function DotMatrixLoader({ box, color, progress }: LoaderKindProps): ReactElement {
  const cell = box / N;
  const r = round3(cell * 0.3);
  const dots: ReactElement[] = [];
  for (let row = 0; row < N; row++) {
    for (let col = 0; col < N; col++) {
      const d = centerDistance(col, row, N, N);
      // phase is periodic: progress 0 and 1 give the same intensity at every dot.
      const i = pulse(phase(progress - d * SPREAD));
      dots.push(
        <circle
          key={`${row}-${col}`}
          cx={round3(cell * (col + 0.5))}
          cy={round3(cell * (row + 0.5))}
          r={r}
          fill={color}
          style={{ opacity: round3(BASE + (1 - BASE) * i) }}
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
      style={{ display: "block", flexShrink: 0 }}
    >
      {dots}
    </svg>
  );
}
