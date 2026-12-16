import type { ReactElement } from "react";
import { hashString, springAt } from "./fx.js";
import { revealStyle, round3, segment, staggerFor } from "./motion.js";
import { RollingText } from "./rolling.js";
import { formatCount } from "./counter.js";
import { radius, space, textStyle, type Scale, type Timing } from "./shared.js";

export type AvatarStackProps = {
  /** Names. Initials are shown for up to 6; the rest add to the "+N". */
  names: string[];
  /** Actual total of people (defaults to the number of names). */
  total?: number;
  /** Text alongside, e.g. "people already use it". */
  label?: string;
  /** `stack`: overlapping circles. `spread`: they enter together and fan out. */
  variant?: "stack" | "spread";
  locale?: string;
  scale?: Scale;
  progress: number;
};

/** 60 frames. */
export const avatarStackTiming: Timing = { mode: "enter", enterFrames: 60, driver: "linear" };

const MAX = 6;
const TONES = [22, 34, 46, 58, 70, 82];

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")
  ).toUpperCase();
}

/** Social proof: avatars that add up plus a counter. Monochrome tones hashed from the name. */
export function AvatarStack({
  names,
  total,
  label,
  variant = "stack",
  locale = "en-US",
  scale = "web",
  progress,
}: AvatarStackProps): ReactElement {
  const video = scale === "video";
  const shown = names.slice(0, MAX);
  const count = total ?? names.length;
  const rest = Math.max(0, count - shown.length);
  const size = video ? 112 : 44;
  const overlap = size * 0.3;
  const stagger = staggerFor(shown.length + 1, 0.07, 0.35);
  const spread = variant === "spread";
  const fan = spread ? springAt(segment(progress, 0.45, 0.95) * 0.6, "base") : 1;

  const circle = (i: number, content: ReactElement | string, tone: number | null) => {
    const local = segment(
      progress,
      0.05 + (spread ? 0 : i * stagger),
      0.4 + (spread ? 0 : i * stagger),
    );
    const k = springAt(local * 0.5, "snappy");
    // spread: all start at the center and open out to their place.
    const offset = spread
      ? (1 - fan) * ((shown.length + (rest > 0 ? 1 : 0) - 1) / 2 - i) * (size - overlap)
      : 0;
    return (
      <span
        key={i}
        style={{
          width: size,
          height: size,
          marginLeft: i === 0 ? 0 : -overlap,
          borderRadius: radius(scale, "full"),
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          border: `${video ? 5 : 2}px solid var(--bg)`,
          boxSizing: "border-box",
          background:
            tone === null
              ? "var(--surface-raised)"
              : `color-mix(in srgb, var(--text) ${tone}%, var(--surface))`,
          color: tone !== null && tone > 50 ? "var(--bg)" : "var(--text)",
          ...textStyle(video ? "videoCaption" : "small"),
          zIndex: 10 - i,
          opacity: round3(Math.min(1, local * 2.5)),
          transform: `translateX(${round3(offset)}px) translateY(${round3((1 - k) * size * 0.4)}px) scale(${round3(0.6 + 0.4 * k)})`,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {content}
      </span>
    );
  };

  return (
    <div
      role="group"
      aria-label={`${formatCount(count, 0, locale)} ${label ?? "people"}`}
      style={{
        display: "flex",
        alignItems: "center",
        gap: space(scale, "4"),
        flexWrap: "wrap",
        justifyContent: "center",
      }}
    >
      <span style={{ display: "flex" }}>
        {shown.map((n, i) => circle(i, initials(n), TONES[hashString(n) % TONES.length] ?? 40))}
        {rest > 0 ? circle(shown.length, rest > 99 ? "99+" : `+${rest}`, null) : null}
      </span>
      {label ? (
        <span
          style={{
            display: "inline-flex",
            alignItems: "baseline",
            gap: "0.35em",
            ...textStyle(video ? "videoBody" : "bodyLg"),
            color: "var(--muted)",
            ...revealStyle(segment(progress, 0.35, 0.7), { y: 6, blur: 2 }),
          }}
        >
          <RollingText
            text={formatCount(count, 0, locale)}
            progress={segment(progress, 0.35, 0.85)}
            maxBlur={video ? 3 : 1.5}
            // Emphasis inside text: 600, never 700.
            style={{ color: "var(--text)", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
          />
          {label}
        </span>
      ) : null}
    </div>
  );
}
