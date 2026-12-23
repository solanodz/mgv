import type { ReactNode } from "react";
import type { Maker } from "../_landing/things";
import {
  arc,
  box,
  cursor,
  disc,
  INK,
  move,
  n,
  ORANGE,
  PAPER,
  pin,
  ribbon,
  round,
  slants,
  swoop,
  swoops,
  tick,
  type,
  view,
  type Dot,
  type Poly,
} from "./shapes";

/**
 * Five: a picture tube's own lines, pushed up by what they pass over, as the first motion graphics
 * were made with a Rutt/Etra synthesizer. A thing has no outline at all: only relief.
 */
export type Rise = {
  p: Poly[];
  /** How high, from 0 to 1. A negative one digs down to it. */
  h: number;
  /** How gentle its slope is. */
  soft?: number;
  hot?: boolean;
  /** Round on top, as much as this many units from its edge. */
  dome?: number;
};

const holes = (at: number, r: number) =>
  Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    return disc(Math.cos(a) * at, Math.sin(a) * at, r, 28);
  });
const gem = (r: number): Poly => [
  [0, -r],
  [r, 0],
  [0, r],
  [-r, 0],
];

export const reliefs: Record<Maker, Rise[]> = {
  clapper: [
    { p: [box(-80, -18, 160, 92)], h: 0.42 },
    { p: [box(-66, 4, 80, 10), box(-66, 26, 132, 5), box(-66, 46, 44, 10)], h: 0.85 },
    { p: [box(-80, -36, 160, 18)], h: 0.3 },
    { p: slants(-80, -36, 160, 18, 5), h: 1 },
    { p: move([box(-80, -58, 160, 18)], { turn: -17, at: [-80, -40] }), h: 0.3 },
    { p: move(slants(-80, -58, 160, 18, 5), { turn: -17, at: [-80, -40] }), h: 1 },
    { p: [disc(48, 51, 12)], h: 1, hot: true, dome: 12 },
  ],
  address: [
    { p: [round(-98, -25, 196, 50, 25)], h: 0.9 },
    { p: [round(-90, -17, 180, 34, 17)], h: -0.12 },
    {
      p: Array.from({ length: 13 }, (_, i) =>
        box(-72 + i * 9, i === 4 || i === 9 ? 4 : -7, 5.6, i === 4 || i === 9 ? 5 : 15),
      ),
      h: 0.7,
      soft: 2,
    },
    { p: [box(54, -14, 7, 28)], h: 1.3, hot: true },
  ],
  strip: [
    { p: [box(-98, -42, 196, 84)], h: 0.45 },
    {
      p: [
        ...Array.from({ length: 10 }, (_, i) => box(-92 + i * 19, -36, 11, 9)),
        ...Array.from({ length: 10 }, (_, i) => box(-92 + i * 19, 27, 11, 9)),
      ],
      h: -0.05,
    },
    { p: [box(-92, -19, 57, 38), box(-28.5, -19, 57, 38), box(35, -19, 57, 38)], h: 0.85 },
    { p: [disc(-63, 4, 9)], h: 1.5, dome: 9 },
    { p: [disc(0, -2, 9)], h: 1.5, dome: 9, hot: true },
    { p: [disc(63, 4, 9)], h: 1.5, dome: 9 },
  ],
  letters: [
    { p: type("A", -38, 58, 190), h: 1 },
    { p: type("a", 55, 58, 150), h: 1.3, hot: true },
  ],
  reel: [
    { p: [disc(0, 0, 84)], h: 0.8 },
    { p: holes(52, 20), h: -0.08 },
    { p: [disc(0, 0, 16)], h: 1.6, hot: true, dome: 14 },
  ],
  page: [
    { p: [box(-92, -66, 184, 132)], h: 0.32 },
    { p: [box(-92, -66, 184, 16)], h: 0.75 },
    { p: [box(-80, -36, 78, 18), box(-80, -10, 58, 18)], h: 1.05 },
    { p: [box(-80, 18, 66, 5), box(-80, 28, 54, 5)], h: 0.65 },
    { p: [box(12, -36, 68, 88)], h: 0.95 },
    { p: [disc(46, 2, 20)], h: 1.7, dome: 20 },
    { p: [round(-80, 40, 46, 16, 8)], h: 1.2, hot: true },
  ],
  pin: [
    { p: move([pin], { size: 1.7 }), h: 0.75, dome: 0 },
    { p: type("1", 0, 34, 98), h: 1.5, hot: true },
  ],
  player: [
    { p: [box(-94, -66, 188, 132)], h: 0.35 },
    { p: [disc(0, -10, 40)], h: 0.75 },
    {
      p: [
        [
          [-13, -34],
          [28, -10],
          [-13, 14],
        ],
      ],
      h: 1.5,
      hot: true,
    },
    { p: [box(-82, 46, 164, 7)], h: 0.6 },
    { p: [box(-82, 44, 74, 11)], h: 1.15 },
  ],
  cursor: [{ p: move([cursor], { size: 1.25 }), h: 1.25, soft: 5 }],
  words: [
    { p: type("Get", -36, -4, 98), h: 1 },
    { p: type("paid", -10, 66, 98), h: 1 },
    { p: [disc(84, 60, 9)], h: 1.5, hot: true, dome: 9 },
  ],
  toggle: [
    { p: [round(-96, -50, 192, 100, 50)], h: 0.85 },
    { p: [round(-86, -40, 172, 80, 40)], h: -0.1, soft: 6 },
    { p: [disc(44, 0, 36)], h: 1.6, hot: true, dome: 36 },
  ],
  ampersand: [{ p: type("&", 0, 68, 205), h: 1.15 }],
  swatches: [-48, -24, 0, 24, 48].map((deg, i) => ({
    p: move([box(-21, -140, 42, 150)], { turn: deg, at: [0, 0], y: 66 }),
    h: 0.3 + i * 0.28,
    hot: i === 4,
  })),
  invoice: [
    {
      p: [
        [
          [-54, -86],
          [54, -86],
          [54, 80],
          ...Array.from({ length: 13 }, (_, i): Dot => [54 - i * 9, i % 2 ? 90 : 80]),
        ],
      ],
      h: 0.4,
    },
    { p: type("$", 0, 22, 116), h: 1.2 },
    { p: [box(-42, 38, 52, 7), box(28, 38, 14, 7)], h: 0.9 },
    { p: [box(-42, 56, 40, 7)], h: 0.9 },
    { p: [box(24, 54, 18, 11)], h: 1.2, hot: true },
  ],
  picture: [
    { p: [box(-82, -78, 164, 156)], h: 0.85 },
    { p: [box(-68, -64, 136, 128)], h: -0.05 },
    {
      p: [
        [
          [-68, 64],
          [-68, 40],
          [-24, -22],
          [10, 30],
          [30, 6],
          [68, 50],
          [68, 64],
        ],
      ],
      h: 1.2,
      soft: 26,
    },
    { p: [disc(34, -32, 15)], h: 1.3, dome: 15, hot: true },
  ],
  curve: [
    { p: [ribbon(swoops(166, 130), 15)], h: 0.95, soft: 6 },
    { p: [box(-96, 53, 24, 24), box(72, -77, 24, 24)], h: 0.6 },
    { p: [disc(...swoop(0.6, 166, 130), 21)], h: 1.8, dome: 21, hot: true },
  ],
  story: Array.from({ length: 4 }, (_, i): Rise => ({
    p: [box(-96 + (i % 2) * 100, -70 + Math.floor(i / 2) * 74, 92, 66)],
    h: 0.4,
  })).concat(
    Array.from({ length: 4 }, (_, i): Rise => ({
      p: type(String(i + 1), -50 + (i % 2) * 100, -17 + Math.floor(i / 2) * 74, 60),
      h: 0.95 + i * 0.12,
      hot: i === 3,
    })),
  ),
  bubble: [
    {
      p: [
        [
          ...round(-90, -66, 180, 112, 36).slice(0, 18),
          [-24, 46],
          [-68, 84],
          [-58, 44],
          ...round(-90, -66, 180, 112, 36).slice(20),
        ],
      ],
      h: 0.5,
    },
    { p: [disc(-42, -10, 15)], h: 1.5, dome: 15 },
    { p: [disc(0, -10, 15)], h: 1.5, dome: 15 },
    { p: [disc(42, -10, 15)], h: 1.5, dome: 15, hot: true },
  ],
  dial: [
    { p: [disc(0, 0, 88)], h: 0.3 },
    {
      p: Array.from({ length: 19 }, (_, i) =>
        move([box(-2.6, -84, 5.2, 13)], { turn: -135 + i * 15 }),
      ).flat(),
      h: 0.8,
      soft: 2,
    },
    { p: [disc(0, 0, 54)], h: 1.05 },
    { p: move([box(-5, -50, 10, 36)], { turn: 52 }), h: 1.6, hot: true },
  ],
  sketches: [
    { p: [box(-96, -66, 104, 76)], h: 0.4 },
    { p: type("A", -44, -4, 74), h: 1 },
    { p: [box(-8, -10, 104, 76)], h: 0.75 },
    { p: type("B", 44, 52, 74), h: 1.4, hot: true },
  ],
  keyframe: [
    { p: [gem(84)], h: 0.95 },
    { p: [gem(52)], h: -0.05, soft: 5 },
    { p: [gem(30)], h: 1.4, hot: true },
  ],
  megaphone: [
    {
      p: [
        [
          [-92, -14],
          [-68, -16],
          [-6, -58],
          [-6, 58],
          [-68, 16],
          [-92, 14],
        ],
      ],
      h: 0.95,
      soft: 14,
    },
    {
      p: [
        [
          [-72, 22],
          [-54, 24],
          [-44, 62],
          [-64, 62],
        ],
      ],
      h: 0.6,
    },
    { p: [arc(-20, 0, 42, 10, -40, 40)], h: 0.95 },
    { p: [arc(-20, 0, 70, 10, -40, 40)], h: 0.95 },
    { p: [arc(-20, 0, 98, 10, -40, 40)], h: 1.2, hot: true },
  ],
  terminal: [
    { p: [box(-94, -66, 188, 132)], h: 0.95 },
    { p: [box(-84, -50, 168, 106)], h: -0.08 },
    {
      p: [
        ribbon(
          [
            [-64, -26],
            [-30, 4],
            [-64, 34],
          ],
          13,
        ),
      ],
      h: 1,
    },
    { p: [box(-14, 22, 46, 13)], h: 1.3, hot: true },
  ],
  braces: [
    { p: type("{", -50, 48, 170), h: 1.05 },
    { p: type("}", 50, 48, 170), h: 1.05 },
    { p: [disc(0, 0, 17)], h: 1.6, dome: 17, hot: true },
  ],
  check: [
    { p: [box(-78, -78, 156, 156)], h: 0.45 },
    { p: move([tick], { size: 1.3 }), h: 1.5, hot: true },
  ],
  lens: [
    { p: [disc(0, 0, 90)], h: 0.75 },
    { p: [disc(0, 0, 70)], h: -0.1 },
    { p: [disc(0, 0, 58)], h: 1.5, dome: 58 },
    { p: [disc(0, 0, 9)], h: 1.9, hot: true },
  ],
  timeline: [
    { p: [box(-96, -50, 192, 104)], h: 0.22 },
    { p: [box(-88, -36, 92, 20)], h: 0.95 },
    { p: [box(-34, -8, 110, 20)], h: 0.65 },
    { p: [box(16, 20, 72, 20)], h: 0.95 },
    { p: [box(-8, -64, 8, 122)], h: 1.5, hot: true },
  ],
};

/** How far inside a shape a point is, or how far out when negative. */
export function depth(ps: Poly[], x: number, y: number) {
  let inside = false;
  let best = Infinity;
  for (const p of ps) {
    let b = p[p.length - 1];
    if (!b) continue;
    for (const a of p) {
      const ex = b[0] - a[0];
      const ey = b[1] - a[1];
      const wx = x - a[0];
      const wy = y - a[1];
      const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
      const dx = wx - ex * t;
      const dy = wy - ey * t;
      best = Math.min(best, dx * dx + dy * dy);
      if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0])
        inside = !inside;
      b = a;
    }
  }
  return inside ? Math.sqrt(best) : -Math.sqrt(best);
}
const step = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

function relief(rises: Rise[], x: number, y: number) {
  let h = 0;
  let hot = false;
  let near = -Infinity;
  for (const r of rises) {
    const inside = depth(r.p, x, y);
    near = Math.max(near, inside);
    const soft = r.soft ?? 3;
    if (inside <= -0.01) continue;
    const k = r.dome
      ? Math.sqrt(1 - (1 - Math.min(1, inside / r.dome)) ** 2)
      : step((inside + 0.4) / soft);
    if (r.h < 0) h = h * (1 - k) + (-r.h - 0.05) * k;
    else if (r.h * k + h * (1 - k) > h) h += (r.h - h) * k;
    if (k > 0.35) hot = r.hot ?? false;
  }
  return { h, hot, near };
}

export const LIFT = 19;
const ROWS = 52;

export function Scan({ of, rows = ROWS }: { of: Maker; rows?: number }): ReactNode {
  const rises = reliefs[of];
  const all = rises.flatMap((r) => r.p.flat());
  const xs = all.map(([x]) => x);
  const ys = all.map(([, y]) => y);
  const m = 14;
  const [x0, x1] = [Math.min(...xs) - m, Math.max(...xs) + m];
  const [y0, y1] = [Math.min(...ys) - m * 0.6, Math.max(...ys) + m * 0.6];
  const pitch = 200 / rows;
  const many = Math.round((y1 - y0) / pitch);
  const lines = Array.from({ length: many + 1 }, (_, row) => {
    const y = y0 + row * pitch;
    const ink: Dot[][] = [];
    const hot: Dot[][] = [];
    let on: Dot[] | null = null;
    let was = false;
    let last: Dot | null = null;
    // The line starts a little before the thing, never the same: a tube's lines breathe.
    const reach = 5 + ((row * 7919) % 9);
    for (let x = x0; x <= x1; x += 1) {
      const at = relief(rises, x, y);
      if (at.near < -reach) {
        on = null;
        last = null;
        continue;
      }
      const p: Dot = [x, y - at.h * LIFT];
      if (!on || at.hot !== was) {
        on = last ? [last] : [];
        (at.hot ? hot : ink).push(on);
        was = at.hot;
      }
      // Three in a row at one height are one line.
      const a = on[on.length - 1];
      const b = on[on.length - 2];
      if (a && b && Math.abs(a[1] - p[1]) < 0.02 && Math.abs(b[1] - p[1]) < 0.02) a[0] = x;
      else on.push([p[0], p[1]]);
      last = p;
    }
    return { y, ink, hot };
  });
  const path = (runs: Dot[][]) =>
    runs.map((r) => `M${r.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}`).join("");
  const veil = (y: number, runs: Dot[][]) =>
    runs
      .map((r) => {
        const [a, b] = [r[0], r[r.length - 1]];
        return a && b
          ? `M${n(a[0])} ${n(y + 0.2)}L${r.map(([x, q]) => `${n(x)} ${n(q)}`).join("L")}L${n(b[0])} ${n(y + 0.2)}Z`
          : "";
      })
      .join("");
  const wide = pitch * 0.34;
  return (
    <svg
      viewBox={view({ x: x0, y: y0 - LIFT * 1.2, w: x1 - x0, h: y1 - y0 + LIFT * 1.2 + 4 })}
      aria-hidden="true"
      fill="none"
      strokeWidth={wide}
      strokeLinejoin="round"
    >
      {lines.map(({ y, ink, hot }) => (
        <g key={y}>
          {/* What is in front hides what is behind. */}
          <path d={veil(y, [...ink, ...hot])} fill={PAPER} />
          <path d={path(ink)} stroke={INK} />
          {hot.length > 0 && <path d={path(hot)} stroke={ORANGE} strokeWidth={wide * 1.35} />}
        </g>
      ))}
    </svg>
  );
}
