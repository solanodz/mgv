import type { ReactElement } from "react";
import { clamp01 } from "./easing.js";
import { easeInOut, easeOut, revealStyle, round3, segment } from "./motion.js";
import { RollingText } from "./rolling.js";
import { contentWidth, radius, space, textStyle, type Scale, type Timing } from "./shared.js";

export type ProgressProps = {
  /** Final value, from 0 to 100. */
  value: number;
  label?: string;
  /**
   * - `bar`: the bar stretches and the percentage rides at its tip.
   * - `ring`: a ring that fills with the percentage in the center.
   * - `steps`: 12 segments that light up one at a time.
   */
  variant?: "bar" | "ring" | "steps";
  scale?: Scale;
  progress: number;
};

/** 60 frames. */
export const progressTiming: Timing = { mode: "enter", enterFrames: 60, driver: "linear" };

const STEPS = 12;

/** Progress indicator. Filling is on-screen movement: ease-in-out. */
export function Progress({
  value,
  label,
  variant = "bar",
  scale = "web",
  progress,
}: ProgressProps): ReactElement {
  const video = scale === "video";
  const target = clamp01(value / 100);
  const fill = easeInOut(segment(progress, 0.1, 0.85)) * target;
  const shown = Math.round(fill * 100);
  const enter = revealStyle(segment(progress, 0, 0.12), { y: video ? 14 : 6, blur: 2 });
  const labelStyle = { ...textStyle(video ? "videoBody" : "label"), color: "var(--muted)" };
  const number = {
    ...textStyle(video ? "videoTitle" : "h2"),
    fontVariantNumeric: "tabular-nums" as const,
    color: "var(--text)",
  };

  if (variant === "ring") {
    const size = video ? 360 : 168;
    const done = segment(progress, 0.85, 1);
    return (
      <div
        role="progressbar"
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: space(scale, "3"),
          ...enter,
        }}
      >
        <div style={{ position: "relative", width: size, height: size }}>
          <svg viewBox="0 0 100 100" style={{ width: "100%", height: "100%", overflow: "visible" }}>
            <circle
              cx={50}
              cy={50}
              r={44}
              fill="none"
              stroke="color-mix(in srgb, var(--text) 9%, transparent)"
              strokeWidth={7}
            />
            <circle
              cx={50}
              cy={50}
              r={44}
              fill="none"
              stroke="var(--text)"
              strokeWidth={7}
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray={`${round3(fill * 100)} 100`}
              style={{
                transform: "rotate(-90deg)",
                transformOrigin: "50px 50px",
                opacity: fill > 0.005 ? 1 : 0,
              }}
            />
            {/* On completion, a ring expands once. */}
            <circle
              cx={50}
              cy={50}
              r={44}
              fill="none"
              stroke="var(--text)"
              strokeWidth={1.5}
              style={{
                transform: `scale(${round3(1 + easeOut(done) * 0.14)})`,
                transformOrigin: "50px 50px",
                opacity: round3(done > 0 && done < 1 ? (1 - done) * 0.5 : 0),
              }}
            />
          </svg>
          <span
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              ...number,
            }}
          >
            {shown}%
          </span>
        </div>
        {label ? <span style={labelStyle}>{label}</span> : null}
      </div>
    );
  }

  if (variant === "steps") {
    const lit = fill * STEPS;
    return (
      <div
        role="progressbar"
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
        style={{
          width: "100%",
          maxWidth: contentWidth(scale, "narrow"),
          marginInline: "auto",
          display: "flex",
          flexDirection: "column",
          gap: space(scale, "3"),
          ...enter,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span style={labelStyle}>{label}</span>
          <RollingText
            text={`${Math.round(target * 100)}%`}
            progress={segment(progress, 0.1, 0.85)}
            maxBlur={video ? 3 : 1.5}
            style={number}
          />
        </div>
        <div
          aria-hidden="true"
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${STEPS}, 1fr)`,
            gap: space(scale, "1"),
          }}
        >
          {Array.from({ length: STEPS }, (_, i) => {
            const on = clamp01(lit - i);
            return (
              <span
                key={i}
                style={{
                  position: "relative",
                  height: video ? 28 : 12,
                  borderRadius: radius(scale, "sm"),
                  background: "color-mix(in srgb, var(--text) 9%, transparent)",
                  transform: `scaleY(${round3(0.7 + 0.3 * easeOut(on))})`,
                }}
              >
                {/* Lit layer over the unlit one: it lights up with opacity, without interpolating color. */}
                <span
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: "inherit",
                    background: "var(--text)",
                    opacity: round3(on),
                  }}
                />
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      style={{
        width: "100%",
        maxWidth: contentWidth(scale, "narrow"),
        marginInline: "auto",
        display: "flex",
        flexDirection: "column",
        gap: space(scale, "2"),
        ...enter,
      }}
    >
      {label ? <span style={labelStyle}>{label}</span> : null}
      {/* Room for the number that rides at the tip. */}
      <div aria-hidden="true" style={{ position: "relative", height: video ? 64 : 30 }}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            transform: `translateX(${round3(fill * 100)}%)`,
          }}
        >
          <span
            style={{
              position: "absolute",
              left: 0,
              bottom: 0,
              transform: `translateX(-${round3(fill * 100)}%)`,
              ...textStyle(video ? "videoBody" : "bodyLg"),
              fontWeight: 600,
              fontVariantNumeric: "tabular-nums",
              color: "var(--text)",
              whiteSpace: "nowrap",
            }}
          >
            {shown}%
          </span>
        </div>
      </div>
      <div
        aria-hidden="true"
        style={{
          height: video ? 14 : 6,
          borderRadius: radius(scale, "full"),
          background: "color-mix(in srgb, var(--text) 9%, transparent)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            borderRadius: radius(scale, "full"),
            background: "var(--text)",
            transformOrigin: "0 50%",
            transform: `scaleX(${round3(fill)})`,
          }}
        />
      </div>
    </div>
  );
}
