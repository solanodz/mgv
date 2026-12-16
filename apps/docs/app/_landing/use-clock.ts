"use client";
import { useInView } from "motion/react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useReduced } from "./use-reduced";

/**
 * Milliseconds elapsed while `ref` is on screen: one clock several items can share.
 * It pauses off screen and resumes where it was. With reduced motion it returns `null`
 * and the caller shows a finished state. While `on` is false it doesn't tick at all.
 */
export function useClock(ref: RefObject<Element | null>, on = true): number | null {
  const visible = useInView(ref);
  const reduce = useReduced();
  const [t, setT] = useState(0);
  const elapsed = useRef(0);

  useEffect(() => {
    if (!on || !visible || reduce) return;
    const start = performance.now() - elapsed.current;
    let raf = 0;
    const tick = (now: number) => {
      elapsed.current = now - start;
      setT(elapsed.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [on, visible, reduce]);

  return reduce ? null : t;
}

/**
 * Progress for an entrance that must not freeze at the end: it plays 0 → 1 once in `ms`,
 * then keeps cycling `from` → 1 at the same speed. Pick `from` so that stretch loops cleanly.
 */
export function loopTail(t: number | null, ms: number, from: number): number {
  if (t === null) return 1;
  const p = t / ms;
  return p <= 1 ? Math.max(0, p) : from + ((p - 1) % (1 - from));
}
