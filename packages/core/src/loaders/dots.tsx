import type { ReactElement } from "react";
import { round3 } from "../motion.js";
import { phase, type LoaderKindProps } from "./types.js";

// Two waves per cycle; each dot starts a little after the previous one.
const WAVES = 2;
const STAGGER = 0.16;

/** Three dots that rise slightly and light up in sequence. */
export function DotsLoader({ box, color, progress }: LoaderKindProps): ReactElement {
  const d = round3(box * 0.2);
  return (
    <div
      aria-hidden="true"
      style={{
        width: box,
        height: box,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexShrink: 0,
      }}
    >
      {[0, 1, 2].map((i) => {
        // Soft pulse in the first half of its phase; still for the rest (0 at progress 0 and 1).
        const l = phase(progress * WAVES - i * STAGGER);
        const w = l < 0.5 ? (1 - Math.cos(4 * Math.PI * l)) / 2 : 0;
        return (
          <span
            key={i}
            style={{
              width: d,
              height: d,
              borderRadius: "50%",
              background: color,
              opacity: round3(0.3 + 0.7 * w),
              transform: `translateY(${round3(-w * box * 0.12)}px)`,
            }}
          />
        );
      })}
    </div>
  );
}
