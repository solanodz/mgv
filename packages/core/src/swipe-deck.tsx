import type { ReactElement } from "react";
import { springAt } from "./fx.js";
import { Icon, type IconName } from "./icons.js";
import { easeOut, revealStyle, round3, segment } from "./motion.js";
import {
  border,
  hairline,
  radius,
  radiusN,
  space,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type DeckCard = {
  title: string;
  text?: string;
  icon?: IconName;
};

export type SwipeDeckProps = {
  /** 2 to 5 cards. The first is on top. */
  cards: DeckCard[];
  /**
   * - `swipe`: each card flies off to the side (alternating) and the one below rises.
   * - `cycle`: the top card goes to the bottom of the deck and the deck rotates.
   */
  variant?: "swipe" | "cycle";
  scale?: Scale;
  progress: number;
};

/** 108 frames. */
export const swipeDeckTiming: Timing = { mode: "enter", enterFrames: 108, driver: "linear" };

const DEPTH = 3;

/** Card deck. Exits are faster than enters (60% of each one's stretch). */
export function SwipeDeck({
  cards,
  variant = "swipe",
  scale = "web",
  progress,
}: SwipeDeckProps): ReactElement {
  const video = scale === "video";
  const n = cards.length;
  // swipe leaves the last one; cycle returns to the start.
  const moves = variant === "swipe" ? n - 1 : n;
  const flow = segment(progress, 0.15, 0.95) * moves;
  const done = Math.floor(flow);
  const into = flow - done;
  const out = easeOut(segment(into, 0, 0.6));
  const rise = springAt(segment(into, 0.1, 0.9) * 0.5, "snappy");
  const w = video ? 760 : 320;
  const h = video ? 480 : 200;
  const peek = video ? 28 : 12;
  const cardRadius = video ? "xl" : "lg";
  // Card left on top at the end: the last in `swipe`, the first in `cycle`.
  const top = variant === "swipe" ? cards[n - 1] : cards[0];

  return (
    <div
      role="img"
      aria-label={top ? `${top.title}${top.text ? `. ${top.text}` : ""}` : undefined}
      style={{
        position: "relative",
        width: w,
        maxWidth: "100%",
        marginInline: "auto",
        height: h + peek * (DEPTH - 1),
        ...revealStyle(segment(progress, 0, 0.15), { y: video ? 24 : 12, blur: 4 }),
      }}
    >
      {cards.map((card, i) => {
        // The card's place in the deck after `done` moves.
        const slot = variant === "cycle" ? (((i - done) % n) + n) % n : i - done;
        const leaving = slot === 0 && done < moves;
        if (variant === "swipe" && slot < 0) return null;
        // Effective place, interpolated while the top card leaves.
        const depth = leaving ? 0 : slot - (done < moves ? rise : 0);
        const shown = Math.max(0, Math.min(DEPTH - 1, depth));
        const hidden = depth > DEPTH - 1 ? Math.min(1, depth - (DEPTH - 1)) : 0;
        const dir = (i + done) % 2 === 0 ? 1 : -1;
        let x = 0;
        let rot = 0;
        let y = shown * peek;
        let opacity = 1 - hidden;
        let z = n - slot;
        if (leaving && variant === "swipe") {
          x = dir * out * (w * 1.1);
          rot = dir * out * 14;
          y -= out * (video ? 40 : 16);
          opacity = 1 - segment(into, 0.3, 0.6);
        } else if (leaving && variant === "cycle") {
          // Exits upward, and halfway it moves to the back.
          const half = into < 0.45;
          x = 0;
          y = half
            ? -out * h * 0.38
            : (DEPTH - 1) * peek - (1 - easeOut(segment(into, 0.45, 1))) * h * 0.38;
          rot = half ? dir * out * 4 : 0;
          z = half ? n + 1 : 0;
          opacity = 1;
        }
        const sc = 1 - shown * 0.05;
        return (
          <div
            key={card.title}
            aria-hidden={slot !== 0}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: "100%",
              height: h,
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: space(scale, "6"),
              // Lead card: xl radius in video (large), lg on web.
              borderRadius: radius(scale, cardRadius),
              border: border(scale),
              background: "var(--surface)",
              zIndex: z,
              opacity: round3(opacity),
              transformOrigin: "50% 100%",
              transform: `translate(${round3(x)}px, ${round3(y)}px) rotate(${round3(rot)}deg) scale(${round3(sc)})`,
            }}
          >
            {/* The top card rises: a `surface-raised` layer on top that enters with opacity. */}
            <span
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: radiusN(scale, cardRadius) - hairline(scale),
                background: "var(--surface-raised)",
                opacity: round3(Math.max(0, Math.min(1, 1.5 - shown * 2))),
              }}
            />
            <span style={{ position: "relative", display: "inline-flex", color: "var(--text)" }}>
              <Icon name={card.icon ?? "sparkle"} size={video ? 64 : 26} />
            </span>
            <span
              style={{
                position: "relative",
                display: "flex",
                flexDirection: "column",
                gap: space(scale, "2"),
              }}
            >
              <span
                style={{
                  ...textStyle(video ? "videoTitle" : "h2"),
                  color: "var(--text)",
                }}
              >
                {card.title}
              </span>
              {card.text ? (
                <span style={{ ...textStyle(video ? "videoBody" : "body"), color: "var(--muted)" }}>
                  {card.text}
                </span>
              ) : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}
