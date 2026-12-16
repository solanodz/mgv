import { Fragment, type ReactElement } from "react";
import { clamp01 } from "./easing.js";
import { clipCircle, clipInset } from "./fx.js";
import { easeOut, revealStyle, round3, segment } from "./motion.js";
import {
  DefaultImage,
  border,
  px,
  radius,
  space,
  contentWidth,
  textStyle,
  type ImageComponent,
  type Scale,
  type Timing,
} from "./shared.js";

export type QuoteProps = {
  /** The quote, without quotation marks. 30 words max. */
  quote: string;
  author: string;
  /** Job title or company. */
  role?: string;
  /** Author photo. Without one, their initials are shown. */
  avatar?: string;
  /**
   * - `reading`: the whole quote appears in gray and lights up word by word, as if being read.
   * - `stacked`: the lines rise one at a time and the author arrives at the end.
   */
  variant?: "reading" | "stacked";
  align?: "left" | "center";
  scale?: Scale;
  Image?: ImageComponent;
  progress: number;
};

export const quoteTiming: Timing = { mode: "enter", enterFrames: 60, driver: "linear" };

const initials = (name: string): string =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");

/** Quote with author. The quotation mark is revealed from the top; the avatar enters with an iris. */
export function Quote({
  quote,
  author,
  role,
  avatar,
  variant = "reading",
  align = "center",
  scale = "web",
  Image = DefaultImage,
  progress,
}: QuoteProps): ReactElement {
  const video = scale === "video";
  const words = quote.trim().split(/\s+/);
  const center = align === "center";

  const mark = segment(progress, 0, 0.25);
  const body = segment(progress, 0.08, 0.85);
  const who = segment(progress, 0.7, 1);
  const avatarSize = video ? 88 : 44;

  return (
    <figure
      style={{
        margin: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: center ? "center" : "flex-start",
        gap: space(scale, "4"),
        textAlign: align,
        maxWidth: contentWidth(scale, "wide"),
        marginInline: center ? "auto" : undefined,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          // Same family as the quote, weight 600, in a tertiary tone.
          fontFamily: "var(--font-sans)",
          fontWeight: 600,
          fontSize: px(scale, 72, 160),
          lineHeight: 0.6,
          height: "0.42em",
          color: "var(--subtle)",
          clipPath: clipInset(mark, "top"),
          transform: `translateY(${round3((1 - easeOut(mark)) * 0.15)}em)`,
        }}
      >
        “
      </span>
      <blockquote
        aria-label={quote}
        style={{
          margin: 0,
          ...textStyle(video ? "videoTitle" : "h2"),
          // Line length in `ch` on the text itself: that way it accounts for its font size.
          maxWidth: video ? "22ch" : "34ch",
          color: "var(--text)",
          textWrap: "balance",
        }}
      >
        {words.map((word, i) => {
          const gap = i < words.length - 1 ? " " : null;
          if (variant === "reading") {
            // The whole quote enters together in faint gray; then it lights up in a reading wave:
            // the lit word is a layer on top, in the same cell, that enters with opacity.
            const on = easeOut(clamp01(body * (words.length + 3) - i - 1));
            return (
              <Fragment key={i}>
                <span
                  aria-hidden="true"
                  style={{
                    display: "inline-grid",
                    opacity: round3(Math.min(1, body * 6)),
                  }}
                >
                  <span style={{ gridArea: "1 / 1", color: "var(--border-strong)" }}>{word}</span>
                  <span style={{ gridArea: "1 / 1", color: "var(--text)", opacity: round3(on) }}>
                    {word}
                  </span>
                </span>
                {gap}
              </Fragment>
            );
          }
          const local = clamp01(body * (words.length / 2 + 1) - i / 2);
          return (
            <Fragment key={i}>
              <span
                aria-hidden="true"
                style={{
                  display: "inline-block",
                  ...revealStyle(local, { y: 0.4, unit: "em", blur: 4 }),
                }}
              >
                {word}
              </span>
              {gap}
            </Fragment>
          );
        })}
      </blockquote>
      <figcaption
        style={{
          display: "flex",
          alignItems: "center",
          gap: space(scale, "3"),
          textAlign: "left",
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: avatarSize,
            height: avatarSize,
            flexShrink: 0,
            borderRadius: radius(scale, "full"),
            overflow: "hidden",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            background: "var(--surface-raised)",
            border: border(scale),
            color: "var(--text)",
            ...textStyle(video ? "videoCaption" : "small"),
            clipPath: clipCircle(who),
          }}
        >
          {avatar ? (
            <Image
              src={avatar}
              alt=""
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            initials(author)
          )}
        </span>
        <span
          style={{
            display: "flex",
            flexDirection: "column",
            ...revealStyle(segment(who, 0.2, 1), { y: video ? 12 : 6, blur: 3 }),
          }}
        >
          <span
            style={{
              ...textStyle(video ? "videoBody" : "label"),
              color: "var(--text)",
            }}
          >
            {author}
          </span>
          {role ? (
            <span style={{ ...textStyle(video ? "videoCaption" : "small"), color: "var(--muted)" }}>
              {role}
            </span>
          ) : null}
        </span>
      </figcaption>
    </figure>
  );
}
