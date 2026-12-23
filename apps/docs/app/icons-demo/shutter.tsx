import type { ReactNode } from "react";
import type { Maker } from "../_landing/things";
import {
  arc,
  bounds,
  box,
  cursor,
  d,
  disc,
  ease,
  INK,
  line,
  move,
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
  type Poly,
} from "./shapes";

/**
 * Two: the shutter left open. Each thing is every moment of its own move on one plate: where two
 * frames cross, black turns white. The last frame is whole. The gaps between them are the easing.
 */
type Shot = {
  /** The thing at a moment of its move, from 0 to 1. Shapes inside shapes are holes. */
  pose: (k: number) => Poly[];
  /** What doesn't move: only in the last frame. */
  hold?: Poly[];
  /** The part that matters, in orange, in the last frame. */
  mark?: Poly[];
  frames?: number;
  steady?: boolean;
};

const shots: Record<Maker, Shot> = {
  clapper: {
    pose: (k) =>
      move([box(-80, -52, 160, 22), ...slants(-80, -52, 160, 22, 5)], {
        turn: -58 * (1 - k),
        at: [-80, -30],
      }),
    hold: [
      box(-80, -24, 160, 104),
      ...slants(-80, -24, 160, 22, 5, -22),
      box(-66, 14, 74, 9),
      box(-66, 36, 132, 3),
      box(-66, 52, 38, 9),
      box(-18, 52, 26, 9),
    ],
    mark: [disc(50, 57, 11)],
    frames: 9,
  },
  address: {
    pose: (k) =>
      move([round(-96, -17, 192, 34, 17), ...(k === 1 ? [round(-90, -11, 180, 22, 11)] : [])], {
        turn: 46 * (1 - k),
        at: [-96, 0],
      }),
    hold: [],
    mark: [box(-72, -4.5, 100, 9), box(34, -8, 4, 16)],
    frames: 8,
  },
  strip: {
    pose: (k) =>
      move(
        [
          box(-80, -32, 160, 64),
          ...Array.from({ length: 10 }, (_, i) => box(-75 + i * 15.5, -27, 9, 7)),
          ...Array.from({ length: 10 }, (_, i) => box(-75 + i * 15.5, 20, 9, 7)),
          box(-75, -14, 46, 28),
          box(-23, -14, 46, 28),
          box(29, -14, 46, 28),
        ],
        { turn: -62 * (1 - k), at: [-120, 90] },
      ),
    mark: [disc(0, 0, 8)],
    frames: 7,
  },
  letters: {
    pose: (k) => move(type("Aa", 0, 50, 170), { x: -62 * (1 - k), y: 46 * (1 - k) }),
    frames: 6,
  },
  reel: {
    pose: (k) => {
      const x = -130 * (1 - k);
      return [
        disc(x, 0, 62),
        ...Array.from({ length: 5 }, (_, i) => {
          const a = (i / 5) * Math.PI * 2 + k * 2.1 - Math.PI / 2;
          return disc(x + Math.cos(a) * 36, Math.sin(a) * 36, 15);
        }),
      ];
    },
    mark: [disc(0, 0, 8)],
    frames: 8,
  },
  page: {
    pose: (k) =>
      move(
        [
          box(-80, -56, 160, 112),
          box(-74, -40, 148, 90),
          box(-64, -28, 60, 13),
          box(-64, -9, 48, 13),
          box(-64, 16, 34, 4),
          box(-64, 24, 40, 4),
          box(12, -28, 52, 66),
        ],
        { turn: -50 * (1 - k), at: [-80, 56] },
      ),
    mark: [box(-72, -51, 6, 6)],
    frames: 6,
  },
  pin: {
    pose: (k) => [...move([pin], { y: -110 * (1 - k), turn: 26 * (1 - k) })],
    hold: [],
    mark: type("1", 0, 21, 62),
    frames: 7,
  },
  player: {
    pose: (k) =>
      move(
        [
          [
            [-22, -30],
            [36, 0],
            [-22, 30],
          ],
        ],
        { turn: -120 * (1 - k), size: 2.6 - 1.6 * k },
      ),
    hold: [box(-90, 62, 180, 7)],
    mark: [box(-90, 62, 74, 7)],
    frames: 9,
  },
  cursor: {
    pose: (k) => move([cursor], { x: 104 * (1 - k), y: 84 * (1 - k) }),
    frames: 4,
  },
  words: {
    pose: (k) => type("Get paid.", 0, 46 - 84 * (1 - k), 64),
    mark: [box(-68, 58, 136, 5)],
    frames: 6,
  },
  toggle: {
    pose: (k) => [disc(-50 + 100 * k, 0, 40)],
    hold: [round(-100, -50, 200, 100, 50), round(-94, -44, 188, 88, 44)],
    mark: [disc(50, 0, 13)],
    frames: 9,
  },
  ampersand: {
    pose: (k) => move(type("&", 0, 55, 165), { turn: -80 * (1 - k), at: [-58, 55] }),
    frames: 6,
  },
  swatches: {
    pose: (k) =>
      move([box(-19, -116, 38, 136), box(-13, -110, 26, 70)], { turn: -64 + 116 * k, at: [0, 4] }),
    hold: [],
    mark: [disc(0, 4, 6)],
    frames: 7,
    steady: true,
  },
  invoice: {
    pose: (k) => {
      const h = 14 + 126 * k;
      return [
        [
          [-48, -72],
          [48, -72],
          ...Array.from({ length: 13 }, (_, i): [number, number] => [
            48 - i * 8,
            -72 + h + (i % 2 ? 7 : 0),
          ]),
        ],
        ...(k === 1 ? [...type("$", 0, 8, 88), box(-36, 26, 72, 3), box(-36, 38, 40, 6)] : []),
      ];
    },
    // What came out before is torn off below: its edges, one after another.
    hold: [
      box(-64, -86, 128, 9),
      ...[0, 1, 2, 3].map((i) =>
        ribbon(
          Array.from({ length: 13 }, (_, j): [number, number] => [
            48 - j * 8,
            80 + i * (9 + i * 2) + (j % 2 ? 7 : 0),
          ]),
          5 - i,
        ),
      ),
    ],
    mark: [box(16, 38, 20, 6)],
    frames: 9,
  },
  picture: {
    pose: (k) =>
      move(
        [
          box(-56, -30, 112, 96),
          box(-49, -23, 98, 72),
          [
            [-49, 49],
            [-16, 2],
            [4, 28],
            [18, 12],
            [49, 49],
          ],
        ],
        { turn: 52 * (1 - k), at: [0, -84] },
      ),
    hold: [disc(0, -84, 4), line(0, -84, -40, -30, 1.6), line(0, -84, 40, -30, 1.6)],
    mark: [disc(26, -4, 9)],
    frames: 6,
  },
  curve: {
    pose: (k) => {
      const [x, y] = swoop(k, 164, 124);
      return [disc(x, y, 15)];
    },
    hold: [ribbon(swoops(164, 124), 2.2), box(-88, 67, 12, 12), box(76, -57, 12, 12)],
    mark: [disc(82, -62, 7)],
    frames: 11,
    steady: true,
  },
  story: {
    pose: (k) =>
      move([box(-34, -44, 68, 88)], {
        x: -96 + 156 * k,
        y: 26 * Math.sin(k * 3.1) * -1 + 10,
        turn: -26 + 34 * k,
      }),
    mark: move(type("4", 0, 25, 72), { x: 60, y: 9, turn: 8 }),
    frames: 4,
    steady: true,
  },
  bubble: {
    pose: (k) =>
      move(
        [
          [
            ...round(-80, -56, 160, 98, 30).slice(0, 18),
            [-26, 42],
            [-66, 74],
            [-58, 40],
            ...round(-80, -56, 160, 98, 30).slice(20),
          ],
          disc(-34, -7, 10),
          disc(0, -7, 10),
        ],
        { size: 0.1 + 0.9 * k, at: [-66, 74] },
      ),
    mark: [disc(34, -7, 10)],
    frames: 7,
  },
  dial: {
    pose: (k) => move([box(-9, -62, 18, 62)], { turn: -135 + 190 * k }),
    hold: [
      ...Array.from({ length: 28 }, (_, i) =>
        move([box(-1.4, i % 9 ? -82 : -88, 2.8, i % 9 ? 10 : 16)], { turn: -135 + i * 10 }),
      ).flat(),
    ],
    mark: [disc(0, 0, 14)],
    frames: 13,
  },
  sketches: {
    pose: (k) => [
      ...move([box(-46, -34, 92, 68), ...type("A", 0, 22, 66)], {
        x: -44 * k,
        y: -34 * k,
        turn: -7 * k,
      }),
      ...move([box(-46, -34, 92, 68), ...type("B", 0, 22, 66)], {
        x: 44 * k,
        y: 34 * k,
        turn: 7 * k,
      }),
    ],
    frames: 5,
  },
  keyframe: {
    pose: (k) =>
      move(
        [
          [
            [0, -56],
            [50, 0],
            [0, 56],
            [-50, 0],
          ],
        ],
        { wide: Math.cos((1 - k) * Math.PI * 1.02), x: -90 * (1 - k) },
      ),
    mark: [
      [
        [0, -20],
        [18, 0],
        [0, 20],
        [-18, 0],
      ],
    ],
    frames: 9,
  },
  megaphone: {
    pose: (k) => [arc(-24, 0, 26 + 88 * k, 9, -36, 36)],
    hold: [
      [
        [-92, -14],
        [-66, -16],
        [-14, -50],
        [-14, 50],
        [-66, 16],
        [-92, 14],
      ],
      [
        [-76, 20],
        [-60, 20],
        [-50, 58],
        [-68, 58],
      ],
    ],
    mark: [],
    frames: 5,
    steady: true,
  },
  terminal: {
    pose: (k) => [box(-34 + 84 * k, -8, 22, 40)],
    hold: [
      box(-90, -60, 180, 120),
      box(-86, -44, 172, 100),
      [
        [-74, -8],
        [-66, -14],
        [-42, 12],
        [-66, 38],
        [-74, 32],
        [-55, 12],
      ],
    ],
    mark: [box(50, -8, 22, 40)],
    frames: 5,
    steady: true,
  },
  braces: {
    pose: (k) => [
      ...move(type("{", 0, 42, 150), { x: -66 * k }),
      ...move(type("}", 0, 42, 150), { x: 66 * k }),
    ],
    mark: [disc(0, 0, 11)],
    frames: 6,
  },
  check: {
    pose: (k) =>
      move([box(-60, -60, 120, 120), ...(k === 1 ? [tick] : [])], {
        size: 1.5 - 0.5 * k,
        turn: 24 * (1 - k),
      }),
    frames: 6,
  },
  lens: {
    pose: (k) => [disc(0, 0, 84 - 52 * k, 6, 84 * k)],
    hold: [disc(0, 0, 96), disc(0, 0, 89)],
    mark: [disc(0, 0, 9)],
    frames: 9,
  },
  timeline: {
    pose: (k) => [
      [
        [-88 + 120 * k, -62],
        [-74 + 120 * k, -62],
        [-74 + 120 * k, -48],
        [-79 + 120 * k, -42],
        [-79 + 120 * k, 58],
        [-83 + 120 * k, 58],
        [-83 + 120 * k, -42],
        [-88 + 120 * k, -48],
      ],
    ],
    hold: [box(-98, -32, 92, 18), box(-40, -6, 116, 18), box(8, 20, 88, 18)],
    mark: [box(37, -42, 4, 100), box(32, -62, 14, 14)],
    frames: 12,
  },
};

export function Shutter({ of }: { of: Maker }): ReactNode {
  const { pose, hold = [], mark = [], frames = 8, steady = false } = shots[of];
  const trail = Array.from({ length: frames }, (_, i) =>
    pose(steady ? i / frames : ease(i / frames)),
  );
  const last = pose(1);
  return (
    <svg viewBox={view(bounds([...trail.flat(), ...last, ...hold, ...mark]))} aria-hidden="true">
      {/* A frame at a time, each on its own: what overlaps an odd number of times is ink. */}
      <path d={d(trail.flat())} fill={INK} fillRule="evenodd" />
      <path
        d={d(hold)}
        fill={INK}
        fillRule="evenodd"
        stroke={PAPER}
        strokeWidth={5}
        paintOrder="stroke"
      />
      <path d={d(last)} fill={PAPER} stroke={PAPER} strokeWidth={7} strokeLinejoin="round" />
      <path d={d(last)} fill={INK} fillRule="evenodd" />
      <path d={d(mark)} fill={ORANGE} fillRule="evenodd" />
    </svg>
  );
}
