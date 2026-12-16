import type { CSSProperties, ReactElement } from "react";
import { clamp01 } from "./easing.js";
import { random } from "./fx.js";
import { Icon, type IconName } from "./icons.js";
import { revealStyle, round3, segment, staggerFor } from "./motion.js";
import {
  border,
  contentWidth,
  radius,
  space,
  textStyle,
  type Orientation,
  type Scale,
  type Timing,
} from "./shared.js";

export type FilterStage = {
  /** Short name: "Cache", "Firewall", "Bot check". */
  label: string;
  icon?: IconName;
};

export type RequestFilterProps = {
  /** 2 to 6 stages the traffic passes through, in order. */
  stages: FilterStage[];
  /** Where the requests come from. */
  source?: string;
  /** Where the clean requests arrive. */
  destination?: string;
  /** Share of requests stopped along the way, 0 to 0.8. */
  blockedRatio?: number;
  /** Changes which requests are stopped, and where. */
  seed?: number;
  scale?: Scale;
  orientation?: Orientation;
  progress: number;
};

/** 150 frames. */
export const requestFilterTiming: Timing = { mode: "enter", enterFrames: 150, driver: "linear" };

/** Requests that travel in one enter. */
const REQUESTS = 24;
/** Share of progress a request takes to cross the whole track. */
const TRAVEL = 0.32;
/** Share of progress a stopped request takes to fade. */
const FADE = 0.12;

type Request = {
  start: number;
  /** Stage that stops it, or -1 if it arrives. */
  stage: number;
  cross: number;
};

/** Which requests are stopped and where: exactly round(REQUESTS × ratio) of them, by seed. */
export function planRequests(stageCount: number, blockedRatio: number, seed: number): Request[] {
  const blocked = Math.round(REQUESTS * Math.max(0, Math.min(0.8, blockedRatio)));
  const order = Array.from({ length: REQUESTS }, (_, j) => j).sort(
    (a, b) => random(seed, a) - random(seed, b),
  );
  const stopped = new Set(order.slice(0, blocked));
  return Array.from({ length: REQUESTS }, (_, j) => ({
    start: 0.1 + (j / REQUESTS) * 0.5,
    stage: stopped.has(j) ? Math.floor(random(seed, j + 97) * stageCount) : -1,
    cross: random(seed, j + 211) - 0.5,
  }));
}

/** Traffic pipeline: requests cross a row of stages; some are stopped, the rest arrive. */
export function RequestFilter({
  stages,
  source = "Visitor traffic",
  destination = "Your site",
  blockedRatio = 0.3,
  seed = 1,
  scale = "web",
  orientation = "landscape",
  progress,
}: RequestFilterProps): ReactElement {
  const video = scale === "video";
  // 9:16 and 1:1 don't have the width for a row of stages: the pipeline runs top to bottom.
  const vertical = video && orientation !== "landscape";
  const square = video && orientation === "square";
  const n = stages.length;
  const box = square ? 96 : video ? 120 : 44;
  const dstBox = Math.round(box * 1.25);
  const dotR = video ? 9 : 4;
  const gap = video ? 20 : 8;
  const iconSize = square ? 44 : video ? 52 : 18;
  // The track's position across its axis, in px.
  const track = vertical ? 100 : video ? 130 : 52;
  const height = square ? 880 : vertical ? 1240 : video ? 360 : 156;

  // In a column the ends sit just inside the box, so neither node spills over it.
  const [src, dst] = vertical ? [box / 2 / height, 1 - dstBox / 2 / height] : [0.05, 0.93];
  const [first, last] = vertical
    ? [src + (dst - src) * 0.18, src + (dst - src) * 0.82]
    : [0.25, 0.73];
  const stageAt = (i: number) => (n > 1 ? first + (i / (n - 1)) * (last - first) : 0.5);

  /** Position on the track: `f` along it (0..1), `shift` px against the flow, `cross` px across. */
  const at = (f: number, shift = 0, cross = 0): CSSProperties => {
    const main = `calc(${String(round3(f * 100))}% - ${String(round3(shift))}px)`;
    const side = `${String(round3(track + cross))}px`;
    return vertical ? { top: main, left: side } : { left: main, top: side };
  };
  const center = "translate(-50%, -50%)";

  const requests = planRequests(n, blockedRatio, seed);
  const blockedTotal = requests.filter((r) => r.stage >= 0).length;
  // Where each request stops and when.
  const timeline = requests.map((r) => {
    const stopF = r.stage >= 0 ? stageAt(r.stage) : dst;
    const ratio = (stopF - src) / (dst - src);
    return { ...r, stopF, ratio, end: r.start + ratio * TRAVEL };
  });
  const delivered = timeline.filter((r) => r.stage < 0 && progress >= r.end).length;
  const firstArrival = Math.min(...timeline.filter((r) => r.stage < 0).map((r) => r.end));
  const lit = clamp01((progress - firstArrival) / 0.04);

  const enter = staggerFor(n + 2, 0.04, 0.12);
  const nodeStyle = (i: number, size: number): CSSProperties => ({
    position: "absolute",
    width: size,
    height: size,
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius(scale, "lg"),
    background: "var(--surface-raised)",
    border: border(scale, "var(--border-strong)"),
    color: "var(--text)",
    zIndex: 2,
    transform: center,
    opacity: round3(revealStyle(segment(progress, i * enter, i * enter + 0.12)).opacity as number),
  });
  /** Ends of the row align with their box's outer edge, so a long label stays inside. */
  const labelStyle = (
    i: number,
    size: number,
    align: "start" | "center" | "end" = "center",
  ): CSSProperties => ({
    position: "absolute",
    ...(vertical
      ? { left: track + dstBox / 2 + gap * 1.5, transform: "translateY(-50%)", textAlign: "left" }
      : {
          top: track + dstBox / 2 + gap,
          transform:
            align === "start"
              ? `translateX(${String(-size / 2)}px)`
              : align === "end"
                ? `translateX(calc(-100% + ${String(size / 2)}px))`
                : "translateX(-50%)",
          textAlign: align === "start" ? "left" : align === "end" ? "right" : "center",
        }),
    ...textStyle(video ? "videoCaption" : "small"),
    color: "var(--muted)",
    whiteSpace: "nowrap",
    ...revealStyle(segment(progress, i * enter + 0.04, i * enter + 0.16)),
  });
  const labelAt = (f: number): CSSProperties => {
    const p = at(f);
    return vertical ? { top: p.top } : { left: p.left };
  };

  const label = `${source} passes through ${stages.map((s) => s.label).join(", ")} to ${destination}: ${String(blockedTotal)} of ${String(REQUESTS)} requests stopped.`;

  return (
    <div
      role="img"
      aria-label={label}
      style={{
        position: "relative",
        width: "100%",
        // The column is narrow: box plus label, centered in the frame.
        maxWidth: vertical ? 600 : contentWidth(scale, "wide"),
        height,
        marginInline: "auto",
      }}
    >
      <div aria-hidden="true">
        {/* Track */}
        <span
          style={{
            position: "absolute",
            background: "var(--border-strong)",
            ...(vertical
              ? {
                  // A column only happens in video: 2px line.
                  left: track - 1,
                  top: `${String(src * 100)}%`,
                  height: `${String(round3((dst - src) * 100))}%`,
                  width: 2,
                  transformOrigin: "50% 0",
                  transform: `scaleY(${String(round3(segment(progress, 0, 0.14)))})`,
                }
              : {
                  top: track - (video ? 1 : 0.5),
                  left: `${String(src * 100)}%`,
                  width: `${String(round3((dst - src) * 100))}%`,
                  height: video ? 2 : 1,
                  transformOrigin: "0 50%",
                  transform: `scaleX(${String(round3(segment(progress, 0, 0.14)))})`,
                }),
          }}
        />

        {/* Requests: under the boxes, so they pass through each stage. */}
        {timeline.map((r, j) => {
          const local = segment(progress, r.start, r.start + TRAVEL);
          if (local <= 0) return null;
          const moved = Math.min(local, r.ratio);
          const f = src + (dst - src) * moved;
          const stopped = r.stage >= 0 && local >= r.ratio;
          const arrived = r.stage < 0 && local >= 1;
          if (arrived) return null;
          const fade = stopped ? segment(progress, r.end, r.end + FADE) : 0;
          if (fade >= 1) return null;
          // A stopped request rests at the stage's edge, not under it.
          const edge = r.stage >= 0 ? (box / 2 + dotR * 2) * (moved / r.ratio) : 0;
          const clean = f > stageAt(n - 1);
          const color = stopped ? "var(--danger)" : clean ? "var(--accent)" : "var(--muted)";
          const cross = r.cross * (video ? 28 : 12) * (1 - (stopped ? 1 : 0));
          const s = 1 - fade * 0.5;
          return (
            <span key={j}>
              <span
                style={{
                  position: "absolute",
                  ...at(f, edge, cross),
                  width: dotR * 2,
                  height: dotR * 2,
                  borderRadius: "50%",
                  background: color,
                  zIndex: 1,
                  opacity: round3(1 - fade),
                  transform: `${center} scale(${String(round3(s))})`,
                }}
              />
              {stopped ? (
                <span
                  style={{
                    position: "absolute",
                    ...at(f, edge, -(dotR * 2 + (video ? 22 : 10))),
                    color: "var(--danger)",
                    display: "flex",
                    zIndex: 3,
                    opacity: round3(Math.min(1, fade * 4) * (1 - segment(fade, 0.6, 1))),
                    transform: center,
                  }}
                >
                  <svg
                    width={video ? 28 : 12}
                    height={video ? 28 : 12}
                    viewBox="0 0 12 12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                  >
                    <path d="M3 3l6 6M9 3l-6 6" />
                  </svg>
                </span>
              ) : null}
            </span>
          );
        })}

        {/* Source */}
        <span style={{ ...nodeStyle(0, box), ...at(src) }}>
          <Icon name="globe" size={iconSize} />
        </span>
        <span style={{ ...labelStyle(0, box, "start"), ...labelAt(src) }}>{source}</span>

        {/* Stages */}
        {stages.map((stage, i) => {
          const f = stageAt(i);
          const count = timeline.filter((r) => r.stage === i && progress >= r.end).length;
          return (
            <span key={i}>
              <span style={{ ...nodeStyle(i + 1, box), ...at(f) }}>
                <Icon name={stage.icon ?? "shield"} size={iconSize} />
                {count > 0 ? (
                  <span
                    style={{
                      position: "absolute",
                      top: video ? -18 : -8,
                      right: video ? -18 : -8,
                      minWidth: video ? 44 : 18,
                      height: video ? 44 : 18,
                      padding: `0 ${space(scale, "1")}`,
                      boxSizing: "border-box",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: radius(scale, "full"),
                      background: "var(--surface-raised)",
                      border: border(scale, "var(--danger)"),
                      color: "var(--danger)",
                      fontFamily: "var(--font-mono)",
                      fontSize: video ? 24 : 10,
                      fontWeight: 500,
                      lineHeight: 1,
                    }}
                  >
                    {count}
                  </span>
                ) : null}
              </span>
              <span style={{ ...labelStyle(i + 1, box), ...labelAt(f) }}>{stage.label}</span>
            </span>
          );
        })}

        {/* Destination */}
        <span
          style={{
            ...nodeStyle(n + 1, dstBox),
            ...at(dst),
            border: border(scale, lit > 0 ? "var(--accent)" : "var(--border-strong)"),
            background: lit > 0 ? "var(--accent-subtle)" : "var(--surface-raised)",
          }}
        >
          <Icon name="layers" size={Math.round(iconSize * 1.2)} />
        </span>
        <span
          style={{
            ...labelStyle(n + 1, dstBox, "end"),
            ...labelAt(dst),
            color: "var(--text)",
            display: "flex",
            flexDirection: "column",
            alignItems: vertical ? "flex-start" : "flex-end",
            gap: space(scale, "1"),
          }}
        >
          <span>{destination}</span>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: space(scale, "1"),
              fontFamily: "var(--font-mono)",
              color: lit > 0 ? "var(--accent)" : "var(--subtle)",
              opacity: round3(0.4 + 0.6 * lit),
            }}
          >
            <Icon name="check" size={video ? 32 : 13} />
            {delivered}
          </span>
        </span>
      </div>
    </div>
  );
}
