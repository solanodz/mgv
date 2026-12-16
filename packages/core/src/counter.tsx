import type { ReactElement } from "react";
import { clamp01 } from "./easing.js";
import { easeOut, revealStyle, round3, segment } from "./motion.js";
import { RollingText } from "./rolling.js";
import { space, textStyle, type Scale, type Timing } from "./shared.js";

export type CounterProps = {
  value: number;
  /** Starting value of the `count` variant. */
  from?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  /** Text below the number. */
  label?: string;
  /**
   * - `odometer`: each digit rolls in its slot until it settles, from left to right.
   * - `count`: the number counts up with blur while it moves fast.
   */
  variant?: "odometer" | "count";
  /** `stat`: giant number. `compact`: title size. */
  size?: "stat" | "compact";
  /** Thousands and decimal formatting. */
  locale?: string;
  scale?: Scale;
  progress: number;
};

export const counterTiming: Timing = { mode: "enter", enterFrames: 45, driver: "linear" };

export function formatCount(value: number, decimals: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/** Hero number. The accessible text is always the final value. */
export function Counter({
  value,
  from = 0,
  decimals = 0,
  prefix = "",
  suffix = "",
  label,
  variant = "odometer",
  size = "stat",
  locale = "en-US",
  scale = "web",
  progress,
}: CounterProps): ReactElement {
  const video = scale === "video";
  const final = `${prefix}${formatCount(value, decimals, locale)}${suffix}`;
  const numberStyle =
    size === "stat"
      ? textStyle(video ? "videoStat" : "display")
      : textStyle(video ? "videoTitle" : "h1");

  const roll = segment(progress, 0.05, 1);
  let number: ReactElement;
  if (variant === "odometer") {
    number = (
      <RollingText
        text={final}
        progress={roll}
        style={{ ...numberStyle, lineHeight: 1, color: "var(--text)" }}
      />
    );
  } else {
    const factor = 10 ** decimals;
    const at = (p: number) => from + (value - from) * easeOut(clamp01(p));
    const current = Math.round(at(roll) * factor) / factor;
    // Vertical blur proportional to speed: it fades out on its own as it slows.
    const speed = Math.abs(at(roll + 0.01) - at(roll)) / Math.max(1, Math.abs(value - from));
    const blur = round3(Math.min(3, speed * 120));
    const countStyle = {
      ...numberStyle,
      gridArea: "1 / 1",
      lineHeight: 1,
      color: "var(--text)",
      fontVariantNumeric: "tabular-nums",
    } as const;
    // The final value, invisible in the same cell, reserves the width from frame 0:
    // the counting number doesn't change width or push the label.
    number = (
      <span aria-hidden="true" style={{ display: "inline-grid", justifyItems: "center" }}>
        <span style={{ ...countStyle, visibility: "hidden" }}>{final}</span>
        <span style={{ ...countStyle, filter: blur > 0.05 ? `blur(${blur}px)` : "none" }}>
          {prefix}
          {formatCount(current, decimals, locale)}
          {suffix}
        </span>
      </span>
    );
  }

  return (
    <div
      role="group"
      aria-label={label ? `${final} ${label}` : final}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: space(scale, "3"),
      }}
    >
      <span style={revealStyle(segment(progress, 0, 0.2), { y: video ? 16 : 6 })}>{number}</span>
      {label ? (
        <span
          aria-hidden="true"
          style={{
            ...textStyle(video ? "videoBody" : "bodyLg"),
            color: "var(--muted)",
            ...revealStyle(segment(progress, 0.35, 0.75), { y: video ? 14 : 6, blur: 3 }),
          }}
        >
          {label}
        </span>
      ) : null}
    </div>
  );
}
