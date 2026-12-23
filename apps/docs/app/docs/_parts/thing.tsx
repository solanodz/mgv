"use client";
import { useEffect, useRef } from "react";
import { sprite } from "../../_landing/sprite";
import { useTheme } from "../../_landing/theme-toggle";
import type { Maker } from "../../_landing/things";
import { useReduced } from "../../_landing/use-reduced";

/** The side of each of its pixels on the page. */
const CELL = 1.5;

/**
 * One of the landing's things, in its colors and as large as `size` along its longer side. `always`
 * moves while it is on screen; the others wait still, and move while what holds them (the closest
 * link or `data-holds-thing`) is pointed at.
 */
export function Thing({
  make,
  size,
  always = false,
}: {
  make: Maker;
  size: number;
  always?: boolean;
}) {
  const room = useRef<HTMLSpanElement>(null);
  const light = useTheme() === "light";
  const reduce = useReduced();

  useEffect(() => {
    const el = room.current;
    if (!el) return;
    const it = sprite(make, Math.round(size / CELL));
    it.el.style.cssText = `width:${String(it.w * CELL)}px;height:${String(it.h * CELL)}px;image-rendering:pixelated`;
    el.replaceChildren(it.el);
    let frame = 0;
    let from = 0;
    const tick = (ms: number) => {
      from ||= ms;
      it.paint(it.rest + (ms - from) / 1000, light);
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      from = 0;
      it.paint(it.rest, light);
    };
    const go = () => {
      if (!frame && !reduce) frame = requestAnimationFrame(tick);
    };
    stop();

    const holder = el.closest("a, [data-holds-thing]");
    const watch = new IntersectionObserver((entries) => {
      if (entries.at(-1)?.isIntersecting) go();
      else stop();
    });
    if (always) watch.observe(el);
    else {
      holder?.addEventListener("pointerenter", go);
      holder?.addEventListener("pointerleave", stop);
      holder?.addEventListener("focus", go);
      holder?.addEventListener("blur", stop);
    }
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      holder?.removeEventListener("pointerenter", go);
      holder?.removeEventListener("pointerleave", stop);
      holder?.removeEventListener("focus", go);
      holder?.removeEventListener("blur", stop);
    };
  }, [make, size, always, light, reduce]);

  return (
    <span
      ref={room}
      aria-hidden="true"
      className="grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
    />
  );
}
