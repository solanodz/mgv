import type { ReactElement } from "react";
import { easeInOut, round3 } from "../motion.js";
import { phase, type LoaderKindProps } from "./types.js";

// Two stretches per cycle (1.2 s each).
const STRETCHES = 2;
// How far the arc's start advances on each stretch, and the linear base rotation (turns).
const ADVANCE = 0.75;
const DRIFT = 0.5;

/** Arc that spins and stretches/shrinks over a faint ring. */
export function SpinnerLoader({ box, color, scale, progress }: LoaderKindProps): ReactElement {
  const video = scale === "video";
  // 1.5 / 3 stroke scaled to the medium box (24 web, 64 video).
  const sw = round3(((video ? 3 : 1.5) * box) / (video ? 64 : 24));
  const c = box / 2;
  const r = round3(c - sw / 2);
  const circ = 2 * Math.PI * r;

  const q = phase(progress, STRETCHES);
  const cycle = Math.min(Math.floor(progress * STRETCHES), STRETCHES);
  // The head pulls ahead and the tail catches up: the arc grows and shrinks.
  const head = easeInOut(Math.min(1, q / 0.6));
  const tail = easeInOut(Math.max(0, (q - 0.4) / 0.6));
  const len = round3(circ * (0.08 + (head - tail) * ADVANCE));
  // At progress 1: cycle = 2, q = 0 → 2·0.75 + 0.5 = 2 turns, same as at 0.
  const turns = cycle * ADVANCE + tail * ADVANCE + DRIFT * progress;
  // Normalized to [0, 360) so progress 0 and 1 give exactly the same value.
  const angle = round3((((-90 + 360 * turns) % 360) + 360) % 360);

  return (
    <svg
      aria-hidden="true"
      width={box}
      height={box}
      viewBox={`0 0 ${box} ${box}`}
      fill="none"
      style={{ display: "block", flexShrink: 0 }}
    >
      <circle cx={c} cy={c} r={r} stroke={color} strokeWidth={sw} opacity={0.15} />
      <circle
        cx={c}
        cy={c}
        r={r}
        stroke={color}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeDasharray={`${len} ${round3(circ)}`}
        transform={`rotate(${angle} ${c} ${c})`}
      />
    </svg>
  );
}
