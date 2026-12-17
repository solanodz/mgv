"use client";
import { useEffect, useRef } from "react";
import { useReduced } from "./use-reduced";

/**
 * A square of dots that swell to say what a section says: six squares by six, like the mark, each
 * of nine dots. It is in ink, and a color always means something: a fault is the rules' red, a yes
 * the person's green. A shape can change its mind halfway.
 */
const SIDE = 18;
/** The whole board, in dots: the ones at its edge have room to swell. */
const BOARD = SIDE + 0.3;

/** How wide a dot is, out of the space it has: at rest, in a shape, and how far a mouse swells it. */
const SMALL = 0.22;
const FULL = 0.88;
const NEAR = 0.5;

/** How a dot moves: it arrives quickly, with just enough spring to feel like a thing. */
const STIFF = 240;
const DAMP = 22;
/** From one corner to the other as a change passes over the board, in s. */
const PASS = 0.34;
/** A beat leaves the middle as a ring: how far it goes each second, and how wide it is. */
const RING = 2.6;
const WIDE = 0.2;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** How far a point is from the line between two others. */
const away = (
  x: number,
  y: number,
  [ax, ay, bx, by]: readonly [number, number, number, number],
) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};

/** How far inside each shape a point is, on a board that goes from -1 to 1, y down. */
const shapes = {
  level: () => -1,
  play: (x: number, y: number) => Math.min(x + 0.57, (0.8 - x) * 0.5 - Math.abs(y) * 0.87),
  pause: (x: number, y: number) =>
    Math.min(0.21 - Math.abs(Math.abs(x) - 0.47), 0.69 - Math.abs(y)),
  // One square of the mark, whole.
  fault: (x: number, y: number) => 0.16 - Math.max(Math.abs(x - 3 / 17), Math.abs(y + 3 / 17)),
  check: (x: number, y: number) =>
    0.15 - Math.min(away(x, y, [-0.62, 0.06, -0.18, 0.5]), away(x, y, [-0.18, 0.5, 0.66, -0.42])),
};
type Shape = keyof typeof shapes;

/** What the board is drawn with, read from the page so that it follows the theme. */
const inks = {
  ink: "--text",
  fault: "--code-property",
  check: "--success",
};
type Ink = keyof typeof inks;
type Rgb = number[];

function palette(canvas: HTMLCanvasElement): Record<Ink, Rgb> {
  const read = (name: string) => {
    canvas.style.color = `var(${name})`;
    return (getComputedStyle(canvas).color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
  };
  const colors = Object.fromEntries(Object.entries(inks).map(([k, name]) => [k, read(name)]));
  canvas.style.color = "";
  return colors as Record<Ink, Rgb>;
}

type Dot = {
  x: number;
  y: number;
  size: number;
  speed: number;
  target: number;
  ink: Ink;
  rgb: Rgb;
  /** What it says, and what it says next, when the change reaches it. */
  shape: Shape;
  next: null | { in: number; shape: Shape };
};
type Board = { show: (shape: Shape, stays: boolean) => void; pulse: () => void; stop: () => void };

/** Draws the board on a canvas, and goes on drawing only while something in it moves. */
function start(canvas: HTMLCanvasElement, first: Shape): Board | null {
  const g = canvas.getContext("2d");
  if (!g) return null;
  let colors = palette(canvas);
  let shown = first;
  let still = true;
  let pointer: null | { x: number; y: number } = null;
  let ring = Infinity;
  let raf = 0;
  let last = 0;
  let visible = true;

  const along = (i: number) => (i / (SIDE - 1)) * 2 - 1;
  const dots = Array.from({ length: SIDE * SIDE }, (_, i): Dot => {
    const col = i % SIDE;
    const row = Math.floor(i / SIDE);
    return {
      x: along(col),
      y: along(row),
      size: 0,
      speed: 0,
      target: 0,
      ink: "ink",
      rgb: [...colors.ink],
      next: null,
      shape: first,
    };
  });

  /** What a dot ends up as: how wide, and in what color. */
  const aim = (d: Dot) => {
    const lit = clamp(shapes[d.shape](d.x, d.y) * 12 + 0.5);
    d.target = SMALL + (FULL - SMALL) * lit;
    d.ink = lit > 0.3 && (d.shape === "fault" || d.shape === "check") ? d.shape : "ink";
  };
  const settle = () => {
    for (const d of dots) {
      d.shape = shown;
      d.next = null;
      aim(d);
      Object.assign(d, { size: d.target, speed: 0, rgb: [...colors[d.ink]] });
    }
  };
  settle();

  const draw = () => {
    const unit = canvas.width / BOARD;
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const d of dots) {
      // A small dot is also a quiet one.
      const alpha = clamp(0.3 + d.size * 0.9);
      g.fillStyle = `rgba(${d.rgb.map(Math.round).join()},${alpha.toFixed(3)})`;
      g.beginPath();
      g.arc(
        canvas.width / 2 + (d.x * (SIDE - 1) * unit) / 2,
        canvas.height / 2 + (d.y * (SIDE - 1) * unit) / 2,
        Math.max(0, (d.size * unit) / 2),
        0,
        Math.PI * 2,
      );
      g.fill();
    }
  };

  const step = (dt: number) => {
    const ringing = ring * RING < 2;
    let moving = ringing;
    ring += dt;
    for (const d of dots) {
      if (d.next) {
        d.next.in -= dt;
        moving = true;
        if (d.next.in <= 0) {
          d.shape = d.next.shape;
          d.next = null;
          aim(d);
        }
      }
      let to = d.target;
      if (ringing) to += 0.34 * Math.exp(-(((ring * RING - Math.hypot(d.x, d.y)) / WIDE) ** 2));
      if (pointer) {
        const far = Math.hypot(d.x - pointer.x, d.y - pointer.y);
        to += NEAR * Math.exp(-(far * far) / 0.06);
      }
      // Never so wide that it covers the dots beside it.
      to = Math.min(to, 1);
      d.speed += ((to - d.size) * STIFF - d.speed * DAMP) * dt;
      d.size += d.speed * dt;
      let off = 0;
      const want = colors[d.ink];
      d.rgb = d.rgb.map((c, k) => {
        const gap = (want[k] ?? 0) - c;
        off += Math.abs(gap);
        return c + gap * (1 - Math.exp(-dt * 13));
      });
      if (Math.abs(d.speed) + Math.abs(to - d.size) > 0.004 || off > 1.5) moving = true;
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
    for (const d of dots) d.rgb = [...colors[d.ink]];
    draw();
  });
  theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });

  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || still) return;
    const box = canvas.getBoundingClientRect();
    const at = (p: number, from: number, span: number) =>
      (((p - from) / span) * 2 - 1) * (BOARD / (SIDE - 1));
    pointer = { x: at(e.clientX, box.left, box.width), y: at(e.clientY, box.top, box.height) };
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
      if (changed) for (const d of dots) d.next = { in: ((d.x + d.y + 2) / 4) * PASS, shape };
      wake();
    },
    pulse() {
      ring = 0;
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

/** The board saying `shape`. Each time `pulse` changes, a ring runs out through its dots. */
export function Dots({
  shape,
  pulse = 0,
  className = "",
}: {
  shape: Shape;
  pulse?: number;
  className?: string;
}) {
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
  useEffect(() => {
    if (pulse && !reduce) board.current?.pulse();
  }, [pulse, reduce]);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className={`aspect-square shrink-0 select-none ${className}`}
    />
  );
}
