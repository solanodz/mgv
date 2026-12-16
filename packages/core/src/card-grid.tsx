import type { ReactElement } from "react";
import { Card, type CardData, type CardVariant } from "./card.js";
import { clamp01, staggeredProgress } from "./easing.js";
import { diagonalDistance, hashString, random, springProgress, waveProgress } from "./fx.js";
import { round3, segment, staggerFor } from "./motion.js";
import { space, spaceN, type Scale, type Timing } from "./shared.js";

export type CardGridProps = {
  /** 2 to 6 cards. */
  cards: CardData[];
  /**
   * - `wave`: cards enter in a diagonal wave from the top-left corner.
   * - `deal`: they start stacked in the center, like a deck, and are dealt to their place one by one.
   */
  variant?: "wave" | "deal";
  /** Style of each card. */
  cardVariant?: CardVariant;
  /** Fixed columns. Without a value, the grid adapts to the width (web). */
  columns?: number;
  scale?: Scale;
  progress: number;
};

export const cardGridTiming: Timing = { mode: "enter", enterFrames: 48, driver: "linear" };

export function CardGrid({
  cards,
  variant = "wave",
  cardVariant = "surface",
  columns,
  scale = "web",
  progress,
}: CardGridProps): ReactElement {
  const n = cards.length;
  // `deal` needs to know the grid to work out where each card comes from.
  const cols = columns ?? Math.min(3, n);
  const rows = Math.ceil(n / cols);
  const gap = spaceN(scale, "4");

  return (
    <div
      role="group"
      aria-label={cards.map((c) => c.title).join(", ")}
      style={{
        display: "grid",
        gap: space(scale, "4"),
        gridTemplateColumns:
          columns || variant === "deal"
            ? `repeat(${cols}, minmax(0, 1fr))`
            : "repeat(auto-fit, minmax(220px, 1fr))",
      }}
    >
      {cards.map((card, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);

        if (variant === "wave") {
          const local = waveProgress(progress, diagonalDistance(col, row, cols, rows), 0.45);
          return (
            <Card key={i} {...card} variant={cardVariant} scale={scale} progress={local} stretch />
          );
        }

        // deal: the deck appears and is dealt; each card travels from the center with a spring.
        const stagger = staggerFor(n, 0.12, 0.45);
        const fly = staggeredProgress(segment(progress, 0.12, 0.85), i, n, stagger);
        const travel = springProgress(fly, 0.9, "base");
        const rest = 1 - travel;
        const cx = (cols - 1) / 2 - col;
        const cy = (rows - 1) / 2 - row;
        const seed = hashString(card.title);
        const tilt = (random(seed, i) - 0.5) * 14;
        const deck = clamp01(progress * 8);
        return (
          <div
            key={i}
            style={{
              position: "relative",
              // Cards dealt later stay above the deck while they travel.
              zIndex: travel > 0 && travel < 1 ? 10 + i : n - i,
              opacity: round3(deck),
              transform: `translate(calc(${round3(cx * rest)} * (100% + ${gap}px)), calc(${round3(cy * rest)} * (100% + ${gap}px))) rotate(${round3(tilt * rest)}deg) scale(${round3(0.92 + 0.08 * travel)})`,
            }}
          >
            {/* The content is revealed when the card is about to land. */}
            <Card
              stretch
              {...card}
              variant={cardVariant}
              scale={scale}
              progress={1}
              contentProgress={round3(clamp01((fly - 0.45) / 0.55))}
            />
          </div>
        );
      })}
    </div>
  );
}
