import type { ReactElement } from "react";
import { springAt } from "./fx.js";
import { revealStyle, round3, segment } from "./motion.js";
import {
  contentWidth,
  hairline,
  radius,
  space,
  spaceN,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type TabsProps = {
  /** 2 to 5 short tabs. They share the same width: the indicator travels without measuring the DOM. */
  tabs: string[];
  /** Content for each tab (one sentence). Optional. */
  panels?: string[];
  /** Visit order. By default, all of them from left to right. */
  sequence?: number[];
  /** `pill`: a pill slides behind the active tab. `underline`: a line slides underneath. */
  variant?: "pill" | "underline";
  scale?: Scale;
  progress: number;
};

/** 90 frames. */
export const tabsTiming: Timing = { mode: "enter", enterFrames: 90, driver: "linear" };

/** Fractional position of the indicator (in tabs) at a point along the path. */
export function tabPosition(sequence: readonly number[], progress: number): number {
  const steps = Math.max(1, sequence.length);
  const flow = segment(progress, 0.12, 0.95) * steps;
  const i = Math.min(steps - 1, Math.floor(flow));
  const from = sequence[Math.max(0, i - 1)] ?? 0;
  const to = sequence[i] ?? 0;
  if (i === 0) return to;
  // Each jump uses a snappy spring: minimal bounce, it settles right away.
  const k = springAt(Math.min(1, (flow - i) / 0.6) * 0.5, "snappy");
  return from + (to - from) * k;
}

/** Tabs with a single sliding indicator (not one per tab that blinks). */
export function Tabs({
  tabs,
  panels,
  sequence,
  variant = "pill",
  scale = "web",
  progress,
}: TabsProps): ReactElement {
  const video = scale === "video";
  const n = tabs.length;
  const order = sequence && sequence.length > 0 ? sequence : tabs.map((_, i) => i);
  const pos = tabPosition(order, progress);
  const active = Math.round(pos);
  // Tabs 32px tall (80 in video): the pill's padding is separate.
  const height = video ? 80 : 32;
  const pill = variant === "pill";
  // Pill padding around the indicator.
  const inset = pill ? spaceN(scale, "1") : 0;
  const line = hairline(scale);

  return (
    <div
      style={{
        width: "100%",
        maxWidth: contentWidth(scale, "base"),
        marginInline: "auto",
        display: "flex",
        flexDirection: "column",
        gap: space(scale, "6"),
        ...revealStyle(segment(progress, 0, 0.12), { y: video ? 16 : 8, blur: 3 }),
      }}
    >
      <div
        role="tablist"
        style={{
          position: "relative",
          display: "grid",
          gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`,
          height,
          padding: inset,
          borderRadius: pill ? radius(scale, "full") : 0,
          borderStyle: "solid",
          borderColor: "var(--border)",
          borderWidth: pill ? line : `0 0 ${line}px 0`,
          background: pill ? "var(--surface)" : "transparent",
          boxSizing: "content-box",
        }}
      >
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            top: pill ? inset : "auto",
            bottom: pill ? inset : -line,
            left: inset,
            width: `calc((100% - ${inset * 2}px) / ${n})`,
            height: pill ? undefined : line * 2,
            borderRadius: radius(scale, "full"),
            // Pill: rises one step with a ring (like the Pricing switch), doesn't invert.
            // Underline: a hairline × 2 line in --text.
            background: pill ? "var(--surface-raised)" : "var(--text)",
            boxShadow: pill ? `0 0 0 ${line}px var(--border-strong)` : "none",
            transform: `translateX(${round3(pos * 100)}%)`,
          }}
        />
        {tabs.map((tab, i) => {
          // Two layers of the same text: dimmed (--muted) and active (--text). They crossfade with
          // opacity based on distance to the indicator; the color is never interpolated.
          const near = Math.max(0, 1 - Math.abs(pos - i));
          return (
            <span
              key={tab}
              role="tab"
              aria-selected={i === active}
              style={{
                position: "relative",
                display: "grid",
                alignItems: "center",
                justifyItems: "center",
                ...textStyle(video ? "videoCaption" : "label"),
                whiteSpace: "nowrap",
              }}
            >
              <span
                aria-hidden="true"
                style={{ gridArea: "1 / 1", color: "var(--muted)", opacity: round3(1 - near) }}
              >
                {tab}
              </span>
              <span style={{ gridArea: "1 / 1", color: "var(--text)", opacity: round3(near) }}>
                {tab}
              </span>
            </span>
          );
        })}
      </div>
      {panels && panels.length > 0 ? (
        <div role="tabpanel" style={{ display: "grid" }}>
          {panels.map((panel, i) => {
            const near = Math.max(0, 1 - Math.abs(pos - i) * 1.6);
            return (
              <p
                key={i}
                aria-hidden={i !== active}
                style={{
                  gridArea: "1 / 1",
                  ...textStyle(video ? "videoBody" : "bodyLg"),
                  color: "var(--text)",
                  textAlign: "center",
                  opacity: round3(near),
                  filter: near < 1 ? `blur(${round3((1 - near) * 6)}px)` : "none",
                  transform: `translateX(${round3((i - pos) * (video ? 40 : 16))}px)`,
                }}
              >
                {panel}
              </p>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
