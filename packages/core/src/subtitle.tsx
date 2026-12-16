import type { CSSProperties, ReactElement } from "react";
import { clamp01 } from "./easing.js";
import { easeInOut, easeOut, revealStyle, round3, segment } from "./motion.js";
import { border, insetPad, radius, textStyle, type Scale, type Timing } from "./shared.js";

export type SubtitleProps = {
  /** 20 words max. */
  text: string;
  /**
   * - `plain`: gray subheading that rises and comes into focus.
   * - `caption`: spoken subtitle on a plate; each word lights up as it is read.
   * - `shimmer`: the subheading lights up with a sweep of light from left to right.
   */
  variant?: "plain" | "caption" | "shimmer";
  align?: "left" | "center";
  scale?: Scale;
  progress: number;
};

/** 36 frames: the plate enters fast and the rest of the stretch is for reading. */
export const subtitleTiming: Timing = { mode: "enter", enterFrames: 36, driver: "linear" };

/** Layers of the sweep's soft edge: each covers a little less and, stacked, add up to opacity 1. */
const SHIMMER_LAYERS = 4;

export function Subtitle({
  text,
  variant = "plain",
  align = "center",
  scale = "web",
  progress,
}: SubtitleProps): ReactElement {
  const video = scale === "video";
  const wrapper: CSSProperties = { textAlign: align };

  if (variant === "caption") {
    const words = text.trim().split(/\s+/);
    // The plate enters in the first third; the words light up one at a time over the rest.
    const plate = segment(progress, 0, 0.3);
    const reading = segment(progress, 0.15, 1);
    return (
      <div style={wrapper}>
        <p
          aria-label={text}
          style={{
            // Plate as a chip: --surface with the default border, md radius, interface text.
            ...textStyle(video ? "videoCaption" : "label"),
            display: "inline-block",
            maxWidth: "36ch",
            padding: insetPad(scale, "2", "3"),
            borderRadius: radius(scale, "md"),
            background: "var(--surface)",
            border: border(scale),
            textWrap: "balance",
            ...revealStyle(plate, { y: video ? 16 : 8, scale: 0.96 }),
          }}
        >
          {words.map((word, i) => {
            const on = easeOut(clamp01(reading * words.length - i));
            const shown = i < words.length - 1 ? `${word} ` : word;
            // Dimmed in gray; the lit version is a layer on top that enters with opacity.
            return (
              <span
                key={i}
                aria-hidden="true"
                style={{
                  display: "inline-grid",
                  whiteSpace: "pre",
                  transform: `translateY(${round3((1 - on) * 0.08)}em)`,
                }}
              >
                <span style={{ gridArea: "1 / 1", color: "var(--muted)" }}>{shown}</span>
                <span style={{ gridArea: "1 / 1", color: "var(--text)", opacity: round3(on) }}>
                  {shown}
                </span>
              </span>
            );
          })}
        </p>
      </div>
    );
  }

  if (variant === "shimmer") {
    const enter = segment(progress, 0, 0.35);
    // The light's edge goes from -20% to 120% so the sweep enters and leaves the text.
    const edge = -20 + easeInOut(segment(progress, 0.2, 1)) * 140;
    // The lit text is stacked over the gray and revealed with clip-path. The soft edge
    // (±12%) comes from several staggered layers: the one covering most is the faintest.
    const layers = Array.from({ length: SHIMMER_LAYERS }, (_, k) => {
      const reach = edge + 12 - (24 * (k + 0.5)) / SHIMMER_LAYERS;
      const right = round3(100 - Math.min(100, Math.max(0, reach)));
      return { right, opacity: round3(1 / (SHIMMER_LAYERS - k)) };
    });
    return (
      <div style={{ ...wrapper, ...revealStyle(enter, { y: video ? 16 : 8, blur: 3 }) }}>
        <p
          aria-label={text}
          style={{
            ...textStyle(video ? "videoBody" : "bodyLg"),
            display: "inline-grid",
            maxWidth: "30ch",
            textWrap: "balance",
            color: "var(--muted)",
          }}
        >
          <span aria-hidden="true" style={{ gridArea: "1 / 1" }}>
            {text}
          </span>
          {layers.map((layer, k) => (
            <span
              key={k}
              aria-hidden="true"
              style={{
                gridArea: "1 / 1",
                color: "var(--text)",
                opacity: layer.opacity,
                clipPath: `inset(0 ${layer.right}% 0 0)`,
              }}
            >
              {text}
            </span>
          ))}
        </p>
      </div>
    );
  }

  return (
    <div
      style={{
        ...wrapper,
        ...revealStyle(segment(progress, 0, 0.5), { y: video ? 20 : 12, blur: 4 }),
      }}
    >
      <p
        style={{
          ...textStyle(video ? "videoBody" : "bodyLg"),
          display: "inline-block",
          maxWidth: "30ch",
          color: "var(--muted)",
          textWrap: "balance",
        }}
      >
        {text}
      </p>
    </div>
  );
}
