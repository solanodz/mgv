import { outlines } from "./type";

/** Everything here is made of polygons, so any look can move, cut, project or measure them. */
export type Dot = [number, number];
export type Poly = Dot[];

const TAU = Math.PI * 2;
const rad = (deg: number) => (deg * Math.PI) / 180;
export const n = (x: number) => String(Math.round(x * 100) / 100);

export const box = (x: number, y: number, w: number, h: number): Poly => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

export function round(x: number, y: number, w: number, h: number, r: number): Poly {
  const out: Poly = [];
  const corner = (cx: number, cy: number, from: number) => {
    for (let i = 0; i <= 8; i++) {
      const a = rad(from + (i / 8) * 90);
      out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };
  corner(x + w - r, y + r, -90);
  corner(x + w - r, y + h - r, 0);
  corner(x + r, y + h - r, 90);
  corner(x + r, y + r, 180);
  return out;
}

/** A circle, or with few `sides`, what scissors or an iris make of one. */
export const disc = (cx: number, cy: number, r: number, sides = 56, turn = 0): Poly =>
  Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * TAU + rad(turn);
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });

/** A piece of a ring, between two angles in degrees, 0 to the right and clockwise. */
export function arc(
  cx: number,
  cy: number,
  r: number,
  thick: number,
  from: number,
  to: number,
): Poly {
  const side = (q: number, a: number, b: number) =>
    Array.from({ length: 25 }, (_, i): Dot => {
      const t = rad(a + ((b - a) * i) / 24);
      return [cx + Math.cos(t) * q, cy + Math.sin(t) * q];
    });
  return [...side(r + thick / 2, from, to), ...side(r - thick / 2, to, from)];
}

/** A line with a width. */
export function ribbon(path: Dot[], thick: number): Poly {
  const side = (s: number) =>
    path.map((p, i): Dot => {
      const a = path[Math.max(0, i - 1)] ?? p;
      const b = path[Math.min(path.length - 1, i + 1)] ?? p;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [p[0] - ((b[1] - a[1]) / l) * s, p[1] + ((b[0] - a[0]) / l) * s];
    });
  return [...side(thick / 2), ...side(-thick / 2).reverse()];
}

export const line = (x1: number, y1: number, x2: number, y2: number, thick: number) =>
  ribbon(
    [
      [x1, y1],
      [x2, y2],
    ],
    thick,
  );

type Move = {
  x?: number;
  y?: number;
  turn?: number | undefined;
  size?: number | undefined;
  wide?: number | undefined;
  at?: Dot | undefined;
};
/** Turned and scaled around `at`, then moved. */
export function move(
  ps: Poly[],
  { x = 0, y = 0, turn = 0, size = 1, wide = 1, at = [0, 0] }: Move,
) {
  const c = Math.cos(rad(turn));
  const s = Math.sin(rad(turn));
  return ps.map((p) =>
    p.map(([px, py]): Dot => {
      const dx = (px - at[0]) * size * wide;
      const dy = (py - at[1]) * size;
      return [at[0] + dx * c - dy * s + x, at[1] + dx * s + dy * c + y];
    }),
  );
}

/** The slanted bars of a clapper's stick. */
export const slants = (
  x: number,
  y: number,
  w: number,
  h: number,
  many: number,
  lean = h,
): Poly[] => {
  const step = w / many;
  return Array.from({ length: many }, (_, i) => {
    const a = x + i * step + step * 0.1;
    const to = (v: number) => Math.min(x + w, v);
    return [
      [to(a + lean), y],
      [to(a + lean + step / 2), y],
      [a + step / 2, y + h],
      [a, y + h],
    ];
  });
};

export const cursor: Poly = [
  [-42, -62],
  [44, 14],
  [7, 18],
  [27, 60],
  [9, 68],
  [-11, 26],
  [-38, 50],
];
export const tick: Poly = [
  [-46, 2],
  [-30, -14],
  [-10, 6],
  [32, -38],
  [48, -22],
  [-10, 38],
];
/** A pin of a note: its point is at the bottom left corner. */
export const pin: Poly = [...arc(0, 0, 42, 0.01, 90, -180).slice(25).reverse(), [-42, 42]];

/** How things move here: most of the way at first, and then settling. */
export const ease = (k: number) => 1 - (1 - k) ** 2.4;
/** The curve an editor draws for a move, from its bottom left corner to its top right one. */
export const swoop = (k: number, w: number, h: number): Dot => {
  const u = 1 - k;
  const x = 3 * u * k * k * 0.3 + 3 * u * u * k * 0.7 + k ** 3;
  const y = 3 * u * k * k + k ** 3;
  return [(x - 0.5) * w, (0.5 - y) * h];
};
export const swoops = (w: number, h: number) =>
  Array.from({ length: 41 }, (_, i) => swoop(i / 40, w, h));

function flatten(path: string): Poly[] {
  const out: Poly[] = [];
  let now: Dot = [0, 0];
  let on: Poly = [];
  for (const [, cmd = "", args = ""] of path.matchAll(/([MLHVQZ])([^MLHVQZ]*)/g)) {
    const v = (args.match(/-?[\d.]+/g) ?? []).map(Number);
    const at = (i: number) => v[i] ?? 0;
    const to = (x: number, y: number) => {
      now = [x, y];
      on.push(now);
    };
    if (cmd === "M") {
      on = [];
      out.push(on);
    }
    if (cmd === "M" || cmd === "L") for (let i = 0; i < v.length; i += 2) to(at(i), at(i + 1));
    if (cmd === "H") to(at(0), now[1]);
    if (cmd === "V") to(now[0], at(0));
    if (cmd === "Q")
      for (let i = 0; i < v.length; i += 4) {
        const [ax, ay] = now;
        for (let k = 1; k <= 7; k++) {
          const t = k / 7;
          const u = 1 - t;
          to(
            u * u * ax + 2 * u * t * at(i) + t * t * at(i + 2),
            u * u * ay + 2 * u * t * at(i + 1) + t * t * at(i + 3),
          );
        }
      }
  }
  return out;
}

/** Words in the display face, as shapes: `size` is the em, and `y` its baseline. Centered on `x`. */
export function type(text: string, x: number, y: number, size: number): Poly[] {
  const s = size / 1200;
  const set = text.split(/(?!^)/).map((ch): [number, string] => outlines[ch] ?? [300, ""]);
  let pen = x - (set.reduce((sum, [w]) => sum + w, 0) * s) / 2;
  return set.flatMap(([w, path]) => {
    const from = pen;
    pen += w * s;
    return flatten(path).map((p) => p.map(([px, py]): Dot => [from + px * s, y - py * s]));
  });
}

export const d = (ps: Poly[]) =>
  ps.map((p) => `M${p.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`).join("");

export function bounds(ps: Poly[], pad = 4) {
  const xs = ps.flatMap((p) => p.map(([x]) => x));
  const ys = ps.flatMap((p) => p.map(([, y]) => y));
  const [x, y] = [Math.min(...xs) - pad, Math.min(...ys) - pad];
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
}
export const view = (b: { x: number; y: number; w: number; h: number }) =>
  `${n(b.x)} ${n(b.y)} ${n(b.w)} ${n(b.h)}`;

export const INK = "var(--text)";
export const PAPER = "var(--bg)";
export const ORANGE = "#ff5a1c";
