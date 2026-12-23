import type { ReactNode } from "react";
import type { Maker } from "../_landing/things";
import { chair } from "./photo";
import {
  arc,
  bounds,
  cursor,
  d,
  disc,
  INK,
  move,
  n,
  ORANGE,
  PAPER,
  ribbon,
  swoops,
  tick,
  type,
  view,
  type Dot,
  type Poly,
} from "./shapes";

/**
 * Four: the page cut up with scissors. Solid paper, printed paper and one sheet of orange; nothing
 * is quite straight, corners overshoot, and what was torn shows its white.
 */
type Stock = "solid" | "void" | "dots" | "bars" | "news" | "orange";
type Piece = {
  p: Poly[];
  m: Stock;
  torn?: boolean;
  turn?: number;
  exact?: boolean;
  print?: ReactNode;
};

/** The same numbers every time, so the server and the page cut alike. */
const chance = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const middle = (p: Poly): Dot => {
  const b = bounds([p], 0);
  return [b.x + b.w / 2, b.y + b.h / 2];
};
/** Cut by hand: a long edge takes two or three bites, each a little off. */
function hand(p: Poly, seed: number, off = 1.7, bite = 46): Poly {
  return p.flatMap((a, i) => {
    const b = p[(i + 1) % p.length] ?? a;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const cuts = Math.max(1, Math.round(l / bite));
    return Array.from({ length: cuts }, (_, j): Dot => {
      const k = j / cuts;
      const s = seed + i * 13 + j * 5;
      const how = Math.min(off, l * 0.12 + 0.3);
      return [
        a[0] + (b[0] - a[0]) * k + (chance(s) - 0.5) * 2 * how,
        a[1] + (b[1] - a[1]) * k + (chance(s + 50) - 0.5) * 2 * how,
      ];
    });
  });
}
const tear = (p: Poly, seed: number): Poly => {
  const c = middle(p);
  const b = bounds([p], 0);
  const out = p.map(([x, y]): Dot => [
    c[0] + (x - c[0]) * (1 + 9 / b.w),
    c[1] + (y - c[1]) * (1 + 9 / b.h),
  ]);
  return hand(out, seed, 2.3, 4);
};

const stub = (x: number, y: number, w: number, h: number, lean = 3): Poly => [
  [x + lean, y - 1],
  [x + w, y + 1.5],
  [x + w - lean * 0.6, y + h],
  [x - 0.5, y + h - 2],
];
const news = (x: number, y: number, w: number, rows: number) => (
  <path
    d={Array.from(
      { length: rows },
      (_, i) => `M${n(x)} ${n(y + i * 5)}h${n(w * (0.7 + chance(i + x) * 0.3))}`,
    ).join("")}
    stroke={PAPER}
    strokeWidth={1.7}
    strokeDasharray="9 1.6 5 1.6 13 1.6 3 1.6"
  />
);
const photo = (x: number, y: number, w: number) => {
  const s = w / 34;
  return (
    <path
      fill={PAPER}
      d={chair
        .flatMap((row, j) =>
          row.split(/(?!^)/).map((c, i) => {
            const r = Math.max(0, Number(c) - 0.6) * 0.078 * s;
            const cx = x + (i + 0.5) * s;
            const cy = y + (j + 0.5) * s;
            return `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0`;
          }),
        )
        .join("")}
    />
  );
};
const wedges = (x: number, y: number, w: number, h: number, many: number, lean: number): Poly[] =>
  Array.from({ length: many }, (_, i) => {
    const s = w / many;
    const a = x + i * s + 2 + chance(i + y) * 3;
    return [
      [a + lean, y - 1],
      [a + lean + s * (0.42 + chance(i * 3 + x) * 0.18), y - 1],
      [a + s * (0.42 + chance(i * 7 + x) * 0.18), y + h + 1],
      [a, y + h + 1],
    ];
  });

const cuts: Record<Maker, Piece[]> = {
  clapper: [
    { p: [stub(-80, -16, 160, 96)], m: "dots", torn: true },
    { p: [stub(-82, -28, 164, 24)], m: "solid" },
    { p: wedges(-78, -28, 152, 24, 5, -14), m: "void", exact: true },
    { p: move([stub(-84, -56, 168, 25)], { turn: -21, at: [-80, -32] }), m: "solid" },
    {
      p: move(wedges(-80, -56, 152, 25, 5, 14), { turn: -21, at: [-80, -32] }),
      m: "void",
      exact: true,
    },
    { p: [stub(-62, 10, 74, 22, 5)], m: "solid", turn: -3, print: news(-54, 17, 58, 3) },
    { p: [stub(-60, 42, 48, 24, -3)], m: "solid", turn: 2 },
    { p: [disc(46, 38, 23, 11, 8)], m: "orange" },
  ],
  address: [
    { p: [stub(-98, -26, 196, 52, 7)], m: "solid", torn: true },
    {
      p: [
        [
          [-90, -18],
          [-52, -21],
          [-55, 19],
          [-88, 16],
        ],
      ],
      m: "dots",
    },
    { p: [disc(-71, -1, 10, 9)], m: "void" },
    { p: type("page", 8, 12, 48), m: "void", exact: true },
    { p: [stub(68, -34, 9, 66, 2)], m: "orange", turn: 4 },
  ],
  strip: [
    { p: move([stub(-104, -38, 104, 78, 2)], { turn: -7 }), m: "solid" },
    { p: move([stub(-10, -44, 112, 78, -4)], { turn: 5 }), m: "solid" },
    {
      p: move(
        [
          ...Array.from({ length: 5 }, (_, i) => stub(-96 + i * 19, -33, 10, 9, 1)),
          ...Array.from({ length: 5 }, (_, i) => stub(-96 + i * 19, 25, 10, 9, 1)),
        ],
        { turn: -7 },
      ),
      m: "void",
      exact: true,
    },
    {
      p: move(
        [
          ...Array.from({ length: 5 }, (_, i) => stub(2 + i * 19, -39, 10, 9, 1)),
          ...Array.from({ length: 5 }, (_, i) => stub(2 + i * 19, 19, 10, 9, 1)),
        ],
        { turn: 5 },
      ),
      m: "void",
      exact: true,
    },
    { p: move([stub(-94, -18, 78, 36)], { turn: -7 }), m: "dots" },
    { p: move([stub(4, -24, 84, 36)], { turn: 5 }), m: "bars" },
    { p: [disc(-54, 7, 14, 9)], m: "void" },
    { p: [disc(48, -2, 14, 9, 20)], m: "orange" },
  ],
  letters: [
    { p: [stub(-96, -74, 108, 146, 6)], m: "dots", torn: true, turn: -4 },
    { p: move(type("A", -40, 52, 172), { turn: -4 }), m: "solid", exact: true },
    { p: [stub(0, -30, 92, 100, -7)], m: "orange", turn: 5 },
    { p: move(type("a", 46, 50, 128), { turn: 7, at: [46, 10] }), m: "void", exact: true },
  ],
  reel: [
    { p: [disc(4, 4, 88, 15, 5)], m: "bars" },
    { p: [disc(-2, -3, 80, 13)], m: "solid" },
    {
      p: Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2 - 1.4;
        return disc(-2 + Math.cos(a) * 48, -3 + Math.sin(a) * 48, 18, 8, i * 23);
      }),
      m: "void",
    },
    { p: [disc(-1, -2, 15, 7, 12)], m: "orange" },
  ],
  page: [
    { p: [stub(-94, -70, 178, 134, 5)], m: "solid", torn: true, turn: -2 },
    { p: [stub(-90, -66, 170, 16, 2)], m: "dots", turn: -2 },
    { p: type("Get", -44, 0, 62), m: "void", exact: true },
    { p: [stub(-82, 14, 76, 34, 3)], m: "bars", turn: 2 },
    { p: [stub(10, -40, 88, 96, -6)], m: "void", turn: 6 },
    {
      p: [stub(14, -36, 80, 88, -5)],
      m: "solid",
      turn: 6,
      print: <g transform="rotate(6 54 8)">{photo(17, -30, 74)}</g>,
    },
    { p: [stub(-88, 52, 62, 24, 6)], m: "orange", turn: -5 },
  ],
  pin: [
    {
      p: [
        [
          [-44, 58],
          [-40, -2],
          [-28, -38],
          [4, -52],
          [36, -38],
          [48, -6],
          [38, 26],
          [10, 42],
          [-8, 42],
        ],
      ],
      m: "solid",
      torn: true,
    },
    { p: [disc(3, -5, 30, 11)], m: "orange" },
    { p: type("1", 2, 19, 70), m: "void", exact: true },
  ],
  player: [
    { p: [stub(-94, -64, 188, 128, 6)], m: "dots", torn: true, turn: 2 },
    {
      p: [
        [
          [-44, -52],
          [54, -4],
          [-38, 38],
        ],
      ],
      m: "solid",
    },
    {
      p: [
        [
          [-26, -28],
          [22, -5],
          [-23, 17],
        ],
      ],
      m: "orange",
    },
    { p: [stub(-82, 44, 164, 11, 2)], m: "solid", turn: 1 },
    { p: [stub(-2, 36, 15, 27, 2)], m: "solid", turn: 8 },
  ],
  cursor: [
    { p: move([cursor], { size: 1.3, turn: 9, x: 7, y: 5 }), m: "bars" },
    { p: move([cursor], { size: 1.3 }), m: "solid" },
    {
      p: move(
        [
          [
            [-32, -40],
            [20, 7],
            [-4, 7],
            [-30, 26],
          ],
        ],
        { size: 1.1 },
      ),
      m: "orange",
    },
  ],
  words: [
    { p: [stub(-98, -58, 62, 56, 4)], m: "solid", turn: -5 },
    { p: move(type("G", -68, -14, 60), { turn: -6, at: [-68, -30] }), m: "void", exact: true },
    { p: [stub(-40, -52, 48, 50, -4)], m: "dots", torn: true, turn: 4 },
    { p: type("e", -15, -11, 66), m: "solid", exact: true },
    { p: [stub(8, -62, 44, 60, 5)], m: "solid", turn: 3 },
    { p: move(type("t", 30, -12, 72), { turn: 6, at: [30, -30] }), m: "void", exact: true },
    { p: [stub(-80, 6, 48, 62, 4)], m: "orange", turn: 4 },
    { p: type("p", -56, 44, 68), m: "void", exact: true },
    { p: [stub(-34, 2, 50, 52, -5)], m: "solid", turn: -4 },
    { p: type("a", -9, 44, 68), m: "void", exact: true },
    { p: [stub(16, 4, 26, 56, 3)], m: "bars", torn: true },
    { p: type("i", 29, 48, 62), m: "solid", exact: true },
    { p: [stub(44, 0, 54, 60, 5)], m: "solid", turn: 6 },
    { p: type("d", 70, 47, 68), m: "void", exact: true },
  ],
  toggle: [
    {
      p: [
        [
          [-92, -22],
          [-66, -48],
          [62, -46],
          [96, -16],
          [92, 24],
          [64, 48],
          [-62, 46],
          [-96, 20],
        ],
      ],
      m: "solid",
      torn: true,
    },
    {
      p: [
        [
          [-78, -14],
          [-58, -32],
          [30, -32],
          [30, 32],
          [-56, 32],
          [-80, 14],
        ],
      ],
      m: "bars",
    },
    { p: [disc(46, 0, 42, 11, 6)], m: "orange" },
    { p: [disc(46, 0, 14, 7)], m: "void" },
  ],
  ampersand: [
    { p: [stub(-70, -88, 134, 174, 9)], m: "dots", torn: true, turn: 3 },
    { p: [disc(26, 38, 44, 11)], m: "orange" },
    { p: type("&", 0, 68, 206), m: "solid", exact: true },
  ],
  swatches: (["solid", "bars", "dots", "solid", "orange"] as const).map((m, i) => ({
    p: move([stub(-22, -134, 44, 146, 3)], { turn: -46 + i * 23, y: 62 }),
    m,
  })),
  invoice: [
    {
      p: [
        [
          [-52, -88],
          [54, -84],
          [52, 78],
          [42, 88],
          [33, 77],
          [23, 87],
          [13, 77],
          [3, 88],
          [-7, 78],
          [-17, 88],
          [-27, 77],
          [-37, 87],
          [-46, 78],
          [-54, 86],
        ],
      ],
      m: "solid",
    },
    { p: type("$", -2, 14, 120), m: "void", exact: true },
    {
      p: [stub(-44, 30, 84, 6, 1)],
      m: "void",
      exact: true,
      print: <g transform="translate(0 0)">{news(-42, 46, 80, 4)}</g>,
    },
    { p: [stub(6, 44, 62, 26, 5)], m: "orange", turn: -12 },
  ],
  picture: [
    { p: [stub(-84, -80, 166, 158, 5)], m: "solid", torn: true, turn: -3 },
    { p: [stub(-70, -66, 138, 130, 3)], m: "void", turn: -3 },
    {
      p: [stub(-70, -66, 138, 130, 3)],
      m: "orange",
      turn: -3,
      print: <g transform="rotate(-3)">{photo(-62, -62, 124)}</g>,
    },
    { p: [stub(-30, -96, 54, 22, 6)], m: "dots", turn: 5 },
  ],
  curve: [
    { p: [stub(-88, -72, 176, 146, 5)], m: "dots", torn: true, turn: -2 },
    {
      p: [
        ribbon(
          swoops(150, 118).filter((_, i) => i % 5 === 0),
          21,
        ),
      ],
      m: "solid",
    },
    { p: [stub(-94, 44, 32, 32, 4), stub(60, -78, 32, 32, -4)], m: "solid" },
    { p: [disc(12, -8, 23, 9)], m: "orange" },
  ],
  story: [
    { p: [stub(-96, -74, 88, 66, 4)], m: "solid", turn: -4 },
    { p: move(type("1", -52, -16, 66), { turn: -4 }), m: "void", exact: true },
    { p: [stub(4, -70, 88, 66, -4)], m: "dots", torn: true, turn: 3 },
    { p: type("2", 48, -13, 66), m: "solid", exact: true },
    { p: [stub(-90, 6, 88, 66, -4)], m: "bars", torn: true, turn: 3 },
    { p: [disc(-46, 38, 28, 10)], m: "solid" },
    { p: type("3", -46, 58, 56), m: "void", exact: true },
    { p: [stub(6, 2, 90, 68, 5)], m: "orange", turn: -5 },
    { p: type("4", 51, 58, 66), m: "void", exact: true },
  ],
  bubble: [
    {
      p: [
        [
          [-92, -58],
          [88, -66],
          [94, 34],
          [-12, 42],
          [-58, 84],
          [-54, 44],
          [-88, 42],
        ],
      ],
      m: "solid",
      torn: true,
    },
    { p: [disc(-44, -10, 16, 8)], m: "void" },
    { p: [disc(1, -13, 16, 9, 20)], m: "void" },
    { p: [disc(47, -14, 17, 8, 10)], m: "orange" },
  ],
  dial: [
    { p: [disc(0, 0, 90, 14)], m: "dots", torn: true },
    {
      p: Array.from({ length: 13 }, (_, i) =>
        move([stub(-3, -86, 7, 19, 1)], { turn: -135 + i * 22.5 }),
      ).flat(),
      m: "solid",
      exact: true,
    },
    { p: [disc(2, 1, 57, 12, 9)], m: "solid" },
    {
      p: move(
        [
          [
            [-9, -52],
            [9, -54],
            [6, 10],
            [-6, 9],
          ],
        ],
        { turn: 48 },
      ),
      m: "orange",
    },
  ],
  sketches: [
    { p: [stub(-94, -70, 108, 84, 6)], m: "solid", turn: -6 },
    { p: move(type("A", -40, 2, 80), { turn: -6 }), m: "void", exact: true },
    { p: [stub(-12, -14, 108, 84, -6)], m: "orange", turn: 5 },
    { p: move(type("B", 44, 57, 80), { turn: 5, at: [44, 28] }), m: "void", exact: true },
  ],
  keyframe: [
    {
      p: [
        [
          [4, -80],
          [84, 4],
          [-2, 82],
          [-82, -2],
        ],
      ],
      m: "solid",
      torn: true,
    },
    {
      p: [
        [
          [-2, -46],
          [46, -2],
          [3, 48],
          [-47, 3],
        ],
      ],
      m: "bars",
    },
    {
      p: [
        [
          [2, -26],
          [27, 1],
          [-1, 27],
          [-26, -2],
        ],
      ],
      m: "orange",
    },
  ],
  megaphone: [
    {
      p: [
        [
          [-78, 14],
          [-56, 18],
          [-40, 62],
          [-66, 66],
        ],
      ],
      m: "bars",
    },
    {
      p: [
        [
          [-94, -18],
          [-62, -20],
          [6, -66],
          [10, 58],
          [-60, 20],
          [-92, 16],
        ],
      ],
      m: "solid",
    },
    {
      p: [
        [
          [-4, -72],
          [16, -70],
          [20, 62],
          [2, 64],
        ],
      ],
      m: "dots",
      torn: true,
    },
    {
      p: [
        [
          [32, -18],
          [92, -42],
          [94, -30],
          [36, -8],
        ],
      ],
      m: "solid",
    },
    {
      p: [
        [
          [34, 0],
          [98, -5],
          [98, 10],
          [35, 11],
        ],
      ],
      m: "orange",
    },
    {
      p: [
        [
          [33, 20],
          [88, 38],
          [84, 50],
          [30, 30],
        ],
      ],
      m: "solid",
    },
  ],
  terminal: [
    { p: [stub(-94, -68, 188, 134, 5)], m: "solid", torn: true },
    { p: [stub(-90, -63, 178, 17, 2)], m: "bars" },
    {
      p: [
        [
          [-74, -30],
          [-58, -36],
          [-14, 6],
          [-58, 50],
          [-73, 40],
          [-40, 6],
        ],
      ],
      m: "void",
    },
    { p: [stub(0, 28, 66, 20, 5)], m: "orange", turn: -3 },
  ],
  braces: [
    { p: [stub(-96, -80, 84, 156, 5)], m: "dots", torn: true, turn: -4 },
    { p: move(type("{", -52, 48, 178), { turn: -4 }), m: "solid", exact: true },
    { p: [stub(14, -74, 82, 156, -5)], m: "solid", turn: 4 },
    { p: move(type("}", 56, 52, 178), { turn: 4 }), m: "void", exact: true },
    { p: [disc(2, 0, 20, 9)], m: "orange" },
  ],
  check: [
    { p: [stub(-78, -72, 152, 148, 7)], m: "bars", torn: true, turn: 5 },
    { p: [stub(-68, -64, 134, 130, -5)], m: "solid", turn: -4 },
    { p: move([tick], { size: 1.62, x: 8, y: -4 }), m: "orange" },
  ],
  lens: [
    { p: [disc(0, 0, 92, 14)], m: "solid" },
    { p: [disc(2, 1, 72, 12, 8)], m: "bars" },
    { p: [disc(-1, 0, 54, 11)], m: "solid" },
    {
      p: Array.from({ length: 6 }, (_, i): Poly => {
        const at = (r: number, a: number): Dot => [Math.cos(a) * r, Math.sin(a) * r];
        const a = i * 1.047;
        return [at(18, a), at(47, a + 0.55), at(47, a + 1.35), at(20, a + 0.95)];
      }),
      m: "void",
    },
    { p: [disc(0, 0, 15, 6)], m: "orange" },
    { p: [arc(0, 0, 82, 8, -160, -110)], m: "void" },
  ],
  timeline: [
    { p: [stub(-96, -52, 192, 108, 4)], m: "dots", torn: true, turn: 1 },
    { p: [stub(-88, -40, 98, 24, 5)], m: "solid", turn: -1 },
    { p: [stub(-42, -10, 118, 24, -5)], m: "solid", turn: 2, print: news(-32, -4, 90, 3) },
    { p: [stub(10, 22, 80, 24, 5)], m: "solid", turn: -2 },
    {
      p: [
        [
          [-14, -76],
          [20, -78],
          [19, -60],
          [7, -48],
          [9, 68],
          [-1, 68],
          [-2, -48],
          [-14, -60],
        ],
      ],
      m: "orange",
    },
  ],
};

const fills: Record<Stock, string> = {
  solid: INK,
  void: PAPER,
  dots: "url(#cut-dots)",
  bars: "url(#cut-bars)",
  news: INK,
  orange: ORANGE,
};

/** The printed papers, once for the page. */
export const Stocks = () => (
  <svg width="0" height="0" className="absolute" aria-hidden="true">
    <defs>
      <pattern
        id="cut-dots"
        width="5"
        height="5"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(38)"
      >
        <rect width="5" height="5" fill={PAPER} />
        <circle cx="2.5" cy="2.5" r="1.42" fill={INK} />
      </pattern>
      <pattern
        id="cut-bars"
        width="6"
        height="6"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(-52)"
      >
        <rect width="6" height="6" fill={PAPER} />
        <rect width="6" height="2.5" fill={INK} />
      </pattern>
    </defs>
  </svg>
);

export function Paper({ of }: { of: Maker }): ReactNode {
  const pieces = cuts[of].map((c, i) => {
    const seed = of.length * 31 + of.charCodeAt(0) * 7 + i * 97;
    const turned = c.turn
      ? c.p.map((p) => move([p], { turn: c.turn ?? 0, at: middle(p) })[0] ?? p)
      : c.p;
    return {
      ...c,
      cut: c.exact ? turned : turned.map((p, j) => hand(p, seed + j * 41)),
      edge: c.torn ? turned.map((p, j) => tear(p, seed + j * 17)) : [],
    };
  });
  return (
    <svg
      viewBox={view(
        bounds(
          pieces.flatMap((c) => [...c.cut, ...c.edge]),
          3,
        ),
      )}
      aria-hidden="true"
    >
      {pieces.map((c, i) => {
        // Each lies on the last one, and what is under it is in its shadow.
        const under = d(c.torn ? c.edge : c.cut);
        return (
          <g key={i}>
            {!c.exact && i > 0 && (
              <path
                d={under}
                fill={PAPER}
                transform="translate(2.6 3.6)"
                stroke={PAPER}
                strokeWidth={1.6}
              />
            )}
            {c.torn && <path d={under} fill={INK} />}
            <path d={d(c.cut)} fill={fills[c.m]} fillRule="evenodd" />
            {c.print}
          </g>
        );
      })}
    </svg>
  );
}
