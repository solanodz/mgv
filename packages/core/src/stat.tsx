import { useId, type ReactElement } from "react";
import { seriesPoints, smoothPath } from "./chart-utils.js";
import { formatCount } from "./counter.js";
import { clipInset, drawStroke } from "./fx.js";
import { easeInOut, easeOut, revealStyle, round3, segment } from "./motion.js";
import { RollingText } from "./rolling.js";
import {
  border,
  hairline,
  insetPad,
  radius,
  space,
  spaceN,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type StatProps = {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  /** What it measures. E.g. "Active users". */
  label: string;
  /** Change from the previous period, in the `deltaSuffix` unit (% by default). */
  delta?: number;
  deltaSuffix?: string;
  /** Period of the change. E.g. "vs. last month". */
  period?: string;
  /** Series for the trend line (2 to 24 values). */
  series?: number[];
  /** `card`: bordered card. `plain`: no surface, for video scenes. */
  variant?: "card" | "plain";
  locale?: string;
  scale?: Scale;
  progress: number;
};

export const statTiming: Timing = { mode: "enter", enterFrames: 54, driver: "linear" };

const W = 240;
const H = 56;

/**
 * Value + label + change + trend. Each part enters with its own technique, in turn:
 * the card, the number rolls, the trend is drawn and the change badge arrives last.
 */
export function Stat({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  label,
  delta,
  deltaSuffix = "%",
  period,
  series,
  variant = "card",
  locale = "en-US",
  scale = "web",
  progress,
}: StatProps): ReactElement {
  const video = scale === "video";
  // useId is deterministic across renders and the server: it doesn't break the purity contract.
  const gradientId = `stat-area-${useId().replace(/:/g, "")}`;
  const final = `${prefix}${formatCount(value, decimals, locale)}${suffix}`;
  const up = (delta ?? 0) >= 0;
  const deltaText =
    delta === undefined
      ? ""
      : `${up ? "+" : "−"}${formatCount(Math.abs(delta), Number.isInteger(delta) ? 0 : 1, locale)}${deltaSuffix}`;
  const tone = up ? "var(--success)" : "var(--danger)";

  const card = segment(progress, 0, 0.25);
  const roll = segment(progress, 0.1, 0.8);
  const line = segment(progress, 0.3, 0.9);
  const badge = segment(progress, 0.7, 1);

  const points = series && series.length > 1 ? seriesPoints(series, W, H, 4) : [];
  const path = smoothPath(points);
  const last = points.at(-1);
  const area = last ? `${path} L${W} ${H} L0 ${H} Z` : "";
  const dot = easeOut(segment(line, 0.85, 1));
  const dotR = video ? 4 : 3;

  const accessible = [label, final, deltaText && `${deltaText}${period ? ` ${period}` : ""}`]
    .filter(Boolean)
    .join(", ");

  return (
    <div
      role="group"
      aria-label={accessible}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: space(scale, "2"),
        minWidth: video ? 560 : 260,
        padding: variant === "card" ? space(scale, "4") : 0,
        borderRadius: radius(scale, "lg"),
        border: variant === "card" ? border(scale) : "none",
        background: variant === "card" ? "var(--surface)" : "transparent",
        textAlign: "left",
        ...revealStyle(card, { y: video ? 24 : 10, scale: 0.98 }),
      }}
    >
      <span
        aria-hidden="true"
        style={{ ...textStyle(video ? "videoCaption" : "label"), color: "var(--muted)" }}
      >
        {label}
      </span>
      <div
        aria-hidden="true"
        style={{
          display: "flex",
          alignItems: "baseline",
          gap: space(scale, "2"),
          flexWrap: "wrap",
        }}
      >
        <RollingText
          text={final}
          progress={roll}
          style={{ ...textStyle(video ? "videoStat" : "h1"), lineHeight: 1, color: "var(--text)" }}
        />
        {deltaText ? (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: space(scale, "1"),
              padding: insetPad(scale, "1", "2"),
              borderRadius: radius(scale, "sm"),
              // Faint chip in the status tone, no border: the color already sets it apart.
              background: `color-mix(in srgb, ${tone} 12%, transparent)`,
              color: tone,
              ...textStyle(video ? "videoCaption" : "small"),
              fontWeight: 500,
              ...revealStyle(badge, { y: video ? 10 : 4, scale: 0.92, blur: 2 }),
            }}
          >
            <span
              style={{
                display: "inline-block",
                // The arrow rises (or drops) from its side: the icon mimics what it says.
                transform: `translateY(${round3((1 - easeOut(badge)) * (up ? 0.6 : -0.6))}em)`,
              }}
            >
              {up ? "▲" : "▼"}
            </span>
            <RollingText text={deltaText} progress={badge} stagger={0.1} maxBlur={1} />
          </span>
        ) : null}
      </div>
      {period ? (
        <span
          aria-hidden="true"
          style={{
            ...textStyle(video ? "videoCaption" : "small"),
            color: "var(--subtle)",
            // The period sits close to the number: it offsets part of the column gap.
            marginTop: -spaceN(scale, "2"),
          }}
        >
          {period}
        </span>
      ) : null}
      {last ? (
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${W} ${H}`}
          style={{ width: "100%", height: "auto", overflow: "visible" }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--text)" stopOpacity="0.1" />
              <stop offset="1" stopColor="var(--text)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d={area}
            fill={`url(#${gradientId})`}
            style={{ clipPath: clipInset(segment(line, 0.08, 1), "left", easeInOut) }}
          />
          <path
            d={path}
            pathLength={1}
            fill="none"
            stroke="var(--text)"
            strokeWidth={video ? 3 : 1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={drawStroke(line, easeInOut)}
          />
          {/* End dot: arrives when the line finishes and leaves an expanding ring. */}
          <circle
            cx={last[0]}
            cy={last[1]}
            r={dotR}
            fill="var(--text)"
            vectorEffect="non-scaling-stroke"
            style={{
              opacity: dot,
              transform: `scale(${round3(0.6 + 0.4 * dot)})`,
              transformOrigin: `${last[0]}px ${last[1]}px`,
              transformBox: "view-box",
            }}
          />
          <circle
            cx={last[0]}
            cy={last[1]}
            r={dotR + 8}
            fill="none"
            stroke="var(--text)"
            strokeWidth={hairline(scale)}
            vectorEffect="non-scaling-stroke"
            style={{
              opacity: round3(dot > 0 && dot < 1 ? (1 - dot) * 0.5 : 0),
              // The ring grows with scale (not by animating `r`).
              transform: `scale(${round3((dotR + dot * 8) / (dotR + 8))})`,
              transformOrigin: `${last[0]}px ${last[1]}px`,
              transformBox: "view-box",
            }}
          />
        </svg>
      ) : null}
    </div>
  );
}
