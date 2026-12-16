import type { CSSProperties, ReactElement } from "react";
import { formatCount } from "./counter.js";
import { clipInset, waveProgress } from "./fx.js";
import { easeOut, revealStyle, round3, segment } from "./motion.js";
import { RollingText } from "./rolling.js";
import {
  border,
  contentWidth,
  hairline,
  px,
  radius as radiusToken,
  space,
  spaceN,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type BarDatum = { label: string; value: number };

export type BarChartProps = {
  /** 2 to 8 bars. */
  data: BarDatum[];
  /** Short chart title. */
  title?: string;
  /** Index of the highlighted bar (in `accent`). Defaults to the highest value. */
  highlight?: number;
  /** `vertical`: columns. `horizontal`: rows, better for long labels or 9:16. */
  variant?: "vertical" | "horizontal";
  decimals?: number;
  suffix?: string;
  locale?: string;
  scale?: Scale;
  progress: number;
};

export const barChartTiming: Timing = { mode: "enter", enterFrames: 54, driver: "linear" };

/**
 * Bars that grow from the baseline without distorting: each bar is whole from the start
 * and slides out of a container that clips it, so the rounded corners never
 * stretch. The value travels with the tip and rolls until it settles.
 */
export function BarChart({
  data,
  title,
  highlight,
  variant = "vertical",
  decimals = 0,
  suffix = "",
  locale = "en-US",
  scale = "web",
  progress,
}: BarChartProps): ReactElement {
  const video = scale === "video";
  const max = Math.max(...data.map((d) => d.value), 0) || 1;
  const top =
    highlight ??
    data.reduce((best, d, i) => (d.value > (data[best]?.value ?? -Infinity) ? i : best), 0);
  const vertical = variant === "vertical";

  const axis = segment(progress, 0, 0.3);
  const bars = segment(progress, 0.12, 1);
  const n = data.length;
  // Room reserved for the value that travels with the tip (above in columns, to the right in rows).
  const valueRoom = spaceN(scale, vertical ? "8" : "16");

  const valueStyle: CSSProperties = {
    ...textStyle(video ? "videoBody" : "small"),
    color: "var(--text)",
    fontVariantNumeric: "tabular-nums",
  };
  const labelStyle: CSSProperties = {
    ...textStyle(video ? "videoCaption" : "small"),
    // Axis legend: tertiary tone.
    color: "var(--subtle)",
  };

  const accessible = `${title ? `${title}: ` : ""}${data
    .map((d) => `${d.label} ${formatCount(d.value, decimals, locale)}${suffix}`)
    .join(", ")}`;

  return (
    <figure
      role="img"
      aria-label={accessible}
      style={{
        marginBlock: 0,
        display: "flex",
        flexDirection: "column",
        gap: space(scale, "4"),
        width: "100%",
        maxWidth: contentWidth(scale, "base"),
        marginInline: "auto",
      }}
    >
      {title ? (
        <figcaption
          aria-hidden="true"
          style={{
            ...textStyle(video ? "videoBody" : "label"),
            color: "var(--text)",
            ...revealStyle(axis, { y: video ? 12 : 6, blur: 3 }),
          }}
        >
          {title}
        </figcaption>
      ) : null}
      <div
        aria-hidden="true"
        style={{
          display: "flex",
          flexDirection: vertical ? "row" : "column",
          alignItems: "stretch",
          gap: vertical ? space(scale, "3") : space(scale, "2"),
          height: vertical ? px(scale, 220, 560) : undefined,
        }}
      >
        {data.map((d, i) => {
          // Wave from left to right (or top to bottom): bar i starts according to its position.
          const local = waveProgress(bars, n > 1 ? i / (n - 1) : 0, 0.35);
          const e = easeOut(local);
          const share = round3((d.value / max) * 100);
          const text = `${formatCount(d.value, decimals, locale)}${suffix}`;
          const fill =
            i === top ? "var(--accent)" : "color-mix(in srgb, var(--text) 18%, transparent)";
          const radius = radiusToken(scale, "sm");

          if (vertical) {
            return (
              <div
                key={i}
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  gap: space(scale, "2"),
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    position: "relative",
                    flex: 1,
                    overflow: "hidden",
                    paddingTop: valueRoom,
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      bottom: 0,
                      height: `calc((100% - ${valueRoom}px) * ${share / 100})`,
                      transform: `translateY(${round3((1 - e) * 100)}%)`,
                    }}
                  >
                    <span
                      style={{
                        ...valueStyle,
                        position: "absolute",
                        bottom: "100%",
                        left: 0,
                        right: 0,
                        textAlign: "center",
                        paddingBottom: space(scale, "1"),
                        opacity: round3(Math.min(1, e * 1.5)),
                      }}
                    >
                      <RollingText text={text} progress={local} stagger={0.08} maxBlur={1} />
                    </span>
                    <span
                      style={{
                        display: "block",
                        height: "100%",
                        borderRadius: `${radius} ${radius} 0 0`,
                        background: fill,
                      }}
                    />
                  </div>
                  {/* Baseline: drawn before the bar grows. */}
                  <span
                    style={{
                      position: "absolute",
                      left: -spaceN(scale, "1"),
                      right: -spaceN(scale, "1"),
                      bottom: 0,
                      height: hairline(scale),
                      background: "var(--border)",
                      clipPath: clipInset(axis, "left"),
                    }}
                  />
                </div>
                <span
                  style={{
                    ...labelStyle,
                    textAlign: "center",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    opacity: round3(easeOut(segment(local, 0, 0.5))),
                  }}
                >
                  {d.label}
                </span>
              </div>
            );
          }

          return (
            <div
              key={i}
              style={{
                display: "grid",
                gridTemplateColumns: video ? "200px 1fr" : "96px 1fr",
                alignItems: "center",
                gap: space(scale, "3"),
              }}
            >
              <span style={{ ...labelStyle, opacity: round3(easeOut(segment(local, 0, 0.5))) }}>
                {d.label}
              </span>
              <div
                style={{
                  position: "relative",
                  overflow: "hidden",
                  height: px(scale, 28, 64),
                  paddingRight: valueRoom,
                  borderLeft: border(scale),
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    left: 0,
                    width: `calc((100% - ${valueRoom}px) * ${share / 100})`,
                    transform: `translateX(${round3((e - 1) * 100)}%)`,
                  }}
                >
                  <span
                    style={{
                      display: "block",
                      height: "100%",
                      borderRadius: `0 ${radius} ${radius} 0`,
                      background: fill,
                    }}
                  />
                  <span
                    style={{
                      ...valueStyle,
                      position: "absolute",
                      left: "100%",
                      top: "50%",
                      transform: "translateY(-50%)",
                      paddingLeft: space(scale, "2"),
                      opacity: round3(Math.min(1, e * 1.5)),
                    }}
                  >
                    <RollingText text={text} progress={local} stagger={0.08} maxBlur={1} />
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </figure>
  );
}
