import type { ReactElement } from "react";
import { shellTokens, sliceTokens, Syntax } from "./code-block.js";
import { drawStroke } from "./fx.js";
import { easeOut, revealStyle, round3, segment } from "./motion.js";
import {
  border,
  contentWidth,
  insetPad,
  radius,
  space,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type TerminalLine = {
  /** `command` is typed; `output` appears; `success` appears with a check. */
  kind: "command" | "output" | "success";
  text: string;
};

export type TerminalProps = {
  /** 2 to 8 lines. */
  lines: TerminalLine[];
  title?: string;
  /** `window`: window with a title bar. `bare`: just the lines. */
  variant?: "window" | "bare";
  scale?: Scale;
  progress: number;
};

/** 120 frames. */
export const terminalTiming: Timing = { mode: "enter", enterFrames: 120, driver: "linear" };

const SPINNER = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

/** Each line's weight in time: commands take time based on their length, output is almost instant. */
function weight(line: TerminalLine): number {
  return line.kind === "command" ? 1 + line.text.length / 18 : 0.7;
}

/** Scripted terminal: commands are typed, output appears, success is confirmed. */
export function Terminal({
  lines,
  title = "zsh",
  variant = "window",
  scale = "web",
  progress,
}: TerminalProps): ReactElement {
  const video = scale === "video";
  const weights = lines.map(weight);
  const total = weights.reduce((a, b) => a + b, 0);
  const starts = weights.map((_, i) => weights.slice(0, i).reduce((a, b) => a + b, 0) / total);
  const flow = segment(progress, 0.1, 0.92);
  const mono = { ...textStyle(video ? "videoBody" : "code"), fontFamily: "var(--font-mono)" };

  const body = (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: space(scale, "1"),
        padding: space(scale, "4"),
        ...mono,
      }}
    >
      {lines.map((line, i) => {
        const start = starts[i] ?? 0;
        const end = start + (weights[i] ?? 1) / total;
        const local = segment(flow, start, end);
        const shown = local > 0;
        const active = shown && local < 1;
        // Lines reserve their place from the start: nothing pushes anything.
        if (line.kind === "command") {
          const chars = Array.from(line.text);
          const typed = Math.round(segment(local, 0.15, 0.85) * chars.length);
          return (
            <div
              key={i}
              style={{
                display: "flex",
                gap: "1ch",
                whiteSpace: "pre-wrap",
                opacity: shown ? 1 : 0,
              }}
            >
              {/* Prompt: supporting element, tertiary tone. */}
              <span style={{ color: "var(--subtle)" }}>$</span>
              <span style={{ color: "var(--text)" }}>
                <Syntax tokens={sliceTokens(shellTokens(line.text), typed)} />
                {active ? (
                  <span
                    aria-hidden="true"
                    style={{
                      display: "inline-block",
                      width: "0.6ch",
                      // Zero width in the flow: the caret doesn't push the text.
                      marginRight: "-0.6ch",
                      height: "1.1em",
                      verticalAlign: "-0.2em",
                      background: "var(--text)",
                    }}
                  />
                ) : null}
                <span style={{ color: "transparent" }}>{chars.slice(typed).join("")}</span>
              </span>
            </div>
          );
        }
        const k = easeOut(segment(local, 0, 0.6));
        if (line.kind === "success") {
          return (
            <div
              key={i}
              style={{
                display: "flex",
                gap: "1ch",
                alignItems: "center",
                color: "var(--success)",
                opacity: round3(k),
                filter: k < 1 ? `blur(${round3((1 - k) * 3)}px)` : "none",
              }}
            >
              <svg width="1.1em" height="1.1em" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M5 12.5l4.5 4.5L19 7.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1}
                  style={drawStroke(segment(local, 0.1, 0.8))}
                />
              </svg>
              <span>{line.text}</span>
            </div>
          );
        }
        // Output: a spinner turns for a moment and the line appears.
        const spin = shown && local < 0.35;
        return (
          <div
            key={i}
            style={{ display: "flex", gap: "1ch", color: "var(--muted)", whiteSpace: "pre-wrap" }}
          >
            <span aria-hidden="true" style={{ width: "1ch", opacity: spin ? 1 : 0 }}>
              {SPINNER[Math.floor(progress * 120) % SPINNER.length]}
            </span>
            <span
              style={{
                opacity: round3(easeOut(segment(local, 0.35, 0.8))),
                transform: `translateY(${round3((1 - easeOut(segment(local, 0.35, 0.8))) * 4)}px)`,
              }}
            >
              {line.text}
            </span>
          </div>
        );
      })}
    </div>
  );

  const enter = revealStyle(segment(progress, 0, 0.1), { y: video ? 18 : 8, scale: 0.98, blur: 3 });
  if (variant === "bare") {
    return (
      <div
        role="log"
        aria-label={title}
        style={{
          width: "100%",
          marginInline: "auto",
          maxWidth: contentWidth(scale, "base"),
          ...enter,
        }}
      >
        {body}
      </div>
    );
  }
  return (
    <div
      role="log"
      aria-label={title}
      style={{
        width: "100%",
        maxWidth: contentWidth(scale, "base"),
        marginInline: "auto",
        borderRadius: radius(scale, "lg"),
        border: border(scale),
        background: "var(--surface)",
        overflow: "hidden",
        ...enter,
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr auto 1fr",
          alignItems: "center",
          padding: insetPad(scale, "2", "3"),
          borderBottom: border(scale),
        }}
      >
        <span style={{ display: "flex", gap: space(scale, "2") }}>
          {[0, 1, 2].map((d) => (
            <span
              key={d}
              style={{
                width: video ? 20 : 10,
                height: video ? 20 : 10,
                borderRadius: radius(scale, "full"),
                background: "color-mix(in srgb, var(--text) 18%, transparent)",
              }}
            />
          ))}
        </span>
        <span
          style={{
            ...textStyle(video ? "videoCaption" : "small"),
            fontFamily: "var(--font-mono)",
            color: "var(--muted)",
          }}
        >
          {title}
        </span>
        <span />
      </div>
      {body}
    </div>
  );
}
