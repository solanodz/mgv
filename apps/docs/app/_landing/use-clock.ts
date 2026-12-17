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
