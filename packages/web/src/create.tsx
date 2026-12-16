"use client";
import type { Timing } from "@repo/core";
import { tokens } from "@repo/tokens";
import type { CSSProperties, ReactElement } from "react";
import { useRevealProgress, type Trigger } from "./use-reveal-progress.js";

export type WebAdapterProps = {
  /** What triggers the enter. Defaults to `inView` (once); backgrounds use `mount`. */
  trigger?: Trigger;
  /** Only with `trigger="controlled"`. */
  progress?: number;
  /** Delay in ms before starting. */
  delayMs?: number;
};

type CoreProps = { progress: number; scale?: "web" | "video" };

/** Core frames → ms at the tokens' fps. Same duration on web and in video. */
export const framesToMs = (frames: number): number => (frames * 1000) / tokens.fps;

/**
 * Creates the web adapter for a pure component: passes it `scale="web"` and a progress
 * driven by Motion according to its timing.
 */
export function createWebAdapter<P extends CoreProps>(
  Component: (props: P) => ReactElement,
  timing: Timing,
  displayName: string,
) {
  const span = timing.mode === "span";
  // Loaders (`loop`) repeat like a background, but only take up their own space.
  const cyclic = span || timing.mode === "loop";
  const wrapper: CSSProperties | undefined = span ? { position: "absolute", inset: 0 } : undefined;

  function WebAdapter({
    trigger = cyclic ? "mount" : "inView",
    progress,
    delayMs,
    ...props
  }: Omit<P, "progress" | "scale"> & WebAdapterProps): ReactElement {
    const [ref, p] = useRevealProgress<HTMLDivElement>({
      trigger,
      durationMs: framesToMs(timing.enterFrames),
      driver: timing.driver,
      loopMs: cyclic ? timing.webLoopMs : undefined,
      progress,
      ...(delayMs === undefined ? {} : { delayMs }),
    });
    const coreProps = { ...props, scale: "web", progress: p } as unknown as P;
    return (
      <div ref={ref} style={wrapper}>
        <Component {...coreProps} />
      </div>
    );
  }
  WebAdapter.displayName = displayName;
  return WebAdapter;
}
