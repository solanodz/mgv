import type { ReactElement } from "react";
import { round3 } from "../motion.js";
import { phase, type LoaderKindProps } from "./types.js";

const BALLS = 3;

/**
 * Three circles that orbit the center and merge with a fixed "gooey" filter: one turn
 * per cycle and two breaths (they come together in the center and pull apart).
 */
export function MetaballsLoader({ box, color, progress }: LoaderKindProps): ReactElement {
  // Stable id per size: same props, same filter (no useId, for the snapshots).
  const id = `loader-goo-${box}`;
  const c = box / 2;
  const r = round3(box * 0.15);
  const blur = round3(box * 0.06);
  const turn = phase(progress);
  // 0 at the center, 1 at the widest orbit; cosine: smooth and periodic.
  const open = 0.5 - 0.5 * Math.cos(phase(progress, 2) * Math.PI * 2);
  const orbit = box * (0.06 + 0.15 * open);
  return (
    <svg
      aria-hidden="true"
      width={box}
      height={box}
      viewBox={`0 0 ${box} ${box}`}
      style={{ display: "block", flexShrink: 0 }}
    >
      <defs>
        <filter id={id} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="blur" />
          {/* Alpha threshold: the blurry edges become a sharp edge that joins the shapes. */}
          <feColorMatrix
            in="blur"
            type="matrix"
            values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 18 -7"
          />
        </filter>
      </defs>
      <g filter={`url(#${id})`}>
        {Array.from({ length: BALLS }, (_, i) => {
          const a = (turn + i / BALLS) * Math.PI * 2;
          const x = round3(Math.cos(a) * orbit);
          const y = round3(Math.sin(a) * orbit);
          return (
            <circle
              key={i}
              cx={c}
              cy={c}
              r={r}
              fill={color}
              style={{ transform: `translate(${x}px, ${y}px)` }}
            />
          );
        })}
      </g>
    </svg>
  );
}
