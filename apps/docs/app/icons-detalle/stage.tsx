"use client";
import { useEffect, useRef } from "react";
import { useTheme } from "../_landing/theme-toggle";
import { things } from "../_landing/things";
import { art } from "../_landing/art";
import { looks } from "./looks";

/** The drawing is made this much larger, and one point of each square is taken: no soft edges. */
const OVER = 3;
/** How far from the pointer color gets, in pixels of the page. */
const REACH = 95;
const EVERY = 3;

const noise = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The title's pieces in one of the looks, moving, with their colors where they are touched. */
export function Stage({ look }: { look: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const light = useTheme() === "light";
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    const its = looks[look];
    if (!canvas || !ctx || !its) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Squares are whole pixels of the screen, so how many a piece has follows from its size there.
    const cut = (wide: number) =>
      things.flatMap((thing, i) => {
        const drawing = thing.stop === 0 ? art[thing.make] : undefined;
        if (!drawing) return [];
        const across = (thing.w / 100) * wide;
        const cell = Math.max(1, Math.round(across / (drawing.w * its.detail)));
        const w = Math.round(across / cell);
        const h = Math.round((w * drawing.h) / drawing.w);
        const own = document.createElement("canvas");
        own.width = w * OVER;
        own.height = h * OVER;
        const pen = own.getContext("2d", { willReadFrequently: true });
        if (!pen) return [];
        pen.setTransform((w * OVER) / drawing.w, 0, 0, (h * OVER) / drawing.h, 0, 0);
        const chance = Float32Array.from({ length: w * h }, (_, n) => noise(n + i * 977));
        return [
          {
            ...{ thing, i, drawing, w, h, cell, pen, chance, drawnAt: -1 },
            color: new Uint8Array(w * h * 3),
            // Of each pixel: its gray, how much of its square it fills, and how much color it has.
            gray: new Float32Array(w * h),
            fill: new Float32Array(w * h),
            much: new Float32Array(w * h),
            image: new ImageData(w * cell, h * cell),
          },
        ];
      });
    type Piece = ReturnType<typeof cut>[number];
    let pieces: Piece[] = [];
    let cutAt = 0;

    const redraw = (p: Piece, time: number) => {
      const { w, h, pen, drawing, color } = p;
      pen.clearRect(0, 0, drawing.w, drawing.h);
      drawing.draw(pen, time, light);
      const from = pen.getImageData(0, 0, w * OVER, h * OVER).data;
      const middle = (x: number, y: number) =>
        ((y * OVER + (OVER >> 1)) * w * OVER + x * OVER + (OVER >> 1)) * 4;
      const step = 255 / (its.tones - 1);
      const differs = (one: number, x: number, y: number) => {
        if (x < 0 || y < 0 || x >= w || y >= h) return true;
        const two = middle(x, y);
        if ((from[two + 3] ?? 0) < 128) return true;
        // Only the side that stands out from the page has the line, or thin letters fill up.
        let [gap, over] = [0, 0];
        for (let k = 0; k < 3; k++) {
          const by = (from[one + k] ?? 0) - (from[two + k] ?? 0);
          gap += Math.abs(by);
          over += light ? -by : by;
        }
        return gap > 105 && over >= 0;
      };
      for (let n = 0; n < w * h; n++) {
        const [x, y] = [n % w, Math.floor(n / w)];
        const at = middle(x, y);
        if ((from[at + 3] ?? 0) < 128) {
          p.fill[n] = -1;
          continue;
        }
        const [r, g, b] = [from[at] ?? 0, from[at + 1] ?? 0, from[at + 2] ?? 0];
        color[n * 3] = Math.round(r / step) * step;
        color[n * 3 + 1] = Math.round(g / step) * step;
        color[n * 3 + 2] = Math.round(b / step) * step;
        const end =
          differs(at, x + 1, y) ||
          differs(at, x, y + 1) ||
          differs(at, x - 1, y) ||
          differs(at, x, y - 1);
        const bare = its.bare({ r, g, b, end, x, y }, light);
        p.gray[n] = bare.gray;
        p.fill[n] = bare.fill;
      }
    };

    let frame = 0;
    let before = 0;
    let began = 0;
    let mouse: { x: number; y: number } | null = null;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const time = performance.now() / 1000;
      began ||= time;
      const passed = Math.min(0.06, time - before);
      before = time;
      const dense = Math.min(2, window.devicePixelRatio);
      const [wide, tall] = [
        Math.round(canvas.clientWidth * dense),
        Math.round(canvas.clientHeight * dense),
      ];
      if (canvas.width !== wide || canvas.height !== tall) {
        canvas.width = wide;
        canvas.height = tall;
      }
      if (wide !== cutAt) {
        pieces = cut(wide);
        cutAt = wide;
      }
      ctx.clearRect(0, 0, wide, tall);
      const alone = Math.floor(time / EVERY) % pieces.length;
      const gain = 1 - Math.exp(-passed / 0.06);
      pieces.forEach((p, order) => {
        const { thing, i, w, h, cell, color, gray, fill, much, chance } = p;
        const tick = still ? 0 : Math.floor((time + i * 0.4) * 15);
        if (tick !== p.drawnAt) {
          redraw(p, still ? 2.2 : tick / 15 + i * 1.3);
          p.drawnAt = tick;
        }
        const out = new Uint32Array(p.image.data.buffer);
        out.fill(0);
        const float = still ? 0 : Math.sin(time * 0.7 + i * 2.1) * 5 * dense;
        const left = Math.round((0.5 + thing.x / 100) * wide - (w * cell) / 2);
        const top = Math.round((0.5 + thing.y / 100) * tall - (h * cell) / 2 + float);
        const most = its.apart && cell > 2 ? cell - Math.max(1, Math.round(cell * 0.12)) : cell;
        const swept = still || order !== alone ? -9 : ((time % EVERY) / EVERY) * 5;
        for (let n = 0; n < w * h; n++) {
          const [x, y] = [n % w, Math.floor(n / w)];
          const luck = chance[n] ?? 0;
          let has = much[n] ?? 0;
          let near = false;
          if (mouse) {
            const dx = (left + (x + 0.5) * cell) / dense - mouse.x;
            const dy = (top + (y + 0.5) * cell) / dense - mouse.y;
            const reach = REACH * (0.72 + luck * 0.28);
            near = dx * dx + dy * dy < reach * reach;
          }
          const along = x / w + y / h + luck * 0.25;
          if (near || (along < swept && along > swept - 2.6)) has += (1 - has) * gain;
          else has *= Math.exp(-passed / (0.12 + luck * 0.7));
          much[n] = has;
          const full = fill[n] ?? -1;
          if (full < 0) continue;
          const here = Math.min(1, Math.max(0, (time - began) * 1.6 - luck));
          const side = Math.round(most * (full + (1 - full) * has) * here);
          if (side < 1) continue;
          // In line drawings what fills in has only its color, never the gray.
          const mix = full === 0 ? 1 : has;
          const g = gray[n] ?? 0;
          const part = (k: number) => Math.round(g + ((color[n * 3 + k] ?? 0) - g) * mix);
          const paint = (255 << 24) | (part(2) << 16) | (part(1) << 8) | part(0);
          const inset = (cell - side) >> 1;
          for (let row = 0; row < side; row++) {
            const start = (y * cell + inset + row) * w * cell + x * cell + inset;
            out.fill(paint, start, start + side);
          }
        }
        ctx.putImageData(p.image, left, top);
      });
    };
    const move = (e: PointerEvent) => {
      const at = canvas.getBoundingClientRect();
      mouse = { x: e.clientX - at.left, y: e.clientY - at.top };
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    const watch = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      if (e?.isIntersecting) draw();
    });
    watch.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
    };
  }, [light, look]);
  return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 size-full" />;
}
