import type { CSSProperties, ReactElement } from "react";
import { rollSlots } from "./fx.js";

const DIGITS = "0123456789";

export type RollingTextProps = {
  /** Pre-formatted text: the digits roll, the rest (separators, sign, unit) stays fixed. */
  text: string;
  progress: number;
  /** Fraction of progress between the start of one digit and the next. */
  stagger?: number;
  /** Maximum motion blur in px. Lower it at small sizes. */
  maxBlur?: number;
  style?: CSSProperties;
};

/**
 * Odometer: each digit is a 0–9 strip clipped to one line that moves vertically.
 * Tabular figures and fixed-width slots: the number never changes width while it rolls.
 * Decorative: the component using it provides the accessible value.
 */
export function RollingText({
  text,
  progress,
  stagger,
  maxBlur,
  style,
}: RollingTextProps): ReactElement {
  const slots = rollSlots(text, progress, stagger, maxBlur);
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-flex",
        // An inline-block with overflow hidden takes its baseline at the bottom edge:
        // align everything to the top, with fixed slots and characters exactly 1em tall.
        alignItems: "flex-start",
        verticalAlign: "top",
        fontVariantNumeric: "tabular-nums",
        lineHeight: 1,
        whiteSpace: "pre",
        ...style,
      }}
    >
      {slots.map((slot, i) =>
        slot.kind === "static" ? (
          <span key={i} style={{ display: "inline-block", height: "1em" }}>
            {slot.char}
          </span>
        ) : (
          <span
            key={i}
            style={{
              position: "relative",
              display: "inline-block",
              height: "1em",
              overflow: "hidden",
              // Fading edges: the digit enters and exits instead of being cut off abruptly.
              maskImage: "linear-gradient(to bottom, transparent, #000 18%, #000 82%, transparent)",
            }}
          >
            {/* Reserves the width of the widest digit so the slot doesn't change size. */}
            <span style={{ visibility: "hidden" }}>0</span>
            <span
              style={{
                position: "absolute",
                inset: "0 0 auto 0",
                display: "flex",
                flexDirection: "column",
                transform: `translateY(${-slot.offset}em)`,
                filter: slot.blur > 0.05 ? `blur(${slot.blur}px)` : "none",
              }}
            >
              {DIGITS.repeat(slot.strip)
                .split("")
                .map((d, j) => (
                  <span key={j} style={{ height: "1em", textAlign: "center" }}>
                    {d}
                  </span>
                ))}
            </span>
          </span>
        ),
      )}
    </span>
  );
}
