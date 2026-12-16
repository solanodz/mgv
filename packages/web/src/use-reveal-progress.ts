"use client";
import type { Timing } from "@repo/core";
import { springs } from "@repo/tokens";
import {
  animate,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
} from "motion/react";
import { useEffect, useRef, useState, type RefObject } from "react";

export type Trigger = "mount" | "inView" | "controlled";

export type RevealOptions = {
  trigger: Trigger;
  /** Enter duration in ms (for `driver: "linear"`). */
  durationMs: number;
  /** How it advances: linear (the component applies the curve) or the tokens' soft spring. */
  driver?: Timing["driver"];
  /** If set, progress loops 0 → 1 with this period (backgrounds). */
  loopMs?: number | undefined;
  /** Delay before starting, in ms. */
  delayMs?: number;
  /** External progress when `trigger` is `controlled`. */
  progress?: number | undefined;
};

/**
 * Drives a 0 → 1 progress with Motion, the same way the video adapter drives it with the frame.
 * With reduced motion it jumps to the final state (or stays still, if it's a loop).
 */
export function useRevealProgress<T extends Element>({
  trigger,
  durationMs,
  driver = "linear",
  loopMs,
  delayMs = 0,
  progress: controlled,
}: RevealOptions): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const reduce = useReducedMotion();
  const value = useMotionValue(0);
  const [progress, setProgress] = useState(0);
  useMotionValueEvent(value, "change", setProgress);

  const active = trigger === "mount" || (trigger === "inView" && inView);

  useEffect(() => {
    if (!active) return;
    if (reduce) {
      value.set(loopMs ? 0 : 1);
      return;
    }
    const controls = loopMs
      ? animate(value, [0, 1], { duration: loopMs / 1000, ease: "linear", repeat: Infinity })
      : driver === "spring-soft"
        ? animate(value, 1, { type: "spring", ...springs.soft, delay: delayMs / 1000 })
        : animate(value, 1, {
            duration: durationMs / 1000,
            delay: delayMs / 1000,
            ease: "linear",
          });
    return () => {
      controls.stop();
    };
  }, [active, reduce, value, durationMs, delayMs, driver, loopMs]);

  return [ref, trigger === "controlled" ? (controlled ?? 0) : progress];
}
