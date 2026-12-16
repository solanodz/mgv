import type { ReactElement } from "react";
import { drawStroke, springAt } from "./fx.js";
import { easeOut, revealStyle, round3, segment } from "./motion.js";
import {
  border,
  contentWidth,
  hairline,
  insetPad,
  radius,
  radiusN,
  space,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type ToggleItem = {
  label: string;
  description?: string;
  /** Final state. The ones that end up on switch on in sequence. */
  on: boolean;
};

export type ToggleListProps = {
  /** 2 to 5 options. */
  items: ToggleItem[];
  /** `switch`: toggle switches. `checkbox`: boxes with a drawn check. */
  variant?: "switch" | "checkbox";
  scale?: Scale;
  progress: number;
};

/** 75 frames. */
export const toggleListTiming: Timing = { mode: "enter", enterFrames: 75, driver: "linear" };

/** List of settings that turn on one at a time, as if someone were configuring the product. */
export function ToggleList({
  items,
  variant = "switch",
  scale = "web",
  progress,
}: ToggleListProps): ReactElement {
  const video = scale === "video";
  const toggled = items.filter((it) => it.on).length || 1;
  // Turn of each option that ends up on (the inactive ones don't move).
  const slots = items.map((it, i) => (it.on ? items.slice(0, i).filter((x) => x.on).length : -1));

  return (
    <ul
      style={{
        listStyle: "none",
        marginBlock: 0,
        padding: 0,
        width: "100%",
        maxWidth: contentWidth(scale, "narrow"),
        marginInline: "auto",
        borderRadius: radius(scale, "lg"),
        border: border(scale),
        background: "var(--surface)",
        ...revealStyle(segment(progress, 0, 0.15), { y: video ? 18 : 8, scale: 0.98, blur: 3 }),
      }}
    >
      {items.map((item, i) => {
        const slot = slots[i] ?? -1;
        const flip =
          slot >= 0
            ? segment(
                progress,
                0.25 + (slot / toggled) * 0.6,
                0.25 + ((slot + 0.7) / toggled) * 0.6,
              )
            : 0;
        const k = springAt(flip * 0.45, "snappy");
        // Small controls, like in a desktop app: the text leads, the control supports it.
        const w = video ? 84 : 34;
        const h = video ? 48 : 20;
        const thumb = h - (video ? 10 : 4);
        const box = video ? 44 : 18;
        // On: an accent layer on top that enters with opacity (the color isn't interpolated).
        const fill = round3(easeOut(flip));
        return (
          <li
            key={item.label}
            style={{
              display: "flex",
              alignItems: "center",
              gap: space(scale, "4"),
              padding: insetPad(scale, "3", "4"),
              borderTop: i === 0 ? "none" : border(scale),
            }}
          >
            <span
              style={{ flex: 1, display: "flex", flexDirection: "column", gap: space(scale, "1") }}
            >
              <span
                style={{
                  ...textStyle(video ? "videoBody" : "label"),
                  color: "var(--text)",
                }}
              >
                {item.label}
              </span>
              {item.description ? (
                <span
                  style={{ ...textStyle(video ? "videoCaption" : "small"), color: "var(--muted)" }}
                >
                  {item.description}
                </span>
              ) : null}
            </span>
            {variant === "switch" ? (
              <span
                role="switch"
                aria-checked={item.on && flip >= 1}
                aria-label={item.label}
                style={{
                  position: "relative",
                  flexShrink: 0,
                  width: w,
                  height: h,
                  borderRadius: radius(scale, "full"),
                  background: "color-mix(in srgb, var(--text) 14%, transparent)",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: radius(scale, "full"),
                    background: "var(--accent)",
                    opacity: fill,
                  }}
                />
                <span
                  style={{
                    position: "absolute",
                    top: (h - thumb) / 2,
                    left: (h - thumb) / 2,
                    width: thumb,
                    height: thumb,
                    borderRadius: radius(scale, "full"),
                    background: "var(--text)",
                    transform: `translateX(${round3(k * (w - h))}px) scaleX(${round3(1 + Math.sin(flip * Math.PI) * 0.18)})`,
                  }}
                >
                  <span
                    style={{
                      position: "absolute",
                      inset: 0,
                      borderRadius: radius(scale, "full"),
                      background: "var(--on-accent)",
                      opacity: round3(segment(flip, 0.35, 0.65)),
                    }}
                  />
                </span>
              </span>
            ) : (
              <span
                role="checkbox"
                aria-checked={item.on && flip >= 1}
                aria-label={item.label}
                style={{
                  position: "relative",
                  flexShrink: 0,
                  width: box,
                  height: box,
                  borderRadius: radiusN(scale, "sm") - hairline(scale) * 2,
                  border: border(scale, "var(--border-strong)"),
                  boxSizing: "border-box",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transform: `scale(${round3(1 - Math.sin(flip * Math.PI) * 0.08)})`,
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    inset: -hairline(scale),
                    borderRadius: radiusN(scale, "sm") - hairline(scale) * 2,
                    background: "var(--accent)",
                    opacity: fill,
                  }}
                />
                <svg
                  width="70%"
                  height="70%"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  style={{ position: "relative" }}
                >
                  <path
                    d="M5 12.5l4.5 4.5L19 7.5"
                    fill="none"
                    stroke="var(--on-accent)"
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength={1}
                    style={drawStroke(segment(flip, 0.3, 1))}
                  />
                </svg>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
