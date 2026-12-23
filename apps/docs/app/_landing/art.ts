import type { Maker } from "./things";

type Ctx = CanvasRenderingContext2D;
/**
 * A thing in its real colors, in a box of `w` by `h`: the scene makes pixels of it, and grays.
 * `rest` is when it looks most like itself, for who asked for less motion.
 */
export type Art = {
  w: number;
  h: number;
  rest: number;
  draw: (c: Ctx, t: number, light: boolean) => void;
};

const TAU = Math.PI * 2;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (n: number) => {
  const k = clamp(n);
  return k * k * (3 - 2 * k);
};
const box = (c: Ctx, x: number, y: number, w: number, h: number, fill: string | CanvasGradient) => {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
};
const round = (
  c: Ctx,
  ...[x, y, w, h, r, fill]: [number, number, number, number, number, string | CanvasGradient]
) => {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
};
const disc = (c: Ctx, x: number, y: number, r: number, fill: string | CanvasGradient) => {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
};
const shape = (c: Ctx, points: number[], fill: string | CanvasGradient) => {
  c.fillStyle = fill;
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i] ?? 0, points[i + 1] ?? 0);
  c.closePath();
  c.fill();
};
const line = (c: Ctx, points: number[], width: number, ink: string) => {
  c.strokeStyle = ink;
  c.lineWidth = width;
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i] ?? 0, points[i + 1] ?? 0);
  c.stroke();
};
const down = (c: Ctx, y: number, to: number, ...colors: string[]) => {
  const g = c.createLinearGradient(0, y, 0, to);
  colors.forEach((color, i) => {
    g.addColorStop(i / Math.max(1, colors.length - 1), color);
  });
  return g;
};
const say = (c: Ctx, text: string, x: number, y: number, size: number, ink: string) => {
  c.fillStyle = ink;
  c.font = `700 ${String(size)}px "Geist Mono", monospace`;
  c.fillText(text, x, y);
};

/** The three of a window. Their edge is what tells them from its bar when they are gray. */
const buttons = (c: Ctx, x: number, y: number, apart: number, r: number) => {
  [
    ["#ff5f57", "#a32a25"],
    ["#febc2e", "#8f6409"],
    ["#28c840", "#12702a"],
  ].forEach(([tone, edge], i) => {
    disc(c, x + i * apart, y, r + 0.9, edge ?? "");
    disc(c, x + i * apart, y, r, tone ?? "");
  });
};

/** Dusk over two ranges, the picture the strip and the player both show. */
const dusk = (c: Ctx, x: number, y: number, w: number, h: number, sun: number) => {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  box(c, x, y, w, h, down(c, y, y + h, "#25408f", "#8b5bb5", "#f28a6a", "#ffd27a"));
  disc(c, x + w * 0.62, y + h * (0.95 - sun * 0.6), h * 0.17, "#fff1b8");
  shape(
    c,
    [x, y + h, x, y + h * 0.7, x + w * 0.22, y + h * 0.42, x + w * 0.4, y + h * 0.68].concat([
      x + w * 0.62,
      y + h * 0.5,
      x + w,
      y + h * 0.78,
      x + w,
      y + h,
    ]),
    "#5b4a8c",
  );
  shape(
    c,
    [x + w * 0.22, y + h * 0.42, x + w * 0.29, y + h * 0.52, x + w * 0.15, y + h * 0.51],
    "#f4e9ff",
  );
  shape(
    c,
    [
      x,
      y + h,
      x,
      y + h * 0.88,
      x + w * 0.35,
      y + h * 0.74,
      x + w * 0.7,
      y + h * 0.9,
      x + w,
      y + h * 0.8,
    ].concat([x + w, y + h]),
    "#1f5c4d",
  );
  c.restore();
};

/** A title coming in on a plain color: the next shot. */
const title = (c: Ctx, x: number, y: number, w: number, h: number, k: number) => {
  box(c, x, y, w, h, down(c, y, y + h, "#ffcf3d", "#f7b21c"));
  disc(c, x + w * 0.24, y + h * 0.5, h * 0.24 * ease(k * 3), "#e23b32");
  disc(c, x + w * 0.21, y + h * 0.44, h * 0.08 * ease(k * 3), "#ff8a7a");
  box(c, x + w * 0.46, y + h * 0.3, w * 0.42 * ease(k * 3 - 0.3), h * 0.13, "#1b2238");
  box(c, x + w * 0.46, y + h * 0.5, w * 0.32 * ease(k * 3 - 0.6), h * 0.08, "#8a5a12");
  box(c, x + w * 0.46, y + h * 0.64, w * 0.24 * ease(k * 3 - 0.9), h * 0.08, "#8a5a12");
};

/** Bars that grow: a page's numbers, moving. */
const chart = (c: Ctx, x: number, y: number, w: number, h: number, k: number) => {
  box(c, x, y, w, h, down(c, y, y + h, "#17324f", "#0f2238"));
  const tones = ["#22b8cf", "#2fb457", "#ffcf3d", "#ff7a59", "#c86bff"];
  tones.forEach((tone, i) => {
    const tall = h * (0.24 + 0.12 * i) * ease(k * 3 - i * 0.25);
    const left = x + w * (0.13 + i * 0.155);
    box(c, left, y + h * 0.86 - tall, w * 0.11, tall, tone);
    box(c, left, y + h * 0.86 - tall, w * 0.035, tall, "#ffffff66");
  });
  box(c, x + w * 0.08, y + h * 0.86, w * 0.84, 1.4, "#8fb4d6");
};

const shot = (c: Ctx, n: number, x: number, y: number, w: number, h: number, k: number) => {
  if (n === 0) dusk(c, x, y, w, h, ease(k));
  else if (n === 1) title(c, x, y, w, h, k);
  else chart(c, x, y, w, h, k);
};

const clapper: Art = {
  w: 60,
  h: 74,
  rest: 1.6,
  draw(c, t, light) {
    c.save();
    c.translate(0, 12);
    const at = t % 3.2;
    const open = at < 2.5 ? ease(at / 0.9) : 1 - clamp((at - 2.5) / 0.12);
    const take = (Math.floor(t / 3.2 + 0.2) % 9) + 1;
    const colors = ["#f2c21a", "#22b8cf", "#2fb457", "#c13fc4", "#e23b32", "#3563e9"];
    const bar = (y: number, lean: number) => {
      if (light) box(c, 0.6, y - 1.4, 58.8, 11.8, "#39434f");
      box(c, 2, y, 56, 9, "#f7f7f2");
      c.save();
      c.beginPath();
      c.rect(2, y, 56, 9);
      c.clip();
      colors.forEach((color, i) => {
        const x = 3 + i * 9.6;
        shape(c, [x, y, x + 5, y, x + 5 + lean, y + 9, x + lean, y + 9], color);
      });
      c.restore();
      box(c, 2, y, 56, 1.4, "#ffffff");
      box(c, 2, y + 7.4, 56, 1.6, "#00000055");
    };
    // The board: wood around, slate inside.
    round(c, 1, 27, 58, 34, 2, down(c, 27, 61, "#d3985a", "#a9682f", "#80481c"));
    for (let i = 0; i < 5; i++) box(c, 4 + i * 11, 58.4, 7, 1.2, "#6b3a14");
    box(c, 4, 30, 52, 27, down(c, 30, 57, "#2d6b59", "#1c463b"));
    box(c, 4, 30, 52, 1.4, "#12332a");
    line(c, [4, 39.5, 56, 39.5], 1.3, "#8fc4b2");
    line(c, [30, 40, 30, 57], 1.3, "#8fc4b2");
    say(c, "ACME", 6.4, 38, 8.4, "#f3fbf7");
    box(c, 38, 32.6, 14, 1.4, "#8fc4b2");
    box(c, 38, 35.6, 9, 1.4, "#8fc4b2");
    box(c, 7, 42.5, 10, 1.4, "#8fc4b2");
    say(c, "12", 8, 55, 11.5, "#f3fbf7");
    box(c, 33, 42.5, 10, 1.4, "#8fc4b2");
    say(c, String(take), 39, 55, 11.5, "#ffd84a");
    bar(17.5, 4);
    c.save();
    c.translate(5, 17);
    c.rotate(-0.33 * open);
    c.translate(-5, -17);
    bar(8, -4);
    c.restore();
    round(c, 1, 9, 8, 17, 2, down(c, 9, 26, "#e4eaf0", "#8d99a6"));
    disc(c, 5, 13, 1.6, "#4c5865");
    disc(c, 5, 22, 1.6, "#4c5865");
    c.restore();
  },
};

const address: Art = {
  w: 96,
  h: 30,
  rest: 5,
  draw(c, t, light) {
    const at = t % 6;
    const full = "acme.com";
    const count = Math.floor(clamp((at - 0.5) / 1.5) * 8);
    const loading = clamp((at - 2.4) / 1.8);
    round(c, 0, 0, 96, 30, 8, light ? "#20262e" : "#eef2f6");
    round(
      c,
      2,
      2,
      92,
      26,
      6.5,
      light ? down(c, 2, 28, "#ffffff", "#e7edf3") : down(c, 2, 28, "#222a35", "#141a22"),
    );
    // The lock.
    c.strokeStyle = "#9fb0c0";
    c.lineWidth = 1.8;
    c.beginPath();
    c.arc(12, 12, 3, Math.PI, 0);
    c.stroke();
    round(c, 7.6, 12, 9, 8, 1.4, down(c, 12, 20, "#4fd07a", "#1f9d4d"));
    disc(c, 12, 15.6, 1.2, "#0e4a24");
    const ink = light ? "#10151b" : "#ffffff";
    c.font = '700 12px "Geist Mono", monospace';
    c.fillStyle = ink;
    const typed = full.slice(0, count);
    c.fillText(typed, 20.5, 18.4);
    const end = 20.5 + c.measureText(typed).width;
    if (at < 2.4 && (count < 8 || Math.floor(t * 3) % 2 === 0))
      box(c, end + 0.5, 7, 1.8, 14, "#2f7bff");
    // Going to it.
    c.save();
    c.translate(86, 14);
    c.rotate(loading > 0 && loading < 1 ? t * 7 : 0);
    c.strokeStyle = "#9fb0c0";
    c.lineWidth = 1.7;
    c.beginPath();
    c.arc(0, 0, 4, 0.5, 5.2);
    c.stroke();
    shape(c, [0.6, -5.6, 5, -4.4, 2.6, -0.8], "#9fb0c0");
    c.restore();
    box(c, 8, 23, 80, 2, light ? "#cfd8e1" : "#364252");
    box(c, 8, 23, 80 * ease(loading), 2, "#2f7bff");
  },
};

const strip: Art = {
  w: 84,
  h: 42,
  rest: 2,
  draw(c, t) {
    box(c, 0, 0, 84, 42, down(c, 0, 42, "#a8703d", "#7a4a24", "#5e3516"));
    box(c, 0, 0, 84, 1.3, "#d6a26c");
    const move = (t * 9) % 126;
    for (let i = -1; i < 16; i++) {
      const x = i * 6 - (move % 6) + 1.5;
      for (const y of [2.6, 34.8]) {
        round(c, x, y, 3.4, 4.6, 0.8, "#1d0f05");
        box(c, x, y + 3.4, 3.4, 1.2, "#e8c49a");
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = i * 42 - move;
      if (x > 84 || x < -42) continue;
      box(c, x + 0.5, 8.6, 41, 25, "#2a1608");
      shot(c, i % 3, x + 2.5, 10, 37, 22, 0.35 + ((t * 0.4 + i * 0.2) % 0.65));
    }
    // Light running over it.
    c.fillStyle = "#ffffff26";
    c.beginPath();
    const gleam = ((t * 34) % 170) - 40;
    c.moveTo(gleam, 0);
    c.lineTo(gleam + 9, 0);
    c.lineTo(gleam - 5, 42);
    c.lineTo(gleam - 14, 42);
    c.fill();
  },
};

const letters: Art = {
  w: 78,
  h: 54,
  rest: 1.6,
  draw(c, t) {
    const pairs = ["Aa", "Rr", "Gg"];
    const at = (t / 2.4) % 3;
    const pair = pairs[Math.floor(at)] ?? "Aa";
    const into = (at % 1) * 2.4;
    // What type is drawn on.
    for (const [y, ink] of [
      [7, "#58b7e8"],
      [18.6, "#7d8b99"],
      [42, "#58b7e8"],
    ] as const)
      for (let x = 0; x < 78; x += 4) box(c, x, y, 2.4, 1.3, ink);
    c.save();
    c.beginPath();
    c.rect(0, 0, 78 * ease(into / 0.7), 54);
    c.clip();
    c.font = '800 49px "Funnel Display", sans-serif';
    const wide = c.measureText(pair[0] ?? "A").width;
    const put = (text: string, x: number, one: string[], under: string) => {
      c.fillStyle = under;
      c.fillText(text, x + 1.8, 43.8);
      c.fillStyle = down(c, 7, 43, ...one);
      c.fillText(text, x, 42);
    };
    put(pair[0] ?? "A", 5, ["#ff7a5c", "#ea3a2f", "#c4241f"], "#6e100f");
    put(pair[1] ?? "a", 7 + wide, ["#74a6ff", "#2f6bff", "#1f49c9"], "#12286e");
    c.restore();
    // The points that shape it.
    if (into > 0.7) {
      line(c, [5, 7, 5 + wide, 7], 1.3, "#58b7e8");
      for (const [x, y] of [
        [5, 42],
        [5 + wide, 42],
        [5, 7],
        [5 + wide, 7],
      ] as const) {
        box(c, x - 2, y - 2, 4.4, 4.4, "#2f9fe0");
        box(c, x - 0.8, y - 0.8, 2, 2, "#ffffff");
      }
    }
  },
};

const reel: Art = {
  w: 60,
  h: 60,
  rest: 0,
  draw(c, t) {
    disc(c, 30, 30, 29.6, "#5d6874");
    disc(c, 30, 30, 28.4, down(c, 2, 58, "#f6f9fb", "#aeb9c4", "#7c8894"));
    disc(c, 30, 30, 26, "#6d7985");
    disc(c, 30, 30, 25, down(c, 5, 55, "#c9d2db", "#9aa6b2", "#b9c3cd"));
    const turn = t * 0.7;
    for (let i = 0; i < 5; i++) {
      const a = turn + (i / 5) * TAU;
      const [x, y] = [30 + Math.cos(a) * 15.4, 30 + Math.sin(a) * 15.4];
      disc(c, x, y, 7.6, "#eef3f7");
      disc(c, x, y - 0.6, 7.1, "#3b2010");
      c.save();
      c.beginPath();
      c.arc(x, y, 6.4, 0, TAU);
      c.clip();
      // The film wound inside, seen through it.
      for (let r = 7; r < 25; r += 2.6) {
        c.strokeStyle = r % 5.2 < 2.6 ? "#9b5f34" : "#6b3d1e";
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(30, 30, r, 0, TAU);
        c.stroke();
      }
      c.restore();
      const b = a + TAU / 10;
      disc(c, 30 + Math.cos(b) * 21.5, 30 + Math.sin(b) * 21.5, 1.4, "#56616d");
    }
    disc(c, 30, 30, 7, "#5d6874");
    disc(c, 30, 30, 6, down(c, 24, 36, "#ffffff", "#aab5c0"));
    c.save();
    c.translate(30, 30);
    c.rotate(turn);
    box(c, -3.6, -1.1, 7.2, 2.2, "#2a323b");
    box(c, -1.1, -3.6, 2.2, 7.2, "#2a323b");
    c.restore();
    c.strokeStyle = "#ffffff";
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(30, 30, 26.9, 3.6, 4.7);
    c.stroke();
  },
};

const page: Art = {
  w: 60,
  h: 68,
  rest: 0,
  draw(c, t, light) {
    round(c, 0, 0, 60, 68, 4, light ? "#2a313a" : "#e8edf2");
    round(c, 1.4, 1.4, 57.2, 65.2, 3, down(c, 0, 10, "#dfe5eb", "#c3ccd5"));
    buttons(c, 6.4, 5.6, 5.4, 1.5);
    round(c, 22, 3.4, 30, 4.6, 2, "#ffffff");
    const at = (t % 7) / 7;
    const y = 10 - 46 * (ease((at - 0.25) / 0.25) - ease((at - 0.75) / 0.2));
    c.save();
    c.beginPath();
    c.rect(1.4, 10, 57.2, 56.6);
    c.clip();
    box(c, 0, 10, 60, 58, "#fbfcfd");
    // The top of the page, and its picture.
    disc(c, 7, y + 5, 2, "#2f7bff");
    for (let i = 0; i < 3; i++) box(c, 30 + i * 8, y + 4.2, 5.4, 1.5, "#a8b3bf");
    box(c, 5, y + 12, 40, 4, "#151b24");
    box(c, 5, y + 18, 30, 4, "#151b24");
    box(c, 5, y + 25, 44, 1.5, "#9aa6b2");
    box(c, 5, y + 28, 36, 1.5, "#9aa6b2");
    round(c, 5, y + 32.5, 17, 6, 2, "#2f7bff");
    box(c, 9, y + 34.8, 9, 1.4, "#ffffff");
    round(c, 24.5, y + 32.5, 14, 6, 2, "#dbe3ea");
    dusk(c, 5, y + 42, 50, 22, 0.8);
    // Further down: cards, and a chart.
    const tones = ["#ff7a59", "#2fb457", "#8b5bff"];
    tones.forEach((tone, i) => {
      const x = 5 + i * 17.4;
      round(c, x, y + 68, 15.4, 20, 2, "#e6ecf2");
      disc(c, x + 5, y + 73.4, 2.8, tone);
      box(c, x + 2.6, y + 79, 10, 1.5, "#4a5663");
      box(c, x + 2.6, y + 82.4, 7, 1.5, "#a8b3bf");
    });
    chart(c, 5, y + 92, 50, 17, 1);
    c.restore();
    box(c, 1.4, 9.4, 57.2, 1.3, "#8a96a3");
    round(c, 56, 13 + ((10 - y) / 46) * 28, 1.6, 20, 0.8, "#93a0ad");
  },
};

const pin: Art = {
  w: 36,
  h: 46,
  rest: 1,
  draw(c, t) {
    const beat = t % 2;
    const hop = Math.abs(Math.sin(clamp(beat / 0.5) * Math.PI)) * 3;
    const n = (Math.floor(t / 2) % 9) + 1;
    c.fillStyle = "#77808a";
    c.beginPath();
    c.ellipse(18, 43.5, 8 - hop, 2, 0, 0, TAU);
    c.fill();
    const drop = (grow: number, fill: string | CanvasGradient) => {
      c.fillStyle = fill;
      c.beginPath();
      c.arc(18, 18.5 - hop, 14.4 + grow, Math.PI * 0.86, Math.PI * 0.14);
      c.quadraticCurveTo(26, 34 - hop, 18, 42.6 + grow - hop);
      c.quadraticCurveTo(10, 34 - hop, 18 - (14.4 + grow) * 0.905, 24.7 - hop);
      c.fill();
    };
    drop(1.2, "#7d1512");
    drop(0, down(c, 4, 42, "#ff7363", "#ea3a2f", "#b71f1a"));
    c.strokeStyle = "#ffc0b6";
    c.lineWidth = 1.7;
    c.beginPath();
    c.arc(18, 18.5 - hop, 12.2, 3.5, 4.7);
    c.stroke();
    disc(c, 18, 18.5 - hop, 9.4, "#8f1a16");
    disc(c, 18, 18 - hop, 9, "#ffffff");
    c.textAlign = "center";
    say(c, String(n), 18, 23 - hop, 14, "#1b1f26");
    c.textAlign = "left";
  },
};

const player: Art = {
  w: 88,
  h: 62,
  rest: 2,
  draw(c, t, light) {
    round(c, 0, 0, 88, 62, 5, light ? "#20262e" : "#eef2f6");
    round(c, 1.5, 1.5, 85, 59, 4, "#12171e");
    const at = (t % 9) / 9;
    const n = Math.min(2, Math.floor(at * 3));
    shot(c, n, 4, 4, 80, 43, (at * 3) % 1);
    // The next shot wipes in.
    const last = (at * 3) % 1;
    if (last > 0.9) {
      c.save();
      c.beginPath();
      c.rect(4, 4, 80 * ease((last - 0.9) / 0.1), 43);
      c.clip();
      shot(c, (n + 1) % 3, 4, 4, 80, 43, 0);
      c.restore();
    }
    box(c, 5, 49.4, 78, 2, "#46525f");
    box(c, 5, 49.4, 78 * at, 2, "#f0281e");
    disc(c, 5 + 78 * at, 50.4, 2.5, "#ff6a5e");
    box(c, 6, 54, 1.8, 5, "#ffffff");
    box(c, 9.4, 54, 1.8, 5, "#ffffff");
    say(c, `0:0${String(Math.floor(at * 9))}`, 15, 59, 6.4, "#c3ccd5");
    shape(c, [62, 55.4, 64, 55.4, 66.4, 53.4, 66.4, 59.6, 64, 57.6, 62, 57.6], "#c3ccd5");
    box(c, 68.6, 55.6, 6, 1.6, "#ffffff");
    line(c, [78, 57, 78, 54, 81, 54], 1.4, "#c3ccd5");
    line(c, [82.4, 56, 82.4, 59, 79.4, 59], 1.4, "#c3ccd5");
  },
};

const cursor: Art = {
  w: 50,
  h: 54,
  rest: 1.5,
  draw(c, t) {
    const at = t % 2.2;
    const press = at < 0.24 ? Math.sin((at / 0.24) * Math.PI) : 0;
    const burst = clamp((at - 0.1) / 0.55);
    const tones = ["#ffcf3d", "#ff7a59", "#2fb457", "#22b8cf", "#c86bff"];
    if (burst > 0 && burst < 1)
      tones.forEach((tone, i) => {
        const a = 2.35 + i * 0.6;
        const [from, to] = [5 + ease(burst) * 5, 7 + ease(burst * 1.4) * 7];
        line(
          c,
          [
            14 + Math.cos(a) * from,
            14 + Math.sin(a) * from,
            14 + Math.cos(a) * to,
            14 + Math.sin(a) * to,
          ],
          2,
          tone,
        );
      });
    c.save();
    c.translate(14, 14);
    c.scale(1 - press * 0.1, 1 - press * 0.1);
    const arrow = [0, 0, 0, 31, 7.2, 24.4, 12, 35.4, 17.8, 32.8, 13, 22.2, 22.6, 21.6];
    c.lineJoin = "round";
    c.strokeStyle = "#39434f";
    c.lineWidth = 4;
    c.beginPath();
    for (let i = 0; i < arrow.length; i += 2) c.lineTo(arrow[i] ?? 0, arrow[i + 1] ?? 0);
    c.closePath();
    c.stroke();
    shape(c, arrow, down(c, 0, 34, "#ffffff", "#f1f5f9", "#c8d3de"));
    shape(c, [0, 0, 22.6, 21.6, 13, 22.2, 17.8, 32.8, 15.2, 34, 9.6, 20.6], "#a9b9c9");
    line(c, [1.6, 5, 1.6, 26], 1.5, "#ffffff");
    c.restore();
  },
};

const words: Art = {
  w: 74,
  h: 54,
  rest: 1.6,
  draw(c, t, light) {
    const at = t % 5;
    const lines = [
      { text: "Get", y: 22, from: 2.2 },
      { text: "paid.", y: 47, from: 2.7 },
    ];
    c.font = '800 28px "Funnel Display", sans-serif';
    for (const { text, y, from } of lines) {
      const wide = c.measureText(text).width;
      const k = ease((at - from) / 0.5) * (1 - ease((at - 4.5) / 0.3));
      // Selected, as one does to say "this one".
      if (k > 0)
        box(c, 2, y - 21, (wide + 5) * k, 26, down(c, y - 21, y + 5, "#5a9bff", "#2f6bff"));
      c.fillStyle = light ? "#9aa6b2" : "#4c5865";
      c.fillText(text, 5.4, y + 1.4);
      c.fillStyle = light ? "#0e1218" : down(c, y - 20, y, "#ffffff", "#dfe6ee");
      c.fillText(text, 4, y);
      if (k > 0) {
        c.save();
        c.beginPath();
        c.rect(2, y - 22, (wide + 5) * k, 30);
        c.clip();
        c.fillStyle = "#ffffff";
        c.fillText(text, 4, y);
        c.restore();
        const x = 2 + (wide + 5) * k;
        box(c, x - 0.8, y - 21, 1.8, 26, "#bcd6ff");
        disc(c, x, y + 5, 2.4, "#bcd6ff");
      }
    }
  },
};

const toggle: Art = {
  w: 52,
  h: 30,
  rest: 1.6,
  draw(c, t, light) {
    const at = t % 3.6;
    const on = ease((at - 0.7) / 0.35) - ease((at - 2.6) / 0.35);
    round(c, 0, 0, 52, 30, 15, light ? "#2a313a" : "#e8edf2");
    round(c, 1.6, 1.6, 48.8, 26.8, 13.4, down(c, 2, 28, "#5b6672", "#7e8a96"));
    c.save();
    c.beginPath();
    c.roundRect(1.6, 1.6, 48.8, 26.8, 13.4);
    c.clip();
    box(c, 0, 0, 15 + on * 40, 30, down(c, 2, 28, "#1f9d4d", "#38c76d", "#5fe08f"));
    box(c, 0, 1.6, 52, 2.4, "#00000040");
    c.restore();
    const x = 15 + on * 22;
    if (on > 0.5) line(c, [10, 15, 13.4, 18.6, 20, 11], 2.2, "#ffffff");
    disc(c, x, 16.4, 11.4, "#00000055");
    disc(c, x, 15, 11.2, "#8b97a3");
    disc(c, x, 14.6, 10.6, down(c, 4, 26, "#ffffff", "#eef2f6", "#bcc7d2"));
    for (const d of [-3, 0, 3]) box(c, x + d - 0.7, 11, 1.4, 8, "#a3afbb");
  },
};

const ampersand: Art = {
  w: 52,
  h: 56,
  rest: 0,
  draw(c, t) {
    c.font = '800 62px "Funnel Display", sans-serif';
    const wide = c.measureText("&").width;
    const x = (50 - wide) / 2;
    for (let i = 4; i > 0; i--) {
      c.fillStyle = i === 4 ? "#2a1463" : "#4a259c";
      c.fillText("&", x + i * 0.8, 49 + i * 0.8);
    }
    const g = down(c, 6, 50, "#d9a8ff", "#a35bff", "#6d3be0");
    c.fillStyle = g;
    c.fillText("&", x, 49);
    // A light goes over it, and only over it.
    c.save();
    c.globalCompositeOperation = "source-atop";
    const at = ((t % 3.4) / 3.4) * 130 - 40;
    c.fillStyle = "#ffffff59";
    c.beginPath();
    c.moveTo(at, 0);
    c.lineTo(at + 9, 0);
    c.lineTo(at - 13, 56);
    c.lineTo(at - 22, 56);
    c.fill();
    c.restore();
  },
};

const swatches: Art = {
  w: 68,
  h: 50,
  rest: 0,
  draw(c, t, light) {
    const now = Math.floor(t / 0.9) % 4;
    const k = Math.sin(clamp((t % 0.9) / 0.9) * Math.PI);
    const tones = [
      ["#ff8d73", "#ea3a2f"],
      ["#ffe07a", "#f2b21a"],
      ["#6fe0a0", "#1f9d4d"],
      ["#8fb8ff", "#2f6bff"],
    ] as const;
    tones.forEach(([one, two], i) => {
      const x = i * 17.4;
      const y = 8 - (i === now ? ease(k * 1.6) * 7 : 0);
      round(c, x, y, 15.8, 41, 1.8, light ? "#39434f" : "#aab6c2");
      round(c, x + 1.2, y + 1.2, 13.4, 38.6, 1, "#ffffff");
      box(c, x + 1.2, y + 1.2, 13.4, 25, down(c, y, y + 26, one, two));
      box(c, x + 1.2, y + 1.2, 2.2, 25, "#ffffff59");
      box(c, x + 3, y + 29, 9, 1.8, "#1b1f26");
      box(c, x + 3, y + 32.4, 6, 1.5, "#9aa6b2");
      box(c, x + 3, y + 35.4, 7.6, 1.5, "#c3ccd5");
    });
  },
};

const invoice: Art = {
  w: 46,
  h: 60,
  rest: 3.6,
  draw(c, t, light) {
    const at = t % 5;
    const torn = (inset: number) => {
      const points = [inset, inset, 46 - inset, inset, 46 - inset, 56 - inset];
      for (let i = 0; i <= 8; i++)
        points.push(46 - inset - (i * (46 - inset * 2)) / 8, 56 - inset + (i % 2 ? 3 : 0));
      return points;
    };
    shape(c, torn(0), light ? "#39434f" : "#aab6c2");
    shape(c, torn(1.4), "#fbfcfd");
    disc(c, 8, 8.6, 3.4, down(c, 5, 12, "#8fb8ff", "#2f6bff"));
    box(c, 14, 6, 14, 2, "#1b1f26");
    box(c, 14, 9.6, 9, 1.5, "#a8b3bf");
    for (let i = 0; i < 3; i++) {
      box(c, 5, 17 + i * 4.4, 18 - i * 3, 1.6, "#8996a3");
      box(c, 34 + i, 17 + i * 4.4, 7 - i, 1.6, "#4a5663");
    }
    for (let x = 5; x < 41; x += 3) box(c, x, 30, 1.8, 1.3, "#a8b3bf");
    say(
      c,
      `$${String(Math.round(420 * ease((at - 0.3) / 1.7))).padStart(3, "0")}`,
      5,
      42,
      11,
      "#1b1f26",
    );
    const paid = at > 2.7;
    round(
      c,
      5,
      45.4,
      36,
      8,
      2,
      paid ? down(c, 45, 54, "#4fd07a", "#1f9d4d") : down(c, 45, 54, "#5a9bff", "#2f6bff"),
    );
    if (paid) line(c, [18.6, 49.4, 22, 52, 27.6, 47], 1.9, "#ffffff");
    else box(c, 15, 48.6, 16, 1.7, "#ffffff");
  },
};

const picture: Art = {
  w: 62,
  h: 54,
  rest: 3,
  draw(c, t) {
    const at = t % 8;
    const up = ease((at - 0.3) / 2.1) - ease((at - 6) / 1.8);
    round(c, 0, 0, 62, 54, 1.6, down(c, 0, 54, "#e3a765", "#a9682f", "#7a431a"));
    box(c, 0, 0, 62, 1.5, "#f5cb95");
    shape(c, [0, 0, 5, 5, 5, 49, 0, 54], "#c98748");
    shape(c, [62, 0, 57, 5, 57, 49, 62, 54], "#8a5023");
    box(c, 5, 5, 52, 44, "#5f3413");
    box(c, 6.4, 6.4, 49.2, 41.2, "#f7f4ec");
    dusk(c, 10, 10, 42, 34, up);
    if (up > 0.5)
      for (const [x, y] of [
        [17, 17],
        [23, 14],
        [40, 15],
      ] as const) {
        line(c, [x - 2, y - 1, x, y + 0.4, x + 2, y - 1], 1.3, "#2a2450");
      }
  },
};

const curve: Art = {
  w: 62,
  h: 54,
  rest: 1.4,
  draw(c, t, light) {
    const at = t % 3.2;
    round(c, 0, 0, 50, 54, 3, light ? "#20262e" : "#dfe6ee");
    round(c, 1.5, 1.5, 47, 51, 2, down(c, 0, 54, "#1d2734", "#111821"));
    for (let i = 1; i < 6; i++) {
      box(c, 1.5, 1.5 + i * 8.5, 47, 1, "#2f3d4e");
      box(c, 1.5 + i * 7.8, 1.5, 1, 51, "#2f3d4e");
    }
    c.lineCap = "round";
    line(c, [5, 48, 26, 48], 1.3, "#7d8b99");
    line(c, [45, 7, 24, 7], 1.3, "#7d8b99");
    c.lineWidth = 2.8;
    const g = c.createLinearGradient(5, 48, 45, 7);
    g.addColorStop(0, "#22b8cf");
    g.addColorStop(0.5, "#a35bff");
    g.addColorStop(1, "#ff5f8f");
    c.strokeStyle = g;
    c.beginPath();
    c.moveTo(5, 48);
    c.bezierCurveTo(26, 48, 24, 7, 45, 7);
    c.stroke();
    c.lineCap = "butt";
    for (const [x, y] of [
      [26, 48],
      [24, 7],
    ] as const) {
      disc(c, x, y, 2.4, "#ffffff");
      disc(c, x, y, 1.2, "#2f6bff");
    }
    const k = clamp((at - 0.4) / 1.6) - clamp((at - 2.6) / 0.4);
    const u = 1 - k;
    const x = 5 * u ** 3 + 78 * u * u * k + 72 * u * k * k + 45 * k ** 3;
    const y = 48 * u ** 3 + 144 * u * u * k + 21 * u * k * k + 7 * k ** 3;
    disc(c, x, y, 4.2, "#ffffff");
    disc(c, x, y, 3, "#ffcf3d");
    // What that curve moves, beside it.
    box(c, 56, 3, 1.6, 48, light ? "#9aa6b2" : "#5b6672");
    round(c, 52, y - 4.4, 9.6, 9, 2, down(c, y - 5, y + 5, "#ff9a7d", "#ea3a2f"));
    box(c, 53.6, y - 3, 6, 1.4, "#ffd3c8");
  },
};

const story: Art = {
  w: 78,
  h: 40,
  rest: 0.4,
  draw(c, t, light) {
    const now = Math.floor(t / 1.3) % 3;
    for (let i = 0; i < 3; i++) {
      const mine = i === now;
      const x = i * 27;
      const y = mine ? 1 : 4;
      if (i > 0) shape(c, [x - 3.4, 16, x - 0.4, 19, x - 3.4, 22], "#8996a3");
      round(c, x, y, 23.4, 35, 2, mine ? "#ffcf3d" : light ? "#5b6672" : "#aab6c2");
      round(c, x + 1.5, y + 1.5, 20.4, 32, 1.2, "#fbfcfd");
      shot(c, i, x + 3, y + 3, 17.4, 15, mine ? 0.3 + ((t % 1.3) / 1.3) * 0.7 : 0.8);
      disc(c, x + 5.4, y + 23, 2, mine ? "#ea3a2f" : "#a8b3bf");
      box(c, x + 9, y + 22, 9.6, 1.8, "#1b1f26");
      box(c, x + 3.4, y + 26.6, 15, 1.5, "#9aa6b2");
      box(c, x + 3.4, y + 29.6, 10, 1.5, "#c3ccd5");
    }
  },
};

const bubble: Art = {
  w: 66,
  h: 52,
  rest: 3.4,
  draw(c, t) {
    const at = t % 5.2;
    const body = (grow: number, fill: string | CanvasGradient) => {
      c.fillStyle = fill;
      c.beginPath();
      c.roundRect(1.6 - grow, 1.6 - grow, 62.8 + grow * 2, 36.8 + grow * 2, 9 + grow);
      c.fill();
      shape(c, [11 - grow, 36, 27 + grow, 36, 12 - grow, 49 + grow], fill);
    };
    body(1.5, "#12307f");
    body(0, down(c, 2, 48, "#7db2ff", "#2f7bff", "#1f55d6"));
    round(c, 5, 3.6, 40, 1.7, 0.8, "#c5dcff");
    if (at < 1.9)
      for (let i = 0; i < 3; i++) {
        const up = Math.max(0, Math.sin(at * 7 - i * 0.9)) * 4;
        disc(c, 20 + i * 13, 22.6 - up, 4.2, "#1a47b5");
        disc(c, 20 + i * 13, 21 - up, 4.2, "#ffffff");
      }
    else {
      box(c, 10, 10.6, 44 * clamp((at - 1.9) / 0.4), 3, "#ffffff");
      box(c, 10, 18.4, 32 * clamp((at - 2.2) / 0.3), 3, "#ffffff");
      box(c, 10, 26.2, 22 * clamp((at - 2.4) / 0.3), 3, "#cfe1ff");
      if (at > 3) {
        disc(c, 51, 28, 5.4, "#ffffff");
        line(c, [48.2, 28, 50.4, 30.4, 54, 25.8], 1.8, "#1f9d4d");
      }
    }
  },
};

const dial: Art = {
  w: 56,
  h: 56,
  rest: 1.6,
  draw(c, t, light) {
    const at = t % 5;
    const k =
      0.15 + 0.7 * ease((at - 0.4) / 1) - 0.4 * ease((at - 2) / 0.6) - 0.3 * ease((at - 3.8) / 0.8);
    const angle = (0.75 + k * 1.5) * Math.PI;
    for (let i = 0; i <= 24; i++) {
      const a = (0.75 + (i / 24) * 1.5) * Math.PI;
      const on = i / 24 <= k + 0.01;
      const tone = i < 13 ? "#38c76d" : i < 19 ? "#ffcf3d" : "#ff4d3d";
      const [cos, sin] = [Math.cos(a), Math.sin(a)];
      line(
        c,
        [28 + cos * 23, 28 + sin * 23, 28 + cos * 27.4, 28 + sin * 27.4],
        2.2,
        on ? tone : light ? "#c3ccd5" : "#39434f",
      );
    }
    disc(c, 28, 29.4, 20, "#0b0f14");
    // Its edge, cut so that fingers hold it.
    for (let i = 0; i < 28; i++) {
      const a = angle + (i / 28) * TAU;
      shape(
        c,
        [-0.1, 0.1]
          .flatMap((d) => [28 + Math.cos(a + d) * 19.6, 28 + Math.sin(a + d) * 19.6])
          .concat([28, 28]),
        i % 2 ? "#5b6672" : "#94a1ae",
      );
    }
    disc(c, 28, 28, 16.6, "#39434f");
    disc(c, 28, 28, 15.6, down(c, 12, 44, "#ffffff", "#c3ccd5", "#7e8a96"));
    disc(c, 28, 28, 11.4, down(c, 16, 40, "#a8b3bf", "#e8edf2"));
    line(
      c,
      [
        28 + Math.cos(angle) * 5,
        28 + Math.sin(angle) * 5,
        28 + Math.cos(angle) * 14.6,
        28 + Math.sin(angle) * 14.6,
      ],
      3,
      "#ea3a2f",
    );
  },
};

const sketches: Art = {
  w: 94,
  h: 52,
  rest: 0.9,
  draw(c, t, light) {
    const second = t % 4.8 > 2.4;
    const k = ease(((t % 2.4) - 0.2) / 1.6);
    for (const i of [0, 1]) {
      const mine = (i === 1) === second;
      const x = i * 49;
      const when = mine ? k : 0.5;
      round(c, x, 0, 45, 38, 2.4, mine ? "#2f7bff" : light ? "#5b6672" : "#aab6c2");
      c.save();
      c.beginPath();
      c.rect(x + 1.8, 1.8, 41.4, 34.4);
      c.clip();
      if (i === 0) {
        // A ball that jumps, with where it has been.
        box(c, x, 0, 45, 38, down(c, 0, 38, "#fff3d1", "#ffd98a"));
        box(c, x, 30, 45, 8, "#e8a13c");
        for (let n = 5; n >= 0; n--) {
          const p = when - n * 0.07;
          if (p < 0) continue;
          const [bx, by] = [x + 8 + p * 29, 25 - Math.sin(p * Math.PI) * 17];
          disc(c, bx, by, 5 - n * 0.5, n ? "#f7b48a" : "#ea3a2f");
          if (!n) disc(c, bx - 1.5, by - 1.6, 1.5, "#ffb3a6");
        }
      } else {
        // Or a square that turns and grows.
        box(c, x, 0, 45, 38, down(c, 0, 38, "#2b1f5c", "#5a35a8"));
        for (let n = 2; n >= 0; n--) {
          const p = Math.max(0, when - n * 0.09);
          const half = 4 + Math.sin(p * Math.PI) * 9;
          c.save();
          c.translate(x + 22.5, 19);
          c.rotate(p * Math.PI);
          box(
            c,
            -half,
            -half,
            half * 2,
            half * 2,
            ["#5fe0c8", "#7a57c9", "#6a45b8"][n] ?? "#5fe0c8",
          );
          if (!n) box(c, -half, -half, half * 2, 1.8, "#c9fff4");
          c.restore();
        }
      }
      c.restore();
      disc(c, x + 22.5, 45.6, 5.4, mine ? "#2f7bff" : light ? "#8996a3" : "#5b6672");
      if (mine) line(c, [x + 19.8, 45.6, x + 22, 48, x + 25.4, 43.4], 1.8, "#ffffff");
      else disc(c, x + 22.5, 45.6, 3.6, light ? "#ffffff" : "#0b0f14");
    }
  },
};

const keyframe: Art = {
  w: 58,
  h: 38,
  rest: 2.6,
  draw(c, t, light) {
    const at = ((t * 27) % 76) - 6;
    const bar = light ? "#c3ccd5" : "#39434f";
    for (let x = 1; x < 58; x += 5)
      box(c, x, 1, 1.4, x % 25 === 1 ? 6 : 3.6, light ? "#7e8a96" : "#8996a3");
    box(c, 0, 21, 58, 2.6, bar);
    box(c, 0, 21, Math.min(58, Math.max(0, at)), 2.6, "#ffb03d");
    for (const [x, r] of [
      [9, 7],
      [29, 11.6],
      [49, 7],
    ] as const) {
      const lit = at > x && at < x + 26;
      const big = r + (at > x ? Math.max(0, 1 - (at - x) / 8) * 2.4 : 0);
      const gem = (s: number) => [x, 22.3 - s, x + s, 22.3, x, 22.3 + s, x - s, 22.3];
      shape(c, gem(big + 1.8), "#7a3d08");
      shape(c, gem(big), lit ? "#ffb03d" : "#a8743c");
      shape(c, [x, 22.3 - big, x + big, 22.3, x, 22.3], lit ? "#ffd27a" : "#c08a4e");
      shape(c, [x, 22.3 - big, x - big, 22.3, x, 22.3], lit ? "#fff0c4" : "#dcb27c");
      shape(c, [x, 22.3 + big, x + big, 22.3, x, 22.3], lit ? "#e07a12" : "#8a5a2a");
    }
    if (at > 0 && at < 58) {
      box(c, at - 0.8, 4, 1.8, 34, "#ff4d3d");
      shape(c, [at - 3.4, 1, at + 3.4, 1, at + 3.4, 4.4, at, 8, at - 3.4, 4.4], "#ff4d3d");
    }
  },
};

const megaphone: Art = {
  w: 74,
  h: 54,
  rest: 0.95,
  draw(c, t) {
    const beat = (t * 1.1) % 2;
    const shake = beat < 1 ? Math.sin(beat * 40) * 0.5 * (1 - beat) : 0;
    c.save();
    c.translate(0, shake);
    shape(c, [15, 33, 24, 34, 28, 50, 19, 51], "#7d1512");
    shape(c, [16, 33, 23, 34, 26.4, 48.6, 20, 49.4], down(c, 33, 50, "#c4241f", "#8f1a16"));
    round(c, 0, 18, 10, 17, 4, "#39434f");
    round(c, 1.4, 19.4, 9, 14, 3, down(c, 19, 34, "#aab6c2", "#5b6672"));
    shape(c, [9, 16.6, 44, 3, 44, 50, 9, 36.4], "#7d1512");
    shape(c, [10, 18, 43, 5.4, 43, 47.6, 10, 35], down(c, 6, 47, "#ff8d7a", "#ea3a2f", "#a81c18"));
    shape(c, [18, 15, 26, 12, 26, 41, 18, 38], down(c, 12, 41, "#ffffff", "#e6ecf2", "#a8b3bf"));
    shape(c, [28, 13.4, 41, 8.6, 41, 11.4, 28, 15.6], "#ffc0b6");
    c.fillStyle = "#39434f";
    c.beginPath();
    c.ellipse(44, 26.5, 5, 24, 0, 0, TAU);
    c.fill();
    c.fillStyle = down(c, 4, 50, "#ffffff", "#c3ccd5");
    c.beginPath();
    c.ellipse(44, 26.5, 3.6, 22.4, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#5f1210";
    c.beginPath();
    c.ellipse(44.4, 26.5, 2.2, 18, 0, 0, TAU);
    c.fill();
    c.restore();
    for (let i = 0; i < 3; i++) {
      if (beat < i * 0.28 + 0.1 || beat > i * 0.28 + 1.1) continue;
      c.strokeStyle = ["#ffcf3d", "#ffb03d", "#ff7a59"][i] ?? "#ffcf3d";
      c.lineWidth = 2.6;
      c.beginPath();
      c.arc(43, 26.5, 13 + i * 7.6, -0.62, 0.62);
      c.stroke();
    }
  },
};

const terminal: Art = {
  w: 84,
  h: 58,
  rest: 4.6,
  draw(c, t, light) {
    const at = t % 7;
    round(c, 0, 0, 84, 58, 4.4, light ? "#20262e" : "#dfe6ee");
    round(c, 1.5, 1.5, 81, 55, 3.2, down(c, 0, 10, "#dfe5eb", "#b9c3cd"));
    buttons(c, 7.4, 6.2, 6.2, 1.7);
    box(c, 34, 5.2, 18, 2, "#7e8a96");
    c.save();
    c.beginPath();
    c.roundRect(1.5, 1.5, 81, 55, 3.2);
    c.clip();
    box(c, 0, 11, 84, 48, down(c, 11, 58, "#141b24", "#0c1118"));
    const ask = "make the film";
    const count = Math.floor(clamp((at - 0.3) / 1.2) * ask.length);
    say(c, ">", 5, 21, 7.6, "#5fe08f");
    say(c, ask.slice(0, count), 12, 21, 7.6, "#ffffff");
    if (at < 1.9 && Math.floor(t * 4) % 2 === 0) box(c, 12.6 + count * 4.56, 15, 3.6, 7, "#c3ccd5");
    for (let i = 0; i < 4; i++) {
      const k = clamp((at - 1.9 - i * 0.7) / 0.6);
      if (k <= 0) continue;
      const y = 29.4 + i * 7.4;
      if (k < 1) {
        c.strokeStyle = "#ffcf3d";
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(8, y - 2.4, 2, t * 9, t * 9 + 4);
        c.stroke();
      } else line(c, [5.6, y - 2.4, 7.4, y - 0.4, 10.6, y - 4.8], 1.7, "#5fe08f");
      say(c, `beat ${String(i + 1)}`, 14, y, 6.6, k < 1 ? "#ffffff" : "#aab6c2");
      box(c, 44, y - 3.6, 34, 2.6, "#263140");
      box(
        c,
        44,
        y - 3.6,
        34 * ease(k),
        2.6,
        ["#22b8cf", "#a35bff", "#ff7a59", "#ffcf3d"][i] ?? "#22b8cf",
      );
    }
    c.restore();
  },
};

const braces: Art = {
  w: 58,
  h: 40,
  rest: 1.4,
  draw(c, t, light) {
    const at = t % 2.8;
    const open = ease((at - 0.2) / 0.5) - ease((at - 2.2) / 0.4);
    c.font = '700 40px "Geist Mono", monospace';
    c.textAlign = "center";
    for (const [text, x] of [
      ["{", 20 - open * 8.5],
      ["}", 38 + open * 8.5],
    ] as const) {
      if (light) {
        c.strokeStyle = "#6e3c06";
        c.lineWidth = 3;
        c.lineJoin = "round";
        c.strokeText(text, x, 33);
      }
      c.fillStyle = "#6e3c06";
      c.fillText(text, x + 1.6, 34.6);
      c.fillStyle = down(c, 4, 38, "#ffe9a3", "#ffcf3d", "#f08a1c");
      c.fillText(text, x, 33);
    }
    c.textAlign = "left";
    ["#ff5f8f", "#a35bff", "#22b8cf"].forEach((tone, i) => {
      const k = ease((at - 0.6 - i * 0.2) / 0.25) * (at < 2.2 ? 1 : 0);
      const y = 20.4 - Math.max(0, Math.sin(at * 6 - i)) * 2.4;
      disc(c, 20.4 + i * 8.6, y, 3 * k, tone);
      if (k > 0.8) disc(c, 19.6 + i * 8.6, y - 0.9, 1, "#ffffff");
    });
  },
};

const check: Art = {
  w: 50,
  h: 52,
  rest: 1.8,
  draw(c, t, light) {
    const at = t % 3.8;
    const full = ease((at - 0.5) / 0.4) - ease((at - 3.3) / 0.4);
    const push = Math.sin(clamp((at - 0.35) / 0.3) * Math.PI) * 2.4;
    round(c, 0, 3, 50, 49, 10, full > 0.5 ? "#0d4a24" : light ? "#39434f" : "#5b6672");
    c.save();
    c.translate(0, push);
    round(c, 0, 0, 50, 47, 10, full > 0.5 ? "#14713a" : light ? "#5b6672" : "#aab6c2");
    c.beginPath();
    c.roundRect(1.6, 1.6, 46.8, 43.8, 8.6);
    c.clip();
    box(c, 0, 0, 50, 48, down(c, 0, 46, "#ffffff", "#d3dbe3"));
    if (full > 0) disc(c, 25, 24, full * 36, down(c, 0, 46, "#7ff0ab", "#38c76d", "#1f9d4d"));
    box(c, 9, 4, 32, 1.8, "#ffffff");
    const k = clamp((at - 0.9) / 0.4) * (at < 3.3 ? 1 : 0);
    if (k > 0) {
      const long = Math.min(1, k * 2.8);
      const rest = clamp((k - 0.36) / 0.64);
      const points = [13, 24, 13 + 8.4 * long, 24 + 8.6 * long];
      if (rest > 0) points.push(21.4 + 16.4 * rest, 32.6 - 18 * rest);
      c.save();
      c.translate(0, 1.6);
      line(c, points, 6, "#0d5c2c");
      c.restore();
      line(c, points, 6, "#ffffff");
    }
    c.restore();
  },
};

const lens: Art = {
  w: 58,
  h: 58,
  rest: 0,
  draw(c, t, light) {
    const at = t % 4;
    const hole = 14.5 - 9.5 * (ease((at - 1) / 0.5) - ease((at - 2.3) / 0.8));
    disc(c, 29, 29, 29, light ? "#0b0f14" : "#8996a3");
    disc(c, 29, 29, 27.6, down(c, 2, 56, "#4c5865", "#222a33", "#12171e"));
    // The marks around it, that turn when it is set.
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * TAU + hole * 0.05;
      const [cos, sin] = [Math.cos(a), Math.sin(a)];
      line(
        c,
        [29 + cos * 23.8, 29 + sin * 23.8, 29 + cos * 26.4, 29 + sin * 26.4],
        1.4,
        i % 8 === 0 ? "#ff7a59" : "#94a1ae",
      );
    }
    disc(c, 29, 29, 22.4, "#ea3a2f");
    disc(c, 29, 29, 21, "#0b0f14");
    disc(c, 29, 29, 19.4, "#2b3541");
    c.save();
    c.beginPath();
    c.arc(29, 29, 18.8, 0, TAU);
    c.clip();
    // Eight blades, and through the hole they leave, the glass.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + hole * 0.06;
      const b = a + TAU / 8;
      const far = hole / Math.cos(TAU / 16);
      shape(
        c,
        [
          29 + Math.cos(a) * far,
          29 + Math.sin(a) * far,
          29 + Math.cos(b) * far,
          29 + Math.sin(b) * far,
          29 + Math.cos(b + 0.5) * 32,
          29 + Math.sin(b + 0.5) * 32,
          29 + Math.cos(a + 0.5) * 32,
          29 + Math.sin(a + 0.5) * 32,
        ],
        i % 2 ? "#6d7985" : "#4c5865",
      );
    }
    const points: number[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + hole * 0.06;
      points.push(
        29 + (Math.cos(a) * hole) / Math.cos(TAU / 16),
        29 + (Math.sin(a) * hole) / Math.cos(TAU / 16),
      );
    }
    shape(c, points, down(c, 14, 44, "#5b3df0", "#2f6bff", "#22c7cf"));
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i] ?? 0, points[i + 1] ?? 0);
    c.clip();
    disc(c, 34, 36, 7, "#ff5fae");
    disc(c, 34, 36, 4.4, "#ffb3d6");
    c.restore();
    c.strokeStyle = "#ffffff";
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(29, 29, 15.6, 3.5, 4.5);
    c.stroke();
    disc(c, 22.6, 21.6, 2, "#ffffff");
  },
};

const timeline: Art = {
  w: 108,
  h: 54,
  rest: 2,
  draw(c, t, light) {
    round(c, 0, 0, 108, 54, 4, light ? "#20262e" : "#dfe6ee");
    round(c, 1.5, 1.5, 105, 51, 3, down(c, 0, 54, "#222c38", "#131a22"));
    for (let i = 0; i < 24; i++)
      box(c, 5 + i * 4.2, 4, 1.3, i % 4 === 0 ? 4.6 : 2.6, i % 4 === 0 ? "#c3ccd5" : "#5b6672");
    for (let i = 0; i < 3; i++) box(c, 1.5, 11 + i * 14, 105, 12, "#1a232e");
    const x = 5 + clamp(((t % 6) - 0.2) / 5.4) * 98;
    const clip = (left: number, y: number, w: number, one: string, two: string) => {
      const on = x >= left && x < left + w;
      round(c, left, y, w, 11, 1.8, on ? "#ffffff" : "#0b0f14");
      round(c, left + 1.2, y + 1.2, w - 2.4, 8.6, 1, down(c, y, y + 11, one, two));
      box(c, left + 2.4, y + 1.4, w - 4.8, 1.4, "#ffffff66");
    };
    // The film: its shots, each with what is in it.
    (
      [
        [4, 32, 0],
        [37, 27, 1],
        [65, 39, 2],
      ] as const
    ).forEach(([left, w, n]) => {
      clip(left, 11.5, w, "#8b5bb5", "#5b4a8c");
      for (let i = 0; i < Math.floor((w - 3) / 12); i++)
        shot(c, n, left + 2.4 + i * 12, 13.8, 11, 7.6, 0.5 + i * 0.2);
    });
    clip(12, 25.5, 36, "#ffcf3d", "#f08a1c");
    clip(54, 25.5, 24, "#5fe0c8", "#1f9d8a");
    clip(81, 25.5, 20, "#ff9a7d", "#ea3a2f");
    for (const [left, w] of [
      [15, 18],
      [57, 12],
      [84, 9],
    ] as const)
      box(c, left, 30.4, w, 2, "#1b1f26");
    // Its sound.
    clip(4, 39.5, 100, "#1c5c3c", "#123d28");
    for (let i = 0; i < 44; i++) {
      const tall = 1.4 + Math.abs(Math.sin(i * 1.7) * Math.sin(i * 0.43 + 1)) * 6;
      box(c, 7 + i * 2.15, 45 - tall / 2, 1.4, tall, 7 + i * 2.15 < x ? "#7ff0ab" : "#38a566");
    }
    box(c, x - 0.9, 5, 1.9, 47, "#ff4d3d");
    shape(c, [x - 3.6, 3, x + 3.6, 3, x + 3.6, 6.4, x, 10, x - 3.6, 6.4], "#ff6a5e");
  },
};

export const art: Record<Maker, Art> = {
  ...{ clapper, address, strip, letters, reel, page, pin, player, cursor },
  ...{ words, toggle, ampersand, swatches, invoice, picture },
  ...{ curve, story, bubble, dial, sketches, keyframe, megaphone },
  ...{ terminal, braces, check, lens, timeline },
};
