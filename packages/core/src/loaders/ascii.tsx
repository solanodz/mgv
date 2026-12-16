import type { ReactElement } from "react";
import { phase, type LoaderKindProps } from "./types.js";

const FRAMES = Array.from("⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏");
// Full passes of the sequence per cycle: 30 frames of 80 ms.
const TURNS = 3;

/**
 * Monospaced braille spinner. All glyphs are stacked in the same cell and
 * only one is visible, so the width doesn't change between frames.
 */
export function AsciiLoader({ box, color, progress }: LoaderKindProps): ReactElement {
  const frame = Math.floor(phase(progress, TURNS) * FRAMES.length);
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-grid",
        placeItems: "center",
        width: box,
        height: box,
        flexShrink: 0,
        fontFamily: "var(--font-mono)",
        fontSize: box,
        lineHeight: `${box}px`,
        fontWeight: 400,
        color,
      }}
    >
      {FRAMES.map((g, i) => (
        <span key={i} style={{ gridArea: "1 / 1", opacity: i === frame ? 1 : 0 }}>
          {g}
        </span>
      ))}
    </span>
  );
}
