import type { ReactElement } from "react";
import { easeInOut, easeOut, round3, segment } from "./motion.js";
import { px, textStyle, type Scale, type Timing } from "./shared.js";

export type ChromaticTextProps = {
  /** Fixed part of the phrase. */
  prefix?: string;
  /** 1 to 5 words that take turns at the end of the phrase. */
  words: string[];
  /**
   * - `chromatic`: the word enters behind a color band.
   * - `mono`: the same band, in text tones (within the brand palette).
   */
  variant?: "chromatic" | "mono";
  /** Band colors, from front to back. `chromatic` only. */
  colors?: string[];
  scale?: Scale;
  progress: number;
};

/** Cyclic: progress 0 and 1 look the same. On web, one turn every 2 s per word (3 words). */
export const chromaticTextTiming: Timing = {
  mode: "span",
  enterFrames: 36,
  driver: "linear",
  webLoopMs: 6000,
};

// TODO(brand): the brand palette is monochrome; these colors are only for the band.
export const CHROMATIC_DEFAULT = ["#f5b14c", "#f07a8c", "#c58cf2", "#6fb7f5", "#5fd4c9"];
const MONO = [
  "color-mix(in srgb, var(--text) 30%, transparent)",
  "color-mix(in srgb, var(--text) 55%, transparent)",
  "var(--text)",
  "color-mix(in srgb, var(--text) 70%, var(--bg))",
];

/** Band width, in % of the word's width. */
const BAND = 38;
/** Phases of each turn: the previous word exits (fast), the new one enters with the band, then rests. */
const EXIT_END = 0.12;
const SWEEP_END = 0.62;

/**
 * Phrase whose last word rotates. Each new word enters behind a band
 * that sweeps it from left to right; the final color is left behind the band.
 * Only animates clip-path, opacity, transform and filter. Pure function of `progress`.
 */
export function ChromaticText({
  prefix,
  words,
  variant = "chromatic",
  colors,
  scale = "web",
  progress,
}: ChromaticTextProps): ReactElement {
  const video = scale === "video";
  const list = words.length > 0 ? words : [""];
  const n = list.length;
  const p = ((progress % 1) + 1) % 1;
  const flow = p * n;
  const turn = Math.min(n - 1, Math.floor(flow));
  const local = flow - turn;
  const current = list[turn] ?? "";
  // Cyclic: the last word comes before the first one.
  const previous = list[(turn - 1 + n) % n] ?? "";
  const exit = easeOut(segment(local, 0, EXIT_END));
  const sweep = easeInOut(segment(local, EXIT_END, SWEEP_END));
  // The band's leading edge travels from 0 to 100 + BAND.
  const edge = sweep * (100 + BAND);
  const tail = edge - BAND;
  const band = (
    variant === "mono" ? MONO : colors && colors.length > 1 ? colors : CHROMATIC_DEFAULT
  ).slice();
  const gradient = `linear-gradient(90deg, ${band
    .reverse()
    .map((c, i) => `${c} ${round3((i / Math.max(1, band.length - 1)) * 100)}%`)
    .join(", ")})`;
  // Family, weight and tracking come from the token: no overrides.
  const base = textStyle(video ? "videoDisplay" : "h1");
  const inset = (left: number, right: number) =>
    `inset(-20% ${round3(Math.max(0, 100 - right))}% -20% ${round3(Math.max(0, left))}%)`;
  const showNew = local >= EXIT_END;
  // All words in a single phrase: "Made for web, video."
  const ending = /[.!?]$/.exec(list[list.length - 1] ?? "")?.[0] ?? "";
  const label = `${prefix ? `${prefix} ` : ""}${list.map((w) => w.replace(/[.,;:!?]+$/, "")).join(", ")}${ending}`;

  return (
    <p
      role="img"
      aria-label={label}
      style={{
        margin: 0,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "baseline",
        columnGap: "0.28em",
        color: "var(--text)",
        textAlign: "center",
        ...base,
      }}
    >
      {prefix ? <span aria-hidden="true">{prefix}</span> : null}
      {/* All words stacked: the slot is as wide as the longest one and nothing jumps. */}
      <span aria-hidden="true" style={{ display: "inline-grid", justifyItems: "start" }}>
        {list.map((w, i) => (
          <span
            key={`ghost-${i}`}
            style={{ gridArea: "1 / 1", visibility: "hidden", whiteSpace: "nowrap" }}
          >
            {w}
          </span>
        ))}
        {/* The previous word exits: faster than the enter, upward and with blur. */}
        {!showNew ? (
          <span
            style={{
              gridArea: "1 / 1",
              whiteSpace: "nowrap",
              opacity: round3(1 - exit),
              transform: `translateY(${round3(-exit * 0.18)}em)`,
              filter: exit > 0.01 ? `blur(${round3(exit * (video ? 10 : 5))}px)` : "none",
            }}
          >
            {previous}
          </span>
        ) : (
          <>
            {/* Final color, behind the band. */}
            <span style={{ gridArea: "1 / 1", whiteSpace: "nowrap", clipPath: inset(0, tail) }}>
              {current}
            </span>
            {/* The band: the same text painted with the gradient, clipped to the band. */}
            <span
              style={{
                gridArea: "1 / 1",
                whiteSpace: "nowrap",
                color: "transparent",
                backgroundImage: gradient,
                backgroundClip: "text",
                WebkitBackgroundClip: "text",
                clipPath: inset(tail, edge),
                filter: `blur(${px(scale, 0.6, 1.5)})`,
                opacity: sweep < 1 ? 1 : 0,
              }}
            >
              {current}
            </span>
          </>
        )}
      </span>
    </p>
  );
}
