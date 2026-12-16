import type { CSSProperties, ReactElement } from "react";
import { springAt } from "./fx.js";
import { Icon, type IconName } from "./icons.js";
import { easeInOut, easeOut, revealStyle, round3, segment } from "./motion.js";
import {
  border,
  contentWidth,
  floating,
  hairline,
  insetPad,
  radius,
  space,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type CursorTarget = {
  label: string;
  icon?: IconName;
};

export type CursorPathProps = {
  /** 2 to 4 buttons. The cursor visits them in order and clicks each one. */
  targets: CursorTarget[];
  /** Name shown with the cursor (live collaboration). */
  name?: string;
  /** `row`: buttons in a row. `grid`: cards in a 2×2 grid. */
  variant?: "row" | "grid";
  scale?: Scale;
  progress: number;
};

/** 120 frames. */
export const cursorPathTiming: Timing = { mode: "enter", enterFrames: 120, driver: "linear" };

type Pt = { x: number; y: number };

/** Position of each target's center, in % of the container. */
function targetPoint(i: number, n: number, grid: boolean): Pt {
  if (grid) return { x: i % 2 === 0 ? 27 : 73, y: i < 2 ? 30 : 74 };
  return { x: ((i + 0.5) / n) * 100, y: 55 };
}

/** Virtual cursor that moves across the interface and clicks: for product demos. */
export function CursorPath({
  targets,
  name,
  variant = "row",
  scale = "web",
  progress,
}: CursorPathProps): ReactElement {
  const video = scale === "video";
  const grid = variant === "grid";
  const n = targets.length;
  const start: Pt = { x: grid ? 92 : 88, y: grid ? 96 : 96 };
  const legs = segment(progress, 0.12, 0.95) * n;
  const leg = Math.min(n - 1, Math.floor(legs));
  const inLeg = legs - leg;
  const from = leg === 0 ? start : targetPoint(leg - 1, n, grid);
  const to = targetPoint(leg, n, grid);
  // 60% of the leg is travel (ease-in-out, along an arc); the rest is the click.
  const move = easeInOut(Math.min(1, inLeg / 0.6));
  const arc = Math.sin(move * Math.PI) * (grid ? -6 : -14);
  const pos = { x: from.x + (to.x - from.x) * move, y: from.y + (to.y - from.y) * move + arc };
  const click = segment(inLeg, 0.62, 0.82);
  const pressed = Math.sin(click * Math.PI);
  const size = video ? 56 : 22;
  // Container height in units of its width (fixed aspect-ratio): lets us place the cursor
  // with translate in `cqw` without animating left/top.
  const ratio = grid ? 3 / 4 : 7 / 16;
  const at = (p: Pt) => `translate(${round3(p.x)}cqw, ${round3(p.y * ratio)}cqw)`;
  const itemStyle: CSSProperties = {
    display: "flex",
    flexDirection: grid ? "column" : "row",
    alignItems: "center",
    gap: space(scale, "2"),
    // Grid: compact cards (padding "4", lg radius). Row: 36px pill buttons.
    padding: grid ? space(scale, "4") : insetPad(scale, "2", "4"),
    boxSizing: "border-box",
    borderRadius: grid ? radius(scale, "lg") : radius(scale, "full"),
    ...textStyle(video ? "videoBody" : "label"),
    whiteSpace: "nowrap",
  };
  const labels = targets.map((t) => t.label).join(", ");

  return (
    <div
      role="group"
      aria-label={name ? `${name} clicks: ${labels}` : `Click: ${labels}`}
      style={{
        position: "relative",
        width: "100%",
        maxWidth: contentWidth(scale, "base"),
        marginInline: "auto",
        aspectRatio: grid ? "4 / 3" : "16 / 7",
        containerType: "inline-size",
        borderRadius: radius(scale, "lg"),
        border: border(scale),
        background: "var(--surface)",
        ...revealStyle(segment(progress, 0, 0.12), { y: video ? 16 : 8, blur: 3 }),
      }}
    >
      {targets.map((t, i) => {
        const p = targetPoint(i, n, grid);
        // Chosen state: lights up on click and stays.
        const chosen = i < leg || (i === leg && click > 0.5) ? 1 : 0;
        const k = i === leg ? springAt(Math.max(0, inLeg - 0.72) * 1.6, "snappy") : chosen;
        const down = i === leg ? pressed : 0;
        const content = (
          <>
            {t.icon ? (
              // Accompanying icon in tertiary tone.
              <span style={{ display: "inline-flex", color: "var(--subtle)" }}>
                <Icon name={t.icon} size={video ? 40 : 16} />
              </span>
            ) : null}
            {t.label}
          </>
        );
        return (
          <div
            key={t.label}
            style={{
              ...itemStyle,
              position: "absolute",
              left: `${p.x}%`,
              top: `${p.y}%`,
              transform: `translate(-50%, -50%) scale(${round3(1 - down * 0.04)})`,
              minWidth: grid ? "38%" : undefined,
              border: border(scale),
              background: "var(--surface)",
              color: "var(--text)",
            }}
          >
            {content}
            {/* Chosen state: a layer raised one step (--surface-raised with a --border-strong ring),
                cross-faded with opacity. Not inverted. */}
            <span
              aria-hidden="true"
              style={{
                ...itemStyle,
                position: "absolute",
                inset: -hairline(scale),
                justifyContent: "center",
                border: border(scale, "var(--border-strong)"),
                background: "var(--surface-raised)",
                color: "var(--text)",
                opacity: round3(Math.min(1, Math.max(0, k))),
              }}
            >
              {content}
            </span>
          </div>
        );
      })}
      {/* Click ripple. */}
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: size * 2.4,
          height: size * 2.4,
          boxSizing: "border-box",
          borderRadius: radius(scale, "full"),
          border: border(scale, "var(--text)"),
          transform: `${at(to)} translate(-50%, -50%) scale(${round3(0.4 + easeOut(click) * 0.8)})`,
          opacity: round3(click > 0 && click < 1 ? (1 - click) * 0.6 : 0),
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          display: "flex",
          alignItems: "flex-start",
          gap: space(scale, "1"),
          transform: `${at(pos)} scale(${round3(1 - pressed * 0.15)})`,
          transformOrigin: "0 0",
          opacity: round3(easeOut(segment(progress, 0.06, 0.16))),
          filter: "drop-shadow(0 1px 2px rgb(0 0 0 / 0.35))",
        }}
      >
        <svg width={size} height={size} viewBox="0 0 24 24">
          <path
            d="M4 3l15 7.5-6.5 1.8L9.7 19z"
            fill="var(--text)"
            stroke="var(--bg)"
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
        </svg>
        {name ? (
          <span
            style={{
              marginTop: size * 0.7,
              padding: insetPad(scale, "1", "2"),
              borderRadius: radius(scale, "full"),
              // The tag floats over the interface: elevation instead of an inverted fill.
              background: "var(--surface-raised)",
              boxShadow: floating(scale),
              color: "var(--text)",
              ...textStyle(video ? "videoCaption" : "small"),
              whiteSpace: "nowrap",
            }}
          >
            {name}
          </span>
        ) : null}
      </div>
    </div>
  );
}
