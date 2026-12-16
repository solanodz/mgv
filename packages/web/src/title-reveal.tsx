"use client";
import { TitleReveal as TitleRevealCore, type TitleRevealProps as CoreProps } from "@repo/core";
import { msToFrames, tokens } from "@repo/tokens";
import type { ReactElement } from "react";
import { useRevealProgress, type Trigger } from "./use-reveal-progress.js";

export type TitleRevealProps = Omit<CoreProps, "progress" | "scale"> & {
  /** What triggers the enter. Defaults to `inView` (once). */
  trigger?: Trigger;
  /** Only with `trigger="controlled"`. */
  progress?: number;
  /** Delay in ms before starting. */
  delayMs?: number;
};

/** Same duration as in video: 45 frames at 30 fps (tokens.duration.scene). */
export const TITLE_REVEAL_DURATION_MS = tokens.duration.scene.ms;
export const TITLE_REVEAL_DURATION_FRAMES = msToFrames(TITLE_REVEAL_DURATION_MS, tokens.fps);

export function TitleReveal({
  trigger = "inView",
  progress,
  delayMs,
  ...props
}: TitleRevealProps): ReactElement {
  const [ref, p] = useRevealProgress<HTMLDivElement>({
    trigger,
    durationMs: TITLE_REVEAL_DURATION_MS,
    progress,
    ...(delayMs === undefined ? {} : { delayMs }),
  });
  return (
    <div ref={ref}>
      <TitleRevealCore {...props} scale="web" progress={p} />
    </div>
  );
}
