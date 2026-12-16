import type { ReactElement } from "react";
import { clamp01 } from "./easing.js";
import { springAt } from "./fx.js";
import { Icon, type IconName } from "./icons.js";
import { round3, segment } from "./motion.js";
import {
  border,
  contentWidth,
  floating,
  radius,
  space,
  spaceN,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type NotificationItem = {
  title: string;
  text?: string;
  icon?: IconName;
  /** E.g. "now", "2 min". */
  time?: string;
};

export type NotificationStackProps = {
  /** 2 to 5 notifications, in order of arrival. */
  items: NotificationItem[];
  /**
   * - `stack`: they arrive one at a time from above; earlier ones sink and peek out below.
   * - `expand`: they arrive stacked and at the end the stack opens into a readable list.
   */
  variant?: "stack" | "expand";
  scale?: Scale;
  progress: number;
};

/** 90 frames. */
export const notificationStackTiming: Timing = {
  mode: "enter",
  enterFrames: 90,
  driver: "linear",
};

/** How many cards peek out behind the first one. */
const PEEK = 2;

/** Notification stack. All cards have the same height: positions are exact. */
export function NotificationStack({
  items,
  variant = "stack",
  scale = "web",
  progress,
}: NotificationStackProps): ReactElement {
  const video = scale === "video";
  const n = items.length;
  const cardH = video ? 150 : 68;
  const gap = spaceN(scale, "2");
  const peekStep = video ? 30 : 14;
  const expand = variant === "expand";
  // `expand` reserves the open list's height from the start: nothing around it moves.
  const boxH = expand ? n * cardH + (n - 1) * gap : cardH + PEEK * peekStep;
  const arriveEnd = expand ? 0.62 : 0.95;
  const open = expand ? springAt(segment(progress, 0.66, 1) * 0.9, "base") : 0;

  return (
    <div
      role="log"
      aria-label="Notifications"
      style={{
        position: "relative",
        width: "100%",
        maxWidth: contentWidth(scale, "narrow"),
        marginInline: "auto",
        height: boxH,
      }}
    >
      {items.map((item, i) => {
        // Arrival of i: its window within [0, arriveEnd].
        const arrive = segment(progress, (i / n) * arriveEnd, ((i + 0.7) / n) * arriveEnd);
        const drop = springAt(arrive * 0.6, "snappy");
        // How many arrived later: with each one, this card sinks one place.
        const later = items.reduce(
          (acc, _, j) =>
            j > i
              ? acc +
                springAt(
                  segment(progress, (j / n) * arriveEnd, ((j + 0.7) / n) * arriveEnd) * 0.6,
                  "snappy",
                )
              : acc,
          0,
        );
        const depth = Math.min(later, PEEK + 0.6);
        const stackY = depth * peekStep;
        const stackScale = 1 - depth * 0.05;
        // Position in the open list: newest on top.
        const listY = (n - 1 - i) * (cardH + gap);
        const y = stackY + (listY - stackY) * open;
        const s = stackScale + (1 - stackScale) * open;
        const hidden = clamp01(later - PEEK); // cards past the limit fade out
        const opacity = Math.min(1, arrive * 3) * (1 - hidden * (1 - open));
        // Sunken cards darken toward the background: a --bg layer over the
        // surface, using opacity (the color isn't interpolated frame by frame).
        const dim = depth * 0.18 * (1 - open);
        return (
          <article
            key={i}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              height: cardH,
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              gap: space(scale, "3"),
              padding: `0 ${space(scale, "4")}`,
              borderRadius: radius(scale, "lg"),
              // The cards float over the interface: elevation instead of a border.
              boxShadow: floating(scale),
              background: "var(--surface-raised)",
              zIndex: 10 + i,
              transformOrigin: "50% 0",
              opacity: round3(opacity),
              transform: `translateY(${round3(y - (1 - drop) * cardH * 0.9)}px) scale(${round3(s)})`,
            }}
          >
            <span
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: 0,
                // Below the content, above the card's background (which is its stacking context).
                zIndex: -1,
                borderRadius: "inherit",
                background: "var(--bg)",
                opacity: round3(dim),
              }}
            />
            {item.icon ? (
              <span
                aria-hidden="true"
                style={{
                  flexShrink: 0,
                  width: video ? 76 : 36,
                  height: video ? 76 : 36,
                  borderRadius: radius(scale, "md"),
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "var(--surface)",
                  border: border(scale),
                  color: "var(--text)",
                }}
              >
                <Icon name={item.icon} size={video ? 38 : 16} />
              </span>
            ) : null}
            <span style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
              <span
                style={{
                  ...textStyle(video ? "videoCaption" : "label"),
                  color: "var(--text)",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {item.title}
              </span>
              {item.text ? (
                <span
                  style={{
                    ...textStyle(video ? "videoCaption" : "small"),
                    color: "var(--muted)",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {item.text}
                </span>
              ) : null}
            </span>
            {item.time ? (
              <span
                style={{
                  ...textStyle(video ? "videoCaption" : "small"),
                  fontFamily: "var(--font-mono)",
                  color: "var(--subtle)",
                  alignSelf: "flex-start",
                  marginTop: space(scale, "3"),
                }}
              >
                {item.time}
              </span>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
