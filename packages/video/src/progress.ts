import { clamp01, type Timing } from "@repo/core";
import { springs } from "@repo/tokens";
import { spring } from "remotion";

/** Linear progress 0 → 1 over `durationInFrames`. The component applies the curve. */
export function frameProgress(frame: number, durationInFrames: number): number {
  return durationInFrames <= 0 ? 1 : clamp01(frame / durationInFrames);
}

/** A component's progress by its timing: linear enter, soft spring or the whole item. */
export function itemProgress(
  frame: number,
  timing: Timing,
  itemDurationInFrames: number,
  fps: number,
): number {
  if (timing.mode === "span") return frameProgress(frame, itemDurationInFrames);
  if (timing.mode === "loop") {
    // `webLoopMs` cycle in video too: the loader spins at the same speed as on the web.
    const loop = Math.max(1, Math.round(((timing.webLoopMs ?? 1000) * fps) / 1000));
    return (frame % loop) / loop;
  }
  if (timing.driver === "spring-soft") {
    return clamp01(spring({ frame, fps, config: springs.soft }));
  }
  return frameProgress(frame, timing.enterFrames);
}
