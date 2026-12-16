import type { ReactElement } from "react";
import { drawStroke } from "./fx.js";
import { easeOut, revealStyle, round3, segment } from "./motion.js";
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

export type PromptInputProps = {
  /** What gets typed. Up to 16 words. */
  prompt: string;
  /** Gray text shown before typing. */
  placeholder?: string;
  /**
   * - `send`: it types, sends, the text rises and the button confirms with a check.
   * - `think`: it types, sends, and keeps thinking: the button turns into "stop" with an orbiting arc.
   */
  variant?: "send" | "think";
  /** `think` only: text that shimmers while thinking. */
  thinkingLabel?: string;
  scale?: Scale;
  progress: number;
};

/**
 * "Thinking" shimmer band: a fixed mask 36% wide centered at 18%. It moves with
 * transform (and the text inside moves the opposite way, so it stays still).
 */
const SHIMMER_MASK = "linear-gradient(90deg, transparent 0%, #000 18%, transparent 36%)";

/** 90 frames. */
export const promptInputTiming: Timing = { mode: "enter", enterFrames: 90, driver: "linear" };

/** Prompt box that types itself: the opening scene of any AI demo. */
export function PromptInput({
  prompt,
  placeholder = "Ask anything",
  variant = "send",
  thinkingLabel = "Thinking",
  scale = "web",
  progress,
}: PromptInputProps): ReactElement {
  const video = scale === "video";
  const enter = segment(progress, 0, 0.12);
  const typing = segment(progress, 0.12, 0.58);
  const chars = Array.from(prompt);
  const typed = Math.round(typing * chars.length);
  // Continuous typing position, in letters (for the point the camera follows).
  const at = Math.min(chars.length, typing * chars.length);
  const press = segment(progress, 0.62, 0.7);
  const after = segment(progress, 0.68, 1);
  // Press: goes down to 0.94 and back (no bounce).
  const pressScale = 1 - 0.06 * Math.sin(press * Math.PI);
  const sent = progress >= 0.68;
  // 32px control (80 in video).
  const btn = video ? 80 : 32;
  const caretOn = typing < 1 || Math.floor((progress * 90) / 12) % 2 === 0;

  // Send: the text rises and leaves, faster than its enter.
  const leave = easeOut(segment(after, 0, 0.35));
  const thinking = variant === "think" && sent;
  const edge = round3(-30 + ((after * 1.6) % 1) * 160);
  const band = round3(edge - 18);
  const focused = typing > 0 && !sent;
  const label = `${thinkingLabel}…`;

  return (
    <div
      role="group"
      aria-label={`Prompt: ${prompt}`}
      style={{
        position: "relative",
        width: "100%",
        maxWidth: contentWidth(scale, "base"),
        marginInline: "auto",
        boxSizing: "border-box",
        contain: "inline-size",
        display: "flex",
        alignItems: "center",
        gap: space(scale, "3"),
        // The button hugs the right edge: same spacing above, below and to the right.
        padding: `${space(scale, "2")} ${space(scale, "2")} ${space(scale, "2")} ${space(scale, "4")}`,
        borderRadius: radius(scale, "lg"),
        // Field outline: strong border.
        border: border(scale, "var(--border-strong)"),
        background: "var(--surface)",
        ...revealStyle(enter, { y: video ? 24 : 10, scale: 0.98, blur: 4 }),
      }}
    >
      {/* Focus border while typing: a layer over the border that appears with opacity. */}
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: -hairline(scale),
          borderRadius: "inherit",
          border: border(scale, "color-mix(in srgb, var(--text) 35%, var(--border))"),
          pointerEvents: "none",
          opacity: focused ? 1 : 0,
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: "relative",
          flex: 1,
          minWidth: 0,
          display: "grid",
          // Shrinkable column: long text wraps to another line instead of stretching the box.
          gridTemplateColumns: "minmax(0, 1fr)",
          ...textStyle(video ? "videoBody" : "bodyLg"),
          minHeight: video ? 64 : 28,
          alignItems: "center",
        }}
      >
        {/* Placeholder, or the label that shimmers while thinking. */}
        {thinking ? (
          <span
            style={{
              gridArea: "1 / 1",
              display: "grid",
              justifyItems: "start",
              whiteSpace: "nowrap",
              ...revealStyle(segment(after, 0.25, 0.5), { blur: 3 }),
            }}
          >
            <span style={{ gridArea: "1 / 1", color: "var(--muted)" }}>{label}</span>
            {/* Shimmer: the --text copy is visible only inside the mask's band. */}
            <span
              style={{
                gridArea: "1 / 1",
                display: "inline-block",
                transform: `translateX(${band}%)`,
                maskImage: SHIMMER_MASK,
                WebkitMaskImage: SHIMMER_MASK,
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  color: "var(--text)",
                  transform: `translateX(${round3(-band)}%)`,
                }}
              >
                {label}
              </span>
            </span>
          </span>
        ) : (
          <span
            style={{
              gridArea: "1 / 1",
              whiteSpace: "nowrap",
              color: "var(--subtle)",
              opacity:
                typed === 0 || (sent && variant === "send")
                  ? round3(sent ? segment(after, 0.4, 0.7) : 1)
                  : 0,
            }}
          >
            {placeholder}
          </span>
        )}
        <span
          style={{
            gridArea: "1 / 1",
            color: "var(--text)",
            opacity: round3(1 - leave),
            transform: `translateY(${round3(-leave * 70)}%)`,
            filter: leave > 0 ? `blur(${round3(leave * 4)}px)` : "none",
          }}
        >
          {chars.slice(0, typed).join("")}
          {!sent && typing > 0 && caretOn ? (
            <span
              style={{
                display: "inline-block",
                // Zero width in the flow: the caret doesn't push the text.
                marginRight: video ? -4 : -2,
                width: video ? 4 : 2,
                height: "1.1em",
                marginLeft: 2,
                verticalAlign: "text-bottom",
                background: "var(--text)",
              }}
            />
          ) : null}
          {/* The untyped rest holds its place: the box doesn't change height when wrapping. */}
          <span style={{ color: "transparent" }}>{chars.slice(typed).join("")}</span>
        </span>
        {/* Video: typing point for the camera (`follow`). Invisible copy of the text with a
            marker that advances evenly within the letter being typed. */}
        {video ? (
          <span style={{ gridArea: "1 / 1", visibility: "hidden" }}>
            {chars.slice(0, Math.floor(at)).join("")}
            <span style={{ position: "relative" }}>
              {chars[Math.floor(at)] ?? ""}
              <span
                data-focus-point=""
                style={{
                  position: "absolute",
                  left: `${String(round3((at % 1) * 100))}%`,
                  top: 0,
                  width: 0,
                  height: "100%",
                }}
              />
            </span>
            {chars.slice(Math.floor(at) + 1).join("")}
          </span>
        ) : null}
      </div>

      <span
        aria-hidden="true"
        // Video: a scene's cursor clicks here (`cursor[].click`).
        data-click-point={video ? "" : undefined}
        style={{
          position: "relative",
          flexShrink: 0,
          width: btn,
          height: btn,
          borderRadius: radius(scale, "full"),
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          background: "color-mix(in srgb, var(--text) 14%, transparent)",
          color: "var(--on-accent)",
          transform: `scale(${round3(pressScale)})`,
        }}
      >
        {/* Active (has text): accent layer over the dimmed background, with opacity. */}
        <span
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "inherit",
            background: "var(--accent)",
            opacity: typed > 0 ? 1 : 0,
          }}
        />
        <svg
          width={btn * 0.5}
          height={btn * 0.5}
          viewBox="0 0 24 24"
          style={{ position: "relative", overflow: "visible" }}
        >
          {/* Send arrow: exits upward when pressed. */}
          <path
            d="M12 19V5M6 11l6-6 6 6"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              opacity: round3(1 - segment(after, 0, 0.2)),
              transform: `translateY(${round3(-segment(after, 0, 0.2) * 10)}px)`,
            }}
          />
          {variant === "send" ? (
            <path
              d="M5.5 12.5l4.2 4.2L18.5 8"
              pathLength={1}
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={drawStroke(segment(after, 0.2, 0.55))}
            />
          ) : (
            <rect
              x={7}
              y={7}
              width={10}
              height={10}
              rx={2}
              fill="currentColor"
              style={{
                opacity: round3(segment(after, 0.15, 0.35)),
                transform: `scale(${round3(0.7 + 0.3 * easeOut(segment(after, 0.15, 0.4)))})`,
                transformOrigin: "12px 12px",
              }}
            />
          )}
        </svg>
        {thinking ? (
          // Arc orbiting the button: constant, linear motion.
          <svg
            width={btn + (video ? 20 : 10)}
            height={btn + (video ? 20 : 10)}
            viewBox="0 0 48 48"
            style={{
              position: "absolute",
              inset: video ? -10 : -5,
              transform: `rotate(${round3(after * 900)}deg)`,
              opacity: round3(segment(after, 0.15, 0.35)),
            }}
          >
            <circle
              cx={24}
              cy={24}
              r={22}
              fill="none"
              stroke="var(--text)"
              // 1.5px stroke (3 in video) once the 48 viewBox is scaled.
              strokeWidth={round3((video ? 3 : 1.5) * (48 / (btn + (video ? 20 : 10))))}
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="22 100"
            />
          </svg>
        ) : null}
      </span>
    </div>
  );
}
