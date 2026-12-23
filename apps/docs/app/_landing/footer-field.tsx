"use client";
import { useEffect, useRef } from "react";
import { useTheme } from "./theme-toggle";
import { useReduced } from "./use-reduced";

const BLUE = "#1a6dff";
/** How long a cell the pointer went over takes to cool, in ms: to a third of what it was. */
const COOL = 900;

/** A fixed pseudo-random number in 0..1 for a cell. */
const noise = (x: number, y: number) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const clamp = (x: number) => Math.min(1, Math.max(0, x));

type Cell = {
  x: number;
  y: number;
  /** How large it rests, as a share of its place. */
  rest: number;
  /** When it comes up, as a share of the scroll. */
  from: number;
  heat: number;
};

/**
 * The name, as wide as the page and made of the logo's cells. They come up as the page's end
 * does, and swell where a pointer goes over them, warm, and cool behind it. A press sends a ring
 * out. When nothing happens nothing is drawn.
 */
export function NameField() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduce = useReduced();
  const theme = useTheme();

  useEffect(() => {
    const el = canvas.current;
    const pen = el?.getContext("2d");
    if (!el || !pen) return;
    let cells: Cell[] = [];
    let pitch = 10;
    let grown = reduce ? 1 : 0;
    let frame = 0;
    let last = 0;
    let gone = false;
    let at: { x: number; y: number } | null = null;
    let rings: { x: number; y: number; born: number }[] = [];
    const ink = getComputedStyle(el).color;

    const build = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio, 2);
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      pen.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cols = w < 640 ? 62 : 118;
      pitch = w / cols;
      const rows = Math.ceil(h / pitch);
      // The word is drawn small, a few dots to a cell, to know how much of each cell is letter.
      const fine = 4;
      const word = document.createElement("canvas");
      word.width = cols * fine;
      word.height = rows * fine;
      const ctx = word.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      const face = getComputedStyle(el).fontFamily;
      ctx.font = `700 100px ${face}`;
      ctx.letterSpacing = "-4px";
      const m = ctx.measureText("cutside");
      const wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
      const size = (word.width / wide) * 100;
      ctx.font = `700 ${String(size)}px ${face}`;
      ctx.letterSpacing = `${String(size * -0.04)}px`;
      const own = ctx.measureText("cutside");
      ctx.fillText(
        "cutside",
        own.actualBoundingBoxLeft,
        ctx.measureText("v").actualBoundingBoxAscent + fine * 2,
      );
      const { data } = ctx.getImageData(0, 0, word.width, word.height);
      cells = [];
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          let sum = 0;
          for (let j = 0; j < fine; j++)
            for (let i = 0; i < fine; i++)
              sum += data[((y * fine + j) * word.width + x * fine + i) * 4 + 3] ?? 0;
          const cover = sum / (fine * fine * 255);
          if (cover < 0.3) continue;
          const down = y / rows;
          cells.push({
            x,
            y,
            rest: 0.34 + 0.4 * down + 0.22 * noise(x, y),
            from: 0.62 * (0.55 * down + 0.45 * noise(y, x)),
            heat: 0,
          });
        }
      }
    };

    const draw = (now: number) => {
      frame = 0;
      const dt = Math.min(64, last ? now - last : 16);
      last = now;
      const box = el.getBoundingClientRect();
      // All there once most of it is on screen, so the very end of the page is never half done.
      const goal = reduce ? 1 : clamp((window.innerHeight - box.top) / (box.height * 0.92));
      grown += (goal - grown) * (1 - Math.exp(-dt / 140));
      if (Math.abs(goal - grown) < 0.002) grown = goal;
      rings = rings.filter((r) => now - r.born < 1600);
      const cool = Math.exp(-dt / COOL);
      const reach = pitch * 7;
      let warm = false;
      pen.clearRect(0, 0, el.clientWidth, el.clientHeight);
      for (const c of cells) {
        const cx = (c.x + 0.5) * pitch;
        const cy = (c.y + 0.5) * pitch;
        c.heat *= cool;
        if (at) c.heat = Math.max(c.heat, clamp(1.25 - Math.hypot(cx - at.x, cy - at.y) / reach));
        for (const r of rings) {
          const age = now - r.born;
          const off = Math.abs(Math.hypot(cx - r.x, cy - r.y) - age * 0.9) / (pitch * 3);
          if (off < 1) c.heat = Math.max(c.heat, (1 - off) * (1 - age / 1600));
        }
        if (c.heat < 0.01) c.heat = 0;
        else warm = true;
        const k = clamp((grown - c.from) / 0.38);
        const come = 1 - (1 - k) ** 3;
        const side = pitch * come * (c.rest + (1 - c.rest) * c.heat);
        if (side < 0.3) continue;
        pen.fillStyle = c.heat > 0.34 + 0.6 * noise(c.x + 7, c.y) ? BLUE : ink;
        pen.fillRect(cx - side / 2, cy - side / 2, side + 0.3, side + 0.3);
      }
      if (warm || at || rings.length || grown !== goal) wake();
      else last = 0;
    };
    const wake = () => {
      if (!frame && !gone) frame = requestAnimationFrame(draw);
    };

    const place = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const move = (e: PointerEvent) => {
      at = place(e);
      wake();
    };
    const leave = () => {
      at = null;
    };
    const press = (e: PointerEvent) => {
      rings.push({ ...place(e), born: performance.now() });
      wake();
    };
    const fit = new ResizeObserver(() => {
      build();
      wake();
    });
    // The word can't be measured before its face is here.
    void document.fonts.load(`700 100px ${getComputedStyle(el).fontFamily}`, "cutside").then(() => {
      if (!gone) fit.observe(el);
    });
    const seen = new IntersectionObserver(wake);
    seen.observe(el);
    if (!reduce) {
      window.addEventListener("scroll", wake, { passive: true });
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerdown", press);
      el.addEventListener("pointerleave", leave);
      el.addEventListener("pointercancel", leave);
    }
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      fit.disconnect();
      seen.disconnect();
      window.removeEventListener("scroll", wake);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", press);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointercancel", leave);
    };
  }, [reduce, theme]);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className="block aspect-[100/33] w-full font-display text-text"
    />
  );
}
