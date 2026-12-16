import type { ReactElement } from "react";
import { round3 } from "../motion.js";
import { phase, type LoaderKindProps } from "./types.js";

const COUNT = 4;
// Two waves per cycle; phase offset between neighboring bars.
const WAVES = 2;
const STAGGER = 0.12;

/** Vertical bars that scale in Y from the center, in a wave. */
export function BarsLoader({ box, color, progress }: LoaderKindProps): ReactElement {
  const w = round3(box * 0.14);
  const h = round3(box * 0.8);
  return (
    <div
      aria-hidden="true"
      style={{
        width: box,
        height: box,
        padding: `0 ${round3(box * 0.1)}px`,
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexShrink: 0,
      }}
    >
      {Array.from({ length: COUNT }, (_, i) => {
        // Smooth sine: minimum at phase 0, so progress 0 and 1 match.
        const l = phase(progress * WAVES - i * STAGGER);
        const s = (1 - Math.cos(2 * Math.PI * l)) / 2;
        return (
          <span
            key={i}
            style={{
              width: w,
              height: h,
              borderRadius: w / 2,
              background: color,
              transformOrigin: "50% 50%",
              transform: `scaleY(${round3(0.35 + 0.65 * s)})`,
            }}
          />
        );
      })}
    </div>
  );
}
