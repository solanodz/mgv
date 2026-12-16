import type { ReactElement } from "react";
import { clamp01 } from "./easing.js";
import { clipInset, hashString, random, springAt } from "./fx.js";
import { Icon } from "./icons.js";
import { revealStyle, round3, segment, staggerFor } from "./motion.js";
import {
  border,
  contentWidth,
  floating,
  insetPad,
  radius,
  space,
  textStyle,
  type Orientation,
  type Scale,
  type Timing,
} from "./shared.js";

export type Incident = {
  title: string;
  /** Short tag: "P0", "High", "Sev 2". */
  severity?: string;
  detail?: string;
};

export type ChaosToCalmProps = {
  /** The noisy side: 3 to 6 incident cards that drift and shake. */
  before: { title: string; items: Incident[] };
  /** The calm side: a title and one status line with a check. */
  after: { title: string; status: string };
  scale?: Scale;
  orientation?: Orientation;
  progress: number;
};

/** 120 frames. */
export const chaosToCalmTiming: Timing = { mode: "enter", enterFrames: 120, driver: "linear" };

const TAU = Math.PI * 2;

/** Before and after: incident cards that won't sit still, then a calm panel wipes in beside them. */
export function ChaosToCalm({
  before,
  after,
  scale = "web",
  orientation = "landscape",
  progress,
}: ChaosToCalmProps): ReactElement {
  const video = scale === "video";
  // Video in 9:16 and 1:1 stacks the two panels; 16:9 and the web set them side by side.
  const column = video && orientation !== "landscape";
  const square = video && orientation === "square";
  const n = before.items.length;
  // Cards zig-zag (one per row, or two per row in the wide 9:16 panel) so titles stay
  // readable through the mess.
  const cols = column && !square ? 2 : 1;
  const rows = Math.ceil(n / cols);
  const cardW = square ? 78 : column ? 58 : 74;
  const panelH = video ? (square ? 560 : column ? 800 : 760) : 340;
  const afterH = square ? 312 : column ? 600 : panelH;
  const seed = hashString(`${before.title}|${before.items.map((i) => i.title).join("|")}`);

  // Chaos first; the calm panel takes over from 0.45 and the noise settles.
  const stagger = staggerFor(n, 0.07, 0.3);
  const wipe = segment(progress, 0.45, 0.78);
  const calm = springAt(wipe * 0.8, "soft");
  const amp = 1 - 0.7 * calm;
  const move = square ? 16 : video ? 26 : 10;
  const enter = revealStyle(segment(progress, 0, 0.12));

  const panel = {
    position: "relative",
    flex: column ? "none" : 1,
    minWidth: 0,
    height: panelH,
    boxSizing: "border-box",
    borderRadius: radius(scale, "xl"),
    overflow: "hidden",
  } as const;

  return (
    <div
      role="group"
      aria-label={`Before: ${before.title}. After: ${after.title}, ${after.status}.`}
      style={{
        width: "100%",
        maxWidth: contentWidth(scale, "wide"),
        marginInline: "auto",
        display: "flex",
        flexDirection: column ? "column" : "row",
        gap: space(scale, video ? "8" : "4"),
      }}
    >
      {/* Before */}
      <section
        aria-label={before.title}
        style={{
          ...panel,
          background: "var(--surface)",
          border: border(scale),
          ...enter,
          opacity: round3((enter.opacity as number) * (1 - 0.4 * calm)),
        }}
      >
        <span
          style={{
            position: "absolute",
            top: space(scale, video ? "8" : "4"),
            left: space(scale, video ? "8" : "4"),
            ...textStyle(video ? "videoCaption" : "label"),
            color: "var(--muted)",
          }}
        >
          {before.title}
        </span>
        <ul
          style={{
            position: "absolute",
            inset: `${video ? 120 : 48}px ${space(scale, video ? "8" : "4")} ${space(scale, video ? "8" : "4")}`,
            margin: 0,
            padding: 0,
            listStyle: "none",
          }}
        >
          {before.items.map((item, i) => {
            const r = (k: number) => random(seed, i * 8 + k);
            // Home slot in a loose grid, pushed off by a seeded amount.
            const col = cols === 1 ? i % 2 : i % cols;
            const row = Math.floor(i / cols);
            const left = col * (100 - cardW) * 0.85 + (r(0) - 0.5) * 8;
            // The second column sits a little lower, so the two don't cover the same line.
            const lower = cols === 2 && col === 1 ? 0.4 : 0;
            // Cards are centered on `top`: keep the first and last clear of the panel's edges.
            // Cards are centered on their spot: the first and last stay half a card from
            // the edges, so none covers the panel's title.
            const half = (video ? (square ? 54 : 70) : 28) + move * 0.3;
            const band = clamp01(
              (row + lower) / Math.max(1, rows - 1 + lower) + (r(1) - 0.5) * 0.06,
            );
            const tilt = (r(2) - 0.5) * 10;
            // Two sines per axis: a slow drift and a small fast shake.
            const t = progress;
            const dx =
              move *
              amp *
              (Math.sin(TAU * (1.3 * t + r(3))) + 0.35 * Math.sin(TAU * (7 * t + r(4))));
            // Less up and down than sideways: the rows stay apart enough to read every title.
            const dy =
              0.45 *
              move *
              amp *
              (Math.cos(TAU * (1.1 * t + r(5))) + 0.35 * Math.sin(TAU * (6 * t + r(6))));
            const spin = tilt * (0.6 + 0.4 * amp) + 3 * amp * Math.sin(TAU * (1.7 * t + r(7)));
            const local = segment(progress, i * stagger, i * stagger + 0.14);
            const pop = springAt(local * 0.6, "snappy");
            return (
              <li
                key={i}
                style={{
                  position: "absolute",
                  left: `${String(round3(Math.max(0, Math.min(100 - cardW, left))))}%`,
                  top: `calc(${String(half)}px + ${String(round3(band))} * (100% - ${String(2 * half)}px))`,
                  width: `${String(cardW)}%`,
                  boxSizing: "border-box",
                  display: "flex",
                  flexDirection: "column",
                  gap: space(scale, "1"),
                  padding: insetPad(scale, "3", "4"),
                  borderRadius: radius(scale, "lg"),
                  background: "var(--surface-raised)",
                  boxShadow: floating(scale),
                  zIndex: i + 1,
                  opacity: round3(Math.min(1, local * 3)),
                  transform: `translate(${String(round3(dx))}px, calc(-50% + ${String(round3(dy))}px)) rotate(${String(round3(spin))}deg) scale(${String(round3(0.9 + 0.1 * pop))})`,
                }}
              >
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: space(scale, "2"),
                    minWidth: 0,
                  }}
                >
                  {item.severity ? (
                    <span
                      style={{
                        flexShrink: 0,
                        ...textStyle(video ? "videoCaption" : "small"),
                        fontFamily: "var(--font-mono)",
                        fontSize: video ? 28 : 11,
                        lineHeight: 1,
                        padding: video ? "6px 12px" : "3px 6px",
                        borderRadius: radius(scale, "sm"),
                        border: border(scale, "var(--danger)"),
                        color: "var(--danger)",
                      }}
                    >
                      {item.severity}
                    </span>
                  ) : null}
                  <span
                    style={{
                      ...textStyle(video ? "videoCaption" : "label"),
                      color: "var(--text)",
                    }}
                  >
                    {item.title}
                  </span>
                </span>
                {/* 1:1 has no room for a second line under each title. */}
                {item.detail && !square ? (
                  <span
                    style={{
                      ...textStyle(video ? "videoCaption" : "small"),
                      fontSize: video ? 30 : undefined,
                      color: "var(--muted)",
                    }}
                  >
                    {item.detail}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      {/* After: an outline waits; the accent panel wipes in over it. */}
      <section
        aria-label={after.title}
        style={{
          ...panel,
          height: afterH,
          border: border(scale),
          opacity: round3(segment(progress, 0, 0.12)),
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: space(scale, video ? "6" : "3"),
            padding: space(scale, square ? "6" : video ? "12" : "6"),
            background: "var(--accent)",
            color: "var(--on-accent)",
            clipPath: clipInset(wipe, "left"),
          }}
        >
          <span
            style={{
              ...textStyle(video ? "videoTitle" : "h2"),
              fontSize: video ? (square ? 64 : 80) : undefined,
              ...revealStyle(segment(progress, 0.6, 0.82), { y: video ? 24 : 8, blur: 4 }),
            }}
          >
            {after.title}
          </span>
          <span
            role="status"
            style={{
              display: "flex",
              alignItems: "center",
              gap: space(scale, video ? "3" : "2"),
              ...textStyle(video ? "videoCaption" : "label"),
              ...revealStyle(segment(progress, 0.72, 0.92), { y: video ? 16 : 6 }),
            }}
          >
            <span
              aria-hidden="true"
              style={{
                flexShrink: 0,
                width: video ? 56 : 24,
                height: video ? 56 : 24,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: radius(scale, "full"),
                border: border(scale, "currentColor"),
              }}
            >
              <Icon name="check" size={video ? 32 : 14} draw={segment(progress, 0.76, 0.96)} />
            </span>
            {after.status}
          </span>
        </div>
      </section>
    </div>
  );
}
