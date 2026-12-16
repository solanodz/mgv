import type { ReactElement } from "react";
import { hashString, random, springAt } from "./fx.js";
import { Icon, type IconName } from "./icons.js";
import { easeOut, round3, segment } from "./motion.js";
import { border, insetPad, radius, space, textStyle, type Scale, type Timing } from "./shared.js";

export type BurstProps = {
  /** Center text, e.g. "Done!" or "10,000 users". */
  label: string;
  icon?: IconName;
  /** Particle seed: the same text always yields the same burst. */
  seed?: string;
  /**
   * - `confetti`: paper bits that shoot upward and fall with gravity, spinning.
   * - `sparks`: straight sparks that shoot out in a ring and fade.
   */
  variant?: "confetti" | "sparks";
  /** 8 to 32 particles. */
  count?: number;
  /** `color`: colored paper bits (default). `mono`: in the text tone. */
  palette?: "color" | "mono";
  scale?: Scale;
  progress: number;
};

/** 60 frames. */
export const burstTiming: Timing = { mode: "enter", enterFrames: 60, driver: "linear" };

/** Confetti colors: the same family as the ChromaticText band. */
export const BURST_COLORS = ["#f5b14c", "#f07a8c", "#c58cf2", "#6fb7f5", "#5fd4c9"];
const MONO = [100, 72, 48];

export type Particle = {
  x: number;
  y: number;
  rotate: number;
  /** Vertical scale: the paper bit flips over on itself (flutter). */
  flip: number;
  opacity: number;
  w: number;
  h: number;
  /** 0 rectangle, 1 square, 2 circle. */
  shape: number;
  /** Color index (or tone index in `mono`). */
  tone: number;
};

/**
 * Position of a particle at time `t` (0–1) of the burst. Pure physics: initial impulse
 * with drag, gravity with terminal velocity (falls like paper, not like a stone) and a lateral
 * sway. No state, no unseeded randomness.
 */
export function particleAt(
  seed: number,
  i: number,
  count: number,
  t: number,
  confetti: boolean,
): Particle {
  const r = (k: number) => random(seed, i * 9 + k);
  const drag = confetti ? 4.2 : 3.2;
  // Closed-form integral of v·e^(−drag·t): moves fast and slows down.
  const travel = (1 - Math.exp(-drag * t)) / drag;
  const fade = confetti ? 1 - segment(t, 0.72, 1) : 1 - segment(t, 0.25, 0.85);
  if (!confetti) {
    const angle = (i / count) * Math.PI * 2 + (r(0) - 0.5) * 0.4;
    const speed = 440 * (0.55 + r(1) * 0.6);
    return {
      x: Math.cos(angle) * speed * travel,
      y: Math.sin(angle) * speed * travel,
      rotate: (angle * 180) / Math.PI,
      flip: 1,
      opacity: Math.max(0, fade),
      w: 14 + r(4) * 10,
      h: 2.5,
      shape: 0,
      tone: i % BURST_COLORS.length,
    };
  }
  // Upward fan, wider at the sides.
  // Even ones to one side and odd ones to the other: the burst stays balanced with any seed.
  const side = i % 2 === 0 ? 1 : -1;
  const angle = -Math.PI / 2 + side * (0.05 + r(0) * 0.6) * Math.PI;
  const speed = 560 + r(1) * 420;
  // Fall: gravity with drag → terminal velocity (linear in t once it has slowed).
  const fall = 420 * (t - travel);
  const sway = 16 * Math.sin(Math.PI * 2 * (1.2 + r(2)) * t + r(3) * 6.28) * segment(t, 0.15, 0.6);
  const flipC = Math.cos(Math.PI * 2 * (1.5 + r(5) * 2.5) * t + r(6) * 6.28);
  const shape = r(7) < 0.6 ? 0 : r(7) < 0.85 ? 1 : 2;
  const size = 7 + r(8) * 4;
  return {
    x: Math.cos(angle) * speed * travel + sway,
    y: Math.sin(angle) * speed * travel + fall,
    rotate: (r(4) - 0.5) * 720 * t + r(3) * 180,
    // Never fully edge-on: it reads as spinning paper, not as something disappearing.
    flip: Math.sign(flipC || 1) * Math.max(0.18, Math.abs(flipC)),
    opacity: Math.max(0, fade),
    w: shape === 0 ? size * 0.6 : size,
    h: shape === 0 ? size * 1.5 : size,
    shape,
    tone: i % BURST_COLORS.length,
  };
}

/** Celebration: the center appears with a spring and particles burst around it. */
export function Burst({
  label,
  icon = "sparkle",
  seed,
  variant = "confetti",
  count = 28,
  palette = "color",
  scale = "web",
  progress,
}: BurstProps): ReactElement {
  const video = scale === "video";
  const confetti = variant === "confetti";
  const n = Math.max(8, Math.min(32, Math.round(count)));
  const s = hashString(seed ?? label);
  const enter = segment(progress, 0, 0.3);
  const pop = springAt(enter * 0.5, "snappy");
  const t = segment(progress, 0.12, 1);
  const unit = video ? 2.4 : 1;

  return (
    <div
      role="img"
      aria-label={label}
      style={{
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: space(scale, "24"),
      }}
    >
      <span
        aria-hidden="true"
        style={{ position: "absolute", left: "50%", top: "50%", width: 0, height: 0 }}
      >
        {Array.from({ length: n }, (_, i) => {
          const p = particleAt(s, i, n, t, confetti);
          return (
            <span
              key={i}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: p.w * unit,
                height: p.h * unit,
                marginLeft: (-p.w * unit) / 2,
                marginTop: (-p.h * unit) / 2,
                // Paper bits are rectangular, square or round; sparks are pills.
                borderRadius: !confetti || p.shape === 2 ? radius(scale, "full") : unit,
                background:
                  palette === "color"
                    ? BURST_COLORS[p.tone]
                    : `color-mix(in srgb, var(--text) ${MONO[p.tone % 3] ?? 100}%, transparent)`,
                transform: `translate(${round3(p.x * unit)}px, ${round3(p.y * unit)}px) rotate(${round3(p.rotate)}deg)${
                  confetti
                    ? ` scaleY(${round3(p.flip)})`
                    : ` scaleX(${round3(1 - segment(t, 0.2, 1) * 0.7)})`
                }`,
                opacity: round3(t > 0 ? p.opacity : 0),
              }}
            />
          );
        })}
      </span>
      {/* Shock ring: once, fast. */}
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: video ? 360 : 150,
          height: video ? 360 : 150,
          marginLeft: video ? -180 : -75,
          marginTop: video ? -180 : -75,
          borderRadius: radius(scale, "full"),
          border: border(scale, "var(--text)"),
          transform: `scale(${round3(0.5 + easeOut(segment(t, 0, 0.4)) * 0.9)})`,
          opacity: round3(t > 0 ? (1 - segment(t, 0, 0.4)) * 0.5 : 0),
        }}
      />
      <span
        style={{
          position: "relative",
          display: "inline-flex",
          alignItems: "center",
          gap: space(scale, "2"),
          padding: insetPad(scale, "3", "6"),
          borderRadius: radius(scale, "full"),
          background: "var(--text)",
          color: "var(--bg)",
          ...textStyle(video ? "videoTitle" : "h2"),
          whiteSpace: "nowrap",
          transform: `scale(${round3(0.8 + 0.2 * pop)})`,
          ...(enter < 1
            ? {
                opacity: round3(Math.min(1, enter * 3)),
                filter: `blur(${round3((1 - enter) * 4)}px)`,
              }
            : {}),
        }}
      >
        <Icon name={icon} size={video ? 56 : 24} draw={easeOut(segment(progress, 0.1, 0.45))} />
        {label}
      </span>
    </div>
  );
}
