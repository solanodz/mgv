import type { ReactElement } from "react";
import { formatCount } from "./counter.js";
import { easeInOut, easeOut, revealStyle, round3, segment } from "./motion.js";
import { RollingText } from "./rolling.js";
import { radius, space, textStyle, type Scale, type Timing } from "./shared.js";

export type DonutDatum = { label: string; value: number };

export type DonutChartProps = {
  /** 2 to 5 segments. The first one is the star (full color). */
  data: DonutDatum[];
  /** Text below the center number. */
  label?: string;
  /** Center number. Defaults to the total. */
  value?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  /** `donut`: full ring. `gauge`: half ring, for a progress indicator. */
  variant?: "donut" | "gauge";
  locale?: string;
  scale?: Scale;
  progress: number;
};

/** 54 frames: the ring sweeps in a single gesture, the number rolls and the legend enters at the end. */
export const donutChartTiming: Timing = { mode: "enter", enterFrames: 54, driver: "linear" };

/** Monochrome: the star in `text`, the rest in progressively fainter steps. */
const TONES = [100, 58, 38, 24, 15];
export const donutTone = (i: number): string =>
  i === 0 ? "var(--text)" : `color-mix(in srgb, var(--text) ${TONES[i] ?? 15}%, transparent)`;

const R = 60;
const SW = 14;
const C = 2 * Math.PI * R;
/** Gap between segments, in pathLength = 100 units. */
const GAP = 1.6;
/** How far each rounded cap sticks out, in the same units. */
const CAP = (SW / 2 / C) * 100;

/** Ring chart with round-capped segments and a rolling center number. */
export function DonutChart({
  data,
  label,
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  variant = "donut",
  locale = "en-US",
  scale = "web",
  progress,
}: DonutChartProps): ReactElement {
  const video = scale === "video";
  const gauge = variant === "gauge";
  const total = data.reduce((n, d) => n + d.value, 0) || 1;
  // In `gauge` the arc takes up half the circle.
  const arc = gauge ? 50 : 100;
  const sweep = easeInOut(segment(progress, 0.08, 0.72)) * arc;
  const centerValue = value ?? data.reduce((n, d) => n + d.value, 0);
  const centerText = `${prefix}${formatCount(centerValue, decimals, locale)}${suffix}`;
  const size = video ? 420 : 200;

  const segments = data.map((d, i) => {
    const len = (d.value / total) * arc;
    const from = data.slice(0, i).reduce((n, prev) => n + (prev.value / total) * arc, 0);
    const visible = Math.max(0, Math.min(len, sweep - from));
    // The gap and both caps are subtracted so the gaps are even.
    const dash = Math.max(0, visible - GAP - CAP * 2 * Math.min(1, visible / (GAP + CAP * 2)));
    return { d, i, from, dash, shown: visible > GAP + CAP * 2 };
  });

  return (
    <figure
      aria-label={`${label ?? "Total"}: ${centerText}. ${data
        .map((d) => `${d.label} ${Math.round((d.value / total) * 100)}%`)
        .join(", ")}`}
      style={{
        margin: 0,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "center",
        gap: space(scale, "8"),
      }}
    >
      <div
        style={{
          position: "relative",
          width: size,
          height: gauge ? size / 2 + (video ? 24 : 12) : size,
          ...revealStyle(segment(progress, 0, 0.2), { scale: 0.96 }),
        }}
      >
        <svg
          aria-hidden="true"
          viewBox={gauge ? `0 0 140 78` : `0 0 140 140`}
          style={{ width: "100%", height: "auto", overflow: "visible" }}
        >
          <g
            style={{
              // The sweep starts at the top (donut) or the left (gauge) and turns clockwise.
              transform: gauge ? "rotate(180deg)" : "rotate(-90deg)",
              transformOrigin: "70px 70px",
            }}
          >
            <circle
              cx={70}
              cy={70}
              r={R}
              fill="none"
              stroke="color-mix(in srgb, var(--text) 8%, transparent)"
              strokeWidth={SW}
              pathLength={100}
              strokeLinecap="round"
              strokeDasharray={gauge ? `${50 - CAP * 2} 100` : undefined}
              strokeDashoffset={gauge ? -CAP : undefined}
            />
            {segments.map(({ d, i, from, dash, shown }) => (
              <circle
                key={d.label}
                cx={70}
                cy={70}
                r={R}
                fill="none"
                stroke={donutTone(i)}
                strokeWidth={SW}
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray={`${round3(dash)} 100`}
                strokeDashoffset={round3(-(from + CAP + GAP / 2))}
                // With dash 0 a rounded cap draws a dot: hidden until it has length.
                style={{ opacity: shown ? 1 : 0 }}
              />
            ))}
          </g>
        </svg>
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: gauge ? "auto 0 0 0" : 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: space(scale, "1"),
          }}
        >
          <RollingText
            text={centerText}
            progress={segment(progress, 0.15, 0.8)}
            maxBlur={video ? 4 : 2}
            style={{
              ...textStyle(video ? "videoTitle" : "h2"),
              color: "var(--text)",
            }}
          />
          {label ? (
            <span
              style={{
                ...textStyle(video ? "videoCaption" : "small"),
                color: "var(--muted)",
                opacity: round3(segment(progress, 0.3, 0.6)),
              }}
            >
              {label}
            </span>
          ) : null}
        </div>
      </div>

      <ul
        aria-hidden="true"
        style={{
          listStyle: "none",
          margin: 0,
          padding: 0,
          display: "flex",
          flexDirection: "column",
          gap: space(scale, "2"),
          minWidth: video ? 380 : 180,
        }}
      >
        {data.map((d, i) => {
          const local = segment(progress, 0.55 + i * 0.06, 0.85 + i * 0.03);
          const share = Math.round((d.value / total) * 100);
          return (
            <li
              key={d.label}
              style={{
                display: "flex",
                alignItems: "center",
                gap: space(scale, "2"),
                ...textStyle(video ? "videoCaption" : "small"),
                ...revealStyle(local, { y: video ? 12 : 6, blur: 2 }),
              }}
            >
              <span
                style={{
                  width: video ? 18 : 9,
                  height: video ? 18 : 9,
                  borderRadius: radius(scale, "full"),
                  background: donutTone(i),
                  flexShrink: 0,
                }}
              />
              <span style={{ flex: 1, color: i === 0 ? "var(--text)" : "var(--muted)" }}>
                {d.label}
              </span>
              <RollingText
                text={`${share}%`}
                progress={easeOut(local)}
                maxBlur={1}
                style={{ fontFamily: "var(--font-mono)", color: "var(--text)" }}
              />
            </li>
          );
        })}
      </ul>
    </figure>
  );
}
