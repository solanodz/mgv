import type { CSSProperties, ReactElement } from "react";
import { clamp01 } from "./easing.js";
import { clipInset } from "./fx.js";
import { easeInOut, easeOut, revealStyle, round3, segment } from "./motion.js";
import {
  border,
  contentWidth,
  hairline,
  radius,
  space,
  spaceN,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type TimelineEntry = {
  /** Date or short label. E.g. "2024", "Week 1". */
  date: string;
  title: string;
  text?: string;
};

export type TimelineProps = {
  /** 2 to 5 milestones. */
  items: TimelineEntry[];
  /** `vertical`: line on the left (works in 9:16). `horizontal`: line on top (16:9). */
  variant?: "vertical" | "horizontal";
  scale?: Scale;
  progress: number;
};

export const timelineTiming: Timing = { mode: "enter", enterFrames: 72, driver: "linear" };

/**
 * Milestones in sequence. A single line advances end to end; each node lights up when
 * the line reaches it, leaves an expanding ring, and only then does its content enter.
 */
export function Timeline({
  items,
  variant = "vertical",
  scale = "web",
  progress,
}: TimelineProps): ReactElement {
  const video = scale === "video";
  const n = items.length;
  const line = easeInOut(segment(progress, 0.04, 0.88)) * Math.max(1, n - 1);
  const node = video ? 28 : 14;
  const thick = hairline(scale);
  const isVertical = variant === "vertical";
  // Spacing between milestones (the line crosses it) and node offset to align it with the date.
  const gap = spaceN(scale, isVertical ? "6" : "4");
  const offset = isVertical ? spaceN(scale, "1") : 0;
  const summary = items
    .map((item) => `${item.date}: ${item.title}${item.text ? `. ${item.text}` : ""}`)
    .join("; ");

  return (
    <ol
      aria-label={summary}
      style={{
        listStyle: "none",
        marginBlock: 0,
        padding: 0,
        display: "grid",
        gap,
        gridTemplateColumns: isVertical ? "1fr" : `repeat(${n}, minmax(0, 1fr))`,
        maxWidth: contentWidth(scale, isVertical ? "narrow" : "wide"),
        marginInline: "auto",
        width: "100%",
      }}
    >
      {items.map((item, i) => {
        const reached = clamp01((line - i) * 4 + 1); // 0 → 1 right as the line arrives
        const last = i === n - 1;
        // Each node lights once the line has passed it. The line stops at the last one, so that
        // one lights in the time after the line stops instead of never.
        const lit = last
          ? easeOut(segment(progress, 0.88, 0.96))
          : easeOut(clamp01((line - i) * 3));
        // The ring leaves once the node is lit; the last one gets the time after the line stops.
        const pulse = last ? segment(progress, 0.88, 1) : clamp01((line - i) * 1.6);
        const content = segment(clamp01((line - i) * 1.5 + 0.5), 0.25, 1);
        const segmentProgress = clamp01(line - i);

        const dot: CSSProperties = {
          position: "relative",
          flexShrink: 0,
          width: node,
          height: node,
          borderRadius: radius(scale, "full"),
          border: border(scale, "var(--border-strong)"),
          background: "var(--bg)",
          opacity: round3(Math.max(0.35, reached)),
          zIndex: 1,
        };

        // Lit node: a layer on top, solid accent (border and fill), that enters with opacity.
        const glow = (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: -thick,
              borderRadius: radius(scale, "full"),
              border: border(scale, "var(--accent)"),
              background: "var(--accent)",
              opacity: round3(lit),
            }}
          />
        );

        const ring = (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: -thick,
              borderRadius: radius(scale, "full"),
              border: border(scale, "var(--text)"),
              transform: `scale(${round3(1 + pulse * 1.6)})`,
              opacity: round3(pulse > 0 && pulse < 1 ? (1 - pulse) * 0.5 : 0),
            }}
          />
        );

        const body = (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: space(scale, "1"),
              ...revealStyle(content, { y: video ? 16 : 8, blur: 3 }),
            }}
          >
            <span
              style={{
                ...textStyle(video ? "videoCaption" : "small"),
                fontFamily: "var(--font-mono)",
                // Date: metadata, tertiary tone.
                color: "var(--subtle)",
              }}
            >
              {item.date}
            </span>
            <span
              style={{
                ...textStyle(video ? "videoBody" : "label"),
                color: "var(--text)",
              }}
            >
              {item.title}
            </span>
            {item.text ? (
              <span
                style={{ ...textStyle(video ? "videoCaption" : "body"), color: "var(--muted)" }}
              >
                {item.text}
              </span>
            ) : null}
          </div>
        );

        if (isVertical) {
          return (
            <li
              key={i}
              style={{
                position: "relative",
                display: "flex",
                gap: space(scale, "4"),
                alignItems: "flex-start",
              }}
            >
              <span style={{ ...dot, marginTop: offset }}>
                {glow}
                {ring}
              </span>
              {last ? null : (
                <>
                  <span
                    aria-hidden="true"
                    style={connector(node, thick, gap, true, offset, "var(--border)", 1)}
                  />
                  <span
                    aria-hidden="true"
                    style={connector(
                      node,
                      thick,
                      gap,
                      true,
                      offset,
                      "var(--text)",
                      segmentProgress,
                    )}
                  />
                </>
              )}
              {body}
            </li>
          );
        }

        return (
          <li
            key={i}
            style={{
              position: "relative",
              display: "flex",
              flexDirection: "column",
              gap: space(scale, "4"),
            }}
          >
            <span style={dot}>
              {glow}
              {ring}
            </span>
            {last ? null : (
              <>
                <span
                  aria-hidden="true"
                  style={connector(node, thick, gap, false, offset, "var(--border)", 1)}
                />
                <span
                  aria-hidden="true"
                  style={connector(node, thick, gap, false, offset, "var(--text)", segmentProgress)}
                />
              </>
            )}
            {body}
          </li>
        );
      })}
    </ol>
  );
}

/** Line segment between one node and the next; `amount` reveals it from the node. */
function connector(
  node: number,
  thick: number,
  gap: number,
  vertical: boolean,
  offset: number,
  color: string,
  amount: number,
): CSSProperties {
  return vertical
    ? {
        position: "absolute",
        left: node / 2 - thick / 2,
        top: offset + node,
        bottom: -gap - offset,
        width: thick,
        background: color,
        clipPath: clipInset(amount, "top", (x) => x),
      }
    : {
        position: "absolute",
        top: node / 2 - thick / 2,
        left: node,
        right: -gap,
        height: thick,
        background: color,
        clipPath: clipInset(amount, "left", (x) => x),
      };
}
