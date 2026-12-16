import type { CSSProperties, ReactElement } from "react";
import { clipInset, drawStroke } from "./fx.js";
import { easeInOut, revealStyle, segment } from "./motion.js";
import { radius, textStyle, type Scale, type Timing } from "./shared.js";

export type HighlightProps = {
  /** The full phrase. Up to 12 words. */
  text: string;
  /** Part of `text` to mark. Must appear verbatim inside `text`. */
  highlight: string;
  /**
   * - `marker`: a highlighter passes behind the word (clip-path wipe).
   * - `underline`: a hand-drawn underline is drawn below.
   * - `circle`: a freehand stroke circles the word.
   */
  variant?: "marker" | "underline" | "circle";
  align?: "left" | "center";
  scale?: Scale;
  progress: number;
};

export const highlightTiming: Timing = { mode: "enter", enterFrames: 40, driver: "linear" };

// Strokes with the imperfection of a hand: not geometric curves.
const UNDERLINE = "M2 6.5 C 20 3.5, 45 7.5, 70 4.8 S 92 4, 98 5.2";
const CIRCLE =
  "M10 23 C 8 10, 38 4, 60 5 C 86 6, 98 15, 95 25 C 92 35, 64 39, 44 37.5 C 20 36, 2 30, 5 19 C 7 12, 22 6.5, 36 5.5";

const svgBase: CSSProperties = { position: "absolute", overflow: "visible", pointerEvents: "none" };

/**
 * Phrase with a marked part. The phrase enters first; the mark comes after, once
 * the phrase can be read: a single star at a time.
 */
export function Highlight({
  text,
  highlight,
  variant = "marker",
  align = "center",
  scale = "web",
  progress,
}: HighlightProps): ReactElement {
  const video = scale === "video";
  const at = highlight ? text.indexOf(highlight) : -1;
  const before = at >= 0 ? text.slice(0, at) : text;
  const marked = at >= 0 ? highlight : "";
  const after = at >= 0 ? text.slice(at + highlight.length) : "";

  const enter = segment(progress, 0, 0.4);
  const mark = segment(progress, 0.35, 1);

  const markLayer = (): ReactElement => {
    if (variant === "marker") {
      return (
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: "0.08em -0.12em 0.02em",
            zIndex: -1,
            borderRadius: radius(scale, "sm"),
            background: "var(--accent-subtle)",
            transform: "skewX(-6deg)",
            clipPath: clipInset(mark, "left", easeInOut),
          }}
        />
      );
    }
    if (variant === "underline") {
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 100 10"
          preserveAspectRatio="none"
          style={{ ...svgBase, left: "-2%", width: "104%", bottom: "-0.14em", height: "0.28em" }}
        >
          <path
            d={UNDERLINE}
            pathLength={1}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={video ? 5 : 3}
            strokeLinecap="round"
            style={drawStroke(mark, easeInOut)}
          />
        </svg>
      );
    }
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 100 42"
        preserveAspectRatio="none"
        style={{ ...svgBase, left: "-12%", top: "-22%", width: "124%", height: "144%" }}
      >
        <path
          d={CIRCLE}
          pathLength={1}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={video ? 3.5 : 2}
          strokeLinecap="round"
          style={drawStroke(mark, easeInOut)}
        />
      </svg>
    );
  };

  return (
    <p
      role="group"
      aria-label={text}
      style={{
        ...textStyle(video ? "videoTitle" : "h1"),
        color: "var(--text)",
        textAlign: align,
        textWrap: "balance",
        maxWidth: "18ch",
        marginInline: align === "center" ? "auto" : undefined,
        // Its own stacking context: the highlighter sits behind the text without leaving the phrase.
        position: "relative",
        isolation: "isolate",
        ...revealStyle(enter, { y: video ? 24 : 10, blur: 4 }),
      }}
    >
      {before}
      {marked ? (
        <span style={{ position: "relative", display: "inline-block", whiteSpace: "pre" }}>
          {marked}
          {markLayer()}
        </span>
      ) : null}
      {after}
    </p>
  );
}
