"use client";
import { useEffect, useRef } from "react";
import { FRAGMENT, VERTEX } from "./blocks-shader";
import { LOGO_REST, logoLayers } from "./logo-cells";
import { useReduced } from "./use-reduced";

/**
 * The mark made solid: its 6 by 6 blocks, which rise to say what a section says. They are drawn
 * live, so they are as sharp and as smooth as the screen, can change their mind halfway, and lift
 * under the pointer.
 */
const N = 6;
const shapes = {
  level: ["......", "......", "......", "......", "......", "......"],
  play: [".#....", ".###..", ".#####", ".#####", ".###..", ".#...."],
  pause: ["......", "##..##", "##..##", "##..##", "##..##", "......"],
  fault: ["......", "......", "...#..", "......", "......", "......"],
  check: ["......", ".....#", ".#..##", ".####.", "..##..", "......"],
} as const;
/** `mark` is the mark itself, in its three colors, its light going around. */
type Shape = keyof typeof shapes | "mark";
type Rgb = readonly number[];

const linear = (hex: string): Rgb =>
  [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
const BONE = linear("#e6e2d8");
const GREEN = linear("#37c96c");
const RED = linear("#ec5870");
const BLUE = linear("#4c9fee");
/** The mark's three layers, in its own order: the page, the rules, a person. */
const layers = [BLUE, RED, GREEN];
/** How high a block stands in a shape, and what it wears. A fault is the rules' color, a yes the person's. */
const RISE = { level: 0, play: 0.62, pause: 0.62, check: 0.62, fault: 0.82 };
const pose = (shape: Shape, i: number, light: number): { lift: number; wear: Rgb } => {
  if (shape === "mark") {
    const layer = logoLayers(light)[i] ?? 0;
    return { lift: layer * TERRACE, wear: layers[layer] ?? BONE };
  }
  const row = Math.floor(i / N);
  if (shapes[shape][row]?.[i % N] !== "#") return { lift: 0, wear: BONE };
  const wear = shape === "fault" ? RED : shape === "check" ? GREEN : layers[2 - (row >> 1)];
  return { lift: RISE[shape], wear: wear ?? BONE };
};

/** In the mark, each layer stands this much over the one before it. */
const TERRACE = 0.24;
/** How long its light takes to go around, in s, and the hop of a block it gives a new color. */
const TURN = 10;
const HOP = 8;
/** How soon the light is where the pointer is, and how soon a press has sent it around, in s. */
const FOLLOW = 0.14;
const SPIN = 0.5;
/** The shortest way round to an angle. */
const arc = (d: number) => Math.atan2(Math.sin(d), Math.cos(d));

/** How a block moves: it arrives quickly, with just enough spring to feel like a thing. */
const STIFF = 210;
const DAMP = 21;
/** From one block to the next as a change passes over them, in s for the width of the board. */
const PASS = 0.34;

/** Where the board is looked at from: from the right and above, far enough not to distort it. */
const AZIMUTH = (27 * Math.PI) / 180;
const HEIGHT = (21 * Math.PI) / 180;
const FAR = 26;
const FRAME = 7.5;
type Vec = [number, number, number];
const ahead: Vec = [
  -Math.sin(AZIMUTH) * Math.cos(HEIGHT),
  -Math.sin(HEIGHT),
  -Math.cos(AZIMUTH) * Math.cos(HEIGHT),
];
const right: Vec = [Math.cos(AZIMUTH), 0, -Math.sin(AZIMUTH)];
const up: Vec = [
  right[1] * ahead[2] - right[2] * ahead[1],
  right[2] * ahead[0] - right[0] * ahead[2],
  right[0] * ahead[1] - right[1] * ahead[0],
];
/** The middle of what is seen: a little out of the plane, where raised blocks are. */
const eye = ahead.map((v, i) => -v * FAR + (i === 2 ? 0.15 : 0)) as Vec;
const ZOOM = FAR / (FRAME / 2);

function program(gl: WebGL2RenderingContext) {
  const made = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  if (gl.getProgramParameter(made, gl.LINK_STATUS)) return made;
  console.error(gl.getProgramInfoLog(made));
  return null;
}

type Board = { show: (shape: Shape, stays: boolean) => void; pulse: () => void; stop: () => void };

/** Draws the board on a canvas, and goes on drawing only while something in it moves. */
function start(canvas: HTMLCanvasElement, first: Shape): Board | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false });
  if (!gl) return null;
  let at: Record<string, WebGLUniformLocation | null> = {};
  const setup = () => {
    const made = program(gl);
    if (!made) return false;
    gl.useProgram(made);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(made, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    at = Object.fromEntries(
      ["uSize", "uEye", "uRight", "uUp", "uAhead", "uZoom", "uLift", "uColor", "uSamples"].map(
        (name) => [name, gl.getUniformLocation(made, name)],
      ),
    );
    gl.uniform3fv(at.uEye ?? null, eye);
    gl.uniform3fv(at.uRight ?? null, right);
    gl.uniform3fv(at.uUp ?? null, up);
    gl.uniform3fv(at.uAhead ?? null, ahead);
    gl.uniform1f(at.uZoom ?? null, ZOOM);
    return true;
  };
  if (!setup()) return null;

  let light = LOGO_REST;
  const blocks = Array.from({ length: N * N }, (_, i) => {
    const { lift, wear } = pose(first, i, light);
    return {
      row: Math.floor(i / N),
      col: i % N,
      lift,
      speed: 0,
      target: lift,
      rgb: [...wear],
      wear,
      next: null as null | { in: number; shape: Shape },
      knock: -1,
    };
  });
  const lifts = new Float32Array(N * N);
  const colors = new Float32Array(N * N * 3);
  let shown = first;
  let pointer: null | { x: number; y: number } = null;
  let raf = 0;
  let last = 0;
  let visible = true;
  let still = true;
  let spin = 0;
  // Frames that came late: on a slow machine the moving picture takes fewer samples.
  let late = 0;

  const draw = (samples: number) => {
    blocks.forEach((b, i) => {
      lifts[i] = b.lift;
      colors.set(b.rgb, i * 3);
    });
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(at.uSize ?? null, canvas.width, canvas.height);
    gl.uniform1fv(at.uLift ?? null, lifts);
    gl.uniform3fv(at.uColor ?? null, colors);
    gl.uniform1i(at.uSamples ?? null, samples);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  /** The mark's light goes around, or to the pointer; a press sends it once around. */
  const turn = (dt: number) => {
    const sent = spin * (1 - Math.exp(-dt / SPIN));
    spin -= sent;
    light += sent;
    if (!pointer) light += (dt * Math.PI * 2) / TURN;
    else if (spin < 0.3 && Math.hypot(pointer.x, pointer.y) > 0.4)
      light += arc(Math.atan2(-pointer.y, pointer.x) - light) * (1 - Math.exp(-dt / FOLLOW));
    blocks.forEach((b, i) => {
      if (b.next) return;
      const { lift, wear } = pose("mark", i, light);
      if (wear !== b.wear) b.speed += HOP;
      b.target = lift;
      b.wear = wear;
    });
  };

  const step = (dt: number) => {
    let moving = false;
    if (shown === "mark" && !still) {
      turn(dt);
      moving = true;
    }
    blocks.forEach((b, i) => {
      if (b.next) {
        b.next.in -= dt;
        moving = true;
        if (b.next.in <= 0) {
          const { lift, wear } = pose(b.next.shape, i, light);
          b.target = lift;
          b.wear = wear;
          b.next = null;
        }
      }
      if (b.knock >= 0) {
        b.knock -= dt;
        moving = true;
        if (b.knock < 0) b.speed -= 5;
      }
      let to = b.target;
      if (pointer) {
        const far = Math.hypot(b.col - 2.5 - pointer.x, 2.5 - b.row - pointer.y);
        to += 0.42 * Math.exp(-(far * far) / 1.5);
      }
      b.speed += ((to - b.lift) * STIFF - b.speed * DAMP) * dt;
      b.lift += b.speed * dt;
      let off = 0;
      b.rgb = b.rgb.map((c, k) => {
        const d = (b.wear[k] ?? 0) - c;
        off += Math.abs(d);
        return c + d * (1 - Math.exp(-dt * 13));
      });
      if (Math.abs(b.speed) + Math.abs(to - b.lift) + off > 0.004) moving = true;
    });
    return moving;
  };

  const frame = (now: number) => {
    raf = 0;
    let moving = false;
    // In steps short enough for the springs, whatever the screen's own pace.
    late = Math.max(0, late + (now - last > 22 ? 1 : -0.25));
    let left = Math.min(0.05, (now - last) / 1000);
    last = now;
    while (left > 0) {
      const dt = Math.min(left, 1 / 120);
      moving = step(dt);
      left -= dt;
    }
    // While it moves a few samples are enough; the picture it rests on gets many.
    draw(moving ? (late > 12 ? 2 : 4) : 16);
    if (moving && visible) raf = requestAnimationFrame(frame);
  };
  const wake = () => {
    if (raf || !visible) return;
    last = performance.now() - 1000 / 120;
    raf = requestAnimationFrame(frame);
  };

  const size = new ResizeObserver(() => {
    const px = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2));
    if (!px || canvas.width === px) return;
    canvas.width = canvas.height = px;
    draw(16);
    wake();
  });
  size.observe(canvas);
  const seen = new IntersectionObserver((entries) => {
    // Scrolled past quickly, it hears of leaving and coming back at once: the last one is true.
    visible = entries.at(-1)?.isIntersecting ?? true;
    if (visible) wake();
  });
  seen.observe(canvas);

  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || still) return;
    const box = canvas.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 2 - 1;
    const y = 1 - ((e.clientY - box.top) / box.height) * 2;
    const ray = ahead.map((v, i) => v * ZOOM + (right[i] ?? 0) * x + (up[i] ?? 0) * y);
    const t = (0.46 - eye[2]) / (ray[2] ?? -1);
    pointer = { x: eye[0] + (ray[0] ?? 0) * t, y: eye[1] + (ray[1] ?? 0) * t };
    wake();
  };
  const leave = () => {
    pointer = null;
    wake();
  };
  const press = () => {
    if (shown !== "mark" || still) return;
    spin += Math.PI * 2;
    wake();
  };
  const lost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const restored = () => {
    if (setup()) draw(16);
  };
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("pointerdown", press);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);

  return {
    show(shape, stays) {
      still = stays;
      if (shape !== shown) {
        shown = shape;
        blocks.forEach((b, i) => {
          if (!still) {
            b.next = { in: ((b.row + b.col) / (2 * N - 2)) * PASS, shape };
            return;
          }
          const { lift, wear } = pose(shape, i, light);
          Object.assign(b, { lift, target: lift, rgb: [...wear], wear, speed: 0, next: null });
        });
        if (still) draw(16);
      }
      if (!still) wake();
    },
    pulse() {
      for (const b of blocks) b.knock = ((b.row + b.col) / (2 * N - 2)) * PASS;
      wake();
    },
    stop() {
      cancelAnimationFrame(raf);
      size.disconnect();
      seen.disconnect();
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("pointerdown", press);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
    },
  };
}

/** The board saying `shape`. Each time `pulse` changes, a knock runs over its blocks. */
export function Blocks({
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
