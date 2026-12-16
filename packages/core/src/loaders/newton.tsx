import type { ReactElement } from "react";
import { round3 } from "../motion.js";
import { hairline } from "../shared.js";
import type { LoaderKindProps } from "./types.js";

const BALLS = 5;
// Maximum angle of the end balls, in degrees.
const SWING = 30;

/** Newton's cradle: only the end balls swing, alternating. */
export function NewtonLoader({ box, color, scale, progress }: LoaderKindProps): ReactElement {
  const d = box * 0.13;
  const pivotY = round3(box * 0.28);
  const len = box * 0.3;
  const ballY = round3(pivotY + len);
  const line = hairline(scale);
  const x0 = box / 2 - 2 * d;
  // First half: the left one swings out; second: the right. sin(π·l) starts with
  // velocity (the impact) and slows at the top; it is 0 at progress 0, 0.5 and 1.
  const p = Math.min(Math.max(progress, 0), 1);
  const left = p < 0.5 ? SWING * Math.sin(2 * Math.PI * p) : 0;
  const right = p >= 0.5 ? -SWING * Math.sin(2 * Math.PI * (p - 0.5)) : 0;
  return (
    <svg
      aria-hidden="true"
      width={box}
      height={box}
      viewBox={`0 0 ${box} ${box}`}
      style={{ display: "block", flexShrink: 0 }}
    >
      <line
        x1={round3(x0 - d / 2)}
        x2={round3(x0 + 4 * d + d / 2)}
        y1={pivotY}
        y2={pivotY}
        stroke={color}
        strokeWidth={line}
        opacity={0.3}
      />
      {Array.from({ length: BALLS }, (_, i) => {
        const x = round3(x0 + i * d);
        const angle = i === 0 ? left : i === BALLS - 1 ? right : 0;
        return (
          <g key={i} transform={`rotate(${round3(angle)} ${x} ${pivotY})`}>
            <line
              x1={x}
              x2={x}
              y1={pivotY}
              y2={ballY}
              stroke={color}
              strokeWidth={line}
              opacity={0.45}
            />
            <circle cx={x} cy={ballY} r={round3(d / 2)} fill={color} />
          </g>
        );
      })}
    </svg>
  );
}
