import type { ReactElement } from "react";
import { formatCount } from "./counter.js";
import { easeInOut, revealStyle, round3, segment, staggerFor } from "./motion.js";
import { RollingText } from "./rolling.js";
import { contentWidth, radius, space, textStyle, type Scale, type Timing } from "./shared.js";

export type FunnelStep = { label: string; value: number };

export type FunnelChartProps = {
  /** 2 to 6 steps, from largest to smallest. */
  steps: FunnelStep[];
  title?: string;
  /**
   * - `bars`: left-aligned horizontal bars, with the conversion % between steps.
   * - `centered`: centered bars that draw the funnel.
   */
  variant?: "bars" | "centered";
  locale?: string;
  scale?: Scale;
  progress: number;
};

/** 72 frames. */
export const funnelChartTiming: Timing = { mode: "enter", enterFrames: 72, driver: "linear" };

/** Conversion funnel. Bars grow with scaleX; values roll. */
export function FunnelChart({
  steps,
  title,
  variant = "bars",
  locale = "en-US",
  scale = "web",
  progress,
}: FunnelChartProps): ReactElement {
  const video = scale === "video";
  const centered = variant === "centered";
  const max = Math.max(1, ...steps.map((s) => s.value));
  const stagger = staggerFor(steps.length, 0.1, 0.4);
  const barH = video ? 28 : 12;

  return (
    <div
      role="img"
      aria-label={`${title ? `${title}: ` : ""}${steps.map((s) => `${s.label} ${formatCount(s.value, 0, locale)}`).join(", ")}`}
      style={{
        width: "100%",
        maxWidth: contentWidth(scale, "base"),
        marginInline: "auto",
        display: "flex",
        flexDirection: "column",
        gap: space(scale, "2"),
      }}
    >
      {title ? (
        <span
          style={{
            ...textStyle(video ? "videoBody" : "label"),
            color: "var(--muted)",
            marginBottom: space(scale, "2"),
            ...revealStyle(segment(progress, 0, 0.15), { y: 6, blur: 2 }),
          }}
        >
          {title}
        </span>
      ) : null}
      {steps.map((step, i) => {
        const local = segment(progress, 0.08 + i * stagger, 0.55 + i * stagger);
        const k = easeInOut(local);
        const width = step.value / max;
        const prev = steps[i - 1];
        const conv = prev && prev.value > 0 ? Math.round((step.value / prev.value) * 100) : null;
        return (
          <div
            key={step.label}
            style={{ display: "flex", flexDirection: "column", gap: space(scale, "2") }}
          >
            {conv !== null ? (
              <span
                style={{
                  alignSelf: centered ? "center" : "flex-start",
                  ...textStyle(video ? "videoCaption" : "small"),
                  fontFamily: "var(--font-mono)",
                  // Conversion between steps: metadata, tertiary tone.
                  color: "var(--subtle)",
                  fontVariantNumeric: "tabular-nums",
                  ...revealStyle(segment(local, 0, 0.5), { y: -4, blur: 2 }),
                }}
              >
                ↓ {conv}%
              </span>
            ) : null}
            <div
              style={{
                display: "flex",
                justifyContent: centered ? "center" : "space-between",
                gap: space(scale, "3"),
                ...textStyle(video ? "videoCaption" : "small"),
                ...revealStyle(segment(local, 0.1, 0.6), { y: 4, blur: 2 }),
              }}
            >
              <span style={{ color: "var(--muted)", whiteSpace: "nowrap" }}>{step.label}</span>
              <RollingText
                text={formatCount(step.value, 0, locale)}
                progress={segment(local, 0.2, 1)}
                maxBlur={1.5}
                style={{
                  color: "var(--text)",
                  fontWeight: 500,
                  fontVariantNumeric: "tabular-nums",
                }}
              />
            </div>
            <span
              aria-hidden="true"
              style={{
                display: "block",
                height: barH,
                borderRadius: radius(scale, "sm"),
                // Tone per step: the first is full, the following ones a little fainter.
                background: `color-mix(in srgb, var(--text) ${round3(100 - i * (55 / Math.max(1, steps.length - 1)))}%, var(--surface))`,
                transformOrigin: centered ? "50% 50%" : "0 50%",
                transform: `scaleX(${round3(Math.max(0.001, width * k))})`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
