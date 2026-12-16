import { useId, type ReactElement } from "react";
import { smoothPath, type Point } from "./chart-utils.js";
import { formatCount } from "./counter.js";
import { clipInset, drawStroke } from "./fx.js";
import { easeInOut, easeOut, revealStyle, round3, segment } from "./motion.js";
import { contentWidth, space, textStyle, type Scale, type Timing } from "./shared.js";

export type LineSeries = {
  label: string;
  /** 3 to 24 values. */
  values: number[];
};

export type LineChartProps = {
  /** 1 or 2 series. The first is the lead; the second is thinner and dimmed. */
  series: LineSeries[];
  /** X-axis labels (the first, middle and last are shown). */
  labels?: string[];
  title?: string;
  /** `line`: stroke only. `area`: stroke with a fill revealed behind it. */
  variant?: "line" | "area";
  decimals?: number;
  prefix?: string;
  suffix?: string;
  locale?: string;
  scale?: Scale;
  progress: number;
};

/** 60 frames: the grid, the stroke with a playhead that reads the value, and the label at the end. */
export const lineChartTiming: Timing = { mode: "enter", enterFrames: 60, driver: "linear" };

const W = 600;
const H = 220;
const PAD = 12;

/** Series value and point at a fraction `t` of the X axis (linear interpolation between samples). */
export function sampleAt(points: readonly Point[], values: readonly number[], t: number) {
  const n = points.length;
  const x = Math.min(n - 1, Math.max(0, t * (n - 1)));
  const i = Math.min(n - 2, Math.floor(x));
  const f = x - i;
  const a = points[i] ?? [0, 0];
  const b = points[i + 1] ?? a;
  const va = values[i] ?? 0;
  const vb = values[i + 1] ?? va;
  return {
    x: round3(a[0] + (b[0] - a[0]) * f),
    y: round3(a[1] + (b[1] - a[1]) * f),
    value: va + (vb - va) * f,
  };
}

/** Line chart drawn by a playhead that reads the value as it goes. */
export function LineChart({
  series,
  labels,
  title,
  variant = "area",
  decimals = 0,
  prefix = "",
  suffix = "",
  locale = "en-US",
  scale = "web",
  progress,
}: LineChartProps): ReactElement {
  const video = scale === "video";
  const id = useId();
  const all = series.flatMap((s) => s.values);
  const min = Math.min(...all);
  const max = Math.max(...all);
  const range = max - min || 1;
  // Shared scale: both series are compared on the same axis.
  const toPoints = (values: readonly number[]): Point[] =>
    values.map((v, i) => [
      round3(values.length > 1 ? (i / (values.length - 1)) * W : 0),
      round3(PAD + (1 - (v - min) / range) * (H - PAD * 2)),
    ]);

  const grid = segment(progress, 0, 0.3);
  const draw = segment(progress, 0.12, 0.8);
  const drawn = easeInOut(draw);
  const main = series[0] ?? { label: "", values: [0, 0] };
  const mainPoints = toPoints(main.values);
  const tip = sampleAt(mainPoints, main.values, drawn);
  const settle = easeOut(segment(progress, 0.78, 1));
  const format = (v: number) => `${prefix}${formatCount(v, decimals, locale)}${suffix}`;
  const finalValue = main.values[main.values.length - 1] ?? 0;
  const strokeW = video ? 3 : 1.5;

  const xLabels =
    labels && labels.length > 0
      ? [labels[0], labels[Math.floor((labels.length - 1) / 2)], labels[labels.length - 1]]
      : [];

  return (
    <figure
      aria-label={`${title ?? main.label}: ${format(finalValue)}`}
      style={{
        marginBlock: 0,
        width: "100%",
        maxWidth: contentWidth(scale, "base"),
        marginInline: "auto",
        display: "flex",
        flexDirection: "column",
        gap: space(scale, "3"),
        ...revealStyle(segment(progress, 0, 0.2), { y: video ? 16 : 8 }),
      }}
    >
      <figcaption
        aria-hidden="true"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: space(scale, "4"),
        }}
      >
        <span style={{ ...textStyle(video ? "videoBody" : "label"), color: "var(--muted)" }}>
          {title ?? main.label}
        </span>
        {/* The playhead value: tabular figures, so the width doesn't jitter while it changes. */}
        <span
          style={{
            ...textStyle(video ? "videoTitle" : "h2"),
            fontVariantNumeric: "tabular-nums",
            color: "var(--text)",
            opacity: round3(Math.min(1, draw * 6)),
          }}
        >
          {format(draw >= 1 ? finalValue : tip.value)}
        </span>
      </figcaption>

      <svg
        aria-hidden="true"
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: "100%", height: "auto", overflow: "visible" }}
      >
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--text)" stopOpacity={0.16} />
            <stop offset="100%" stopColor="var(--text)" stopOpacity={0} />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line
            key={f}
            x1={0}
            x2={W}
            y1={round3(PAD + f * (H - PAD * 2))}
            y2={round3(PAD + f * (H - PAD * 2))}
            stroke="var(--border)"
            strokeWidth={1}
            strokeDasharray={f === 1 ? undefined : "3 5"}
            style={{ clipPath: clipInset(grid, "left") }}
          />
        ))}
        {series.slice(1, 2).map((s) => (
          <path
            key={s.label}
            d={smoothPath(toPoints(s.values))}
            pathLength={1}
            fill="none"
            stroke="var(--muted)"
            strokeWidth={strokeW * 0.75}
            strokeLinecap="round"
            style={{ ...drawStroke(segment(progress, 0.2, 0.85), easeInOut), opacity: 0.6 }}
          />
        ))}
        {variant === "area" ? (
          <path
            d={`${smoothPath(mainPoints)} L${W} ${H} L0 ${H} Z`}
            fill={`url(#${id}-fill)`}
            // The fill follows the playhead without getting ahead of it.
            style={{ clipPath: `inset(0 ${round3((1 - drawn) * 100)}% 0 0)` }}
          />
        ) : null}
        <path
          d={smoothPath(mainPoints)}
          pathLength={1}
          fill="none"
          stroke="var(--text)"
          strokeWidth={strokeW}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={drawStroke(draw, easeInOut)}
        />
        {/* Playhead: vertical guide + dot. When done it leaves a ring that expands once. */}
        <line
          x1={tip.x}
          x2={tip.x}
          y1={0}
          y2={H}
          stroke="var(--text)"
          strokeWidth={1}
          style={{ opacity: round3(draw > 0 && draw < 1 ? 0.25 : 0) }}
        />
        <circle
          cx={tip.x}
          cy={tip.y}
          r={video ? 6 : 4.5}
          fill="var(--text)"
          stroke="var(--bg)"
          strokeWidth={2}
          style={{ opacity: round3(Math.min(1, draw * 8)) }}
        />
        <circle
          cx={tip.x}
          cy={tip.y}
          r={video ? 6 : 4.5}
          fill="none"
          stroke="var(--text)"
          strokeWidth={1.5}
          style={{
            transform: `scale(${round3(1 + settle * 2.4)})`,
            transformOrigin: `${tip.x}px ${tip.y}px`,
            opacity: round3(settle > 0 && settle < 1 ? (1 - settle) * 0.6 : 0),
          }}
        />
      </svg>

      {xLabels.length > 0 || series.length > 1 ? (
        <div
          aria-hidden="true"
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: space(scale, "4"),
            ...textStyle(video ? "videoCaption" : "small"),
            fontFamily: "var(--font-mono)",
            // Axis legends: metadata, tertiary tone.
            color: "var(--subtle)",
            opacity: round3(grid),
          }}
        >
          {xLabels.map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </div>
      ) : null}
      {series.length > 1 ? (
        <div
          aria-hidden="true"
          style={{
            display: "flex",
            gap: space(scale, "4"),
            ...textStyle(video ? "videoCaption" : "small"),
            color: "var(--muted)",
            ...revealStyle(settle),
          }}
        >
          {series.slice(0, 2).map((s, i) => (
            <span
              key={s.label}
              style={{ display: "inline-flex", alignItems: "center", gap: space(scale, "2") }}
            >
              <span
                style={{
                  width: video ? 28 : 14,
                  height: 0,
                  borderTop: `${video ? 3 : 2}px solid ${i === 0 ? "var(--text)" : "var(--muted)"}`,
                }}
              />
              {s.label}
            </span>
          ))}
        </div>
      ) : null}
    </figure>
  );
}
