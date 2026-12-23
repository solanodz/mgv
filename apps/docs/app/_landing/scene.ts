import { art } from "./art";
import { placed, things, type Drawing, type Frame, type Moment } from "./things";

/** The pieces are drawn again this many times a second, as the games they look like were. */
const TICKS = 15;
/** Pixels for each unit a piece is drawn in. */
const DETAIL = 1.15;
/** They are drawn this much larger, and the middle of each square is taken: no soft edges. */
const OVER = 3;
/** Whether things are in their colors from the start, or gray until they are pointed at. */
const COLORED: boolean = true;
/** How far from the pointer things get their color, in px. */
const REACH = 95;
/** Every so many seconds, one of those at hand gets its color by itself. */
const EVERY = 3;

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

/** Each pixel is a point: where it goes, and what color it has, is worked out in the graphics card. */
const POINT = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D art;
uniform highp sampler2D touched;
uniform ivec2 grid;
uniform vec2 screen, start, sway;
uniform float unit, come, went, since;
uniform uint seed;
flat out vec3 ink;

float roll(uint n) {
  n = (n ^ 61u) ^ (n >> 16u);
  n *= 9u;
  n ^= n >> 4u;
  n *= 0x27d4eb2du;
  n ^= n >> 15u;
  return float(n & 0xffffffu) / 16777215.0;
}

void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = 1.0;
  ivec2 at = ivec2(gl_VertexID % grid.x, gl_VertexID / grid.x);
  vec4 real = texelFetch(art, at * ${String(OVER)} + ${String(OVER >> 1)}, 0);
  if (real.a < 0.5) return;

  uint n = uint(gl_VertexID) * 3u + seed;
  float a = roll(n), b = roll(n + 1u), c = roll(n + 2u);
  vec2 size = vec2(grid);
  vec2 off = vec2(at) + 0.5 - size / 2.0;
  // They come from left to right, and from below, each a little when it wants.
  float turn = (off.x / size.x + 0.5) * 0.45 + (0.5 - off.y / size.y) * 0.2 + c * 0.35;
  float here = smoothstep(turn * 0.5, turn * 0.5 + 0.5, come) *
    smoothstep(turn * 0.6, turn * 0.6 + 0.4, since);
  float side = unit * here * (1.0 - went);
  if (side < 0.3) return;
  vec2 far = off * (0.5 + vec2(a, b) * 1.1) + (vec2(b, a) - 0.5) * 0.47 * size.x;
  vec2 place = start + vec2(at) * unit + (unit - side) / 2.0;
  place += far * (1.0 - here + went * 1.6) * unit - sway * (0.25 + c * 0.75);
  // On whole pixels of the screen, so that no line shows between two of them.
  float whole = max(1.0, ceil(side - 0.02));
  vec2 middle = floor(place + 0.01) + whole / 2.0;
  gl_Position = vec4(middle.x / screen.x * 2.0 - 1.0, 1.0 - middle.y / screen.y * 2.0, 0.0, 1.0);
  gl_PointSize = whole;

  // The strongest channel counts more than it does for the eye, or reds and blues go black.
  float lit = dot(real.rgb, vec3(0.3, 0.59, 0.11)) * 0.65 + max(real.r, max(real.g, real.b)) * 0.35;
  lit = floor(clamp((lit - 0.5) * 1.35 + 0.52, 0.0, 1.0) * 11.0 + 0.5) / 11.0;
  vec3 color = floor(real.rgb * 13.0 + 0.5) / 13.0;
  ink = mix(vec3((14.0 + lit * 241.0) / 255.0), color, texelFetch(touched, at, 0).r);
}`;
const INK = `#version 300 es
precision mediump float;
flat in vec3 ink;
out vec4 shown;
void main() { shown = vec4(ink, 1.0); }`;

/** What a piece is made of, for the size it has on this screen. */
type Grid = {
  w: number;
  h: number;
  /** The side of each square at its own stop, in pixels of the screen. */
  cell: number;
  pen: CanvasRenderingContext2D;
  color: WebGLTexture;
  touch: WebGLTexture;
  /** How much color each pixel has, and the same as it goes to the graphics card. */
  much: Float32Array;
  sent: Uint8Array;
  lively: boolean;
};

/** The things of the flight, made of pixels that come together, get their colors and part again. */
export function flightScene(canvas: HTMLCanvasElement): Drawing {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) throw new Error("No WebGL.");

  const program = gl.createProgram();
  for (const [kind, text] of [
    [gl.VERTEX_SHADER, POINT],
    [gl.FRAGMENT_SHADER, INK],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) throw new Error("No shader.");
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program) ?? "The shaders don't work.");
  const u = (name: string) => gl.getUniformLocation(program, name);
  const at = {
    ...{ art: u("art"), touched: u("touched"), grid: u("grid"), screen: u("screen") },
    ...{ start: u("start"), sway: u("sway"), unit: u("unit"), come: u("come") },
    ...{ went: u("went"), since: u("since"), seed: u("seed") },
  };
  const empty = gl.createVertexArray();

  const texture = () => {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, name, gl.NEAREST);
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
    return made;
  };
  const all = things.map((thing, i) => ({
    ...{ thing, i, drawing: art[thing.make], zoom: 0, tick: -1 },
    grid: null as Grid | null,
    held: { x: 0, y: 0 },
    sway: { x: 0, y: 0 },
  }));
  type One = (typeof all)[number];
  const order = [...all];
  const frames: Frame[] = all.map(({ drawing: { w, h } }) => ({ x: 0, y: 0, w: 1, h: h / w }));

  let light = false;
  let wide = 1;
  let tall = 1;
  let dense = 1;
  let before = 0;
  let started = 0;
  let last: { now: Moment; still: boolean } | null = null;
  let over = false;

  const drop = (one: One) => {
    if (!one.grid) return;
    gl.deleteTexture(one.grid.color);
    gl.deleteTexture(one.grid.touch);
    one.grid = null;
  };
  /** Squares are whole pixels of the screen, so how many a piece has follows from its size there. */
  const cut = (one: One) => {
    const { thing, drawing } = one;
    const its = placed(thing, wide, tall, thing.stop, { x: 0, y: 0, size: 1 });
    if (!its || its.w < 8) {
      drop(one);
      return;
    }
    const across = its.w * dense;
    const cell = Math.max(1, Math.round(across / (drawing.w * DETAIL)));
    const w = Math.round(across / cell);
    const h = Math.round((w * drawing.h) / drawing.w);
    if (one.grid?.w === w && one.grid.cell === cell) return;
    drop(one);
    const own = document.createElement("canvas");
    own.width = w * OVER;
    own.height = h * OVER;
    const pen = own.getContext("2d", { willReadFrequently: true });
    if (!pen) return;
    pen.scale((w * OVER) / drawing.w, (h * OVER) / drawing.h);
    const grid: Grid = {
      ...{ w, h, cell, pen, color: texture(), touch: texture(), lively: true },
      much: new Float32Array(w * h),
      sent: new Uint8Array(w * h),
    };
    one.grid = grid;
    one.tick = -1;
  };

  /**
   * Gives color to what is by the pointer or under the sweep, and takes it back pixel by pixel.
   * With `COLORED` they all have theirs from the start.
   */
  const tint = (
    { i }: One,
    grid: Grid,
    how: { left: number; top: number; unit: number; swept: number; passed: number },
    mouse: { x: number; y: number } | null,
  ) => {
    const { w, h, much, sent } = grid;
    const send = () => {
      gl.bindTexture(gl.TEXTURE_2D, grid.touch);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, sent);
    };
    if (COLORED) {
      if (!grid.lively) return;
      grid.lively = false;
      sent.fill(255);
      send();
      return;
    }
    const { left, top, unit, swept, passed } = how;
    const reach = REACH * dense;
    const close =
      mouse &&
      mouse.x > left - reach &&
      mouse.x < left + w * unit + reach &&
      mouse.y > top - reach &&
      mouse.y < top + h * unit + reach;
    if (!close && swept < 0 && !grid.lively) return;
    const gain = 1 - Math.exp(-passed / 60);
    let some = false;
    for (let n = 0; n < much.length; n++) {
      const [x, y] = [n % w, Math.floor(n / w)];
      const luck = chance(n + i * 977);
      let on = false;
      if (close) {
        const own = reach * (0.72 + luck * 0.28);
        on =
          (left + (x + 0.5) * unit - mouse.x) ** 2 + (top + (y + 0.5) * unit - mouse.y) ** 2 <
          own * own;
      }
      const along = x / w + y / h + luck * 0.25;
      on ||= along < swept && along > swept - 2.6;
      let has = much[n] ?? 0;
      if (on) has += (1 - has) * gain;
      else has = has < 0.004 ? 0 : has * Math.exp(-passed / (120 + luck * 700));
      much[n] = has;
      sent[n] = Math.round(has * 255);
      some ||= has > 0;
    }
    grid.lively = some;
    send();
  };

  const scene: Drawing = {
    frames,
    size(w, h) {
      wide = w;
      tall = h;
      dense = Math.min(window.devicePixelRatio, 2);
      canvas.width = Math.round(w * dense);
      canvas.height = Math.round(h * dense);
      gl.viewport(0, 0, canvas.width, canvas.height);
      for (const one of all) cut(one);
    },
    dress(now) {
      light = now;
      for (const one of all) one.tick = -1;
    },
    draw(moment, still) {
      last = { now: moment, still };
      const { cam, time, pointer, hand } = moment;
      const now = performance.now();
      if (!started) started = now;
      const passed = before ? Math.min(now - before, 60) : 0;
      before = now;
      const slow = still ? 1 : 1 - Math.exp(-passed / 130);
      const mouse = pointer && {
        x: ((pointer.x + 1) / 2) * canvas.width,
        y: ((pointer.y + 1) / 2) * canvas.height,
      };

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.bindVertexArray(empty);
      gl.uniform1i(at.art, 0);
      gl.uniform1i(at.touched, 1);
      gl.uniform2f(at.screen, canvas.width, canvas.height);

      for (const one of all) one.zoom = placed(one.thing, wide, tall, cam, hand(one.i))?.zoom ?? 0;
      order.sort((a, b) => a.zoom - b.zoom);
      // Once the camera has stopped, one of those beside it after another.
      const stop = Math.round(cam);
      const beside =
        still || Math.abs(cam - stop) > 0.04
          ? []
          : all.filter((one) => one.grid && one.thing.stop === stop);
      const alone = beside[Math.floor(time / EVERY) % Math.max(1, beside.length)];

      for (const one of order) {
        const { thing, i, drawing, grid, zoom, held, sway } = one;
        if (!grid) continue;
        // Together at its own stop; in pieces before it, and past it.
        const come = still ? 1 : soft(zoom, 0.5, 0.88);
        const went = still ? 0 : soft(zoom, 1.25, 3.2);
        const done = hand(i);
        const spot = placed(thing, wide, tall, cam, done);
        if (!spot || come <= 0 || went >= 1 || (still && (zoom < 0.9 || zoom > 1.1))) continue;

        const pull = still || passed === 0 ? 0 : 60 / passed;
        const tug = (d: number) => Math.max(-26, Math.min(26, d * pull * 0.3));
        sway.x += (tug(done.x - held.x) - sway.x) * slow;
        sway.y += (tug(done.y - held.y) - sway.y) * slow;
        held.x = done.x;
        held.y = done.y;

        gl.activeTexture(gl.TEXTURE0);
        const mine = time + i * 0.83;
        const tick = Math.floor(mine * TICKS);
        gl.bindTexture(gl.TEXTURE_2D, grid.color);
        if (tick !== one.tick) {
          one.tick = tick;
          grid.pen.clearRect(0, 0, drawing.w, drawing.h);
          drawing.draw(grid.pen, still ? drawing.rest : tick / TICKS, light);
          gl.texImage2D(
            ...([gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE] as const),
            grid.pen.canvas,
          );
        }

        const { w, h, cell } = grid;
        const settled = Math.abs(zoom - 1) < 0.002;
        const unit = cell * done.size * (settled ? 1 : zoom);
        const float = still ? 0 : Math.sin(time * 0.7 + i * 2.1) * 5;
        let left = canvas.width / 2 + spot.x * spot.zoom * dense - (w * unit) / 2;
        let top = canvas.height / 2 + (spot.y * spot.zoom + float) * dense - (h * unit) / 2;
        if (settled) [left, top] = [Math.round(left), Math.round(top)];

        const swept = one === alone ? ((time % EVERY) / EVERY) * 5 : -1;
        gl.activeTexture(gl.TEXTURE1);
        tint(one, grid, { left, top, unit, swept, passed: still ? 1e4 : passed }, mouse);
        gl.bindTexture(gl.TEXTURE_2D, grid.touch);

        // The title's come in by themselves, one after another; the rest, with the scroll.
        const since = thing.stop > 0 || still ? 1 : (now - started - 250 - i * 90) / 1500;
        gl.uniform2i(at.grid, w, h);
        gl.uniform2f(at.start, left, top);
        gl.uniform2f(at.sway, sway.x * dense, sway.y * dense);
        gl.uniform1f(at.unit, unit);
        gl.uniform1f(at.come, come);
        gl.uniform1f(at.went, went);
        gl.uniform1f(at.since, clamp(since));
        gl.uniform1ui(at.seed, i * 65537);
        gl.drawArrays(gl.POINTS, 0, w * h);
      }
    },
    dispose() {
      over = true;
      for (const one of all) drop(one);
      gl.deleteProgram(program);
      gl.deleteVertexArray(empty);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
  };

  // What is written in some of them has the page's type, which can come later than they do.
  void Promise.all(
    ['700 12px "Geist Mono"', '800 28px "Funnel Display"'].map((font) => document.fonts.load(font)),
  ).then(
    () => {
      if (over) return;
      for (const one of all) one.tick = -1;
      if (last?.still) scene.draw(last.now, true);
    },
    () => undefined,
  );
  return scene;
}
