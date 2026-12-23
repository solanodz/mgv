import type { CSSProperties, ReactElement } from "react";
import { staggeredProgress } from "./easing.js";
import { clipCircle } from "./fx.js";
import { easeInOut, easeOut, revealStyle, round3, segment } from "./motion.js";
import {
  DefaultImage,
  insetPad,
  px,
  type ImageComponent,
  type Scale,
  type Timing,
} from "./shared.js";

export type LogoRevealProps = {
  /** Logo image (SVG or PNG). Without src the placeholder wordmark is shown. */
  src?: string;
  /** Brand name: alt text and placeholder wordmark. */
  name?: string;
  /**
   * - `iris`: the logo is revealed in a circle that grows from the center.
   * - `stroke`: each letter's outline is drawn and then filled (wordmark only;
   *   with `src`, `iris` is used).
   * - `cascade`: the letters fall into place from the center outward (wordmark only).
   */
  variant?: "iris" | "stroke" | "cascade";
  scale?: Scale;
  Image?: ImageComponent;
  progress: number;
};

export const logoRevealTiming: Timing = { mode: "enter", enterFrames: 36, driver: "linear" };

// TODO(brand): replace the placeholder wordmark with the final logo (`src` prop).
const PLACEHOLDER_NAME = "cutside";

export function LogoReveal({
  src,
  name = PLACEHOLDER_NAME,
  variant = "iris",
  scale = "web",
  Image = DefaultImage,
  progress,
}: LogoRevealProps): ReactElement {
  const fontSize = scale === "video" ? 120 : 48;
  const type: CSSProperties = {
    // Placeholder brand wordmark: it may use the display family (it is the logotype).
    fontFamily: "var(--font-display)",
    fontWeight: "var(--font-heading-weight, 600)",
    fontSize,
    lineHeight: 1,
    letterSpacing: "-0.04em",
    whiteSpace: "nowrap",
  };
  const mode = src && variant !== "iris" ? "iris" : variant;

  if (mode === "iris") {
    const open = easeInOut(segment(progress, 0, 0.8));
    // The content settles from 1.06 to 1 while the circle opens: it feels like focusing.
    const settle = easeOut(segment(progress, 0.1, 1));
    return (
      <div style={{ display: "flex", justifyContent: "center" }}>
        <div
          style={{
            clipPath: clipCircle(open, 50, 50, (x) => x),
            transform: `scale(${round3(1.06 - 0.06 * settle)})`,
            // Breathing room so the circle doesn't clip the edges of the glyphs.
            padding: insetPad(scale, "1", "2"),
          }}
        >
          {src ? (
            <Image src={src} alt={name} style={{ height: px(scale, 56, 160), width: "auto" }} />
          ) : (
            <span role="img" aria-label={name} style={{ ...type, color: "var(--text)" }}>
              {name}
            </span>
          )}
        </div>
      </div>
    );
  }

  const letters = Array.from(name);

  if (mode === "stroke") {
    const draw = easeInOut(segment(progress, 0, 0.75));
    const fill = easeOut(segment(progress, 0.55, 1));
    // With a per-glyph stroke: each letter's length is about 3 times the font size.
    const dash = fontSize * 3.2;
    return (
      <div style={{ display: "flex", justifyContent: "center" }}>
        <svg
          role="img"
          aria-label={name}
          viewBox={`0 0 ${letters.length * fontSize * 0.62} ${fontSize * 1.25}`}
          style={{
            height: "auto",
            maxHeight: fontSize * 1.25,
            width: "100%",
            maxWidth: "100%",
            overflow: "visible",
          }}
        >
          <text
            x="50%"
            y="50%"
            dominantBaseline="central"
            textAnchor="middle"
            style={{
              ...type,
              fill: "var(--text)",
              fillOpacity: round3(fill),
              stroke: "var(--text)",
              strokeWidth: scale === "video" ? 3 : 1.5,
              strokeDasharray: `${dash} ${dash}`,
              strokeDashoffset: round3((1 - draw) * dash),
              strokeOpacity: round3(1 - fill * 0.6),
            }}
          >
            {name}
          </text>
        </svg>
      </div>
    );
  }

  // cascade: order from the center outward.
  const mid = (letters.length - 1) / 2;
  const order = letters.map((_, i) => i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  const rank = new Map(order.map((i, r) => [i, r]));
  const stagger = letters.length > 1 ? Math.min(0.06, 0.5 / (letters.length - 1)) : 0;

  return (
    <div style={{ display: "flex", justifyContent: "center" }}>
      <span role="img" aria-label={name} style={{ ...type, color: "var(--text)" }}>
        {letters.map((char, i) => {
          const local = staggeredProgress(progress, rank.get(i) ?? 0, letters.length, stagger);
          const side = i < mid ? -1 : i > mid ? 1 : 0;
          return (
            <span
              key={i}
              aria-hidden="true"
              style={{
                display: "inline-block",
                whiteSpace: "pre",
                ...revealStyle(local, { y: -0.35, unit: "em", blur: 6 }),
                // Outward tilt that straightens as it falls.
                rotate: `${round3((1 - easeOut(local)) * side * 8)}deg`,
              }}
            >
              {char}
            </span>
          );
        })}
      </span>
    </div>
  );
}
