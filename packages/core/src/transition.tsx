import { useId, type CSSProperties, type ReactElement } from "react";
import { cubicBezier } from "./easing.js";
import { tokens } from "@repo/tokens";
import { clipCircle, clipInset } from "./fx.js";
import { round3, segment } from "./motion.js";
import type { Scale, Timing } from "./shared.js";

const easeDrawer = cubicBezier(tokens.easing.drawer);

export type TransitionProps = {
  /**
   * Covers the screen in the first half and uncovers it in the second, to change scenes
   * underneath without a cut.
   * - `wipe`: a panel sweeps from left to right.
   * - `iris`: a circle grows from the center and then a hole opens from the center.
   * - `slats`: vertical slats that drop in staggered and retreat downward.
   * - `fade`: fade to the panel color and back.
   */
  variant?: "wipe" | "iris" | "slats" | "fade";
  /** Panel color: `surface` (subtle) or `accent` (bold). */
  tone?: "surface" | "accent";
  scale?: Scale;
  progress: number;
};

/** 24 frames: 12 to cover and 12 to uncover (duration-slow each half). */
export const transitionTiming: Timing = { mode: "enter", enterFrames: 24, driver: "linear" };

const SLATS = 6;

/**
 * SVG radius that reaches the farthest corner (+1%): `r` percentages are measured against the normalized
 * diagonal, √((w² + h²) / 2), and the corner is at that distance / √2.
 */
const IRIS_R = `${round3(101 / Math.SQRT2)}%`;

/** Transition between scenes (video only). Fills its whole container. */
export function Transition({
  variant = "wipe",
  tone = "surface",
  progress,
}: TransitionProps): ReactElement {
  // useId is deterministic across renders and the server: it doesn't break the purity contract.
  const maskId = `transition-iris-${useId().replace(/:/g, "")}`;
  const color = tone === "accent" ? "var(--accent)" : "var(--surface-raised)";
  const cover = segment(progress, 0, 0.5);
  const uncover = segment(progress, 0.5, 1);
  const panel: CSSProperties = { position: "absolute", inset: 0, background: color };

  if (variant === "fade") {
    const o = progress <= 0.5 ? cover : 1 - uncover;
    return <div aria-hidden="true" style={{ ...panel, opacity: round3(o) }} />;
  }

  if (variant === "wipe") {
    // Enters from the left and exits to the right: the motion follows a single direction.
    const shape =
      progress <= 0.5
        ? clipInset(cover, "left", easeDrawer)
        : `inset(0 0 0 ${round3(easeDrawer(uncover) * 100)}%)`;
    return <div aria-hidden="true" style={{ ...panel, clipPath: shape }} />;
  }

  if (variant === "iris") {
    if (progress <= 0.5) {
      return (
        <div
          aria-hidden="true"
          style={{ ...panel, clipPath: clipCircle(cover, 50, 50, easeDrawer) }}
        />
      );
    }
    // The hole is a fixed circle in an SVG mask that grows with scale (the radius isn't animated).
    const hole = round3(easeDrawer(uncover));
    return (
      <svg
        aria-hidden="true"
        width="100%"
        height="100%"
        style={{ position: "absolute", inset: 0, display: "block" }}
      >
        <defs>
          <mask id={maskId}>
            <rect width="100%" height="100%" fill="#fff" />
            <circle
              cx="50%"
              cy="50%"
              r={IRIS_R}
              fill="#000"
              style={{
                transform: `scale(${hole})`,
                transformOrigin: "50% 50%",
                transformBox: "view-box",
              }}
            />
          </mask>
        </defs>
        <rect width="100%" height="100%" style={{ fill: color }} mask={`url(#${maskId})`} />
      </svg>
    );
  }

  // slats
  return (
    <div aria-hidden="true" style={{ position: "absolute", inset: 0, display: "flex" }}>
      {Array.from({ length: SLATS }, (_, i) => {
        const delay = (i / (SLATS - 1)) * 0.35;
        const inP = Math.min(1, Math.max(0, (cover - delay) / 0.65));
        const outP = Math.min(1, Math.max(0, (uncover - delay) / 0.65));
        const shape =
          progress <= 0.5
            ? clipInset(inP, "top", easeDrawer)
            : `inset(${round3(easeDrawer(outP) * 100)}% 0 0 0)`;
        return (
          <span
            key={i}
            style={{
              flex: 1,
              background: color,
              clipPath: shape,
              // 1px overlap: no hairlines between slats when rasterizing.
              marginRight: i < SLATS - 1 ? -1 : 0,
            }}
          />
        );
      })}
    </div>
  );
}
