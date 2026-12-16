import type { ReactElement } from "react";
import { clipInset, drawStroke } from "./fx.js";
import { easeOut, revealStyle, round3, segment } from "./motion.js";
import { RollingText } from "./rolling.js";
import {
  border,
  contentWidth,
  hairline,
  radius,
  space,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type TaskListProps = {
  /** Plan title. E.g. "Plan". */
  title?: string;
  /** 2 to 6 short tasks. They complete in order. */
  tasks: string[];
  /**
   * - `card`: inside a card, with a counter and a progress bar.
   * - `plain`: no card or bar, just the list.
   */
  variant?: "card" | "plain";
  scale?: Scale;
  progress: number;
};

/** Layers of the active task's shimmer: widths (in %) and opacities that, stacked, give a soft peak. */
const SHINE = [
  { half: 18, opacity: 1 / 3 },
  { half: 12, opacity: 1 / 2 },
  { half: 6, opacity: 1 },
] as const;

/** 96 frames: each task goes pending → in progress → done. */
export const taskListTiming: Timing = { mode: "enter", enterFrames: 96, driver: "linear" };

/** An agent's plan being completed: the active task shimmers and spins, done ones are struck through. */
export function TaskList({
  title = "Plan",
  tasks,
  variant = "card",
  scale = "web",
  progress,
}: TaskListProps): ReactElement {
  const video = scale === "video";
  const n = tasks.length;
  const enter = segment(progress, 0, 0.12);
  const work = segment(progress, 0.1, 0.95);
  // Half an extra unit at the end: the last task also gets checked and struck through.
  const units = work * (n + 0.5);
  const done = Math.min(n, Math.floor(units + 1e-6));
  const mark = video ? 40 : 18;
  const card = variant === "card";

  return (
    <section
      aria-label={`${title}: ${n} of ${n} tasks complete`}
      style={{
        width: "100%",
        maxWidth: contentWidth(scale, "narrow"),
        marginInline: "auto",
        display: "flex",
        flexDirection: "column",
        gap: space(scale, "4"),
        ...(card
          ? {
              // Compact card: padding "4".
              padding: space(scale, "4"),
              borderRadius: radius(scale, "lg"),
              border: border(scale),
              background: "var(--surface)",
            }
          : {}),
        ...revealStyle(enter, { y: video ? 20 : 8, scale: 0.98, blur: 3 }),
      }}
    >
      <header
        aria-hidden="true"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: space(scale, "4"),
        }}
      >
        <span
          style={{
            ...textStyle(video ? "videoBody" : "label"),
            color: "var(--text)",
          }}
        >
          {title}
        </span>
        <span
          style={{
            ...textStyle(video ? "videoCaption" : "small"),
            fontFamily: "var(--font-mono)",
            // Counter: metadata, tertiary tone.
            color: "var(--subtle)",
            display: "inline-flex",
            alignItems: "flex-start",
            lineHeight: 1,
          }}
        >
          {/* The counter rolls once per completed task. */}
          <RollingText
            key={done}
            text={String(done)}
            progress={done === 0 ? 1 : easeOut(segment(units - (done - 1), 1, 1.3))}
            maxBlur={1}
          />
          <span style={{ display: "inline-block", height: "1em" }}>/{n}</span>
        </span>
      </header>
      {card ? (
        <div
          aria-hidden="true"
          style={{
            height: video ? 6 : 3,
            borderRadius: radius(scale, "full"),
            background: "color-mix(in srgb, var(--text) 10%, transparent)",
            overflow: "hidden",
          }}
        >
          {/* scaleX, not width: the bar stretches from the left. */}
          <div
            style={{
              height: "100%",
              background: "var(--text)",
              transformOrigin: "0 50%",
              transform: `scaleX(${round3(Math.min(1, units / n))})`,
            }}
          />
        </div>
      ) : null}
      <ol
        style={{
          listStyle: "none",
          margin: 0,
          padding: 0,
          display: "flex",
          flexDirection: "column",
          gap: space(scale, "3"),
        }}
      >
        {tasks.map((task, i) => {
          const local = units - i; // <0 pending, 0..1 in progress, >1 done
          const active = local > 0 && local < 1;
          const finish = segment(local, 0.7, 1);
          const isDone = local >= 1;
          const appear = segment(progress, 0.04 + i * 0.03, 0.16 + i * 0.03);
          const spin = local * 540;
          // Shimmer that sweeps across the active task's text.
          const edge = -30 + segment(local, 0, 0.85) * 160;
          return (
            <li
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: space(scale, "3"),
                ...revealStyle(appear, { y: video ? 12 : 6 }),
              }}
            >
              <svg
                aria-hidden="true"
                width={mark}
                height={mark}
                viewBox="0 0 24 24"
                style={{ flexShrink: 0, overflow: "visible" }}
              >
                <circle
                  cx={12}
                  cy={12}
                  r={10}
                  fill="none"
                  stroke="var(--border-strong)"
                  strokeWidth={1.75}
                  strokeDasharray={isDone || active ? undefined : "2.5 3"}
                />
                {active ? (
                  <circle
                    cx={12}
                    cy={12}
                    r={10}
                    fill="none"
                    stroke="var(--text)"
                    strokeWidth={2}
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray={`${round3(22 + finish * 78)} 100`}
                    style={{
                      transform: `rotate(${round3(spin)}deg)`,
                      transformOrigin: "12px 12px",
                    }}
                  />
                ) : null}
                <circle
                  cx={12}
                  cy={12}
                  r={10.9}
                  fill="var(--text)"
                  style={{
                    opacity: isDone ? 1 : 0,
                  }}
                />
                <path
                  d="M7.6 12.3l3 3 5.9-6.2"
                  pathLength={1}
                  fill="none"
                  stroke="var(--bg)"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={drawStroke(isDone ? segment(local, 1, 1.25) : 0)}
                />
              </svg>
              <span
                style={{
                  position: "relative",
                  display: "inline-grid",
                  ...textStyle(video ? "videoBody" : "label"),
                }}
              >
                {/* Layers in the same cell: base gray, pending on top and the clipped shimmer. */}
                <span style={{ gridArea: "1 / 1", color: "var(--muted)" }}>{task}</span>
                <span
                  aria-hidden="true"
                  style={{
                    gridArea: "1 / 1",
                    color: "color-mix(in srgb, var(--text) 75%, var(--muted))",
                    opacity: active || isDone ? 0 : 1,
                  }}
                >
                  {task}
                </span>
                {active
                  ? SHINE.map((layer, k) => {
                      const from = round3(Math.min(100, Math.max(0, edge - layer.half)));
                      const to = round3(Math.min(100, Math.max(0, edge + layer.half)));
                      return (
                        <span
                          key={k}
                          aria-hidden="true"
                          style={{
                            gridArea: "1 / 1",
                            color: "var(--text)",
                            opacity: round3(layer.opacity),
                            clipPath: `inset(0 ${round3(100 - to)}% 0 ${from}%)`,
                          }}
                        >
                          {task}
                        </span>
                      );
                    })
                  : null}
                {/* Strikethrough drawn from left to right on completion. */}
                <span
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: "52%",
                    height: hairline(scale),
                    background: "var(--muted)",
                    clipPath: clipInset(isDone ? segment(local, 1.05, 1.4) : 0, "left"),
                  }}
                />
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
