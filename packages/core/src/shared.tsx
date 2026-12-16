import { tokens } from "@repo/tokens";
import type { CSSProperties, ReactElement } from "react";

/** Output scale: `web` (responsive) or `video` (pixels designed for 1080p). */
export type Scale = "web" | "video";
export type Orientation = "landscape" | "portrait" | "square";

/** Injectable image component: video uses Remotion's <Img>, which waits for loading. */
export type ImageComponent = (props: {
  src: string;
  alt: string;
  style?: CSSProperties;
}) => ReactElement;

/** Whether a screen source is a recording rather than a picture. */
export const isVideoSrc = (src: string): boolean => /\.(mp4|webm)$/i.test(src);

export const DefaultImage: ImageComponent = ({ src, alt, style }) =>
  isVideoSrc(src) ? (
    <video src={src} aria-label={alt} style={style} autoPlay muted loop playsInline />
  ) : (
    <img src={src} alt={alt} style={style} />
  );

/**
 * How a component's progress moves. Read by the adapters:
 * - `enter`: 0 → 1 over `enterFrames` and stays at 1.
 * - `span`: 0 → 1 across the whole item (backgrounds). On web it repeats every `webLoopMs`.
 * - `loop`: 0 → 1 every `webLoopMs`, on web and in video (loaders). It doesn't fill the frame.
 * - `driver`: `linear` (the component applies the curve) or `spring-soft` (tokens).
 */
export type Timing = {
  mode: "enter" | "span" | "loop";
  enterFrames: number;
  driver: "linear" | "spring-soft";
  webLoopMs?: number;
};

export type TextStyleName = keyof typeof tokens.text;

/** Styles set in the heading face: titles and the big numbers. */
const HEADINGS: ReadonlySet<TextStyleName> = new Set<TextStyleName>([
  "display",
  "h1",
  "h2",
  "videoDisplay",
  "videoTitle",
  "videoStat",
]);

/**
 * Family and weight of a style. Headings use `--font-heading` and `--font-heading-weight` when
 * a brand sets them (its title face, at the one weight it has), and ours otherwise.
 */
export function typeFace(name: TextStyleName): Pick<CSSProperties, "fontFamily" | "fontWeight"> {
  const t = tokens.text[name];
  const family = `var(--font-${t.family})`;
  return HEADINGS.has(name)
    ? {
        fontFamily: `var(--font-heading, ${family})`,
        fontWeight:
          `var(--font-heading-weight, ${String(t.fontWeight)})` as CSSProperties["fontWeight"],
      }
    : { fontFamily: family, fontWeight: t.fontWeight };
}

/** Typographic style from the tokens, with the family as a CSS variable. */
export function textStyle(name: TextStyleName): CSSProperties {
  const t = tokens.text[name];
  const face = typeFace(name);
  const style: CSSProperties = {
    margin: 0,
    fontFamily: face.fontFamily,
    fontSize: t.fontSize,
    lineHeight: t.lineHeight,
    fontWeight: face.fontWeight,
  };
  if ("letterSpacing" in t) style.letterSpacing = t.letterSpacing;
  return style;
}

/** px by scale. */
export const px = (scale: Scale, web: number, video: number): string =>
  `${scale === "video" ? video : web}px`;

// ---------------------------------------------------------------------------
// Layout tokens with their video counterpart (design system "Components" rules)
// ---------------------------------------------------------------------------

export type SpaceStep = keyof typeof tokens.space;
export type RadiusName = keyof typeof tokens.radius;
export type ContentWidth = "narrow" | "base" | "wide";

/** Video value derived from the web one: × 2.5, rounded to a multiple of 4. */
export const toVideo = (web: number): number => Math.max(4, Math.round((web * 2.5) / 4) * 4);

const tokenPx = (value: string): number => Number.parseFloat(value);

/** Spacing scale step, as a number of px. */
export function spaceN(scale: Scale, step: SpaceStep): number {
  const web = tokenPx(tokens.space[step]);
  return scale === "video" ? toVideo(web) : web;
}

/** Spacing scale step, as `"16px"`. */
export const space = (scale: Scale, step: SpaceStep): string => `${spaceN(scale, step)}px`;

/** `y x` padding using scale steps. */
export const insetPad = (scale: Scale, y: SpaceStep, x: SpaceStep): string =>
  `${space(scale, y)} ${space(scale, x)}`;

/** Radius by token, as a number of px (`full` = 9999). */
export function radiusN(scale: Scale, name: RadiusName): number {
  const web = tokenPx(tokens.radius[name]);
  if (web >= 9999) return 9999;
  return scale === "video" ? toVideo(web) : web;
}

/** Radius by token, as a CSS length. */
export const radius = (scale: Scale, name: RadiusName): string => {
  const n = radiusN(scale, name);
  // A brand scales every corner by `--radius-k` (its card corner against ours); pills stay pills.
  return n >= 9999 ? "9999px" : `calc(${String(n)}px * var(--radius-k, 1))`;
};

/** Border and line thickness: 1px on web, 2px in video. */
export const hairline = (scale: Scale): number => (scale === "video" ? 2 : 1);

/** Full border with the scale's thickness. */
export const border = (scale: Scale, color = "var(--border)"): string =>
  `${hairline(scale)}px solid ${color}`;

const WIDTHS: Record<ContentWidth, [number, number]> = {
  narrow: [480, 1200],
  base: [560, 1400],
  wide: [760, 1728],
};

/** Maximum content width: `narrow`, `base` or `wide`. */
export const contentWidth = (scale: Scale, width: ContentWidth): number =>
  WIDTHS[width][scale === "video" ? 1 : 0];

/**
 * Elevation for floating things (palettes, notifications, popovers): border ring + soft
 * layered shadow. Anything that doesn't float is separated with `border` only.
 */
export const floating = (scale: Scale): string =>
  scale === "video"
    ? "0 0 0 2px var(--border), 0 4px 10px rgb(0 0 0 / 0.1), 0 32px 64px -16px rgb(0 0 0 / 0.3)"
    : "0 0 0 1px var(--border), 0 2px 4px rgb(0 0 0 / 0.06), 0 16px 32px -8px rgb(0 0 0 / 0.22)";
