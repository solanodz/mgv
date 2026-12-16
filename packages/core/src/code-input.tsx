import type { ReactElement } from "react";
import { drawStroke, springAt } from "./fx.js";
import { easeOut, revealStyle, round3, segment } from "./motion.js";
import { hairline, radiusN, space, spaceN, textStyle, type Scale, type Timing } from "./shared.js";

export type CodeInputProps = {
  /** Code of 4 to 6 characters (digits or letters). */
  code: string;
  label?: string;
  /** Text shown once verified. */
  doneLabel?: string;
  /** `boxes`: bordered boxes. `line`: just a line under each character. */
  variant?: "boxes" | "line";
  scale?: Scale;
  progress: number;
};

/** 75 frames: focus hops from box to box, each character drops in, and it verifies at the end. */
export const codeInputTiming: Timing = { mode: "enter", enterFrames: 75, driver: "linear" };

/** Verification code that fills itself in and confirms. */
export function CodeInput({
  code,
  label = "Verification code",
  doneLabel = "Verified",
  variant = "boxes",
  scale = "web",
  progress,
}: CodeInputProps): ReactElement {
  const video = scale === "video";
  const chars = Array.from(code);
  const n = chars.length;
  const box = video ? 120 : 48;
  const gap = spaceN(scale, "2");
  const typing = segment(progress, 0.12, 0.72);
  const flow = typing * n;
  const typed = Math.floor(flow);
  // Focus: springs to the next box as each character comes in.
  const into = flow - typed;
  const focusPos = Math.min(n - 1, typed - 1 + springAt(Math.min(1, into / 0.5) * 0.45, "snappy"));
  const verify = segment(progress, 0.76, 0.95);
  const verified = verify > 0;
  const boxes = variant === "boxes";
  // Box: control radius. In `line`, only the bottom border (double hairline thickness).
  const boxRadius = boxes ? radiusN(scale, "md") : 0;
  const lineWidth = `0 0 ${hairline(scale) * 2}px 0`;

  return (
    <div
      role="group"
      aria-label={`${label}: ${verified ? doneLabel : "typing"}`}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: space(scale, "4"),
        ...revealStyle(segment(progress, 0, 0.12), { y: video ? 16 : 8, blur: 3 }),
      }}
    >
      <span style={{ ...textStyle(video ? "videoBody" : "label"), color: "var(--muted)" }}>
        {label}
      </span>
      <div aria-hidden="true" style={{ position: "relative", display: "flex", gap }}>
        {/* Single focus ring that travels between boxes. */}
        <span
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: box,
            height: box * 1.2,
            borderRadius: boxRadius,
            borderStyle: "solid",
            // Focus in --accent (active control), never a border in --text.
            borderColor: "var(--accent)",
            borderWidth: boxes ? hairline(scale) * 2 : lineWidth,
            boxSizing: "border-box",
            transform: `translateX(${round3(Math.max(0, focusPos) * (box + gap))}px)`,
            opacity: round3(typing > 0 && !verified ? 1 : 1 - easeOut(verify) * 2),
          }}
        />
        {chars.map((c, i) => {
          const local = segment(flow - i, 0, 0.6);
          const settle = springAt(local * 0.45, "snappy");
          const ok = verify > 0 ? segment(verify, i * 0.08, 0.45 + i * 0.08) : 0;
          return (
            <span
              key={i}
              style={{
                position: "relative",
                width: box,
                height: box * 1.2,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxSizing: "border-box",
                borderRadius: boxRadius,
                borderStyle: "solid",
                // Field outline: --border-strong.
                borderColor: "var(--border-strong)",
                borderWidth: boxes ? hairline(scale) : lineWidth,
                background: boxes ? "var(--surface)" : "transparent",
                ...textStyle(video ? "videoTitle" : "h2"),
                fontFamily: "var(--font-mono)",
                fontWeight: 500,
                color: "var(--text)",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  opacity: round3(Math.min(1, local * 3)),
                  transform: `translateY(${round3((1 - settle) * -40)}%)`,
                  filter: settle < 1 ? `blur(${round3((1 - settle) * 4)}px)` : "none",
                }}
              >
                {c}
              </span>
              {/* Success border: a layer over the neutral border, cross-faded with opacity. */}
              <span
                style={{
                  position: "absolute",
                  inset: boxes ? -hairline(scale) : `0 0 -${hairline(scale) * 2}px 0`,
                  borderRadius: boxRadius,
                  borderStyle: "solid",
                  borderColor: "var(--success)",
                  borderWidth: boxes ? hairline(scale) : lineWidth,
                  boxSizing: "border-box",
                  opacity: round3(ok),
                }}
              />
            </span>
          );
        })}
      </div>
      {/* Success always with icon and word, not just color. */}
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: space(scale, "2"),
          ...textStyle(video ? "videoBody" : "label"),
          color: "var(--success)",
          ...revealStyle(segment(verify, 0.2, 0.7), { y: video ? 12 : 6, blur: 2 }),
        }}
      >
        <svg
          width={video ? 40 : 16}
          height={video ? 40 : 16}
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle
            cx={12}
            cy={12}
            r={10.5}
            fill="none"
            stroke="currentColor"
            strokeWidth={video ? 3 : 1.5}
            pathLength={1}
            style={drawStroke(segment(verify, 0.15, 0.6))}
          />
          <path
            d="M7.5 12.4l3 3 6-6.4"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            style={drawStroke(segment(verify, 0.45, 0.9))}
          />
        </svg>
        {doneLabel}
      </span>
    </div>
  );
}
