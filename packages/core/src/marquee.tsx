import { Fragment, type ReactElement } from "react";
import { round3 } from "./motion.js";
import { border, insetPad, radius, space, textStyle, type Scale, type Timing } from "./shared.js";

export type MarqueeProps = {
  /** 3 to 12 short items: clients, technologies, keywords. */
  items: string[];
  /**
   * - `words`: large words; they alternate between filled and outlined.
   * - `logos`: names in bordered pills, like a row of clients.
   */
  variant?: "words" | "logos";
  direction?: "left" | "right";
  scale?: Scale;
  /** 0..1 across the whole item = one full loop. Cyclic: 0 and 1 look the same. */
  progress: number;
};

/** Constant motion: linear (the brand's only exception to ease-out). */
export const marqueeTiming: Timing = {
  mode: "span",
  enterFrames: 0,
  driver: "linear",
  webLoopMs: 28000,
};

/** Infinite ribbon. The track is duplicated and shifts exactly half a track per loop. */
export function Marquee({
  items,
  variant = "words",
  direction = "left",
  scale = "web",
  progress,
}: MarqueeProps): ReactElement {
  const video = scale === "video";
  const p = progress - Math.floor(progress);
  const shift = round3((direction === "left" ? -p : p - 1) * 50);
  const gap = space(scale, variant === "words" ? "8" : "4");

  const track = (copy: number) =>
    items.map((item, i) => {
      if (variant === "logos") {
        return (
          <span
            key={`${copy}-${i}`}
            style={{
              flexShrink: 0,
              display: "inline-flex",
              alignItems: "center",
              padding: insetPad(scale, "2", "4"),
              borderRadius: radius(scale, "full"),
              border: border(scale),
              background: "var(--surface)",
              ...textStyle(video ? "videoBody" : "bodyLg"),
              fontWeight: 500,
              color: "var(--muted)",
              whiteSpace: "nowrap",
            }}
          >
            {item}
          </span>
        );
      }
      const outline = i % 2 === 1;
      return (
        <Fragment key={`${copy}-${i}`}>
          <span
            style={{
              flexShrink: 0,
              ...textStyle(video ? "videoDisplay" : "display"),
              whiteSpace: "nowrap",
              color: outline ? "transparent" : "var(--text)",
              WebkitTextStroke: outline ? `${video ? 3 : 1.5}px var(--muted)` : undefined,
            }}
          >
            {item}
          </span>
          {/* Geometric separator, not an emoji. */}
          <span
            aria-hidden="true"
            style={{
              flexShrink: 0,
              width: video ? 18 : 9,
              height: video ? 18 : 9,
              borderRadius: radius(scale, "full"),
              background: "var(--border-strong)",
            }}
          />
        </Fragment>
      );
    });

  return (
    <div
      role="marquee"
      aria-label={items.join(", ")}
      style={{
        width: "100%",
        // The track is max-content wide: without this it pushes the parent container's width.
        contain: "inline-size",
        overflow: "hidden",
        // The edges fade out: items enter and exit without hard cuts.
        maskImage: "linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent)",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          display: "flex",
          width: "max-content",
          transform: `translateX(${shift}%)`,
        }}
      >
        {[0, 1].map((copy) => (
          <div key={copy} style={{ display: "flex", alignItems: "center", gap, paddingRight: gap }}>
            {track(copy)}
          </div>
        ))}
      </div>
    </div>
  );
}
