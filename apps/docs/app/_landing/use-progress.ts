"use client";
import { useInView } from "motion/react";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useReduced } from "./use-reduced";

type Options = {
  /** Duration of one pass in ms. */
  ms: number;
  /** Cyclic items loop 0 → 1 without a hold. */
  cyclic?: boolean;
  /** Pause at the end before the next pass, in ms. Omit to play once. */
  hold?: number;
};

/**
 * Progress for a landing demo: it only runs while the element is on screen, it can be
 * paused and scrubbed, and with reduced motion it stays on the final state until asked.
 * `ref` is the element whose visibility decides whether it runs.
 */
export function useProgress(ref: RefObject<Element | null>, { ms, cyclic = false, hold }: Options) {
  const visible = useInView(ref, { margin: "0px 0px -10% 0px" });
  const reduce = useReduced();
  const [progress, setProgress] = useState(cyclic ? 0 : 1);
  const [playing, setPlaying] = useState(true);
  const [asked, setAsked] = useState(false);
  // Elapsed ms inside the current pass; `null` until the first time it is on screen.
  const at = useRef<number | null>(null);

  const run = visible && playing && (!reduce || asked);

  useEffect(() => {
    if (!run) return;
    at.current ??= 0;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      let t = (at.current ?? 0) + (now - last);
      last = now;
      if (cyclic) {
        t %= ms;
        setProgress(t / ms);
      } else if (hold === undefined) {
        if (t >= ms) {
          at.current = ms;
          setProgress(1);
          setPlaying(false);
          return;
        }
        setProgress(t / ms);
      } else {
        if (t >= ms + hold) t -= ms + hold;
        setProgress(Math.min(1, t / ms));
      }
      at.current = t;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [run, ms, cyclic, hold]);

  const play = useCallback(() => {
    if (at.current !== null && at.current >= ms && !cyclic) at.current = 0;
    setAsked(true);
    setPlaying(true);
  }, [ms, cyclic]);
  const pause = useCallback(() => {
    setPlaying(false);
  }, []);
  const replay = useCallback(() => {
    at.current = 0;
    setAsked(true);
    setPlaying(true);
  }, []);
  const seek = useCallback(
    (p: number) => {
      at.current = p * ms;
      setPlaying(false);
      setProgress(p);
    },
    [ms],
  );

  return {
    progress,
    playing: run,
    play,
    pause,
    replay,
    seek,
  };
}
