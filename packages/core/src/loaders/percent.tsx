import type { ReactElement } from "react";
import { easeInOut, round3, segment } from "../motion.js";
import { hairline, space, textStyle } from "../shared.js";
import { phase, type LoaderKindProps } from "./types.js";

// Stretches [start, end, from, to]: advances with easeInOut and pauses between stretches.
const STOPS = [
  [0.04, 0.2, 0, 24],
  [0.28, 0.42, 24, 61],
  [0.5, 0.58, 61, 78],
  [0.64, 0.78, 78, 100],
] as const;
// Crossfade at the end: 100% leaves while 0% comes back.
const FADE_OUT = [0.86, 0.95] as const;
const FADE_IN = [0.9, 1] as const;

function valueAt(p: number): number {
  let v = 0;
  for (const [a, b, from, to] of STOPS) {
    if (p >= a) v = from + (to - from) * easeInOut(segment(p, a, b));
  }
  return Math.round(v);
}

/**
 * Percentage from 0 to 100 with pauses and a thin bar growing underneath. As the cycle closes,
 * the 100% fades out while a 0% appears: progress 0 and 1 look the same.
 */
export function PercentLoader({
  box,
  color,
  label,
  scale,
  progress,
}: LoaderKindProps): ReactElement {
  const video = scale === "video";
  const p = phase(progress);
  // Before the first stretch the "0%" layer shows (the same one that closes the cycle) and the
  // number layer stays hidden at 100%, just like at the end: so 0 and 1 give the same frame.
  const waiting = p < STOPS[0][0];
  const value = waiting ? 100 : valueAt(p);
  const out = waiting ? 0 : round3(1 - segment(p, FADE_OUT[0], FADE_OUT[1]));
  const back = waiting ? 1 : round3(segment(p, FADE_IN[0], FADE_IN[1]));
  const bar = hairline(scale) * 2;
  const cell = { gridArea: "1 / 1", textAlign: "right" } as const;
  return (
    <span
      aria-hidden="true"
      style={{
        ...textStyle(video ? "videoBody" : "label"),
        display: "inline-flex",
        alignItems: "center",
        gap: space(scale, "2"),
        height: box,
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {label ? <span style={{ color: "var(--muted)" }}>{label}</span> : null}
      <span
        style={{ position: "relative", display: "inline-grid", height: box, alignItems: "center" }}
      >
        {/* Hidden copy: reserves the width of "100%". */}
        <span style={{ ...cell, visibility: "hidden" }}>100%</span>
        <span style={{ ...cell, color, opacity: out }}>{value}%</span>
        <span style={{ ...cell, color, opacity: back }}>0%</span>
        <span
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: bar,
            background: color,
            opacity: 0.15,
          }}
        />
        <span
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: bar,
            background: color,
            opacity: out,
            transform: `scaleX(${round3(value / 100)})`,
            transformOrigin: "left center",
          }}
        />
      </span>
    </span>
  );
}
