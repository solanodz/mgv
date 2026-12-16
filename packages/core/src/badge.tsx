import type { CSSProperties, ReactElement } from "react";
import { drawStroke } from "./fx.js";
import { Icon, type IconName } from "./icons.js";
import { easeInOut, easeOut, revealStyle, round3, segment } from "./motion.js";
import { radius, space, spaceN, textStyle, type Scale, type Timing } from "./shared.js";

export type BadgeProps = {
  /** Up to 3 words. In `status`, the in-progress state (e.g. "Deploying"). */
  label: string;
  /**
   * - `soft`: subtle background, appears with a short pop.
   * - `solid`: accent fill.
   * - `status`: a ring spins during `label`, closes into a check and the text rolls to `doneLabel`.
   */
  variant?: "soft" | "solid" | "status";
  /** Final state of `status` (e.g. "In production"). */
  doneLabel?: string;
  /** Optional icon for `soft` and `solid`. */
  icon?: IconName;
  scale?: Scale;
  progress: number;
};

export const badgeTiming: Timing = { mode: "enter", enterFrames: 45, driver: "linear" };

/** Small label. In `status` it tells a micro-story: in progress → done. */
export function Badge({
  label,
  variant = "soft",
  doneLabel = "Done",
  icon,
  scale = "web",
  progress,
}: BadgeProps): ReactElement {
  const video = scale === "video";
  const iconSize = video ? 28 : 14;
  const base: CSSProperties = {
    ...textStyle(video ? "videoCaption" : "small"),
    display: "inline-flex",
    alignItems: "center",
    gap: space(scale, "1"),
    // Chip: half a step vertically, no border; the subtle background already separates it.
    padding: `${spaceN(scale, "1") / 2}px ${space(scale, "2")}`,
    borderRadius: radius(scale, "sm"),
    whiteSpace: "nowrap",
  };

  if (variant !== "status") {
    const pop = segment(progress, 0, 0.4);
    const style: CSSProperties =
      variant === "solid"
        ? { background: "var(--accent)", color: "var(--on-accent)" }
        : { background: "var(--accent-subtle)", color: "var(--text)" };
    return (
      <span
        style={{
          display: "inline-flex",
          marginInline: "auto",
          ...revealStyle(pop, { scale: 0.9, blur: 3, y: 4 }),
        }}
      >
        <span style={{ ...base, ...style }}>
          {icon ? (
            <span
              style={{
                display: "inline-flex",
                // The icon arrives a moment after the pill.
                ...revealStyle(segment(progress, 0.15, 0.5), { scale: 0.6 }),
                rotate: `${round3((1 - easeOut(segment(progress, 0.15, 0.5))) * -30)}deg`,
              }}
            >
              <Icon name={icon} size={iconSize} />
            </span>
          ) : null}
          {label}
        </span>
      </span>
    );
  }

  const enter = segment(progress, 0, 0.2);
  const spin = segment(progress, 0.1, 0.62);
  const close = segment(progress, 0.55, 0.68);
  const check = segment(progress, 0.64, 0.8);
  const swap = easeInOut(segment(progress, 0.66, 0.86));
  const arc = round3(0.25 + 0.75 * easeOut(close));
  const rotation = round3(easeInOut(spin) * 720 + easeOut(close) * 90 - 90);
  // The ring goes from muted to success: two overlapping strokes that cross-fade with opacity.
  const tone = round3(easeOut(close));
  const ring = (stroke: string, opacity: number) => (
    <circle
      cx={8}
      cy={8}
      r={6.5}
      pathLength={1}
      fill="none"
      stroke={stroke}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeDasharray={`${arc} 1`}
      style={{ transform: `rotate(${rotation}deg)`, transformOrigin: "8px 8px", opacity }}
    />
  );

  return (
    <span
      role="status"
      aria-label={doneLabel}
      style={{ display: "inline-flex", ...revealStyle(enter, { scale: 0.92, blur: 3, y: 4 }) }}
    >
      <span
        style={{
          ...base,
          background: "var(--surface-raised)",
          color: "var(--text)",
        }}
      >
        <svg
          aria-hidden="true"
          width={iconSize}
          height={iconSize}
          viewBox="0 0 16 16"
          style={{ flexShrink: 0 }}
        >
          {ring("var(--muted)", round3(1 - tone))}
          {ring("var(--success)", tone)}
          <path
            d="M5.2 8.3l1.9 1.9 3.8-4"
            pathLength={1}
            fill="none"
            stroke="var(--success)"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={drawStroke(check)}
          />
        </svg>
        {/* Both texts share the same cell: the badge takes the width of the longer one and doesn't jump. */}
        <span aria-hidden="true" style={{ display: "grid", overflow: "hidden" }}>
          <span
            style={{
              gridArea: "1 / 1",
              transform: `translateY(${round3(-swap * 110)}%)`,
              opacity: round3(1 - swap),
            }}
          >
            {label}
          </span>
          <span
            style={{
              gridArea: "1 / 1",
              transform: `translateY(${round3((1 - swap) * 110)}%)`,
              opacity: round3(swap),
            }}
          >
            {doneLabel}
          </span>
        </span>
      </span>
    </span>
  );
}
