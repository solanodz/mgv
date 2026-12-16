import type { ReactElement } from "react";
import { round3 } from "../motion.js";
import { phase, type LoaderKindProps } from "./types.js";

// Two turns per cycle; tail segments and the angular spacing between them (degrees).
const TURNS = 2;
const TAIL = 9;
const GAP = 14;

/** Bright dot that orbits, leaving a tail of fading dots. */
export function CometLoader({ box, color, progress }: LoaderKindProps): ReactElement {
  const c = box / 2;
  const head = box * 0.09;
  const orbit = round3(c - head);
  const q = phase(progress, TURNS);
  // Slight acceleration within each turn; returns to 0 at q = 1.
  const angle = 360 * (q - 0.04 * Math.sin(2 * Math.PI * q));
  return (
    <svg
      aria-hidden="true"
      width={box}
      height={box}
      viewBox={`0 0 ${box} ${box}`}
      style={{ display: "block", flexShrink: 0 }}
    >
      {Array.from({ length: TAIL + 1 }, (_, i) => {
        // i = 0 is the head; the tail shrinks and fades toward the back.
        const t = i / (TAIL + 1);
        const a = round3(angle - i * GAP - 90);
        return (
          <circle
            key={i}
            cx={round3(c + orbit)}
            cy={c}
            r={round3(head * (1 - 0.6 * t))}
            fill={color}
            opacity={round3((1 - t) ** 1.6)}
            transform={`rotate(${a} ${c} ${c})`}
          />
        );
      })}
    </svg>
  );
}
