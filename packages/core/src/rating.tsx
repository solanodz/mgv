import type { ReactElement } from "react";
import { springAt } from "./fx.js";
import { easeInOut, revealStyle, round3, segment } from "./motion.js";
import { RollingText } from "./rolling.js";
import { formatCount } from "./counter.js";
import { radius, space, textStyle, type Scale, type Timing } from "./shared.js";

export type RatingProps = {
  /** 0 to 5, decimals allowed (4.8). */
  value: number;
  /** Number of reviews. */
  count?: number;
  label?: string;
  /** `stars`: stars that fill from left to right. `bars`: distribution from 5 to 1. */
  variant?: "stars" | "bars";
  /** For `bars`: percentage of reviews per star, from 5 to 1. */
  distribution?: number[];
  locale?: string;
  scale?: Scale;
  progress: number;
};

/** 60 frames. */
export const ratingTiming: Timing = { mode: "enter", enterFrames: 60, driver: "linear" };

const STAR = "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z";

/** Rating: the number rolls and the stars fill with a clip (no animated colors). */
export function Rating({
  value,
  count,
  label = "reviews",
  variant = "stars",
  distribution = [72, 18, 6, 2, 2],
  locale = "en-US",
  scale = "web",
  progress,
}: RatingProps): ReactElement {
  const video = scale === "video";
  const v = Math.max(0, Math.min(5, value));
  const fill = easeInOut(segment(progress, 0.15, 0.8)) * v;
  const star = video ? 64 : 26;
  const number = {
    ...textStyle(video ? "videoStat" : "h1"),
    fontVariantNumeric: "tabular-nums" as const,
    color: "var(--text)",
  };
  const valueText = v.toLocaleString(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  const stars = (
    <span aria-hidden="true" style={{ display: "flex", gap: space(scale, "1") }}>
      {Array.from({ length: 5 }, (_, i) => {
        const part = Math.max(0, Math.min(1, fill - i));
        // Each star gives a small pop when it completes.
        const pop = springAt(Math.max(0, fill - i - 0.6) * 0.6, "snappy");
        return (
          <span
            key={i}
            style={{
              position: "relative",
              width: star,
              height: star,
              transform: `scale(${round3(0.9 + 0.1 * Math.min(1, pop))})`,
            }}
          >
            <svg
              viewBox="0 0 24 24"
              width={star}
              height={star}
              style={{ position: "absolute", inset: 0 }}
            >
              <path d={STAR} fill="color-mix(in srgb, var(--text) 12%, transparent)" />
            </svg>
            <svg
              viewBox="0 0 24 24"
              width={star}
              height={star}
              style={{
                position: "absolute",
                inset: 0,
                clipPath: `inset(0 ${round3((1 - part) * 100)}% 0 0)`,
              }}
            >
              <path d={STAR} fill="var(--text)" />
            </svg>
          </span>
        );
      })}
    </span>
  );

  const enter = revealStyle(segment(progress, 0, 0.15), { y: video ? 14 : 6, blur: 3 });

  if (variant === "bars") {
    return (
      <div
        role="img"
        aria-label={`${valueText} out of 5${count ? `, ${formatCount(count, 0, locale)} ${label}` : ""}`}
        style={{ display: "flex", alignItems: "center", gap: space(scale, "6"), ...enter }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: space(scale, "2"),
          }}
        >
          <RollingText
            text={valueText}
            progress={segment(progress, 0.15, 0.7)}
            maxBlur={video ? 4 : 2}
            style={number}
          />
          {stars}
          {count ? (
            <span
              style={{
                ...textStyle(video ? "videoCaption" : "small"),
                // Counter: metadata, tertiary tone.
                color: "var(--subtle)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {formatCount(count, 0, locale)} {label}
            </span>
          ) : null}
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: space(scale, "2"),
            width: video ? 520 : 200,
          }}
        >
          {distribution.slice(0, 5).map((pct, i) => {
            const k = easeInOut(segment(progress, 0.25 + i * 0.05, 0.75 + i * 0.05));
            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: space(scale, "2"),
                  ...textStyle(video ? "videoCaption" : "small"),
                  // 5…1 legend: tertiary tone.
                  color: "var(--subtle)",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                <span style={{ width: "1ch" }}>{5 - i}</span>
                <span
                  style={{
                    flex: 1,
                    height: video ? 14 : 6,
                    borderRadius: radius(scale, "full"),
                    background: "color-mix(in srgb, var(--text) 9%, transparent)",
                    overflow: "hidden",
                  }}
                >
                  <span
                    style={{
                      display: "block",
                      height: "100%",
                      borderRadius: radius(scale, "full"),
                      background: "var(--text)",
                      transformOrigin: "0 50%",
                      transform: `scaleX(${round3((Math.max(0, Math.min(100, pct)) / 100) * k)})`,
                    }}
                  />
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={`${valueText} out of 5${count ? `, ${formatCount(count, 0, locale)} ${label}` : ""}`}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: space(scale, "2"),
        ...enter,
      }}
    >
      {stars}
      <span style={{ display: "inline-flex", alignItems: "baseline", gap: space(scale, "2") }}>
        <RollingText
          text={valueText}
          progress={segment(progress, 0.15, 0.7)}
          maxBlur={video ? 4 : 2}
          style={number}
        />
        {/* Unit, like "/mo" in Pricing: small and in a tertiary tone. */}
        <span style={{ ...textStyle(video ? "videoCaption" : "small"), color: "var(--subtle)" }}>
          / 5
        </span>
      </span>
      {count ? (
        <span
          style={{
            ...textStyle(video ? "videoBody" : "label"),
            color: "var(--subtle)",
            display: "inline-flex",
            gap: "0.35em",
          }}
        >
          <RollingText
            text={formatCount(count, 0, locale)}
            progress={segment(progress, 0.3, 0.85)}
            maxBlur={1.5}
            style={{ fontVariantNumeric: "tabular-nums", color: "var(--text)" }}
          />
          {label}
        </span>
      ) : null}
    </div>
  );
}
