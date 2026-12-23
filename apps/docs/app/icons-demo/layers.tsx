import type { ReactNode } from "react";
import type { Maker } from "../_landing/things";
import {
  arc,
  bounds,
  box,
  cursor,
  d,
  disc,
  INK,
  line,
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
 * One: the thing taken apart along one axis, sheet by sheet, as mgv takes a page. Each sheet is
 * drawn flat and stood up in the same projection, with the lines that put it together again and
 * the one measure its frame is checked against.
 */
export type Sheet = {
  z: number;
  cut: Poly[];
  /** What is printed on it. */
  ink?: Poly[];
  fill?: "paper" | "ink" | "orange" | "none";
  thick?: number;
};
export type Plan = { sheets: Sheet[]; axes: Dot[]; measure: string };

export const X: Dot = [0.84, 0.34];
export const Z: Dot = [-0.82, 0.36];
export const stand = ([x, y]: Dot, z: number): Dot => [
  x * X[0] + z * Z[0],
  x * X[1] + y + z * Z[1],
];
const lay = (ps: Poly[], z: number) => ps.map((p) => p.map((q) => stand(q, z)));

const frame = (x: number, y: number, w: number, h: number, t = 1.6) => [
  box(x, y, w, h),
  box(x + t, y + t, w - 2 * t, h - 2 * t),
];
const rule = (x: number, y: number, w: number, t = 2.4) => box(x, y, w, t);

export const plans: Record<Maker, Plan> = {
  clapper: {
    sheets: [
      { z: 0, cut: [box(-60, -22, 120, 76)], thick: 7 },
      {
        z: 34,
        cut: [box(-60, -22, 120, 76)],
        ink: [
          ...frame(-54, -16, 108, 64),
          rule(-48, -4, 50, 8),
          rule(-54, 12, 108, 1.4),
          rule(-48, 22, 26, 8),
          rule(-10, 22, 20, 8),
          rule(-54, 36, 108, 1.4),
        ],
      },
      { z: 62, cut: [box(-60, -40, 120, 18)], ink: slants(-60, -40, 120, 18, 5), thick: 5 },
      {
        z: 90,
        cut: move([box(-60, -58, 120, 18)], { turn: -20, at: [-60, -40] }),
        ink: move(slants(-60, -58, 120, 18, 5), { turn: -20, at: [-60, -40] }),
        thick: 5,
      },
      { z: 108, cut: [disc(-53, -46, 5)], fill: "orange", thick: 5 },
    ],
    axes: [
      [-60, 54],
      [60, 54],
      [60, -22],
      [-53, -46],
    ],
    measure: "24 fps",
  },
  address: {
    sheets: [
      { z: 0, cut: [round(-90, -17, 180, 34, 17)], thick: 8 },
      {
        z: 30,
        cut: [round(-90, -17, 180, 34, 17)],
        ink: [round(-84, -11, 168, 22, 11), round(-82.6, -9.6, 165.2, 19.2, 9.6)],
      },
      {
        z: 58,
        cut: [box(-58, -10, 100, 20)],
        ink: Array.from({ length: 11 }, (_, i) =>
          box(-53 + i * 8.4, i === 4 || i === 8 ? 3 : -5, 5, i === 4 || i === 8 ? 2.4 : 10),
        ),
      },
      { z: 58, cut: [disc(-74, 0, 6)], ink: [disc(-74, 0, 2.4)] },
      { z: 82, cut: [box(48, -13, 4, 26)], fill: "orange", thick: 4 },
    ],
    axes: [
      [-73, 17],
      [73, 17],
      [73, -17],
    ],
    measure: "https://",
  },
  strip: {
    sheets: [
      ...[0, 26, 52, 78].map((z, i): Sheet => ({
        z,
        cut: [
          box(-38, -32, 76, 64),
          ...Array.from({ length: 6 }, (_, j) => box(-33 + j * 12, -27, 7, 6)),
          ...Array.from({ length: 6 }, (_, j) => box(-33 + j * 12, 21, 7, 6)),
        ],
        ink: [
          ...frame(-33, -16, 66, 32, 1.2),
          ...(i === 3 ? [] : [disc(-20 + i * 13, 8 - i * 7, 5)]),
        ],
        thick: 2,
      })),
      { z: 79, cut: [disc(19, -8, 7)], fill: "orange", thick: 2 },
    ],
    axes: [
      [-38, 32],
      [38, 32],
      [38, -32],
    ],
    measure: "4 frames",
  },
  letters: {
    sheets: [
      {
        z: 0,
        cut: [box(-66, -46, 132, 92)],
        ink: [
          rule(-66, -30, 132, 1),
          rule(-66, 0, 132, 1),
          rule(-66, 30, 132, 1),
          box(-48, -46, 1, 92),
          box(50, -46, 1, 92),
        ],
      },
      { z: 30, cut: type("Aa", 0, 30, 92), fill: "none" },
      { z: 62, cut: type("Aa", 0, 30, 92), fill: "ink", thick: 12 },
      { z: 62.5, cut: [box(4, 36, 44, 4)], fill: "orange" },
    ],
    axes: [
      [-47, 30],
      [47, 30],
      [-23, -32],
    ],
    measure: "700",
  },
  reel: {
    sheets: [
      { z: 0, cut: [disc(0, 0, 52), ...holes(33, 13)], thick: 4 },
      {
        z: 34,
        cut: [disc(0, 0, 45), disc(0, 0, 15)],
        ink: [41, 36, 31, 26, 21].flatMap((r) => [disc(0, 0, r), disc(0, 0, r - 1.4)]),
        thick: 14,
      },
      { z: 66, cut: [disc(0, 0, 52), ...holes(33, 13)], thick: 4 },
      { z: 94, cut: [disc(0, 0, 11), disc(0, 0, 4)], fill: "orange", thick: 12 },
    ],
    axes: [
      [0, -52],
      [0, 52],
      [0, 0],
    ],
    measure: "Ø 180",
  },
  page: {
    sheets: [
      {
        z: 0,
        cut: [box(-72, -48, 144, 96)],
        ink: [rule(-72, -36, 144, 1.4), ...[-66, -58, -50].map((x) => disc(x, -42, 2))],
        thick: 5,
      },
      { z: 36, cut: [box(-62, -28, 62, 34)], ink: [rule(-57, -22, 50, 8), rule(-57, -10, 36, 8)] },
      {
        z: 36,
        cut: [box(-62, 14, 62, 24)],
        ink: [rule(-57, 19, 50), rule(-57, 25, 44), rule(-57, 31, 30)],
      },
      {
        z: 66,
        cut: [box(10, -28, 52, 66)],
        ink: [
          ...frame(14, -24, 44, 58, 1.2),
          [
            [15, 33],
            [30, 6],
            [42, 22],
            [48, 14],
            [57, 33],
          ],
          disc(46, -10, 5),
        ],
        thick: 3,
      },
      { z: 92, cut: [round(-58, 14, 40, 16, 8)], fill: "orange", thick: 4 },
    ],
    axes: [
      [-62, -28],
      [62, 38],
      [62, -28],
      [-38, 30],
    ],
    measure: "1440",
  },
  pin: {
    sheets: [
      { z: 0, cut: [pin], thick: 8 },
      { z: 34, cut: [disc(0, 0, 32)], ink: [disc(0, 0, 29), disc(0, 0, 27.6)] },
      { z: 60, cut: type("1", 0, 20, 58), fill: "orange", thick: 5 },
    ],
    axes: [
      [-42, 42],
      [32, 0],
      [0, -32],
    ],
    measure: "x, y",
  },
  player: {
    sheets: [
      { z: 0, cut: [box(-76, -46, 152, 92)], thick: 6 },
      {
        z: 32,
        cut: [box(-70, -40, 140, 66)],
        ink: [
          ...frame(-70, -40, 140, 66, 1.2),
          line(-70, -40, 70, 26, 0.8),
          line(-70, 26, 70, -40, 0.8),
        ],
      },
      { z: 60, cut: [disc(0, -7, 24)], fill: "paper", thick: 3 },
      {
        z: 82,
        cut: [
          [
            [-8, -21],
            [17, -7],
            [-8, 7],
          ],
        ],
        fill: "orange",
        thick: 5,
      },
      { z: 48, cut: [box(-70, 32, 140, 8)], ink: [box(-70, 32, 58, 8)] },
    ],
    axes: [
      [-70, -40],
      [70, 40],
      [70, -40],
      [0, 17],
    ],
    measure: "1920",
  },
  cursor: {
    sheets: [
      { z: 0, cut: move([cursor], { size: 1.02 }), fill: "none" },
      { z: 30, cut: move([cursor], { size: 1.02 }), fill: "none" },
      { z: 62, cut: move([cursor], { size: 1.02 }), fill: "ink", thick: 12 },
      { z: 64, cut: [disc(-43, -63, 5)], fill: "orange", thick: 2 },
    ],
    axes: [
      [-43, -63],
      [45, 14],
      [9, 69],
    ],
    measure: "12 px",
  },
  words: {
    sheets: [
      { z: 0, cut: [box(-74, -40, 148, 80)], ink: [rule(-74, -13, 148, 1), rule(-74, 14, 148, 1)] },
      { z: 30, cut: [box(-68, -34, 92, 20)], fill: "ink", thick: 4 },
      { z: 54, cut: [box(-68, -7, 128, 20)], fill: "ink", thick: 4 },
      { z: 78, cut: [box(-68, 20, 62, 14)], fill: "orange", thick: 4 },
    ],
    axes: [
      [-68, -34],
      [-68, 34],
      [60, 13],
    ],
    measure: "6 words",
  },
  toggle: {
    sheets: [
      { z: 0, cut: [round(-66, -36, 132, 72, 36)], thick: 10 },
      {
        z: 34,
        cut: [round(-58, -28, 116, 56, 28)],
        ink: [round(-52, -22, 104, 44, 22), round(-50.6, -20.6, 101.2, 41.2, 20.6)],
      },
      { z: 62, cut: [disc(30, 0, 26)], fill: "ink", thick: 8 },
      { z: 86, cut: [disc(30, 0, 15)], fill: "orange", thick: 3 },
    ],
    axes: [
      [-30, 36],
      [30, 26],
      [30, -26],
    ],
    measure: "0 / 1",
  },
  ampersand: {
    sheets: [
      {
        z: 0,
        cut: [box(-50, -54, 100, 108)],
        ink: [
          rule(-50, 36, 100, 1),
          rule(-50, -36, 100, 1),
          box(-32, -54, 1, 108),
          box(32, -54, 1, 108),
        ],
      },
      { z: 28, cut: type("&", 0, 36, 107), fill: "none" },
      { z: 46, cut: type("&", 0, 36, 107), fill: "none" },
      { z: 76, cut: type("&", 0, 36, 107), fill: "ink", thick: 12 },
      { z: 78, cut: [disc(33, 36, 4)], fill: "orange" },
    ],
    axes: [
      [-32, 36],
      [33, 36],
      [0, -36],
    ],
    measure: "U+0026",
  },
  swatches: {
    sheets: [
      { z: 0, cut: [box(-26, -46, 52, 92)], fill: "ink", thick: 3 },
      {
        z: 24,
        cut: [box(-26, -46, 52, 92)],
        ink: Array.from({ length: 11 }, (_, i) => rule(-22, -42 + i * 5, 44, 2.4)),
        thick: 2,
      },
      {
        z: 48,
        cut: [box(-26, -46, 52, 92)],
        ink: Array.from({ length: 11 }, (_, i) => rule(-22, -42 + i * 5, 44, 0.9)),
        thick: 2,
      },
      { z: 72, cut: [box(-26, -46, 52, 92)], thick: 2 },
      { z: 74, cut: [box(-22, -42, 44, 53)], fill: "orange" },
      { z: 74, cut: [box(-22, 20, 30, 3), box(-22, 27, 20, 3)], fill: "ink" },
      { z: 98, cut: [disc(16, 36, 4.5)], fill: "ink", thick: 3 },
    ],
    axes: [
      [-26, 46],
      [16, 36],
      [26, -46],
    ],
    measure: "#ff5a1c",
  },
  invoice: {
    sheets: [
      { z: 0, cut: [box(-42, -56, 84, 112)], thick: 4 },
      { z: 28, cut: [box(-36, -50, 72, 16)], ink: [rule(-31, -45, 40, 6)] },
      { z: 50, cut: [box(-36, -28, 72, 34)], ink: type("$420", 0, -3, 32) },
      { z: 72, cut: [box(-36, 14, 72, 14)], ink: [rule(-31, 20, 34), disc(28, 21, 3)] },
      { z: 72, cut: [box(-36, 34, 72, 14)], ink: [rule(-31, 40, 26), disc(28, 41, 3)] },
      { z: 94, cut: [round(-36, 34, 40, 14, 7)], fill: "orange", thick: 3 },
    ],
    axes: [
      [-36, -50],
      [36, 48],
      [36, -50],
    ],
    measure: "0142",
  },
  picture: {
    sheets: [
      { z: 0, cut: [box(-54, -54, 108, 108)], thick: 4 },
      { z: 26, cut: [disc(18, -20, 13)], fill: "orange", thick: 2 },
      {
        z: 48,
        cut: [
          [
            [-48, 48],
            [-48, 14],
            [-16, -22],
            [14, 20],
            [28, 4],
            [48, 26],
            [48, 48],
          ],
        ],
        ink: Array.from({ length: 5 }, (_, i) => line(-16, -20 + i * 9, -30 + i * 2, 4 + i * 9, 1)),
      },
      {
        z: 70,
        cut: [
          [
            [-48, 48],
            [-20, 24],
            [16, 38],
            [48, 30],
            [48, 48],
          ],
        ],
        fill: "ink",
      },
      { z: 96, cut: [box(-54, -54, 108, 108), box(-47, -47, 94, 94)], thick: 4 },
    ],
    axes: [
      [-54, 54],
      [54, 54],
      [54, -54],
      [-54, -54],
    ],
    measure: "4 : 4",
  },
  curve: {
    sheets: [
      {
        z: 0,
        cut: [box(-60, -50, 120, 100)],
        ink: [
          ...[-30, 0, 30].map((x) => box(x, -50, 0.9, 100)),
          ...[-25, 0, 25].map((y) => rule(-60, y, 120, 0.9)),
        ],
        thick: 3,
      },
      {
        z: 34,
        cut: [
          line(-60, 50, 24, 50, 1.4),
          line(60, -50, -24, -50, 1.4),
          box(20, 46, 8, 8),
          box(-28, -54, 8, 8),
        ],
        fill: "ink",
      },
      { z: 62, cut: [ribbon(swoops(120, 100), 5)], fill: "ink", thick: 5 },
      { z: 86, cut: [disc(...swoop(0.62, 120, 100), 8)], fill: "orange", thick: 5 },
    ],
    axes: [
      [-60, 50],
      [60, -50],
      [60, 50],
    ],
    measure: ".3, 0, .7, 1",
  },
  story: {
    sheets: [0, 28, 56, 84].map((z, i) => ({
      z,
      cut: [box(-44, -34, 88, 68)],
      ink: [
        ...frame(-39, -29, 78, 46, 1.2),
        ...type(String(i + 1), 0, 9, 40),
        rule(-39, 23, 50 - i * 8),
      ],
      fill: i === 3 ? ("orange" as const) : ("paper" as const),
      thick: 3,
    })),
    axes: [
      [-44, 34],
      [44, 34],
      [44, -34],
    ],
    measure: "4 beats",
  },
  bubble: {
    sheets: [
      { z: 0, cut: [talk(66, 42, 18)], thick: 7 },
      {
        z: 34,
        cut: [talk(58, 34, 12)],
        ink: [rule(-46, -18, 92, 5), rule(-46, -5, 78, 5), rule(-46, 8, 50, 5)],
      },
      { z: 66, cut: [disc(-26, 0, 8)], fill: "ink", thick: 5 },
      { z: 66, cut: [disc(0, 0, 8)], fill: "ink", thick: 5 },
      { z: 66, cut: [disc(26, 0, 8)], fill: "orange", thick: 5 },
    ],
    axes: [
      [66, -20],
      [-50, 60],
      [26, 8],
    ],
    measure: "bigger",
  },
  dial: {
    sheets: [
      { z: 0, cut: [disc(0, 0, 54)], thick: 5 },
      {
        z: 28,
        cut: [disc(0, 0, 54), disc(0, 0, 36)],
        ink: Array.from({ length: 28 }, (_, i) =>
          move([box(-0.8, -51, 1.6, i % 9 ? 6 : 11)], { turn: -135 + i * 10 }),
        ).flat(),
      },
      { z: 58, cut: [disc(0, 0, 32)], ink: [disc(0, 0, 27), disc(0, 0, 25.8)], thick: 12 },
      { z: 82, cut: move([box(-3, -30, 6, 22)], { turn: 55 }), fill: "orange", thick: 4 },
    ],
    axes: [
      [0, -54],
      [0, 54],
      [54, 0],
    ],
    measure: "270°",
  },
  sketches: {
    sheets: [
      {
        z: 0,
        cut: [box(-52, -36, 104, 72)],
        ink: [...frame(-47, -31, 94, 62, 1.2), ...type("A", 0, 20, 60)],
        thick: 3,
      },
      { z: 46, cut: [box(-52, -36, 104, 72)], fill: "none" },
      {
        z: 92,
        cut: [box(-52, -36, 104, 72)],
        ink: [...frame(-47, -31, 94, 62, 1.2), ...type("B", 0, 20, 60)],
        thick: 3,
      },
      { z: 94, cut: [disc(38, -22, 7)], fill: "orange", thick: 2 },
    ],
    axes: [
      [-52, 36],
      [52, 36],
      [52, -36],
    ],
    measure: "A or B",
  },
  keyframe: {
    sheets: [
      ...[0, 14, 34, 62].map((z): Sheet => ({ z, cut: [gem(46)], fill: "none" })),
      { z: 100, cut: [gem(46)], fill: "ink", thick: 6 },
      { z: 102, cut: [gem(18)], fill: "orange", thick: 2 },
    ],
    axes: [
      [-46, 0],
      [46, 0],
      [0, 46],
      [0, -46],
    ],
    measure: "f 126",
  },
  megaphone: {
    sheets: [
      { z: -20, cut: [disc(0, 0, 13)], fill: "ink", thick: 14 },
      ...[14, 22, 30, 38, 46, 54].map((z, i): Sheet => ({
        z,
        cut: [disc(0, 0, 15 + i * 6)],
        thick: 2,
      })),
      { z: 66, cut: [disc(0, 0, 54), disc(0, 0, 45)], fill: "ink", thick: 5 },
      { z: 90, cut: [disc(0, 0, 40), disc(0, 0, 38.5)], fill: "ink" },
      { z: 106, cut: [disc(0, 0, 26), disc(0, 0, 24.5)], fill: "ink" },
      { z: 120, cut: [disc(0, 0, 8)], fill: "orange", thick: 3 },
    ],
    axes: [
      [0, 0],
      [0, 54],
      [54, 0],
    ],
    measure: "louder",
  },
  terminal: {
    sheets: [
      {
        z: 0,
        cut: [box(-70, -46, 140, 92)],
        ink: [rule(-70, -34, 140, 1.4), ...[-64, -57, -50].map((x) => disc(x, -40, 1.9))],
        thick: 6,
      },
      {
        z: 32,
        cut: [box(-62, -26, 124, 64)],
        ink: [rule(-40, -18, 60, 4), rule(-40, -7, 84, 4), rule(-40, 4, 44, 4)],
      },
      {
        z: 60,
        cut: [
          [
            [-58, -18],
            [-52, -23],
            [-40, -12],
            [-52, -1],
            [-58, -6],
            [-51, -12],
          ],
        ],
        fill: "ink",
        thick: 4,
      },
      { z: 80, cut: [box(-38, 16, 11, 18)], fill: "orange", thick: 4 },
    ],
    axes: [
      [-62, 38],
      [62, 38],
      [62, -26],
    ],
    measure: "film.tsx",
  },
  braces: {
    sheets: [
      { z: 0, cut: type("}", 44, 32, 114), fill: "ink", thick: 8 },
      { z: 22, cut: [box(-22, -30, 44, 10)], ink: [rule(-18, -26.4, 30, 3)] },
      { z: 40, cut: [box(-22, -5, 44, 10)], fill: "orange", thick: 3 },
      { z: 58, cut: [box(-22, 20, 44, 10)], ink: [rule(-18, 23.6, 24, 3)] },
      { z: 80, cut: type("{", -44, 32, 114), fill: "ink", thick: 8 },
    ],
    axes: [
      [-22, -30],
      [22, 30],
      [22, -30],
    ],
    measure: "{ film }",
  },
  check: {
    sheets: [
      { z: 0, cut: [box(-50, -50, 100, 100)], thick: 8 },
      { z: 34, cut: [box(-42, -42, 84, 84)], ink: [...frame(-36, -36, 72, 72, 1.2)] },
      { z: 66, cut: move([tick], { size: 0.74 }), fill: "orange", thick: 9 },
    ],
    axes: [
      [-42, 42],
      [42, 42],
      [42, -42],
    ],
    measure: "0 cut",
  },
  lens: {
    sheets: [
      { z: 0, cut: [disc(0, 0, 50), disc(0, 0, 38)], thick: 14 },
      {
        z: 32,
        cut: [disc(0, 0, 40)],
        ink: [
          disc(0, 0, 36),
          disc(0, 0, 20, 6),
          ...Array.from({ length: 6 }, (_, i) => {
            const a = (i / 6) * Math.PI * 2;
            const b = a + 1.05;
            return line(
              Math.cos(a) * 20,
              Math.sin(a) * 20,
              Math.cos(b) * 36,
              Math.sin(b) * 36,
              1.6,
            );
          }),
        ],
      },
      {
        z: 58,
        cut: [disc(0, 0, 32)],
        ink: [arc(0, 0, 25, 1.6, -170, -95), arc(0, 0, 19, 1.6, -165, -110)],
        thick: 5,
      },
      {
        z: 86,
        cut: [disc(0, 0, 54), disc(0, 0, 40)],
        ink: Array.from({ length: 36 }, (_, i) =>
          move([box(-0.7, -52, 1.4, 8)], { turn: i * 10 }),
        ).flat(),
        thick: 8,
      },
      { z: 87, cut: [disc(0, -47, 3.5)], fill: "orange" },
    ],
    axes: [
      [0, -50],
      [0, 50],
      [0, 0],
    ],
    measure: "50 mm",
  },
  timeline: {
    sheets: [
      {
        z: 0,
        cut: [box(-80, -40, 160, 80)],
        ink: Array.from({ length: 21 }, (_, i) => box(-76 + i * 7.6, -36, 1, i % 5 ? 4 : 8)),
        thick: 4,
      },
      { z: 28, cut: [box(-74, -20, 74, 14)], fill: "ink", thick: 5 },
      { z: 28, cut: [box(-24, 0, 92, 14)], thick: 5 },
      { z: 28, cut: [box(8, 20, 60, 14)], fill: "ink", thick: 5 },
      {
        z: 62,
        cut: [
          box(-1.4, -40, 2.8, 80),
          [
            [-7, -52],
            [7, -52],
            [7, -42],
            [0, -34],
            [-7, -42],
          ],
        ],
        fill: "orange",
        thick: 3,
      },
    ],
    axes: [
      [-74, -20],
      [68, 34],
      [0, 40],
    ],
    measure: "15.0 s",
  },
};

function holes(at: number, r: number) {
  return Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    return disc(Math.cos(a) * at, Math.sin(a) * at, r);
  });
}
function gem(r: number): Poly {
  return [
    [0, -r],
    [r, 0],
    [0, r],
    [-r, 0],
  ];
}
function talk(w: number, h: number, tail: number): Poly {
  return [
    [-w, -h],
    [w, -h],
    [w, h],
    [-w + tail * 2.4, h],
    [-w + tail * 0.9, h + tail],
    [-w + tail * 0.9, h],
    [-w, h],
  ];
}

const fills = { paper: PAPER, ink: INK, orange: ORANGE, none: "none" };

export function Layers({ of }: { of: Maker }): ReactNode {
  const { sheets, axes, measure } = plans[of];
  const order = [...sheets].sort((a, b) => a.z - b.z);
  const zs = order.map((s) => s.z);
  const [near, far] = [Math.max(...zs) + 8, Math.min(...zs) - 8];
  // The far sheet's outer edge is the one nothing passes in front of: the measure stands beside it.
  const back = bounds(order[0]?.cut ?? [], 0);
  const beside = back.x + back.w + 10;
  const deep = order[0]?.z ?? 0;
  const a = stand([beside, back.y], deep);
  const b = stand([beside, back.y + back.h], deep);
  const mid: Dot = [a[0] + 8, (a[1] + b[1]) / 2];
  const all = order.flatMap((s) => [...lay(s.cut, s.z), ...lay(s.cut, s.z - (s.thick ?? 0))]);
  const hair = { fill: "none", stroke: INK, vectorEffect: "non-scaling-stroke" } as const;
  return (
    <svg viewBox={view(bounds([...all, [a, b, [mid[0] + 3, mid[1]]]], 5))} aria-hidden="true">
      <g>
        <path
          d={`M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}M${n(a[0] - 4)} ${n(a[1])}h8M${n(b[0] - 4)} ${n(b[1])}h8`}
          {...hair}
        />
        <text
          transform={`translate(${n(mid[0])} ${n(mid[1])}) rotate(90)`}
          textAnchor="middle"
          fontSize={9}
          fontFamily="var(--font-mono)"
          fill={INK}
        >
          {measure}
        </text>
      </g>
      {axes.map((p, i) => {
        const [x1, y1] = stand(p, far);
        const [x2, y2] = stand(p, near);
        return (
          <path
            key={i}
            d={`M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`}
            {...hair}
            strokeDasharray="2 3"
            opacity={0.6}
          />
        );
      })}
      {order.map((s, i) => {
        const fill = fills[s.fill ?? "paper"];
        const edge = s.thick ?? 0;
        const steps = Math.ceil(edge / 1.2);
        const side = s.fill === "ink" ? PAPER : INK;
        return (
          <g key={i} strokeLinejoin="round">
            {edge > 0 && (
              <g fill={INK} fillRule="evenodd" stroke={INK} strokeWidth={1}>
                {Array.from({ length: steps }, (_, j) => (
                  <path
                    key={j}
                    d={d(lay(s.cut, s.z - edge + (j / steps) * edge))}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </g>
            )}
            <path
              d={d(lay(s.cut, s.z))}
              fill={fill}
              fillRule="evenodd"
              stroke={edge > 0 && s.fill === "ink" ? side : INK}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
            {s.ink && (
              <path
                d={d(lay(s.ink, s.z))}
                fill={s.fill === "orange" ? "#000" : INK}
                fillRule="evenodd"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}
