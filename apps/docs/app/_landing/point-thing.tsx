import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { art } from "./art";
import type { Maker } from "./things";

/** The hero draws its things again this many times a second, and so does the film. */
const TICKS = 15;
/** Pixels for each unit a thing is drawn in, and how much larger it is drawn to take them. */
const DETAIL = 1.15;
const OVER = 3;

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const soft = (x: number, a: number, b: number) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
/** A number from 0 to 1 that is always the same for the same pixel. */
const chance = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

const gridOf = (make: Maker, detail = DETAIL) => {
  const { w, h } = art[make];
  const across = Math.round(w * detail);
  return { across, down: Math.round((across * h) / w) };
};
/** The room a thing takes, in px of the film, when each of its pixels is `cell` wide. */
export const roomFor = (make: Maker, cell: number, detail?: number) => {
  const { across, down } = gridOf(make, detail);
  return { width: across * cell, height: down * cell };
};

/** What a note did to the thing's ink, and whether it stands on something light. */
export const Tone = createContext<{
  light: boolean;
  lit?: boolean | undefined;
  color?: string | undefined;
}>({
  light: false,
});

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/**
 * One of the hero's things in the film: the same drawing, in the same grays. In the hero its pixels
 * are worked out in the graphics card from the scroll and the pointer (scene.ts); here all of it
 * follows from the time, so that every frame is always the same.
 */
export function Thing({
  make,
  cell,
  detail,
  t,
  come = 1,
  sweep,
}: {
  make: Maker;
  cell: number;
  /** For what is very large: more pixels, so that they are no larger than the others'. */
  detail?: number;
  /** Seconds into what the thing does. */
  t: number;
  /** From in pieces, 0, to together, 1. */
  come?: number;
  /** Seconds since its color began to go over it. */
  sweep?: number;
}) {
  const { light, lit, color } = useContext(Tone);
  const canvas = useRef<HTMLCanvasElement>(null);
  const source = useRef<CanvasRenderingContext2D | null>(null);
  const { across: w, down: h } = gridOf(make, detail);
  // Room around it for the pixels that are still on their way.
  const pad = Math.ceil(w * 0.3);
  const wide = w + pad * 2;
  const tall = h + pad * 2;

  // Some have words in them, in the page's type.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let on = true;
    void Promise.all(
      ['700 12px "Geist Mono"', '800 28px "Funnel Display"'].map((f) => document.fonts.load(f)),
    ).then(
      () => {
        if (on) setReady(true);
      },
      () => undefined,
    );
    return () => {
      on = false;
    };
  }, []);

  const tick = Math.floor(Math.max(0, t) * TICKS + 0.001) / TICKS;
  // Past the end of the sweep nothing changes, and before it neither.
  const passing = lit || sweep === undefined || sweep < 0 || sweep > 3 ? -1 : sweep;
  useLayoutEffect(() => {
    const pen = canvas.current?.getContext("2d");
    if (!pen) return;
    if (!source.current) {
      const own = document.createElement("canvas");
      own.width = w * OVER;
      own.height = h * OVER;
      source.current = own.getContext("2d", { willReadFrequently: true });
      source.current?.scale((w * OVER) / art[make].w, (h * OVER) / art[make].h);
    }
    const from = source.current;
    if (!from) return;
    from.clearRect(0, 0, art[make].w, art[make].h);
    art[make].draw(from, tick, light);
    const real = from.getImageData(0, 0, w * OVER, h * OVER).data;
    const image = pen.createImageData(wide, tall);
    const out = image.data;
    const tint = color ? rgb(color) : null;

    for (let n = 0; n < w * h; n++) {
      const x = n % w;
      const y = Math.floor(n / w);
      const at = ((y * OVER + 1) * w * OVER + x * OVER + 1) * 4;
      if ((real[at + 3] ?? 0) < 128) continue;
      const [a, b, c] = [chance(n * 3), chance(n * 3 + 1), chance(n * 3 + 2)];
      let [left, top] = [x, y];
      if (come < 1) {
        // From left to right, and from below, each a little when it wants: as in the hero.
        const turn = (x / w) * 0.45 + (1 - y / h) * 0.2 + c * 0.35;
        const here = soft(come, turn * 0.5, turn * 0.5 + 0.5);
        if (here < 0.2) continue;
        const [ox, oy] = [x + 0.5 - w / 2, y + 0.5 - h / 2];
        left += Math.round((ox * (0.5 + a * 1.1) + (b - 0.5) * 0.47 * w) * (1 - here));
        top += Math.round((oy * (0.5 + b * 1.1) + (a - 0.5) * 0.47 * w) * (1 - here));
      }
      left += pad;
      top += pad;
      if (left < 0 || top < 0 || left >= wide || top >= tall) continue;

      const ink = [real[at] ?? 0, real[at + 1] ?? 0, real[at + 2] ?? 0];
      const [r = 0, g = 0, bl = 0] = ink.map((v) => v / 255);
      const eye = (r * 0.3 + g * 0.59 + bl * 0.11) * 0.65 + Math.max(r, g, bl) * 0.35;
      const gray = Math.round(clamp((eye - 0.5) * 1.35 + 0.52) * 11) / 11;
      let much = lit ? 1 : 0;
      if (passing >= 0) {
        const since = passing - (x / w + y / h) * 0.35 - c * 0.08;
        much = clamp(since / 0.12) * (1 - clamp((since - 0.9) / (0.25 + c * 0.7)));
      }
      const to = (top * wide + left) * 4;
      for (let i = 0; i < 3; i++) {
        const plain = tint ? (tint[i] ?? 0) * (0.22 + gray * 0.78) : 14 + gray * 241;
        out[to + i] = plain + ((ink[i] ?? 0) - plain) * much;
      }
      out[to + 3] = 255;
    }
    pen.putImageData(image, 0, 0);
  }, [make, w, h, wide, tall, pad, tick, light, lit, color, come, passing, ready]);

  return (
    <canvas
      ref={canvas}
      width={wide}
      height={tall}
      style={{
        position: "absolute",
        left: -pad * cell,
        top: -pad * cell,
        width: wide * cell,
        height: tall * cell,
        // The site's reset holds a canvas to the width of its box, and this one goes past it.
        maxWidth: "none",
        imageRendering: "pixelated",
        pointerEvents: "none",
      }}
    />
  );
}

const COLS = 48;
const ROWS = 27;
/** The ground of a scene coming in over the last one, square by square. */
export function Squares({ color, k }: { color: string; k: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const pen = canvas.current?.getContext("2d");
    if (!pen) return;
    pen.clearRect(0, 0, COLS, ROWS);
    pen.fillStyle = color;
    for (let n = 0; n < COLS * ROWS; n++) {
      const [x, y] = [n % COLS, Math.floor(n / COLS)];
      const turn = (x / COLS) * 0.5 + (1 - y / ROWS) * 0.2 + chance(n) * 0.3;
      if (turn < k) pen.fillRect(x, y, 1, 1);
    }
  }, [color, k]);
  if (k >= 1) return <div style={{ position: "absolute", inset: 0, background: color }} />;
  return (
    <canvas
      ref={canvas}
      width={COLS}
      height={ROWS}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        imageRendering: "pixelated",
      }}
    />
  );
}
