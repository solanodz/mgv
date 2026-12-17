"use client";
import { useEffect, useRef } from "react";
import { useReduced } from "./use-reduced";

/**
 * The mark's 6 by 6 squares as a technical drawing: a board in line whose squares rise as blocks to
 * say what a section says. Only the face of a raised block is in color. A shape can change its mind
 * halfway, and the squares lift under a mouse.
 */
const N = 6;
const shapes = {
  level: ["......", "......", "......", "......", "......", "......"],
  fault: ["......", "......", "...#..", "......", "......", "......"],
  check: ["......", ".....#", ".#..##", ".####.", "..##..", "......"],
} as const;
type Shape = keyof typeof shapes;

/** How high a raised block stands, in squares, and how much more a mouse lifts what is under it. */
const RISE = 1.1;
const NEAR = 0.5;
/** How a block moves: it arrives quickly, with just enough spring to feel like a thing. */
const STIFF = 210;
const DAMP = 21;
/** From one corner to the other as a change passes over the board, in s. */
const PASS = 0.34;

/** The board is seen from the right and from above, with no perspective, as drawings are. */
const AZIMUTH = 0.5;
const HEIGHT = 0.42;
const across = { x: Math.cos(AZIMUTH), z: -Math.sin(AZIMUTH) };
const upward = {
  x: -Math.sin(AZIMUTH) * Math.sin(HEIGHT),
  y: Math.cos(HEIGHT),
  z: -Math.cos(AZIMUTH) * Math.sin(HEIGHT),
};
/** The whole picture, in squares, and where its middle is: raised blocks come down and left. */
const BOARD = 7.6;
const SHIFT = { x: 0.28, y: 0.3 };

const clamp = (x: number) => Math.min(1, Math.max(0, x));

/** What the drawing is made with, read from the page so that it follows the theme. */
const inks = {
  ground: "--bg",
  ink: "--text",
  rules: "--layer-rules",
  person: "--layer-person",
};
type Ink = keyof typeof inks;
type Rgb = number[];
const css = (c: Rgb, alpha = 1) => `rgba(${c.map(Math.round).join()},${alpha.toFixed(3)})`;

function palette(canvas: HTMLCanvasElement): Record<Ink, Rgb> {
  const read = (name: string) => {
    canvas.style.color = `var(${name})`;
    return (getComputedStyle(canvas).color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
  };
  const colors = Object.fromEntries(Object.entries(inks).map(([k, name]) => [k, read(name)]));
  canvas.style.color = "";
  return colors as Record<Ink, Rgb>;
}

type Block = {
  row: number;
  col: number;
  /** How far up it is: 0 on the board, 1 raised. */
  lift: number;
  speed: number;
  target: number;
  /** The color of its face while it is up; kept on the way down. */
  ink: Ink;
  rgb: Rgb;
  next: null | { in: number; shape: Shape };
};
type Board = { show: (shape: Shape, stays: boolean) => void; stop: () => void };

/** Draws the board on a canvas, and goes on drawing only while something in it moves. */
function start(canvas: HTMLCanvasElement, first: Shape): Board | null {
  const g = canvas.getContext("2d");
  if (!g) return null;
  let colors = palette(canvas);
  let shown = first;
  let still = true;
  let pointer: null | { x: number; y: number } = null;
  let raf = 0;
  let last = 0;
  let visible = true;

  const blocks = Array.from({ length: N * N }, (_, i): Block => {
    const ink = "ink";
    return {
      row: Math.floor(i / N),
      col: i % N,
      lift: 0,
      speed: 0,
      target: 0,
      ink,
      rgb: [...colors[ink]],
      next: null,
    };
  });
  // From the farthest to the nearest, so that each one covers what is behind it.
  blocks.sort((a, b) => a.col - a.row - (b.col - b.row));
  const delay = (b: Block) => ((b.row + b.col) / (2 * N - 2)) * PASS;

  const aim = (b: Block, shape: Shape) => {
    const up = shapes[shape][b.row]?.[b.col] === "#";
    b.target = up ? 1 : 0;
    if (!up) return;
    const ink = shape === "fault" ? "rules" : "person";
    // On the board it has no color to change from.
    if (b.lift < 0.1) b.rgb = [...colors[ink]];
    b.ink = ink;
  };
  const settle = () => {
    for (const b of blocks) {
      aim(b, shown);
      Object.assign(b, { lift: b.target, speed: 0, rgb: [...colors[b.ink]], next: null });
    }
  };
  settle();

  const reach = (b: Block) => {
    if (!pointer) return 0;
    const far = Math.hypot(b.col - 2.5 - pointer.x, 2.5 - b.row - pointer.y);
    // It ends for good a little way off: a square is either lifted or on the board.
    return (NEAR / RISE) * Math.max(0, Math.exp(-(far * far) / 1.3) - 0.08);
  };

  const draw = () => {
    const unit = canvas.width / BOARD;
    const at = (x: number, y: number, z: number): [number, number] => [
      canvas.width / 2 + unit * (x * across.x + z * across.z + SHIFT.x),
      canvas.height / 2 - unit * (x * upward.x + y * upward.y + z * upward.z + SHIFT.y),
    ];
    /** A face hides what is behind it, whatever the ground of the page is. */
    const face = (points: [number, number][], fill?: string) => {
      g.beginPath();
      for (const p of points) g.lineTo(...p);
      g.closePath();
      g.globalCompositeOperation = "destination-out";
      g.fillStyle = "#000";
      g.fill();
      g.globalCompositeOperation = "source-over";
      if (fill) {
        g.fillStyle = fill;
        g.fill();
      }
      g.stroke();
    };
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.lineJoin = "round";
    g.lineWidth = (canvas.clientWidth < 130 ? 1 : 1.25) * (canvas.width / canvas.clientWidth);
    for (const b of blocks) {
      const z = Math.max(0, b.lift) * RISE;
      const up = clamp(b.lift * 1.5);
      const [l, r] = [b.col - 3, b.col - 2];
      const [t, d] = [3 - b.row, 2 - b.row];
      // The board is drawn more quietly than what stands on it.
      const line = 0.42 + 0.58 * up;
      g.strokeStyle = css(
        colors.ink.map((c, k) => c * line + (colors.ground[k] ?? 0) * (1 - line)),
      );
      if (z > 0.01) {
        face([at(r, d, 0), at(r, t, 0), at(r, t, z), at(r, d, z)]);
        face([at(l, t, 0), at(r, t, 0), at(r, t, z), at(l, t, z)]);
      }
      const color = b.ink === "ink" ? 0 : clamp((b.lift - reach(b)) * 1.5);
      face([at(l, d, z), at(r, d, z), at(r, t, z), at(l, t, z)], css(b.rgb, color));
    }
  };

  const step = (dt: number) => {
    let moving = false;
    for (const b of blocks) {
      if (b.next) {
        b.next.in -= dt;
        moving = true;
        if (b.next.in <= 0) {
          aim(b, b.next.shape);
          b.next = null;
        }
      }
      const to = b.target + reach(b);
      b.speed += ((to - b.lift) * STIFF - b.speed * DAMP) * dt;
      b.lift += b.speed * dt;
      let off = 0;
      const want = colors[b.ink];
      b.rgb = b.rgb.map((c, k) => {
        const gap = (want[k] ?? 0) - c;
        off += Math.abs(gap);
        return c + gap * (1 - Math.exp(-dt * 13));
      });
      if (Math.abs(b.speed) + Math.abs(to - b.lift) > 0.004 || off > 1.5) moving = true;
    }
    return moving;
  };

  const frame = (now: number) => {
    raf = 0;
    let moving = false;
    // In steps short enough for the springs, whatever the screen's own pace.
    let left = Math.min(0.05, (now - last) / 1000);
    last = now;
    while (left > 0) {
      const dt = Math.min(left, 1 / 120);
      moving = step(dt);
      left -= dt;
    }
    draw();
    if (moving && visible) raf = requestAnimationFrame(frame);
  };
  const wake = () => {
    if (raf || !visible || still) return;
    last = performance.now() - 1000 / 120;
    raf = requestAnimationFrame(frame);
  };

  const size = new ResizeObserver(() => {
    const px = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2));
    if (!px || (canvas.width === px && canvas.height === px)) return;
    canvas.width = canvas.height = px;
    draw();
    wake();
  });
  size.observe(canvas);
  const seen = new IntersectionObserver((entries) => {
    // Scrolled past quickly, it hears of leaving and coming back at once: the last one is true.
    visible = entries.at(-1)?.isIntersecting ?? true;
    if (visible) wake();
  });
  seen.observe(canvas);
  const theme = new MutationObserver(() => {
    colors = palette(canvas);
    for (const b of blocks) b.rgb = [...colors[b.ink]];
    draw();
  });
  theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });

  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || still) return;
    const box = canvas.getBoundingClientRect();
    // Back from the picture to the board it is a picture of.
    const x = (((e.clientX - box.left) / box.width - 0.5) * BOARD - SHIFT.x) / across.x;
    const y = (0.5 - (e.clientY - box.top) / box.height) * BOARD - SHIFT.y;
    pointer = { x, y: (y - x * upward.x) / upward.y };
    wake();
  };
  const leave = () => {
    pointer = null;
    wake();
  };
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerleave", leave);

  return {
    show(shape, stays) {
      still = stays;
      const changed = shape !== shown;
      shown = shape;
      if (still) {
        cancelAnimationFrame(raf);
        raf = 0;
        settle();
        draw();
        return;
      }
      if (changed) for (const b of blocks) b.next = { in: delay(b), shape };
      wake();
    },
    stop() {
      cancelAnimationFrame(raf);
      size.disconnect();
      seen.disconnect();
      theme.disconnect();
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", leave);
    },
  };
}

/** The board saying `shape`. */
export function Blocks({ shape, className = "" }: { shape: Shape; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<Board | null>(null);
  const first = useRef(shape);
  const reduce = useReduced();

  useEffect(() => {
    if (!canvas.current) return;
    const made = start(canvas.current, first.current);
    board.current = made;
    return () => {
      made?.stop();
      board.current = null;
    };
  }, []);
  useEffect(() => {
    first.current = shape;
    board.current?.show(shape, reduce);
  }, [shape, reduce]);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className={`aspect-square shrink-0 select-none ${className}`}
    />
  );
}
