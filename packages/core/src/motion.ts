import { tokens } from "@repo/tokens";
import type { CSSProperties } from "react";
import { clamp01, cubicBezier, type EasingFn } from "./easing.js";

export const easeOut = cubicBezier(tokens.easing.out);
export const easeInOut = cubicBezier(tokens.easing.inOut);

/** Rounds to 3 decimals: stable styles across renders and readable snapshots. */
export const round3 = (v: number): number => Math.round(v * 1000) / 1000;

export type RevealOptions = {
  /** Initial vertical offset (below → rises). */
  y?: number;
  unit?: "px" | "em" | "%";
  /** Initial blur in px. Masks the opacity change. */
  blur?: number;
  /** Initial scale (never 0: nothing appears out of nowhere). */
  scale?: number;
  ease?: EasingFn;
};

/** The brand's standard enter: opacity + rise + scale + blur, with ease-out. */
export function revealStyle(local: number, options: RevealOptions = {}): CSSProperties {
  const { y = 0, unit = "px", blur = 0, scale = 1, ease = easeOut } = options;
  const e = ease(clamp01(local));
  const rest = 1 - e;
  const transforms: string[] = [];
  if (y !== 0) transforms.push(`translateY(${round3(rest * y)}${unit})`);
  if (scale !== 1) transforms.push(`scale(${round3(scale + (1 - scale) * e)})`);
  const style: CSSProperties = { opacity: round3(e) };
  if (transforms.length > 0) style.transform = transforms.join(" ");
  if (blur > 0) style.filter = rest > 0 ? `blur(${round3(rest * blur)}px)` : "none";
  return style;
}

/** Sub-range of progress: maps [start, end] to [0, 1]. */
export const segment = (progress: number, start: number, end: number): number =>
  clamp01((progress - start) / (end - start));

/** Stagger fraction for n elements that must all finish within progress = 1. */
export const staggerFor = (count: number, max: number, budget: number): number =>
  count > 1 ? Math.min(max, budget / (count - 1)) : 0;
