import type { Maker } from "./things";

/** How much ink a pixel has: none, the faint ground of a thing, gray, or all of it. */
export type Ink = 0 | 1 | 2 | 3;

/** A small screen that a thing is drawn on, again at every tick. */
class Sheet {
  readonly ink: Uint8Array;
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.ink = new Uint8Array(w * h);
  }
  dot(x: number, y: number, ink: Ink) {
    const [c, r] = [Math.round(x), Math.round(y)];
    if (c >= 0 && r >= 0 && c < this.w && r < this.h) this.ink[r * this.w + c] = ink;
  }
  at(x: number, y: number): number {
    return this.ink[y * this.w + x] ?? 0;
  }
  box(x: number, y: number, w: number, h: number, ink: Ink) {
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) this.dot(x + c, y + r, ink);
  }
  /** A border one pixel wide, and what is inside it. */
  frame(x: number, y: number, w: number, h: number, edge: Ink, inside: Ink = 1) {
    this.box(x, y, w, h, edge);
    this.box(x + 1, y + 1, w - 2, h - 2, inside);
  }
  /** What is drawn in rows of characters: "#" has the ink, "." is left as it was. */
  art(rows: readonly string[], x: number, y: number, ink: Ink = 3) {
    rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) if (row[c] === "#") this.dot(x + c, y + r, ink);
    });
  }
  /** Words in the small face, and where they end. */
  say(text: string, x: number, y: number, ink: Ink = 3) {
    let at = x;
    for (const letter of text) {
      const rows = small[letter];
      if (rows) this.art(rows, at, y, ink);
      at += (rows?.[0]?.length ?? 2) + 1;
    }
    return at;
  }
  line(x: number, y: number, x2: number, y2: number, ink: Ink) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x), Math.abs(y2 - y))));
    for (let i = 0; i <= n; i++) this.dot(x + ((x2 - x) * i) / n, y + ((y2 - y) * i) / n, ink);
  }
}

/** Five pixels tall. */
const small: Partial<Record<string, readonly string[]>> = {
  "0": ["###", "#.#", "#.#", "#.#", "###"],
  "1": [".#.", "##.", ".#.", ".#.", "###"],
  "2": ["###", "..#", "###", "#..", "###"],
  "3": ["###", "..#", ".##", "..#", "###"],
  "4": ["#.#", "#.#", "###", "..#", "..#"],
  "5": ["###", "#..", "###", "..#", "###"],
  "6": ["###", "#..", "###", "#.#", "###"],
  "7": ["###", "..#", ".#.", ".#.", ".#."],
  "8": ["###", "#.#", "###", "#.#", "###"],
  "9": ["###", "#.#", "###", "..#", "###"],
  $: [".##", "##.", ".#.", ".##", "##."],
  a: ["...", "##.", ".##", "#.#", "###"],
  c: ["...", "###", "#..", "#..", "###"],
  e: ["...", "###", "###", "#..", "###"],
  m: [".....", "####.", "#.#.#", "#.#.#", "#.#.#"],
  o: ["...", "###", "#.#", "#.#", "###"],
  ".": [".", ".", ".", ".", "#"],
};

const large = {
  A: [
    "...###...",
    "...###...",
    "..#####..",
    "..##.##..",
    "..##.##..",
    ".###.###.",
    ".##...##.",
    ".#######.",
    "#########",
    "###...###",
    "##.....##",
    "##.....##",
  ],
  a: [
    "........",
    "........",
    "........",
    "........",
    ".#####..",
    "#######.",
    ".....##.",
    ".######.",
    "#######.",
    "##...##.",
    "#######.",
    ".####.##",
  ],
  R: [
    "#######..",
    "########.",
    "##....##.",
    "##....##.",
    "##....##.",
    "########.",
    "#######..",
    "##..##...",
    "##..###..",
    "##...##..",
    "##...###.",
    "##....##.",
  ],
  r: [
    "........",
    "........",
    "........",
    "........",
    "##.####.",
    "#######.",
    "###..##.",
    "##......",
    "##......",
    "##......",
    "##......",
    "##......",
  ],
  G: [
    ".######..",
    "########.",
    "##....##.",
    "##.......",
    "##.......",
    "##..####.",
    "##..####.",
    "##....##.",
    "##....##.",
    "##....##.",
    "########.",
    ".######..",
  ],
  g: [
    "........",
    "........",
    ".######.",
    "#######.",
    "##...##.",
    "##...##.",
    "#######.",
    ".######.",
    ".....##.",
    "##...##.",
    "#######.",
    ".#####..",
  ],
} as const;

const ampersand = [
  "...#####.....",
  "..#######....",
  ".###...###...",
  ".##.....##...",
  ".###...###...",
  "..#######....",
  "...####......",
  "..######...##",
  ".###.####.###",
  "###...######.",
  "##.....####..",
  "###....#####.",
  ".############",
  "..######..###",
];
const get = [
  ".####.............",
  "##..##.......##...",
  "##......####.####.",
  "##.###.##..#.##...",
  "##..##.#####.##...",
  "##..##.##....##...",
  ".#####..####..###.",
];
const paid = [
  "............##....##...",
  "####..####........##...",
  "##.##....##.##.#####...",
  "##.##.#####.##.##.##...",
  "####..##.##.##.##.##.##",
  "##....#####.##.#####.##",
  "##.....................",
];
const horn = [
  "...........##",
  ".........####",
  "......#######",
  "...##########",
  "#############",
  "#############",
  "#############",
  "...##########",
  "...##.#######",
  "...##....####",
  "...###.....##",
  "....##.......",
];
const arrow = [
  "#...........",
  "##..........",
  "###.........",
  "####........",
  "#####.......",
  "######......",
  "#######.....",
  "########....",
  "#########...",
  "##########..",
  "###########.",
  "#######.....",
  "###.####....",
  "##..####....",
  "#....####...",
  ".....####...",
  "......##....",
];
const brace = [
  "..###",
  ".##..",
  ".##..",
  ".##..",
  ".##..",
  "##...",
  ".##..",
  ".##..",
  ".##..",
  ".##..",
  "..###",
];
const hills = ["....#........", "...###.......", "..#####...#..", ".#######.###.", "#############"];

/** From 0 to 1 along a stretch of time, slow at both ends. */
const ease = (t: number, from: number, to: number) => {
  const k = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return k * k * (3 - 2 * k);
};
/** The same, at one pace. */
const run = (t: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (t - from) / (to - from)));

type Sprite = {
  w: number;
  h: number;
  /** A moment at which it says what it is, for when nothing moves. */
  rest: number;
  draw: (s: Sheet, t: number) => void;
};

const sprites: Record<Maker, Sprite> = {
  clapper: {
    w: 19,
    h: 19,
    rest: 0,
    draw(s, time) {
      const t = time % 4.6;
      const open = 0.5 * (1 - ease(t, 1.5, 1.68)) + 0.5 * ease(t, 2.5, 3.5);
      for (let x = 0; x < 19; x++) {
        const y = 6 - Math.round(x * open * 0.66);
        for (let r = 0; r < 3; r++) s.dot(x, y + r - 1, (x + r + 20) % 6 < 3 ? 3 : 1);
      }
      for (let x = 0; x < 19; x++)
        for (let r = 0; r < 2; r++) s.dot(x, 8 + r, (x - r + 20) % 6 < 3 ? 3 : 1);
      s.frame(0, 10, 19, 9, 3);
      const take = 1 + (Math.floor((time + 3.1) / 4.6) % 9);
      s.say(String(take), 14, 12);
      s.box(2, 12, 8, 1, 2);
      s.box(2, 14, 5, 1, 2);
      s.box(2, 16, 7, 1, 2);
    },
  },
  address: {
    w: 37,
    h: 11,
    rest: 3,
    draw(s, time) {
      const t = time % 6;
      s.frame(0, 0, 37, 11, 3);
      const text = "acme.com";
      const typed =
        t < 5.2 ? Math.floor(run(t, 0.5, 2.1) * 8) : 8 - Math.ceil(run(t, 5.2, 5.7) * 8);
      const end = s.say(text.slice(0, typed), 3, 3);
      if (typed < 8 || t % 0.8 < 0.4) s.box(end, 2, 1, 7, 2);
    },
  },
  strip: {
    w: 31,
    h: 15,
    rest: 0,
    draw(s, time) {
      const along = Math.floor(time * 5);
      s.box(0, 0, 31, 15, 3);
      for (let x = 0; x < 31; x++) {
        const at = (x + along) % 13;
        const shot = Math.floor((x + along) / 13) % 3;
        if ((x + along) % 4 < 2) {
          s.dot(x, 1, 0);
          s.dot(x, 13, 0);
        }
        if (at === 0) continue;
        s.box(x, 3, 1, 9, 1);
        const c = at - 6.5;
        if (shot === 0 && Math.abs(c) < 4)
          s.box(x, 11 - Math.round(4 - Math.abs(c)), 1, 5 - Math.floor(Math.abs(c)), 2);
        if (shot === 1) for (let y = 4; y < 11; y++) if (Math.hypot(c, y - 7) < 3) s.dot(x, y, 3);
        if (shot === 2 && at > 2 && at < 11) {
          s.dot(x, 5, 3);
          if (at < 8) s.dot(x, 7, 2);
          if (at < 6) s.dot(x, 9, 2);
        }
      }
    },
  },
  letters: {
    w: 19,
    h: 12,
    rest: 0,
    draw(s, time) {
      const pairs = [
        [large.A, large.a],
        [large.R, large.r],
        [large.G, large.g],
      ] as const;
      const pick = (t: number) => pairs[Math.floor(t / 2.6) % 3] ?? pairs[0];
      s.art(pick(time)[0], 0, 0);
      s.art(pick(Math.max(0, time - 0.25))[1], 10, 0, 2);
    },
  },
  reel: {
    w: 19,
    h: 19,
    rest: 0,
    draw(s, time) {
      const turn = time * 0.9;
      for (let y = 0; y < 19; y++)
        for (let x = 0; x < 19; x++) {
          const [a, b] = [x - 9, y - 9];
          const far = Math.hypot(a, b);
          if (far > 9.4) continue;
          let hole = false;
          for (let i = 0; i < 5; i++) {
            const at = turn + (i * Math.PI * 2) / 5;
            hole ||= Math.hypot(a - Math.cos(at) * 5.4, b - Math.sin(at) * 5.4) < 2.1;
          }
          s.dot(x, y, hole || far < 1.1 ? 1 : far > 8.3 || far < 2.4 ? 3 : 2);
        }
    },
  },
  page: {
    w: 19,
    h: 21,
    rest: 2.6,
    draw(s, time) {
      const t = time % 7;
      s.frame(0, 0, 19, 21, 3);
      // Down the page and back up, with the top bar over it.
      const up = Math.round(15 * (ease(t, 3, 4.4) - ease(t, 5.8, 6.8)));
      const put = (x: number, y: number, w: number, h: number, ink: Ink, at: number) => {
        const wide = Math.round(w * (time < 7 ? run(t, at, at + 0.45) : 1));
        for (let r = 0; r < h; r++) {
          const row = y + r - up;
          if (row > 3 && row < 20) s.box(x, row, wide, 1, ink);
        }
      };
      put(2, 5, 13, 2, 3, 0.4);
      put(2, 8, 9, 2, 3, 0.7);
      put(2, 11, 15, 1, 2, 1);
      put(2, 13, 11, 1, 2, 1.15);
      put(2, 15, 7, 3, 3, 1.4);
      put(2, 20, 15, 7, 2, 0);
      put(5, 22, 9, 3, 1, 0);
      put(2, 29, 7, 5, 2, 0);
      put(10, 29, 7, 5, 3, 0);
      s.box(0, 0, 19, 3, 3);
      for (const x of [2, 4, 6]) s.dot(x, 1, 1);
    },
  },
  pin: {
    w: 13,
    h: 17,
    rest: 0,
    draw(s, time) {
      const t = time % 2.4;
      const lift = Math.round(2 * Math.sin(Math.PI * run(t, 1.7, 2.4)));
      const n = String(1 + (Math.floor((time + 0.35) / 2.4) % 3));
      for (let y = 0; y < 15; y++)
        for (let x = 0; x < 13; x++) {
          const round = Math.hypot(x - 6, y - 6) < 6.4;
          const tip = y >= 6 && Math.abs(x - 6) <= (15 - y) * 0.55;
          if (round || tip) s.dot(x, y + 2 - lift, 3);
        }
      const rows = small[n];
      if (rows) s.art(rows, n === "1" ? 5 : 5, 6 - lift, 1);
    },
  },
  player: {
    w: 27,
    h: 19,
    rest: 0.6,
    draw(s, time) {
      const t = time % 7;
      s.frame(0, 0, 27, 19, 3);
      const on = run(t, 1.2, 6.6);
      if (t < 1.2 || t > 6.6) {
        for (let r = 0; r < 9; r++) s.box(10, 3 + r, 8 - Math.abs(r - 4) * 2 + 1, 1, 3);
      } else {
        // The film: a ball that drops in, words that follow, and a wipe to the end.
        const f = t - 1.2;
        const y = 9 - Math.abs(Math.sin(f * 3.6)) * 5 * Math.exp(-f * 0.7);
        const x = 5 + ease(f, 0, 1.6) * 3;
        const big = 2.2 + ease(f, 3, 3.9) * 24;
        for (let r = 2; r < 14; r++)
          for (let c = 2; c < 25; c++) if (Math.hypot(c - x, r - y + 0.5) < big) s.dot(c, r, 3);
        s.box(13, 5, Math.round(9 * ease(f, 1.2, 1.8)), 2, f < 3.4 ? 3 : 1);
        s.box(13, 8, Math.round(7 * ease(f, 1.5, 2.1)), 1, f < 3.4 ? 2 : 1);
        s.box(13, 10, Math.round(5 * ease(f, 1.7, 2.3)), 1, f < 3.4 ? 2 : 1);
      }
      s.box(2, 15, 23, 1, 2);
      s.box(2, 15, 1 + Math.round(22 * (t > 6.6 ? 0 : on)), 1, 3);
      s.dot(2 + 22 * (t > 6.6 ? 0 : on), 14, 3);
      s.dot(2 + 22 * (t > 6.6 ? 0 : on), 16, 3);
    },
  },
  cursor: {
    w: 17,
    h: 22,
    rest: 0,
    draw(s, time) {
      const t = time % 2.8;
      const press = t > 1.6 && t < 1.8 ? 1 : 0;
      const out = t > 1.75 && t < 2.2 ? Math.floor((t - 1.75) / 0.12) : -1;
      s.art(arrow, 5 - press, 5 - press);
      if (out >= 0)
        for (const [x, y] of [
          [-1, 0],
          [0, -1],
          [-0.75, -0.75],
          [0.8, -0.8],
          [-0.8, 0.8],
        ] as const)
          s.dot(4 + x * (2 + out), 4 + y * (2 + out), out > 2 ? 2 : 3);
    },
  },
  words: {
    w: 25,
    h: 19,
    rest: 2,
    draw(s, time) {
      const t = time % 5;
      s.art(get, 1, 1);
      s.art(paid, 1, 11);
      // They get selected, as one does to say "this one".
      const a = Math.round(19 * (ease(t, 2.4, 2.9) - ease(t, 4.4, 4.7)));
      const b = Math.round(25 * (ease(t, 2.8, 3.4) - ease(t, 4.4, 4.7)));
      const pick = (y: number, h: number, w: number) => {
        for (let r = y; r < y + h; r++)
          for (let c = 0; c < w; c++) s.dot(c, r, s.at(c, r) === 3 ? 1 : 3);
      };
      pick(0, 9, a);
      pick(10, 9, b);
    },
  },
  toggle: {
    w: 21,
    h: 11,
    rest: 2,
    draw(s, time) {
      const t = time % 3.6;
      const on = ease(t, 0.7, 1.05) - ease(t, 2.6, 2.95);
      const knob = 5 + on * 10;
      for (let y = 0; y < 11; y++)
        for (let x = 0; x < 21; x++) {
          const far = Math.hypot(x - Math.min(15, Math.max(5, x)), y - 5);
          if (far > 5.4) continue;
          const edge = far > 4.4;
          s.dot(x, y, Math.hypot(x - knob, y - 5) < 3.4 ? 3 : edge ? 3 : x < knob ? 2 : 1);
        }
    },
  },
  ampersand: {
    w: 13,
    h: 14,
    rest: 0,
    draw(s, time) {
      s.art(ampersand, 0, 0);
      // A light goes over it.
      const at = (time % 3.4) * 16 - 8;
      for (let y = 0; y < 14; y++)
        for (let x = 0; x < 13; x++)
          if (s.at(x, y) && Math.abs(x + y * 0.6 - at) < 2.4) s.dot(x, y, 2);
    },
  },
  swatches: {
    w: 23,
    h: 15,
    rest: 0,
    draw(s, time) {
      const now = Math.floor(time / 0.9) % 4;
      ([3, 2, 1, 3] as const).forEach((ink, i) => {
        const up = i === now ? 0 : 3;
        s.frame(i * 6, up, 5, 12, i === 2 ? 2 : ink, ink);
        s.box(i * 6, up + 8, 5, 4, 3);
        s.box(i * 6 + 1, up + 9, i === now ? 3 : 2, 1, 1);
      });
    },
  },
  invoice: {
    w: 19,
    h: 23,
    rest: 3,
    draw(s, time) {
      const t = time % 5;
      s.frame(0, 0, 19, 23, 3);
      s.box(2, 2, 6, 1, 3);
      s.box(2, 5, 15, 1, 2);
      s.box(2, 7, 11, 1, 2);
      s.say(`$${String(Math.round(420 * ease(t, 0.3, 2))).padStart(3, "0")}`, 2, 10);
      const paidNow = t > 2.7;
      s.box(2, 17, 15, 4, paidNow ? 3 : 2);
      if (paidNow) s.art(["....#", "#..#.", ".##.."], 7, 17, 1);
    },
  },
  picture: {
    w: 19,
    h: 17,
    rest: 3,
    draw(s, time) {
      const t = time % 8;
      s.frame(0, 0, 19, 17, 3);
      const up = ease(t, 0.3, 2.4) - ease(t, 6, 7.8);
      const [x, y] = [5 + (t / 8) * 9, 13 - up * 8];
      for (let r = 2; r < 15; r++)
        for (let c = 2; c < 17; c++) if (Math.hypot(c - x, r - y) < 2.4) s.dot(c, r, 3);
      s.art(hills, 3, 10, 2);
      s.box(2, 14, 15, 1, 2);
    },
  },
  curve: {
    w: 21,
    h: 19,
    rest: 1.4,
    draw(s, time) {
      const t = time % 3.2;
      for (let y = 1; y < 19; y += 4) for (let x = 0; x < 17; x += 4) s.dot(x, y, 1);
      let last = 17;
      for (let x = 0; x < 17; x++) {
        const y = 17 - ease(x, 2, 14) * 16;
        s.line(x, last, x, y, 2);
        last = Math.round(y);
      }
      const k = run(t, 0.4, 2) - run(t, 2.6, 3);
      const y = 17 - ease(k * 16, 2, 14) * 16;
      s.box(k * 16 - 1, y - 1, 3, 3, 3);
      // What that curve moves, beside it.
      s.box(18, y - 1, 3, 3, 3);
    },
  },
  story: {
    w: 29,
    h: 11,
    rest: 0.4,
    draw(s, time) {
      const now = Math.floor(time / 1.1) % 3;
      for (let i = 0; i < 3; i++) {
        const [x, mine] = [i * 10, i === now];
        s.frame(x, mine ? 0 : 1, 9, mine ? 11 : 9, mine ? 3 : 2);
        const ink = mine ? 3 : 2;
        if (i === 0) s.box(x + 2, 4, 5, 1, ink);
        if (i === 0) s.box(x + 2, 6, 3, 1, ink);
        if (i === 1) s.box(x + 3, 4, 3, 3, ink);
        if (i === 2) s.art(["#..", "##.", "###", "##.", "#.."], x + 3, 3, ink);
      }
    },
  },
  bubble: {
    w: 23,
    h: 17,
    rest: 3,
    draw(s, time) {
      const t = time % 5.2;
      s.box(1, 0, 21, 13, 3);
      s.box(0, 1, 23, 11, 3);
      s.art(["####", "###.", "##..", "#..."], 4, 13);
      if (t < 1.9)
        for (let i = 0; i < 3; i++) {
          const up = Math.sin(t * 7 - i * 0.9) > 0.4 ? 1 : 0;
          s.box(5 + i * 5, 5 - up, 3, 3, 1);
        }
      else {
        s.box(4, 3, Math.round(15 * run(t, 1.9, 2.3)), 1, 1);
        s.box(4, 6, Math.round(11 * run(t, 2.2, 2.5)), 1, 1);
        s.box(4, 9, Math.round(13 * run(t, 2.4, 2.8)), 1, 1);
      }
    },
  },
  dial: {
    w: 19,
    h: 19,
    rest: 1,
    draw(s, time) {
      const t = time % 5;
      const k = 0.15 + 0.6 * ease(t, 0.4, 1.4) - 0.35 * ease(t, 2, 2.6) - 0.25 * ease(t, 3.8, 4.6);
      const at = (0.75 + k * 1.5) * Math.PI;
      for (let i = 0; i <= 30; i++) {
        const a = (0.75 + (i / 30) * 1.5) * Math.PI;
        s.dot(9 + Math.cos(a) * 9, 9 + Math.sin(a) * 9, a <= at ? 3 : 1);
      }
      for (let y = 0; y < 19; y++)
        for (let x = 0; x < 19; x++) if (Math.hypot(x - 9, y - 9) < 6.4) s.dot(x, y, 3);
      s.line(
        9 + Math.cos(at) * 2,
        9 + Math.sin(at) * 2,
        9 + Math.cos(at) * 5,
        9 + Math.sin(at) * 5,
        1,
      );
    },
  },
  sketches: {
    w: 33,
    h: 17,
    rest: 0.8,
    draw(s, time) {
      const second = time % 4.8 > 2.4;
      const t = time % 2.4;
      for (const i of [0, 1]) {
        const mine = (i === 1) === second;
        const x = i * 17;
        s.frame(x, 0, 16, 13, mine ? 3 : 2);
        const k = ease(t, 0.2, 1.7);
        if (i === 0) s.box(x + 2 + k * 9, 8 - Math.sin(k * Math.PI) * 6, 3, 3, mine ? 3 : 2);
        else {
          const big = mine ? Math.round(1 + 3 * Math.abs(Math.sin(k * Math.PI * 1.5))) : 2;
          s.box(x + 8 - big, 6 - big, big * 2, big * 2 + 1, mine ? 3 : 2);
        }
        s.box(x + 6, 15, 4, 2, mine ? 3 : 1);
      }
    },
  },
  keyframe: {
    w: 23,
    h: 13,
    rest: 0.8,
    draw(s, time) {
      const at = (time * 11) % 34;
      s.box(0, 6, 23, 1, 1);
      s.box(0, 6, Math.min(23, at), 1, 2);
      for (const [x, big] of [
        [3, 3],
        [11, 5],
        [19, 3],
      ] as const) {
        const hit = at > x && at < x + 11;
        const r = big + (at > x && at < x + 3 ? 1 : 0);
        for (let y = -r; y <= r; y++)
          for (let c = -r; c <= r; c++)
            if (Math.abs(c) + Math.abs(y) <= r)
              s.dot(x + c, 6 + y, hit || Math.abs(c) + Math.abs(y) === r ? 3 : 1);
      }
    },
  },
  megaphone: {
    w: 25,
    h: 17,
    rest: 0.9,
    draw(s, time) {
      s.art(horn, 0, 3);
      s.box(3, 7, 1, 3, 1);
      const t = (time * 1.1) % 2;
      for (let i = 0; i < 3; i++) {
        if (t < i * 0.28 + 0.2 || t > i * 0.28 + 1.2) continue;
        const r = 3 + i * 4;
        for (let a = -0.85; a <= 0.85; a += 0.06)
          s.dot(12 + Math.cos(a) * r, 8 + Math.sin(a) * r, i === 2 ? 2 : 3);
      }
    },
  },
  terminal: {
    w: 29,
    h: 19,
    rest: 3.2,
    draw(s, time) {
      const t = time % 6.4;
      s.frame(0, 0, 29, 19, 3);
      s.box(0, 0, 29, 3, 3);
      for (const x of [2, 4, 6]) s.dot(x, 1, 1);
      const lines = [
        [15, 3],
        [11, 2],
        [18, 2],
        [9, 3],
        [14, 2],
        [16, 2],
      ] as const;
      const each = 0.7;
      const now = Math.min(5, Math.floor(t / each));
      const up = Math.max(0, now - 3);
      lines.forEach(([w, ink], i) => {
        const y = 5 + (i - up) * 3;
        if (i > now || y < 4) return;
        if (ink === 3) s.art(["#.", ".#", "#."], 2, y - 1, 3);
        const wide = Math.round(w * run(t, i * each, i * each + 0.5));
        s.box(6, y, wide, 1, ink);
        if (i === now && (wide < w || t % 0.7 < 0.35)) s.box(7 + wide, y - 1, 2, 3, 3);
      });
    },
  },
  braces: {
    w: 21,
    h: 11,
    rest: 1.2,
    draw(s, time) {
      const t = time % 2.8;
      const open = Math.round(3 * (ease(t, 0.2, 0.7) - ease(t, 2.2, 2.6)));
      s.art(brace, 3 - open, 0);
      s.art(
        brace.map((r) => [r[4], r[3], r[2], r[1], r[0]].join("")),
        13 + open,
        0,
      );
      for (let i = 0; i < 3; i++) if (t > 0.6 + i * 0.22 && t < 2.2) s.box(6 + i * 4, 5, 2, 2, 2);
    },
  },
  check: {
    w: 17,
    h: 17,
    rest: 1.6,
    draw(s, time) {
      const t = time % 3.8;
      const full = ease(t, 0.5, 0.95) - ease(t, 3.3, 3.7);
      s.frame(0, 0, 17, 17, 3);
      for (const [x, y] of [
        [0, 0],
        [16, 0],
        [0, 16],
        [16, 16],
      ] as const)
        s.dot(x, y, 0);
      for (let y = 1; y < 16; y++)
        for (let x = 1; x < 16; x++) if (Math.hypot(x - 8, y - 8) < full * 12) s.dot(x, y, 3);
      const k = run(t, 0.95, 1.35) * 11 * (t < 3.3 ? 1 : 0);
      for (let i = 0; i < k; i++) {
        const y = i < 4 ? 8 + i : 14 - i;
        s.box(3 + i, y - 1, 1, 3, 1);
      }
    },
  },
  lens: {
    w: 21,
    h: 21,
    rest: 0,
    draw(s, time) {
      const t = time % 4;
      const wide = 6.2 - 4 * (ease(t, 1, 1.5) - ease(t, 2.3, 3.1));
      for (let y = 0; y < 21; y++)
        for (let x = 0; x < 21; x++) {
          const [a, b] = [x - 10, y - 10];
          const far = Math.hypot(a, b);
          if (far > 10.4) continue;
          // Six blades: the hole they leave has six sides.
          const turn = Math.atan2(b, a) + wide * 0.16;
          const side = Math.PI / 3;
          const six = far * Math.cos((((turn % side) + side) % side) - side / 2);
          s.dot(x, y, far > 9.2 ? 3 : far > 7.6 ? 1 : six > wide ? 2 : 1);
        }
      s.box(7, 7, 2, 1, 3);
      s.dot(7, 8, 3);
    },
  },
  timeline: {
    w: 39,
    h: 17,
    rest: 2,
    draw(s, time) {
      const at = Math.floor(run(time % 6, 0.2, 5.6) * 35) + 2;
      s.frame(0, 0, 39, 17, 3);
      for (const [x, y, w] of [
        [2, 4, 10],
        [13, 4, 8],
        [22, 4, 15],
        [5, 8, 13],
        [20, 8, 9],
        [2, 12, 20],
        [24, 12, 11],
      ] as const) {
        const on = at >= x && at < x + w;
        s.box(x, y, w, 3, on ? 3 : 2);
      }
      s.box(at, 2, 1, 14, 1);
      s.box(at - 1, 2, 3, 1, 3);
      s.dot(at, 3, 3);
    },
  },
};

/** The size of a thing, in pixels of its own. */
export const sizes = (make: Maker) => ({ w: sprites[make].w, h: sprites[make].h });

/** The ink of each pixel of a thing at a time, row by row. */
export function drawn(make: Maker, time: number | null) {
  const { w, h, rest, draw } = sprites[make];
  const sheet = new Sheet(w, h);
  draw(sheet, time ?? rest);
  return sheet.ink;
}
