import type { ReactElement } from "react";
import { formatCount } from "./counter.js";
import { clamp01 } from "./easing.js";
import { diagonalDistance, hashString, random, waveProgress } from "./fx.js";
import { easeOut, revealStyle, round3, segment } from "./motion.js";
import { RollingText } from "./rolling.js";
import { radiusN, space, spaceN, textStyle, type Scale, type Timing } from "./shared.js";

export type ActivityGridProps = {
  /** Levels 0..4 per day, in order (one column per week, 7 rows). Without data they are generated from `seed`. */
  data?: number[];
  /** Weeks to show when there is no `data` (8 to 52). */
  weeks?: number;
  /** Seed for the generated data: the same text always yields the same grid. */
  seed?: string;
  /** Total shown with the grid. E.g. 1284. */
  total?: number;
  /** Label for the total. E.g. "commits this year". */
  label?: string;
  /**
   * - `wave`: cells appear in a diagonal wave from the top-left corner.
   * - `timeline`: days light up in order, as if the year were passing, and the total rises with them.
   */
  variant?: "wave" | "timeline";
  scale?: Scale;
  progress: number;
};

/** 60 frames. */
export const activityGridTiming: Timing = { mode: "enter", enterFrames: 60, driver: "linear" };

/** Monochrome intensity per level: from a barely visible edge to full color. */
const LEVELS = [7, 24, 44, 70, 100];
export const levelColor = (level: number): string =>
  level >= 4
    ? "var(--text)"
    : `color-mix(in srgb, var(--text) ${LEVELS[Math.max(0, level)] ?? 7}%, transparent)`;

/** Pseudo-random but stable levels: more activity on weekdays and an upward trend. */
export function generateActivity(weeks: number, seed: string): number[] {
  const s = hashString(seed);
  const out: number[] = [];
  for (let w = 0; w < weeks; w++) {
    for (let d = 0; d < 7; d++) {
      const i = w * 7 + d;
      const weekday = d > 0 && d < 6 ? 1 : 0.45;
      const trend = 0.55 + 0.45 * (w / Math.max(1, weeks - 1));
      const v = random(s, i) * weekday * trend * 5.2;
      out.push(Math.min(4, Math.floor(v)));
    }
  }
  return out;
}

/** Activity grid (contribution calendar style). */
export function ActivityGrid({
  data,
  weeks = 26,
  seed = "activity",
  total,
  label,
  variant = "wave",
  scale = "web",
  progress,
}: ActivityGridProps): ReactElement {
  const video = scale === "video";
  const days = data ?? generateActivity(Math.min(52, Math.max(8, weeks)), seed);
  const cols = Math.ceil(days.length / 7);
  // Same grid step as before (14/32): the gap comes from the scale and the cell fills the rest.
  const gap = spaceN(scale, "1");
  const cell = (video ? 32 : 14) - gap;
  // Minimum cell radius: concentric with the gap (sm − step 1).
  const cellRadius = radiusN(scale, "sm") - gap;
  const fill = segment(progress, 0.05, 0.85);
  const totalValue = total ?? days.reduce((n, l) => n + l, 0);

  // `timeline`: a front sweeps the days in order; the total rises with how much has lit up.
  const litDays = variant === "timeline" ? fill * days.length : days.length;
  const counted =
    variant === "timeline"
      ? days.slice(0, Math.floor(litDays)).reduce((n, l) => n + l, 0) /
        Math.max(
          1,
          days.reduce((n, l) => n + l, 0),
        )
      : 1;

  return (
    <figure
      aria-label={`${formatCount(totalValue, 0, "en-US")} ${label ?? ""}`.trim()}
      style={{
        marginBlock: 0,
        marginInline: "auto",
        display: "flex",
        flexDirection: "column",
        gap: space(scale, "3"),
        width: "fit-content",
        maxWidth: "100%",
      }}
    >
      {label || total !== undefined ? (
        <figcaption
          aria-hidden="true"
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: space(scale, "2"),
            ...revealStyle(segment(progress, 0, 0.25), { y: video ? 14 : 6, blur: 2 }),
          }}
        >
          {variant === "timeline" ? (
            // The final value, invisible, reserves the width from frame 0: the counting number
            // sits on top in the same cell and doesn't push the label while it grows.
            <span
              style={{
                display: "inline-grid",
                ...textStyle(video ? "videoTitle" : "h2"),
                fontVariantNumeric: "tabular-nums",
                color: "var(--text)",
              }}
            >
              <span style={{ gridArea: "1 / 1", visibility: "hidden" }}>
                {formatCount(totalValue, 0, "en-US")}
              </span>
              <span style={{ gridArea: "1 / 1" }}>
                {formatCount(Math.round(totalValue * counted), 0, "en-US")}
              </span>
            </span>
          ) : (
            <RollingText
              text={formatCount(totalValue, 0, "en-US")}
              progress={segment(progress, 0.1, 0.75)}
              maxBlur={video ? 4 : 2}
              style={{
                ...textStyle(video ? "videoTitle" : "h2"),
                color: "var(--text)",
              }}
            />
          )}
          {label ? (
            <span style={{ ...textStyle(video ? "videoBody" : "label"), color: "var(--muted)" }}>
              {label}
            </span>
          ) : null}
        </figcaption>
      ) : null}
      <div
        aria-hidden="true"
        style={{
          display: "grid",
          gridTemplateRows: `repeat(7, ${cell}px)`,
          gridAutoFlow: "column",
          gridAutoColumns: `${cell}px`,
          gap,
        }}
      >
        {days.map((level, i) => {
          const col = Math.floor(i / 7);
          const row = i % 7;
          let shown: number;
          let lit: number;
          if (variant === "wave") {
            shown = waveProgress(fill, diagonalDistance(col, row, cols, 7), 0.55);
            lit = shown;
          } else {
            // The empty grid is already there; each day lights up when the front reaches it.
            shown = clamp01(progress * 6);
            lit = clamp01(litDays - i);
          }
          const e = easeOut(shown);
          const on = round3(clamp01(lit));
          // Two layers in the same cell: the empty level and the real level cross-fade with opacity.
          const layer = (color: string, opacity: number) => (
            <span
              style={{ gridArea: "1 / 1", borderRadius: cellRadius, background: color, opacity }}
            />
          );
          return (
            <span
              key={i}
              style={{
                display: "grid",
                width: cell,
                height: cell,
                opacity: round3(e),
                // From 0.6, never from zero.
                transform: variant === "wave" ? `scale(${round3(0.6 + 0.4 * e)})` : undefined,
              }}
            >
              {level === 0 ? (
                layer(levelColor(0), 1)
              ) : (
                <>
                  {layer(levelColor(0), round3(1 - on))}
                  {layer(levelColor(level), on)}
                </>
              )}
            </span>
          );
        })}
      </div>
      <div
        aria-hidden="true"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: space(scale, "1"),
          ...textStyle(video ? "videoCaption" : "small"),
          // Legend: metadata, tertiary tone.
          color: "var(--subtle)",
          opacity: round3(segment(progress, 0.7, 1)),
        }}
      >
        <span style={{ marginRight: space(scale, "1") }}>Less</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <span
            key={l}
            style={{
              width: cell,
              height: cell,
              borderRadius: cellRadius,
              background: levelColor(l),
            }}
          />
        ))}
        <span style={{ marginLeft: space(scale, "1") }}>More</span>
      </div>
    </figure>
  );
}
