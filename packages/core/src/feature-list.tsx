import type { ReactElement } from "react";
import { staggeredProgress } from "./easing.js";
import { clipInset, drawStroke } from "./fx.js";
import { easeOut, revealStyle, round3, segment, staggerFor } from "./motion.js";
import { RollingText } from "./rolling.js";
import {
  border,
  hairline,
  radius,
  space,
  spaceN,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type FeatureListProps = {
  /** 2 to 6 items, up to 6 words each. */
  items: string[];
  /**
   * - `check`: each item gets checked: the circle draws, fills and the check appears.
   * - `numbered`: the number rolls to its value and a line joins the steps.
   */
  variant?: "check" | "numbered";
  /** `center` centers the block (items stay left-aligned). */
  align?: "left" | "center";
  scale?: Scale;
  progress: number;
};

export const featureListTiming: Timing = { mode: "enter", enterFrames: 54, driver: "linear" };

/** List whose items complete in sequence, top to bottom. */
export function FeatureList({
  items,
  variant = "check",
  align = "left",
  scale = "web",
  progress,
}: FeatureListProps): ReactElement {
  const video = scale === "video";
  const stagger = staggerFor(items.length, 0.16, 0.5);
  const text = textStyle(video ? "videoBody" : "bodyLg");
  const mark = video ? 52 : 24;
  const gap = spaceN(scale, "4");

  return (
    <ul
      role="list"
      aria-label={
        variant === "check"
          ? `${items.length} ${items.length === 1 ? "item completed" : "items completed"}`
          : `${items.length} steps`
      }
      style={{
        listStyle: "none",
        margin: 0,
        marginInline: align === "center" ? "auto" : 0,
        width: "fit-content",
        padding: 0,
        display: "flex",
        flexDirection: "column",
        gap,
      }}
    >
      {items.map((item, i) => {
        const local = staggeredProgress(progress, i, items.length, stagger);
        const row = revealStyle(segment(local, 0, 0.5), { y: video ? 18 : 8, blur: 3 });

        if (variant === "check") {
          const ring = segment(local, 0, 0.45);
          const fill = easeOut(segment(local, 0.35, 0.6));
          const tick = segment(local, 0.5, 0.85);
          return (
            <li key={i} style={{ display: "flex", alignItems: "center", gap: space(scale, "3") }}>
              <svg
                aria-hidden="true"
                width={mark}
                height={mark}
                viewBox="0 0 24 24"
                style={{ flexShrink: 0, overflow: "visible" }}
              >
                <circle
                  cx={12}
                  cy={12}
                  r={10.5}
                  pathLength={1}
                  fill="none"
                  // Control outline: --border-strong.
                  stroke="var(--border-strong)"
                  strokeWidth={video ? 3 : 1.5}
                  style={{
                    ...drawStroke(ring),
                    transform: "rotate(-90deg)",
                    transformOrigin: "12px 12px",
                  }}
                />
                {/* The fill grows from the center: never from scale(0). */}
                <circle
                  cx={12}
                  cy={12}
                  r={11.25}
                  fill="var(--accent)"
                  style={{
                    opacity: round3(fill),
                    transform: `scale(${round3(0.5 + 0.5 * fill)})`,
                    transformOrigin: "12px 12px",
                  }}
                />
                <path
                  d="M7.5 12.4l3 3 6-6.4"
                  pathLength={1}
                  fill="none"
                  stroke="var(--on-accent)"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={drawStroke(tick)}
                />
              </svg>
              <span style={{ ...text, color: "var(--text)", ...row }}>{item}</span>
            </li>
          );
        }

        const number = String(i + 1).padStart(2, "0");
        const last = i === items.length - 1;
        return (
          <li
            key={i}
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              gap: space(scale, "4"),
            }}
          >
            <span
              aria-hidden="true"
              style={{
                position: "relative",
                flexShrink: 0,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: mark + (video ? 28 : 12),
                height: mark + (video ? 28 : 12),
                borderRadius: radius(scale, "full"),
                border: border(scale),
                background: "var(--surface)",
                ...revealStyle(segment(local, 0, 0.4), { scale: 0.85 }),
              }}
            >
              <RollingText
                text={number}
                progress={segment(local, 0, 0.8)}
                stagger={0.15}
                maxBlur={1.5}
                style={{
                  ...textStyle(video ? "videoCaption" : "small"),
                  fontFamily: "var(--font-mono)",
                  color: "var(--text)",
                }}
              />
            </span>
            {last ? null : (
              // Connector to the next step: grows downward once this step has entered.
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: (mark + (video ? 28 : 12)) / 2 - hairline(scale) / 2,
                  top: mark + (video ? 28 : 12),
                  height: gap,
                  width: hairline(scale),
                  background: "var(--border)",
                  clipPath: clipInset(segment(local, 0.5, 1), "top"),
                }}
              />
            )}
            <span style={{ ...text, color: "var(--text)", ...row }}>{item}</span>
          </li>
        );
      })}
    </ul>
  );
}
