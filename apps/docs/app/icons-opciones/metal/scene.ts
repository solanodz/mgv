import { bar, pieces } from "./pieces";
import { placed, things, type Drawing, type Frame } from "../../_landing/things";

const FOV = 28;
/** Between these sizes a thing comes out of the ground it is on, and past these it is gone. */
const FAR = 0.35;
const CLEAR = 0.52;
const CLOSE = 2.6;
const GONE = 5.5;
/** From this size on its photograph is asked for: before it can be seen. */
const ASK = 0.24;
/** The empty margin around each photograph, as a part of its width: its shadow falls there. */
const ROOM = 0.16;

const vertex = `#version 300 es
in vec2 corner;
uniform vec2 screen, at, size, pivot, fall;
uniform vec3 turn;
uniform float swing, away;
out vec2 uv;
void main() {
  uv = corner + 0.5;
  vec2 p = corner * size - pivot;
  float c = cos(swing), s = sin(swing);
  p = mat2(c, s, -s, c) * p + pivot;
  c = cos(turn.z); s = sin(turn.z);
  p = mat2(c, s, -s, c) * p;
  // Around the upright, and then around the level: a real tilt, seen from where the page is.
  vec3 q = vec3(p.x * cos(turn.y), p.y, -p.x * sin(turn.y));
  q = vec3(q.x, q.y * cos(turn.x) - q.z * sin(turn.x), q.y * sin(turn.x) + q.z * cos(turn.x));
  float w = 1.0 - q.z / away;
  vec2 px = (at + fall) * w + q.xy;
  gl_Position = vec4(px / (screen * 0.5) * vec2(1.0, -1.0), 0.0, w);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D photo;
uniform float seen, soft, glint, light, shade;
out vec4 color;
void main() {
  if (shade > 0.0) {
    float a = 0.0;
    for (int i = -1; i <= 1; i++)
      for (int j = -1; j <= 1; j++)
        a += textureLod(photo, uv + vec2(i, j) * 0.022, 4.0).a;
    color = vec4(0.0, 0.0, 0.0, a / 9.0 * shade * seen);
    return;
  }
  vec4 c = texture(photo, uv, soft);
  // Light runs over the bare metal as it turns: what is bright shines, what is black does not.
  float l = dot(c.rgb, vec3(0.3, 0.59, 0.11));
  float run = (uv.x + uv.y * 0.45 - glint) / 0.13;
  c.rgb *= light;
  c.rgb += smoothstep(0.3, 0.85, l) * exp(-run * run) * 0.34 * c.a;
  color = min(c, vec4(c.a)) * seen;
}`;

const uniforms = [
  "screen",
  "at",
  "size",
  "pivot",
  "fall",
  "turn",
  "swing",
  "away",
  "seen",
  "soft",
  "glint",
  "light",
  "shade",
] as const;

function build(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) throw new Error("No shader.");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program) ?? "It did not link.");
  const at = Object.fromEntries(
    uniforms.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Record<(typeof uniforms)[number], WebGLUniformLocation | null>;
  return { program, at };
}

const soft = (x: number, a: number, b: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** The clapperboard's bar: it lifts a little, claps, and opens again. In radians, from open. */
function clap(time: number) {
  const t = time % 6.5;
  if (t < 3.6) return 0;
  return (
    -0.07 * soft(t, 3.6, 4) * (1 - soft(t, 4, 4.05)) +
    0.27 * soft(t, 4, 4.13) * (1 - soft(t, 4.5, 5.6))
  );
}

/**
 * The look before the pixels, kept in case it comes back: `flight.tsx` only has to import this one.
 *
 * The things of the flight, each a photograph on a card that tilts, in the same space as the page's
 * words: one px of the page is one unit at a thing's own place, so both move as one.
 */
export function flightScene(canvas: HTMLCanvasElement, ready: () => void): Drawing {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) throw new Error("No WebGL.");
  const { program, at: to } = build(gl);
  const card = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, card);
  const corners = new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]);
  gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let gone = false;
  const photos = new Map<string, WebGLTexture>();
  const asked = new Set<string>();
  /** Its photograph, or null while it is on its way. */
  const photo = (file: string) => {
    if (!asked.has(file)) {
      asked.add(file);
      const img = new Image();
      img.src = `/things/${file}.webp`;
      img.decode().then(
        () => {
          const texture = gone ? null : gl.createTexture();
          if (!texture) return;
          const [w, h] = [img.naturalWidth, img.naturalHeight];
          const room = Math.round(w * ROOM);
          const sheet = document.createElement("canvas");
          sheet.width = w + room * 2;
          sheet.height = h + room * 2;
          sheet.getContext("2d")?.drawImage(img, room, room);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          photos.set(file, texture);
          ready();
        },
        // Without its photograph a thing is not there; the page says it all in words.
        () => undefined,
      );
    }
    return photos.get(file) ?? null;
  };

  const frames: Frame[] = things.map(({ make }) => {
    const [w, h] = pieces[make];
    return { x: 0, y: 0, w: 1, h: h / w };
  });
  const all = things.map((thing, i) => ({
    thing,
    i,
    k: 0,
    /** When its photograph was first there. */
    since: 0,
    look: { x: 0, y: 0 },
    /** Where the hand had it, and how it swings from being carried. */
    held: { x: 0, y: 0 },
    sway: { x: 0, y: 0 },
  }));
  const order = [...all];

  let wide = 1;
  let tall = 1;
  let before = 0;

  return {
    frames,
    size(w, h) {
      wide = w;
      tall = h;
      const dense = Math.min(window.devicePixelRatio, 2);
      canvas.width = Math.round(w * dense);
      canvas.height = Math.round(h * dense);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(to.screen, w, h);
      gl.uniform1f(to.away, h / 2 / Math.tan((FOV * Math.PI) / 360));
    },
    dress: () => undefined,
    draw({ cam, time, pointer, hand }, still) {
      const now = performance.now();
      const passed = before ? Math.min(now - before, 60) : 0;
      const pass = still ? 1 : 1 - Math.exp(-passed / 160);
      before = now;
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const one of all) one.k = placed(one.thing, wide, tall, cam, hand(one.i))?.k ?? 0;
      // What is far first: there is glass and air in them, so depth can't sort them by itself.
      order.sort((a, b) => a.k - b.k);
      for (const one of order) {
        const { thing, i, k, look, held, sway } = one;
        if (k < ASK || k > GONE) continue;
        const texture = photo(thing.make);
        const upper = thing.make === "clapper" ? photo(bar.file) : null;
        const done = hand(i);
        const at = placed(thing, wide, tall, cam, done);
        if (!at || !texture || k < FAR || (thing.make === "clapper" && !upper)) continue;
        if (!one.since) one.since = now;
        // `x` and `y` are where it looks to be from its stop, which is not where the camera is.
        const [px, py] = [at.x * at.zoom, at.y * at.zoom];

        // It turns to the pointer, and swings behind the hand that carries it.
        const aim = { x: 0, y: 0 };
        if (pointer && !still) {
          aim.x = Math.max(-1, Math.min(1, pointer.x - (2 * px) / wide)) * 0.3;
          aim.y = Math.max(-1, Math.min(1, pointer.y - (2 * py) / tall)) * 0.22;
        }
        look.x += (aim.x - look.x) * pass;
        look.y += (aim.y - look.y) * pass;
        const pull = still || passed === 0 ? 0 : 0.35 / passed;
        const tug = (d: number) => Math.max(-0.5, Math.min(0.5, d * pull));
        sway.x += (tug(done.x - held.x) - sway.x) * pass;
        sway.y += (tug(done.y - held.y) - sway.y) * pass;
        held.x = done.x;
        held.y = done.y;

        // The title's come in one after another, turning to face the page.
        const since =
          still || thing.stop > 0
            ? 1
            : Math.min(1, Math.max(0, (now - one.since - 120 - i * 80) / 1300));
        const come = 1 - (1 - since) ** 4;
        // Before it and past it they are seen from other sides, as things one flies by are.
        const by = Math.max(-1.2, Math.min(1.2, cam - thing.stop));
        const side = thing.x > 0 ? 1 : -1;
        const drift = time * 0.6 + i * 2.1;
        const w = at.w * at.zoom * (0.72 + 0.28 * come);
        const rx = look.y + sway.y + Math.cos(drift * 0.9) * 0.07;
        const ry =
          look.x +
          sway.x +
          Math.sin(drift * 0.7) * 0.13 -
          by * side * 0.5 +
          (1 - come) * 0.9 * side;
        const rz = Math.sin(drift * 0.5) * 0.035 - sway.x * 0.3 + (1 - come) * 0.12 * side;

        const [pw, ph] = pieces[thing.make];
        const px1 = w / pw;
        const room = 2 * Math.round(pw * ROOM);
        gl.uniform2f(to.at, px, py + Math.sin(drift) * w * 0.025);
        gl.uniform2f(to.size, (pw + room) * px1, (ph + room) * px1);
        gl.uniform3f(to.turn, rx, ry, rz);
        gl.uniform1f(
          to.seen,
          soft(k, FAR, CLEAR) * (1 - soft(k, CLOSE, GONE)) * soft(since, 0, 0.35),
        );
        // What passes close is out of focus.
        gl.uniform1f(to.soft, Math.max(0, k - 1.5) * 1.3 - 0.35);
        gl.uniform1f(to.glint, 0.7 + ry * 2.1 + rx * 0.9);
        gl.uniform1f(to.light, 1 - ry * 0.16 - rx * 0.12);

        const show = (what: WebGLTexture, swing: number) => {
          gl.bindTexture(gl.TEXTURE_2D, what);
          gl.uniform1f(to.swing, swing);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        };
        const open = upper && !still ? clap(time) : 0;
        gl.uniform2f(to.pivot, bar.pivot[0] * px1, bar.pivot[1] * px1);
        gl.uniform2f(to.fall, 0, w * 0.07);
        gl.uniform1f(to.shade, 0.34);
        if (upper) show(upper, open);
        show(texture, 0);
        gl.uniform2f(to.fall, 0, 0);
        gl.uniform1f(to.shade, 0);
        if (upper) show(upper, open);
        show(texture, 0);
      }
    },
    dispose() {
      gone = true;
      for (const texture of photos.values()) gl.deleteTexture(texture);
      gl.deleteBuffer(card);
      gl.deleteProgram(program);
    },
  };
}
