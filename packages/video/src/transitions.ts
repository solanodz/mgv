import { clamp01, easeInOut, easeOut, round3 } from "@repo/core";
import { TRANSITION_IN_FRAMES, TRANSITION_OUT_FRAMES, type Transition } from "@repo/schema";
import type { CSSProperties } from "react";

function phaseStyle(kind: Transition, visible: number, phase: "in" | "out"): CSSProperties {
  const hidden = 1 - visible;
  switch (kind) {
    case "none":
      return {};
    case "fade":
      return { opacity: round3(visible) };
    case "slide-up":
      return {
        opacity: round3(visible),
        transform: `translateY(${round3((phase === "in" ? 1 : -1) * hidden * 48)}px)`,
      };
    case "wipe":
      return {
        clipPath:
          phase === "in"
            ? `inset(0 ${round3(hidden * 100)}% 0 0)`
            : `inset(0 0 0 ${round3(hidden * 100)}%)`,
      };
  }
}

/**
 * Transition style of an item at a frame (relative to its start).
 * Enter with ease-out; shorter exit with ease-in-out. Never ease-in.
 */
export function transitionStyle(
  transitionIn: Transition,
  transitionOut: Transition,
  frame: number,
  durationInFrames: number,
): CSSProperties {
  const remaining = durationInFrames - frame;
  if (transitionOut !== "none" && remaining <= TRANSITION_OUT_FRAMES) {
    const visible = easeInOut(clamp01((remaining - 1) / TRANSITION_OUT_FRAMES));
    return phaseStyle(transitionOut, visible, "out");
  }
  if (transitionIn !== "none" && frame < TRANSITION_IN_FRAMES) {
    return phaseStyle(transitionIn, easeOut(clamp01(frame / TRANSITION_IN_FRAMES)), "in");
  }
  return {};
}
