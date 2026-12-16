import type { ReactElement } from "react";
import type { Scale } from "../shared.js";

/**
 * Contract for each loader kind. All are pure, cyclic functions of `progress`:
 * `progress` 0 and 1 look the same. A cycle lasts `LOADER_LOOP_MS` (2.4 s); a kind that wants
 * to go faster does a whole number of turns within the cycle.
 */
export type LoaderKindProps = {
  /** Side of the loader's box, in px (already scaled for web or video). */
  box: number;
  /** Stroke or fill color (a CSS var: `var(--text)`, `var(--muted)`, `var(--accent)`). */
  color: string;
  /** Optional text. Only the text kinds draw it (scramble, percent); the rest ignore it. */
  label?: string | undefined;
  scale: Scale;
  progress: number;
};

export type LoaderKind = (props: LoaderKindProps) => ReactElement;

export const LOADER_LOOP_MS = 2400;

/** 0..1 phase of a cycle, repeated `n` times within `progress` (n an integer). */
export const phase = (progress: number, n = 1): number => {
  const v = progress * n;
  return v - Math.floor(v);
};
