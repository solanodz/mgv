import type { ReactElement } from "react";
import { hashString, random } from "../fx.js";
import { round3 } from "../motion.js";
import { textStyle } from "../shared.js";
import { phase, type LoaderKindProps } from "./types.js";

const GLYPHS = "▖▘▝▗▚▞░▒/\\|-_";
// Discrete steps per cycle: the glyph changes every 100 ms.
const STEPS = 24;
// Half-width of the wave, in characters.
const HALF = 1.5;
// Fraction of the cycle the wave takes to cross the word; for the rest it stays resolved.
const TRAVEL = 0.72;

/**
 * Monospaced text that a wave of random glyphs sweeps from left to right and
 * resolves again. Each character takes a 1ch cell: the width never changes.
 */
export function ScrambleLoader({
  box,
  color,
  label = "Loading",
  scale,
  progress,
}: LoaderKindProps): ReactElement {
  const video = scale === "video";
  const chars = Array.from(label);
  const seed = hashString(label);
  const p = phase(progress);
  const step = Math.floor(p * STEPS);
  // Wave center, also stepped: it enters before the first character and exits after the last.
  const head = (step / STEPS / TRAVEL) * (chars.length + HALF * 2) - HALF;
  return (
    <span
      aria-hidden="true"
      style={{
        ...textStyle(video ? "videoBody" : "code"),
        fontFamily: "var(--font-mono)",
        color,
        display: "inline-flex",
        alignItems: "center",
        height: box,
        whiteSpace: "pre",
      }}
    >
      {chars.map((ch, i) => {
        const hit = ch !== " " && Math.abs(i + 0.5 - head) < HALF;
        const glyph = GLYPHS[Math.floor(random(seed, i * 131 + step) * GLYPHS.length)];
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              width: "1ch",
              textAlign: "center",
              overflow: "visible",
            }}
          >
            <span style={{ opacity: hit ? round3(0.55) : 1 }}>{hit ? glyph : ch}</span>
          </span>
        );
      })}
    </span>
  );
}
