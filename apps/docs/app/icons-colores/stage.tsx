"use client";
import { useEffect, useRef } from "react";
import { drawn, sizes } from "../_landing/pixels";
import { useTheme } from "../_landing/theme-toggle";
import { things } from "../_landing/things";
import { looks, plain } from "./paint";

const hero = things.filter((t) => t.stop === 0);
const rgb = (hex: string) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16));

/** The title's pieces, moving as they do on the page, in one of the looks. */
export function Stage({ look }: { look: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const light = useTheme() === "light";
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    const its = looks[look];
    if (!canvas || !ctx || !its) return;
    const all = hero.map((thing, i) => {
      const { w, h } = sizes(thing.make);
      return { thing, i, w, h, now: new Float32Array(w * h * 5) };
    });
    let frame = 0;
    let before = 0;
    let mouse: { x: number; y: number } | null = null;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const time = performance.now() / 1000;
      const passed = Math.min(0.06, time - before);
      before = time;
      const pace = 1 - Math.exp(-passed / 0.07);
      const [wide, tall] = [canvas.clientWidth, canvas.clientHeight];
      const dense = Math.min(2, window.devicePixelRatio);
      if (canvas.width !== Math.round(wide * dense)) {
        canvas.width = Math.round(wide * dense);
        canvas.height = Math.round(tall * dense);
      }
      ctx.setTransform(dense, 0, 0, dense, 0, 0);
      ctx.clearRect(0, 0, wide, tall);
      const alone = Math.floor(time / 2.4) % hero.length;
      for (const { thing, i, w, h, now } of all) {
        const mine = Math.floor((time + i * 0.83) * 15) / 15;
        const inks = drawn(thing.make, mine);
        const unit = ((thing.w / 100) * wide) / w;
        const left = (0.5 + thing.x / 100) * wide - (w * unit) / 2;
        const top =
          (0.5 + thing.y / 100) * tall -
          (h * unit) / 2 +
          Math.sin(time * 0.7 + i * 2.1) * unit * 0.6;
        for (let n = 0; n < inks.length; n++) {
          const ink = inks[n] ?? 0;
          const at = n * 5;
          const [x, y] = [n % w, Math.floor(n / w)];
          const [px, py] = [left + (x + 0.5) * unit, top + (y + 0.5) * unit];
          const size = (now[at] ?? 0) + ((ink ? 1 : 0) - (now[at] ?? 0)) * pace;
          now[at] = size;
          // Where only what is touched has color: near the mouse, or in a sweep over one piece.
          let much = 1;
          if (its.touched) {
            const near = mouse ? 1 - Math.hypot(px - mouse.x, py - mouse.y) / 120 : 0;
            const into = (time % 2.4) / 2.4;
            const swept = i === alone && x / w + y / h < into * 5 && x / w + y / h > into * 5 - 2.9;
            const to = near > 0 || swept ? 1 : 0;
            much = (now[at + 4] ?? 0) + (to - (now[at + 4] ?? 0)) * pace * 0.6;
            now[at + 4] = much;
          }
          if (ink) {
            const pixel = { make: thing.make, i, x, y, w, h, ink };
            const [to, bare] = [rgb(its.paint(pixel, light)), rgb(plain(pixel, light))];
            for (let c = 0; c < 3; c++) {
              const goal = (bare[c] ?? 0) + ((to[c] ?? 0) - (bare[c] ?? 0)) * much;
              const was = now[at + 1 + c] ?? 0;
              now[at + 1 + c] = size < 0.2 ? goal : was + (goal - was) * pace;
            }
          }
          const side = unit * 0.88 * size;
          if (side < 0.3) continue;
          ctx.fillStyle = `rgb(${String(now[at + 1])} ${String(now[at + 2])} ${String(now[at + 3])})`;
          ctx.fillRect(px - side / 2, py - side / 2, side, side);
        }
      }
    };
    const move = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      mouse = { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    window.addEventListener("pointermove", move, { passive: true });
    const watch = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      if (e?.isIntersecting) draw();
    });
    watch.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      window.removeEventListener("pointermove", move);
    };
  }, [light, look]);
  return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 size-full" />;
}
