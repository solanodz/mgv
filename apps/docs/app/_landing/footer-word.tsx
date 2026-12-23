"use client";
import { useEffect, useRef } from "react";
import { useTheme } from "./theme-toggle";
import { useReduced } from "./use-reduced";

/** The mark in the same pixels, as tall as the name's letters: its shapes are in `@repo/tokens`. */
const mark = [
  "..........####..####..##........",
  "..........####..####..###.......",
  "..........####..####..####......",
  "..........####..####..#####.....",
  ".........####..####..#######....",
  ".........####..####..#######....",
  "...####..####..####..########...",
  "...####..####..####..#########..",
  "..####..####..####..###########.",
  "..####..####..####..############",
  "........####..####..###########.",
  ".......####..####..##########...",
  ".......####..####..#########....",
  ".......####..####..########.....",
  ".......####..####..######.......",
  "####..####..####..######........",
  "####..####..####..#####.........",
  "####..####..####..###...........",
  "####..####..####..##............",
] as const;
const MARK_W = 32;
/** The pixels left empty between the mark and the name. */
const GAP = 7;

/** The name in the pixels of the hero's things, standing on its last row. */
const name = [
  "..........................................................##..............###..................",
  ".........................................................####.............####.................",
  "..................................####...................####.............####.................",
  "..................................####...................####.............####.................",
  "..................................####....................##..............####.................",
  "..................................####....................................####.................",
  "....#######....####.......####..#########....########....####.....######..####......#######....",
  "..##########...####.......####..#########...##########...####....#############.....##########..",
  ".############..####.......####..#########..############..####...##############....############.",
  ".#####...#####.####.......####....####.....####....####..####...#####...######...####.....####.",
  "#####.....####.####.......####....####.....####..........####..####......#####...####......###.",
  "####...........####.......####....####.....########......####..####.......####..###############",
  "####...........####.......####....####......##########...####..####.......####..###############",
  "####...........####.......####....####.......##########..####..####.......####..###############",
  "####...........####.......####....####...........######..####..####.......####...###...........",
  "#####.....####.#####.....#####....####.....###......####.####..####......#####...####......###.",
  ".#####...#####..#####...#######...####.....####.....###..####...#####...#######..####.....####.",
  ".############...###############...########.############..####...################..############.",
  "..##########.....#########.####....#######..###########..####....#########..####...##########..",
  "....#######.......#######..####....#######...########....####.....#######...####....########...",
] as const;
const NAME_W = 95;
/** Both, the mark first, as in the nav: it is a row shorter, and stands on the same floor. */
const sign = name.map(
  (row, r) => (mark[r - name.length + mark.length] ?? "").padEnd(MARK_W + GAP, ".") + row,
);
const SIGN_W = MARK_W + GAP + NAME_W;

/** The canvas is this many pixels tall, and its floor is under this many of them. */
const ROWS = 33;
const FLOOR = 25;
/** As in the hero: how much of its place a pixel takes, and how far it makes way from. */
const FULL = 0.88;
const REACH = 90;
/**
 * The ink, and the blues a pixel can turn: soft ones around the site's own (--color-pick in
 * globals.css), near enough to the ink of each theme for the letters to stay whole.
 */
type Rgb = readonly [number, number, number];
const looks: Record<"light" | "dark", { ink: Rgb; blues: readonly Rgb[] }> = {
  dark: {
    ink: [250, 250, 250],
    blues: [
      [214, 228, 255],
      [184, 208, 255],
      [150, 186, 255],
      [118, 164, 255],
    ],
  },
  light: {
    ink: [0, 0, 0],
    blues: [
      [70, 104, 172],
      [96, 138, 218],
      [128, 168, 240],
      [166, 196, 252],
    ],
  },
};
/** How long a pixel takes to lose the blue, in ms: to a third of it. */
const COOL = 420;

const soft = (x: number, a: number, b: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const chance = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

type Dot = {
  x: number;
  y: number;
  turn: number;
  outX: number;
  outY: number;
  size: number;
  /** How blue it is: all of it as the shade or the pointer goes over, and less and less after. */
  heat: number;
};
/** Each pixel of the mark and the name, with its place on a floor `cols` wide. */
const spread = (cols: number) =>
  sign.flatMap((row, r) =>
    Array.from(row, (c, x): Dot | null => {
      if (c !== "#") return null;
      const n = r * SIGN_W + x;
      const y = FLOOR - name.length + r + 0.5;
      return {
        x: x + 0.5,
        y,
        outX: (chance(n) - 0.5) * 14,
        outY: -4 - chance(n * 3) * 14,
        turn: ((x + 0.5) / cols) * 0.55 + ((FLOOR - y) / FLOOR) * 0.2 + chance(n * 7) * 0.25,
        size: 0,
        heat: 0,
      };
    }).filter((d) => d !== null),
  );

/**
 * The mark and the name standing on the footer's line, in the hero's pixels. They fall into
 * place when it is first seen, a shade crosses them now and then, and they make way for a pointer;
 * both leave them a soft blue for a moment. It only draws while it is on screen; with reduced
 * motion it is drawn once, whole.
 */
export function FooterWord() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduce = useReduced();
  const theme = useTheme();
  /** When it was first seen: another theme draws it again, but doesn't bring it in again. */
  const since = useRef(0);

  useEffect(() => {
    const el = canvas.current;
    const room = el?.parentElement;
    const pen = el?.getContext("2d");
    if (!el || !room || !pen) return;
    let dots: Dot[] = [];
    let unit = 1;
    let pad = 0;
    let wide = 0;
    let tall = 0;
    let frame = 0;
    let last = 0;
    let seen = false;
    let at: { x: number; y: number } | null = null;
    const near = { x: 0, y: 0, on: 0 };
    const { ink, blues } =
      looks[document.documentElement.dataset.theme === "light" ? "light" : "dark"];
    const mix = (blue: Rgb, k: number) => {
      const [a, b, c] = ink.map((v, i) => Math.round(v + ((blue[i] ?? v) - v) * k));
      return `rgb(${String(a)} ${String(b)} ${String(c)})`;
    };

    const build = () => {
      const box = room.getBoundingClientRect();
      const dense = Math.min(window.devicePixelRatio, 2);
      wide = el.clientWidth;
      tall = el.clientHeight;
      if (!box.height || !wide) return;
      pad = box.left - el.getBoundingClientRect().left;
      el.width = Math.round(wide * dense);
      el.height = Math.round(tall * dense);
      pen.setTransform(dense, 0, 0, dense, 0, 0);
      // The room's proportions, set by the page's width, say how many pixels fit across.
      unit = box.height / ROWS;
      dots = spread(Math.round(box.width / unit));
    };

    const draw = (now: number) => {
      frame = 0;
      const passed = last ? Math.min(60, now - last) : 16;
      last = now;
      const pace = (ms: number) => (reduce ? 1 : 1 - Math.exp(-passed / ms));
      const [quick, slow, sized] = [pace(60), pace(130), pace(75)];
      if (at) {
        if (near.on < 0.01) [near.x, near.y] = [at.x, at.y];
        near.x += (at.x - near.x) * quick;
        near.y += (at.y - near.y) * quick;
      }
      near.on += ((at ? 1 : 0) - near.on) * slow;
      const cool = Math.exp(-passed / COOL);
      const time = now / 1000;
      const here = reduce ? 1 : since.current ? (now - since.current) / 1500 : 0;
      // A shade that crosses them from one side to the other, and rests.
      const wave = (time % 7) * 54 - 30;

      pen.clearRect(0, 0, wide, tall);
      for (const [n, d] of dots.entries()) {
        const off = Math.abs(d.x + d.y * 0.7 - wave) / 9;
        const over = !reduce && off < 1 && chance(n) > off;
        d.heat = over ? d.heat + (1 - d.heat) * slow : d.heat * cool;
        d.size += (1 - d.size) * sized;
        const come = soft(here, d.turn * 0.6, d.turn * 0.6 + 0.4);
        let x = pad + (d.x + d.outX * (1 - come)) * unit;
        let y = (d.y + d.outY * (1 - come)) * unit;
        let side = unit * FULL * d.size * come;
        if (near.on > 0.01) {
          const [ax, ay] = [x - near.x, y - near.y];
          const far = Math.hypot(ax, ay);
          if (far < REACH) {
            const push = (1 - far / REACH) ** 2 * near.on;
            d.heat = Math.max(d.heat, Math.min(1, push * 1.8));
            x += (ax / (far + 1)) * push * 16;
            y += (ay / (far + 1)) * push * 16;
            side *= 1 - push * 0.45;
          }
        }
        if (side < 0.3) continue;
        // Each pixel has a blue of its own, so what goes by is a range of them and not one color.
        pen.fillStyle = mix(blues[Math.floor(chance(n * 5) * blues.length)] ?? ink, d.heat);
        pen.fillRect(x - side / 2, y - side / 2, side, side);
      }
      if (seen && !reduce) wake();
      else last = 0;
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const move = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      at = { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const leave = () => {
      at = null;
    };
    const fit = new ResizeObserver(() => {
      build();
      wake();
    });
    fit.observe(room);
    const watch = new IntersectionObserver(
      (entries) => {
        // Several can come at once, when the page jumps: only the last is how it is now.
        const e = entries.at(-1);
        seen = e?.isIntersecting ?? false;
        if (e && e.intersectionRatio >= 0.4 && !since.current) since.current = performance.now();
        if (seen) wake();
      },
      { threshold: [0, 0.4] },
    );
    watch.observe(el);
    if (!reduce) {
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerleave", leave);
      el.addEventListener("pointercancel", leave);
    }
    return () => {
      cancelAnimationFrame(frame);
      fit.disconnect();
      watch.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointercancel", leave);
    };
  }, [reduce, theme]);

  return (
    <div className="relative">
      {/* The floor, from edge to edge: 25 of the 33 rows down. */}
      <div className="absolute inset-x-0 top-[75.76%] border-t border-border-strong" />
      <div className="mx-4 aspect-[136/33] sm:mx-8 lg:aspect-[158/33]">
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
      </div>
    </div>
  );
}
