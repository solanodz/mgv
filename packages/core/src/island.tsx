import type { ReactElement } from "react";
import { springAt } from "./fx.js";
import { Icon, type IconName } from "./icons.js";
import { round3, segment } from "./motion.js";
import {
  radius as radiusOf,
  radiusN,
  space,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type IslandState = {
  /** Up to 4 words. */
  title: string;
  /** With a detail, the island expands into a card; without one it stays a pill. */
  detail?: string;
  icon?: IconName;
  /** Shows a "live" indicator (oscillating bars) on the right. */
  live?: boolean;
};

export type IslandProps = {
  /** 1 to 4 states shown in sequence. */
  states: IslandState[];
  /** `inverse`: pill in the text color (maximum contrast). `surface`: raised surface. */
  variant?: "inverse" | "surface";
  scale?: Scale;
  progress: number;
};

/** 96 frames: grows from a dot and moves through each state. */
export const islandTiming: Timing = { mode: "enter", enterFrames: 96, driver: "linear" };

type Size = { w: number; h: number };

function sizeOf(state: IslandState | undefined, video: boolean): Size {
  const k = video ? 2.2 : 1;
  if (!state) return { w: 44 * k, h: 44 * k };
  return state.detail ? { w: 380 * k, h: 84 * k } : { w: 230 * k, h: 44 * k };
}

/** Simulated spring seconds between states. Snappy: minimal bounce (< 0.2). */
const MORPH_SECONDS = 0.5;

/**
 * Pill that changes shape between states (in the style of a dynamic island). The shell never changes
 * width/height: it is clipped with clip-path inside a fixed box of the maximum size.
 */
export function Island({
  states,
  variant = "inverse",
  scale = "web",
  progress,
}: IslandProps): ReactElement {
  const video = scale === "video";
  const n = states.length;
  const boxW = Math.max(...states.map((s) => sizeOf(s, video).w));
  const boxH = Math.max(...states.map((s) => sizeOf(s, video).h));
  const fg = variant === "inverse" ? "var(--on-accent)" : "var(--text)";
  const bg = variant === "inverse" ? "var(--accent)" : "var(--surface-raised)";

  // Windows: [0, 0.12] the dot appears; then an equal stretch per state.
  const birth = segment(progress, 0, 0.12);
  const flow = segment(progress, 0.08, 1) * n;
  const index = Math.min(n - 1, Math.floor(flow));
  const into = flow - index;
  const t = Math.min(1, into / 0.55) * MORPH_SECONDS;
  const morph = springAt(t, "snappy");
  const from = index === 0 ? sizeOf(undefined, video) : sizeOf(states[index - 1], video);
  const to = sizeOf(states[index], video);
  const w = from.w + (to.w - from.w) * morph;
  const h = from.h + (to.h - from.h) * morph;
  // Pill: full radius (half the height). Card: `lg` radius. The radius travels with the shape.
  const cornerOf = (state: IslandState | undefined, size: Size): number =>
    state?.detail ? radiusN(scale, "lg") : size.h / 2;
  const fromR = cornerOf(index === 0 ? undefined : states[index - 1], from);
  const toR = cornerOf(states[index], to);
  const radius = Math.min(h / 2, fromR + (toR - fromR) * morph);
  const ix = round3(Math.max(0, (boxW - w) / 2));
  const ib = round3(Math.max(0, boxH - h));

  return (
    <div
      role="status"
      aria-label={states.map((s) => [s.title, s.detail].filter(Boolean).join(": ")).join(". ")}
      style={{
        position: "relative",
        width: boxW,
        height: boxH,
        maxWidth: "100%",
        marginInline: "auto",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background: bg,
          clipPath: `inset(0 ${ix}px ${ib}px ${ix}px round ${round3(radius)}px)`,
          opacity: round3(Math.min(1, birth * 3)),
          transform: `scale(${round3(0.8 + 0.2 * springAt(birth * 0.5, "snappy"))})`,
          transformOrigin: "50% 0",
        }}
      />
      {states.map((s, i) => {
        // Outgoing content leaves fast; incoming content arrives once the shape has settled.
        const span = 0.92 / n;
        const enterAt = 0.08 + span * i;
        const fadeIn = segment(progress, enterAt + span * 0.15, enterAt + span * 0.4);
        const fadeOut =
          i === n - 1 ? 0 : segment(progress, enterAt + span * 0.95, enterAt + span * 1.05);
        const o = fadeIn * (1 - fadeOut);
        const blur = round3((1 - fadeIn) * 6 + fadeOut * 6);
        const size = sizeOf(s, video);
        const icon = video ? 52 : 24;
        return (
          <div
            key={i}
            aria-hidden="true"
            style={{
              position: "absolute",
              top: 0,
              left: (boxW - size.w) / 2,
              width: size.w,
              height: size.h,
              display: "flex",
              alignItems: "center",
              gap: space(scale, "2"),
              padding: `0 ${space(scale, "4")}`,
              boxSizing: "border-box",
              color: fg,
              opacity: round3(o),
              filter: blur > 0.01 ? `blur(${blur}px)` : "none",
              transform: `scale(${round3(0.96 + 0.04 * fadeIn)})`,
            }}
          >
            {s.icon ? (
              <span
                style={{
                  flexShrink: 0,
                  width: icon,
                  height: icon,
                  borderRadius: radiusOf(scale, "full"),
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: `color-mix(in srgb, ${fg} 14%, transparent)`,
                }}
              >
                <Icon name={s.icon} size={icon * 0.58} />
              </span>
            ) : null}
            <span style={{ display: "flex", flexDirection: "column", minWidth: 0, flex: 1 }}>
              <span
                style={{
                  ...textStyle(video ? "videoCaption" : "label"),
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {s.title}
              </span>
              {s.detail ? (
                <span
                  style={{
                    ...textStyle(video ? "videoCaption" : "small"),
                    opacity: 0.65,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {s.detail}
                </span>
              ) : null}
            </span>
            {s.live ? (
              <span
                style={{
                  display: "inline-flex",
                  gap: space(scale, "1"),
                  alignItems: "center",
                  height: icon,
                }}
              >
                {[0, 1, 2, 3].map((b) => {
                  // Deterministic oscillation per bar: depends only on progress.
                  const v = 0.35 + 0.65 * Math.abs(Math.sin(progress * 14 + b * 1.3));
                  return (
                    <span
                      key={b}
                      style={{
                        width: video ? 6 : 3,
                        height: "70%",
                        borderRadius: radiusOf(scale, "full"),
                        background: fg,
                        transform: `scaleY(${round3(v)})`,
                      }}
                    />
                  );
                })}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
