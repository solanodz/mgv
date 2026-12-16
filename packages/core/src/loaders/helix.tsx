import type { ReactElement } from "react";
import { round3 } from "../motion.js";
import { phase, type LoaderKindProps } from "./types.js";

const COLUMNS = 6;
// Two spins per cycle; helix turns across the width of the box.
const TURNS = 2;
const TWIST = 0.75;

/** Double helix of dots: two rows in opposite phase, with depth from scale and opacity. */
export function HelixLoader({ box, color, progress }: LoaderKindProps): ReactElement {
  const c = box / 2;
  const amp = box * 0.28;
  const dot = round3(box * 0.075);
  const q = phase(progress, TURNS);
  return (
    <svg
      aria-hidden="true"
      width={box}
      height={box}
      viewBox={`0 0 ${box} ${box}`}
      style={{ display: "block", flexShrink: 0 }}
    >
      {Array.from({ length: COLUMNS }, (_, j) => {
        const x = box * (0.12 + (0.76 * j) / (COLUMNS - 1));
        const phi = 2 * Math.PI * (q + (TWIST * j) / COLUMNS);
        // Row A on +sin, row B on −sin; depth comes from the cosine.
        return [1, -1].map((side) => {
          const y = c + side * amp * Math.sin(phi);
          const z = (1 + side * Math.cos(phi)) / 2;
          return (
            <circle
              key={`${j}-${side}`}
              cx={0}
              cy={0}
              r={dot}
              fill={color}
              opacity={round3(0.25 + 0.75 * z)}
              transform={`translate(${round3(x)} ${round3(y)}) scale(${round3(0.55 + 0.45 * z)})`}
            />
          );
        });
      })}
    </svg>
  );
}
