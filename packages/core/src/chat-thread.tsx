import type { CSSProperties, ReactElement } from "react";
import { easeOut, revealStyle, round3, segment } from "./motion.js";
import { springProgress } from "./fx.js";
import {
  border,
  contentWidth,
  insetPad,
  radius as radiusToken,
  radiusN,
  space,
  spaceN,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type ChatMessage = {
  from: "user" | "assistant";
  /** Up to 30 words. */
  text: string;
};

export type ChatThreadProps = {
  /** 2 to 6 messages, in order. */
  messages: ChatMessage[];
  /**
   * - `bubbles`: bubbles on the left and right. Before each reply the typing indicator
   *   appears, and the bubble grows out of it.
   * - `minimal`: no bubble for the reply, left-aligned, like a text assistant.
   */
  variant?: "bubbles" | "minimal";
  scale?: Scale;
  progress: number;
};

/** 120 frames split across the messages. */
export const chatThreadTiming: Timing = { mode: "enter", enterFrames: 120, driver: "linear" };

/** Three dots that rise in a wave. Deterministic: depends only on `t` (simulated seconds). */
function TypingDots({
  t,
  size,
  gap,
  color,
}: {
  t: number;
  size: number;
  gap: number;
  color: string;
}) {
  return (
    <span aria-hidden="true" style={{ display: "inline-flex", gap, alignItems: "center" }}>
      {[0, 1, 2].map((i) => {
        const wave = Math.max(0, Math.sin((t * 2.2 - i * 0.18) * Math.PI * 2));
        return (
          <span
            key={i}
            style={{
              width: size,
              height: size,
              borderRadius: "9999px",
              background: color,
              opacity: round3(0.35 + 0.65 * wave),
              transform: `translateY(${round3(-wave * size * 0.6)}px)`,
            }}
          />
        );
      })}
    </span>
  );
}

/**
 * Scripted conversation. Every message takes its place from the first frame (the height never
 * changes); each one is revealed in turn.
 */
export function ChatThread({
  messages,
  variant = "bubbles",
  scale = "web",
  progress,
}: ChatThreadProps): ReactElement {
  const video = scale === "video";
  const n = messages.length;
  const radius = radiusN(scale, "lg");
  // The corner on the speaker's side, tighter.
  const tail = radiusToken(scale, "sm");
  const padX = spaceN(scale, "4");
  const pad = insetPad(scale, "2", "4");
  const dot = video ? 14 : 6;
  const dotGap = spaceN(scale, "1");
  // Size of the typing indicator: the bubble grows from there.
  const pillW = dot * 3 + dotGap * 2 + padX * 2;
  const pillH = video ? 64 : 36;
  const body = textStyle(video ? "videoBody" : "body");

  return (
    <div
      role="log"
      aria-label="Conversation"
      style={{
        width: "100%",
        maxWidth: contentWidth(scale, "narrow"),
        marginInline: "auto",
        display: "flex",
        flexDirection: "column",
        gap: space(scale, "2"),
      }}
    >
      {messages.map((m, i) => {
        const window = segment(progress, (i / n) * 0.96, ((i + 1) / n) * 0.96);
        const mine = m.from === "user";

        if (mine) {
          // The user's own message appears at once: they already wrote it.
          const pop = springProgress(segment(window, 0, 0.5), 0.55, "snappy");
          return (
            <div key={i} style={{ display: "flex", justifyContent: "flex-end" }}>
              <p
                style={{
                  ...body,
                  maxWidth: "80%",
                  padding: pad,
                  borderRadius: radius,
                  borderBottomRightRadius: tail,
                  background: "var(--accent)",
                  color: "var(--on-accent)",
                  // Grows from its corner, never from zero.
                  transformOrigin: "100% 100%",
                  opacity: round3(Math.min(1, pop * 2.5)),
                  transform: `translateY(${round3((1 - pop) * (video ? 24 : 10))}px) scale(${round3(0.9 + 0.1 * pop)})`,
                }}
              >
                {m.text}
              </p>
            </div>
          );
        }

        const typing = segment(window, 0, 0.5);
        const grow = springProgress(segment(window, 0.45, 0.85), 0.6, "base");
        const words = segment(window, 0.55, 1);
        const typingVisible = typing > 0 && grow < 1;
        const t = typing * 1.4;

        if (variant === "minimal") {
          return (
            <div key={i} style={{ display: "grid" }}>
              <span
                style={{
                  gridArea: "1 / 1",
                  alignSelf: "start",
                  opacity: round3(typingVisible ? Math.min(1, typing * 5) * (1 - grow) : 0),
                  paddingTop: space(scale, "2"),
                }}
              >
                <TypingDots t={t} size={dot} gap={dotGap} color="var(--subtle)" />
              </span>
              <p style={{ ...body, gridArea: "1 / 1", color: "var(--text)" }}>
                {m.text.split(" ").map((w, wi, all) => (
                  <span
                    key={wi}
                    style={revealStyle(
                      segment(words, (wi / all.length) * 0.6, (wi / all.length) * 0.6 + 0.4),
                      { blur: 3 },
                    )}
                  >
                    {w}
                    {wi < all.length - 1 ? " " : ""}
                  </span>
                ))}
              </p>
            </div>
          );
        }

        // The bubble grows from the indicator's size: clip-path, not width/height.
        const rest = 1 - grow;
        const shape: CSSProperties = {
          clipPath: `inset(0 calc((100% - ${pillW}px) * ${round3(rest)}) calc((100% - ${pillH}px) * ${round3(rest)}) 0 round ${radius}px ${radius}px ${radius}px ${tail})`,
        };
        return (
          <div key={i} style={{ display: "flex", justifyContent: "flex-start" }}>
            <div
              style={{
                position: "relative",
                maxWidth: "80%",
                padding: pad,
                borderRadius: radius,
                borderBottomLeftRadius: tail,
                background: "var(--surface-raised)",
                border: border(scale),
                opacity: round3(Math.min(1, typing * 5)),
                ...shape,
              }}
            >
              <span
                style={{
                  position: "absolute",
                  left: padX,
                  top: (pillH - dot) / 2,
                  opacity: round3(typingVisible ? 1 - easeOut(grow) : 0),
                }}
              >
                <TypingDots t={t} size={dot} gap={dotGap} color="var(--subtle)" />
              </span>
              <p
                style={{
                  ...body,
                  color: "var(--text)",
                  ...revealStyle(words, { blur: 4 }),
                }}
              >
                {m.text}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
