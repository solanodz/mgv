import { tokens } from "@repo/tokens";
import type { CSSProperties, ReactElement } from "react";
import { clamp01, cubicBezier, staggeredProgress } from "./easing.js";
import { hashString, random } from "./fx.js";
import { typeFace, type Timing } from "./shared.js";

const easeOut = cubicBezier(tokens.easing.out);

export type TitleRevealVariant = "blur" | "mask" | "scramble";

export type TitleRevealProps = {
  /** 8 words max. */
  text: string;
  /**
   * - `blur`: word by word, it rises and comes into focus.
   * - `mask`: each letter rises from behind an invisible line, cascading.
   * - `scramble`: each letter cycles through random (seeded) glyphs and settles from left to right.
   */
  variant?: TitleRevealVariant;
  align?: "left" | "center";
  /** `accent` paints the last word in `accent` (no visible effect in the monochrome brand). */
  tone?: "default" | "accent";
  /** Type scale: `web` (display) or `video` (video-display, designed for 1080p). */
  scale?: "web" | "video";
  /** Semantic element. */
  as?: "h1" | "h2" | "h3" | "p";
  /** 0 = hidden, 1 = complete. Set by the adapter. */
  progress: number;
};

export const titleRevealTiming: Timing = { mode: "enter", enterFrames: 45, driver: "linear" };

/** Fraction of progress between the start of one word and the next. */
export function titleRevealStagger(wordCount: number): number {
  return wordCount > 1 ? Math.min(0.14, 0.5 / (wordCount - 1)) : 0;
}

const round = (v: number) => Math.round(v * 1000) / 1000;

/** Styles for a word (`blur` variant) given an already staggered local progress. */
export function titleRevealWordStyle(local: number): CSSProperties {
  const e = easeOut(clamp01(local));
  const rest = 1 - e;
  return {
    display: "inline-block",
    whiteSpace: "pre",
    opacity: round(e),
    transform: `translateY(${round(rest * 0.3)}em)`,
    filter: rest > 0 ? `blur(${round(rest * 6)}px)` : "none",
  };
}

/** Letter of the `mask` variant: rises from 110% of its height, with a slight tilt that straightens. */
export function titleRevealMaskStyle(local: number): CSSProperties {
  const e = easeOut(clamp01(local));
  const rest = 1 - e;
  return {
    display: "inline-block",
    transform: `translateY(${round(rest * 110)}%) rotate(${round(rest * 6)}deg)`,
    transformOrigin: "0% 100%",
  };
}

// Glyphs of similar width: the final letter reserves the space and the glyph overlays it.
const GLYPHS = "ABCDEFGHKMNPRSTUVXZ0123456789#%&*+=";

/**
 * Glyph shown by a `scramble` variant letter at a local progress:
 * it changes every few frames before settling on `char` when local reaches 1.
 */
export function scrambleGlyph(char: string, local: number, seed: number, index: number): string {
  if (local >= 1 || char === " ") return char;
  // 14 changes across the stretch: about 2 frames per glyph at 30 fps.
  const step = Math.floor(local * 14);
  return GLYPHS.charAt(Math.floor(random(seed, index * 97 + step) * GLYPHS.length));
}

/**
 * Large title with three distinct enters. A pure function of its props:
 * no state, timers or unseeded randomness. The adapters drive the animation.
 */
export function TitleReveal({
  text,
  variant = "blur",
  align = "center",
  tone = "default",
  scale = "web",
  as: Tag = "h2",
  progress,
}: TitleRevealProps): ReactElement {
  const words = text.trim().split(/\s+/);
  const name = scale === "video" ? "videoDisplay" : "display";
  const type = tokens.text[name];

  const style: CSSProperties = {
    margin: 0,
    color: "var(--text)",
    // Our heading is Satoshi 600; a brand's title face replaces it.
    ...typeFace(name),
    fontSize: scale === "video" ? type.fontSize : `clamp(40px, 8vw, ${type.fontSize})`,
    lineHeight: type.lineHeight,
    letterSpacing: type.letterSpacing,
    textAlign: align,
    textWrap: "balance",
  };

  const accentOf = (i: number): CSSProperties =>
    tone === "accent" && i === words.length - 1 ? { color: "var(--accent)" } : {};

  if (variant === "blur") {
    const stagger = titleRevealStagger(words.length);
    return (
      <Tag aria-label={text} style={style}>
        {words.map((word, i) => (
          <span
            key={i}
            aria-hidden="true"
            style={{
              ...titleRevealWordStyle(staggeredProgress(progress, i, words.length, stagger)),
              ...accentOf(i),
            }}
          >
            {i < words.length - 1 ? `${word} ` : word}
          </span>
        ))}
      </Tag>
    );
  }

  // `mask` and `scramble` work per letter: the index runs across the whole text.
  const letterCount = words.reduce((n, w) => n + w.length, 0);
  const stagger = letterCount > 1 ? Math.min(0.035, 0.55 / (letterCount - 1)) : 0;
  const seed = hashString(text);
  let li = 0;

  return (
    <Tag aria-label={text} style={style}>
      {words.map((word, wi) => (
        <span
          key={wi}
          aria-hidden="true"
          style={{
            display: "inline-block",
            whiteSpace: "pre",
            // `mask`: the word clips whatever is below its baseline.
            ...(variant === "mask"
              ? { overflow: "hidden", paddingBottom: "0.12em", marginBottom: "-0.12em" }
              : {}),
            ...accentOf(wi),
          }}
        >
          {Array.from(word).map((char) => {
            const index = li++;
            if (variant === "mask") {
              const local = staggeredProgress(progress, index, letterCount, stagger);
              return (
                <span key={index} style={titleRevealMaskStyle(local)}>
                  {char}
                </span>
              );
            }
            // All letters start scrambled and settle in a sweep
            // from left to right between 0.25 and 1.
            const settleAt = 0.25 + 0.75 * (letterCount > 1 ? index / (letterCount - 1) : 1);
            const glyph = scrambleGlyph(char, progress / settleAt, seed, index);
            const settled = glyph === char;
            return (
              <span key={index} style={{ position: "relative", display: "inline-block" }}>
                <span style={{ visibility: settled ? "visible" : "hidden" }}>{char}</span>
                {settled ? null : (
                  <span
                    style={{
                      position: "absolute",
                      inset: 0,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      // Smaller than the letter: the glyph never spills into its neighbor.
                      fontSize: "0.62em",
                      color: "var(--muted)",
                      opacity: round(Math.min(1, progress * 10) * 0.8),
                      fontFamily: "var(--font-mono)",
                      fontWeight: 400,
                    }}
                  >
                    {glyph}
                  </span>
                )}
              </span>
            );
          })}
          {wi < words.length - 1 ? " " : null}
        </span>
      ))}
    </Tag>
  );
}
