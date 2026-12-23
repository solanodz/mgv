import type { ReactNode } from "react";
import type { Maker } from "../_landing/things";
import { INK, ORANGE, PAPER } from "./shapes";

/**
 * Three: nothing but type. Every thing is set with letters and signs of the site's own faces,
 * turned and scaled, never redrawn: a film's material is words, so its objects are too.
 */
type Set = {
  size?: number;
  /** Degrees. */
  turn?: number;
  /** Stretched across, or mirrored when negative. */
  wide?: number;
  tall?: number;
  ink?: string;
  mono?: boolean;
  from?: "start" | "middle" | "end";
  gap?: number;
  /** Cut out of what is behind it. */
  halo?: number;
};
/** One piece of type: its middle is at x, and its baseline at y, before it is turned about it. */
const set = (text: string, x: number, y: number, o: Set = {}) => {
  const {
    size = 100,
    turn = 0,
    wide = 1,
    tall = 1,
    ink = INK,
    mono,
    from = "middle",
    gap,
    halo,
  } = o;
  return (
    <text
      key={`${text}${String(x)},${String(y)},${String(turn)},${String(size)}`}
      transform={`translate(${String(x)} ${String(y)}) rotate(${String(turn)}) scale(${String(wide)} ${String(tall)})`}
      fontSize={size}
      fontFamily={mono ? "var(--font-mono)" : "var(--font-display)"}
      fontWeight={mono ? 400 : 700}
      textAnchor={from}
      letterSpacing={gap}
      fill={ink}
      stroke={halo ? PAPER : undefined}
      strokeWidth={halo}
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {text}
    </text>
  );
};
/** Type set around a center, each piece standing away from it. */
const around = (
  text: string,
  many: number,
  r: number,
  o: Set & { from0?: number; to?: number } = {},
) => {
  const { from0 = 0, to = 360, ...rest } = o;
  const whole = to - from0 === 360;
  return Array.from({ length: many }, (_, i) => {
    const deg = from0 + ((to - from0) * i) / (whole ? many : many - 1);
    const a = ((deg - 90) * Math.PI) / 180;
    return set(text, Math.cos(a) * r, Math.sin(a) * r, { ...rest, turn: deg + (o.turn ?? 0) });
  });
};

const sheets: Record<Maker, [box: string, type: ReactNode]> = {
  clapper: [
    "-92 -98 184 184",
    <>
      <g transform="rotate(-17 -84 -28)">
        {set("//////", -86, -33, { size: 64, from: "start", gap: 3.4, wide: 1.02 })}
      </g>
      {set("//////", 86, 16, { size: 64, from: "start", gap: 3.4, wide: -1.02 })}
      {set("SCENE", 0, 47, { size: 38, wide: 1.52 })}
      {set("TAKE", -86, 81, { size: 38, from: "start", wide: 1.32 })}
      {set("1", 86, 81, { size: 38, from: "end", wide: 1.7, ink: ORANGE })}
    </>,
  ],
  address: [
    "-100 -34 200 68",
    <>
      {set("(", -83, 22, { size: 78 })}
      {set(")", 83, 22, { size: 78 })}
      {set("your-site.com", -7, 7, { size: 20.5 })}
      {set("|", 65, 8, { size: 28, mono: true, ink: ORANGE })}
    </>,
  ],
  strip: [
    "-100 -52 200 104",
    <g key="s" transform="rotate(-9)">
      {set("::::::::::::::", 0, -20, { size: 30, gap: 5.1 })}
      {set("A", -62, 18, { size: 60 })}
      {set("a", 0, 14, { size: 60 })}
      {set("&", 62, 18, { size: 60, ink: ORANGE })}
      {set("|", -31, 17, { size: 56, mono: true })}
      {set("|", 31, 17, { size: 56, mono: true })}
      {set("::::::::::::::", 0, 41, { size: 30, gap: 5.1 })}
    </g>,
  ],
  letters: [
    "-100 -78 200 156",
    <>
      {set("A", -28, 66, { size: 210 })}
      {set("a", 57, 66, { size: 138, ink: ORANGE, halo: 14 })}
    </>,
  ],
  reel: [
    "-96 -96 192 192",
    <>
      {set("O", 0, 90.5, { size: 268, wide: 0.945 })}
      {around("o", 5, 25, { size: 42 })}
      {set("•", 0, 11.2, { size: 33, ink: ORANGE })}
    </>,
  ],
  page: [
    "-100 -82 200 164",
    <>
      {set("[", -80, 47, { size: 170 })}
      {set("]", 84, 58, { size: 170, turn: 7 })}
      {set("Www.", -54, -14, { size: 44, from: "start" })}
      {set("=", -34, 34, { size: 78, wide: 1.1 })}
      {set("&", 32, 50, { size: 84, turn: 12 })}
      {set("•••", -52, -54, { size: 26, from: "start" })}
      {set("-", -34, 72, { size: 90, wide: 1.3, ink: ORANGE })}
    </>,
  ],
  pin: [
    "-52 -76 104 152",
    <>
      {set("V", 0, 75, { size: 118, wide: 0.94 })}
      {set("O", 0, 26, { size: 146, halo: 7 })}
      {set("1", -1, -1, { size: 60, ink: ORANGE })}
    </>,
  ],
  player: [
    "-100 -74 200 148",
    <>
      {set("[", -80, 47, { size: 172 })}
      {set("]", 80, 47, { size: 172 })}
      {set("A", -26, -12, { size: 112, turn: 90, ink: ORANGE })}
      {set("----", 0, 74, { size: 70, wide: 1.1, gap: -4 })}
    </>,
  ],
  cursor: [
    "-66 -66 132 132",
    <>
      <g transform="translate(-58 -58) rotate(45)">
        {set("<", -14, 53, { size: 158, from: "start" })}
      </g>
      <g transform="translate(-44 -44) rotate(45)">
        {set("I", 0, 0, { size: 1 })}
        <g transform="translate(66 0) rotate(90)">{set("I", 0, 52, { size: 154, wide: 0.8 })}</g>
      </g>
    </>,
  ],
  words: [
    "-100 -70 206 140",
    <>
      {set("“", -98, 28, { size: 190, from: "start" })}
      {set("Say it", -6, 22, { size: 66, halo: 8 })}
      {set("once.", 16, 62, { size: 66, halo: 8, ink: ORANGE })}
    </>,
  ],
  toggle: [
    "-100 -56 200 112",
    <>
      {set("(", -72, 39, { size: 148 })}
      {set(")", 72, 39, { size: 148 })}
      {set("•", 30, 87, { size: 258, ink: ORANGE })}
      {set("o", -34, 11, { size: 44 })}
    </>,
  ],
  ampersand: [
    "-94 -92 188 184",
    <>
      {set("E", -40, 76, { size: 216 })}
      {set("t", 46, 76, { size: 206, halo: 10 })}
      {set("&", 62, -42, { size: 58, ink: ORANGE })}
    </>,
  ],
  swatches: [
    "-88 -92 176 176",
    <>
      {[-52, -31, -10, 11, 32, 53].map((deg, i) => (
        <g key={deg} transform={`translate(0 74) rotate(${String(deg)})`}>
          {set("I", 0, -10, { size: 200, wide: 0.86, halo: 6, ink: i === 4 ? ORANGE : INK })}
        </g>
      ))}
      {set("•", 0, 87, { size: 38, halo: 5 })}
    </>,
  ],
  invoice: [
    "-66 -92 132 184",
    <>
      {set("VVVVVVV", 0, -76, { size: 26, gap: -0.6 })}
      {set("$", 0, 24, { size: 128 })}
      {set("Total....420", 0, 50, { size: 16, mono: true, gap: 0 })}
      {set("Paid......yes", 0, 67, { size: 16, mono: true, ink: ORANGE })}
      {set("AAAAAAA", 0, 92, { size: 26, gap: -0.6 })}
    </>,
  ],
  picture: [
    "-90 -90 180 180",
    <>
      {[0, 90, 180, 270].map((deg) => (
        <g key={deg} transform={`rotate(${String(deg)})`}>
          {set("L", -86, 86, { size: 74, from: "start" })}
        </g>
      ))}
      {set("^", -16, 78, { size: 176 })}
      {set("^", 34, 72, { size: 108, halo: 8 })}
      {set("•", 40, 2, { size: 74, ink: ORANGE })}
    </>,
  ],
  curve: [
    "-96 -80 192 160",
    <>
      <g transform="rotate(-34)">{set("~", 0, 88, { size: 250, tall: 1.05 })}</g>
      {set("+", -78, 74, { size: 52 })}
      {set("+", 78, -38, { size: 52 })}
      {set("•", 3, 24, { size: 72, ink: ORANGE, halo: 8 })}
    </>,
  ],
  story: [
    "-100 -72 200 144",
    <>
      {set("1", -78, 58, { size: 172 })}
      {set("2", -26, 58, { size: 172, halo: 9 })}
      {set("3", 26, 58, { size: 172, halo: 9 })}
      {set("4", 58, 58, { size: 172, halo: 9, ink: ORANGE, wide: 0.86 })}
    </>,
  ],
  bubble: [
    "-94 -88 188 180",
    <>
      {set(",", -40, 76, { size: 150 })}
      {set("O", 0, 50, { size: 190, wide: 1.22, halo: 8 })}
      {set(".", -30, -8, { size: 84 })}
      {set(".", 0, -8, { size: 84 })}
      {set(".", 30, -8, { size: 84, ink: ORANGE })}
    </>,
  ],
  dial: [
    "-98 -98 196 196",
    <>
      {around("|", 25, 82, { size: 20, mono: true, from0: -135, to: 135 })}
      <g transform="rotate(-88)">{set("Q", 0, 44, { size: 128 })}</g>
      {set("•", 0, 13.5, { size: 40, ink: ORANGE })}
      {set("0", -52, 92, { size: 20 })}
      {set("10", 54, 92, { size: 20 })}
    </>,
  ],
  sketches: [
    "-100 -76 200 152",
    <>
      {set("A", -50, 34, { size: 142 })}
      {set("B", 52, 68, { size: 142 })}
      {set("/", 0, 58, { size: 190, turn: 10, ink: ORANGE, halo: 7 })}
    </>,
  ],
  keyframe: [
    "-72 -80 144 160",
    <>
      {set("<", -29, 80, { size: 176, wide: 0.82, tall: 1.35 })}
      {set(">", 29, 80, { size: 176, wide: 0.82, tall: 1.35 })}
      {set("•", 0, 23, { size: 68, ink: ORANGE })}
    </>,
  ],
  megaphone: [
    "-96 -84 196 168",
    <g key="m" transform="rotate(-14)">
      {set("I", -52, 74, { size: 78, turn: 12 })}
      {set("<", -42, 60, { size: 178, wide: 0.98, halo: 7 })}
      {set(")", 26, 23, { size: 88 })}
      {set(")", 54, 31, { size: 118 })}
      {set(")", 84, 39, { size: 148, ink: ORANGE })}
    </g>,
  ],
  terminal: [
    "-100 -70 200 140",
    <>
      {set(">", -52, 62, { size: 176 })}
      {set("_", 44, 40, { size: 150, ink: ORANGE })}
      {set("$ mgv render", 96, -44, { size: 17, mono: true, from: "end" })}
      {set("$ film.tsx", 96, -22, { size: 17, mono: true, from: "end" })}
    </>,
  ],
  braces: [
    "-92 -80 184 160",
    <>
      {set("{", -56, 50, { size: 190 })}
      {set("}", 56, 50, { size: 190 })}
      {set(":", 0, 34, { size: 112, ink: ORANGE })}
    </>,
  ],
  check: [
    "-88 -84 176 168",
    <>
      {set("[", -64, 50, { size: 180 })}
      {set("]", 64, 50, { size: 180 })}
      <g transform="translate(-2 48) rotate(40)">
        {set("L", -9, 0, { size: 128, wide: -0.86, from: "start", ink: ORANGE, halo: 8 })}
      </g>
    </>,
  ],
  lens: [
    "-98 -98 196 196",
    <>
      {set("O", 0, 90.5, { size: 268, wide: 0.945 })}
      {set("O", 0, 44.5, { size: 132, wide: 0.945 })}
      {set("O", 0, 20, { size: 60, wide: 0.945, ink: ORANGE })}
    </>,
  ],
  timeline: [
    "-100 -76 200 152",
    <>
      {set("||||||||||||||||||||", 0, -46, { size: 20, mono: true, gap: -2 })}
      {set("-", -46, 32, { size: 130, wide: 2.1 })}
      {set("-", 22, 62, { size: 130, wide: 2.9 })}
      {set("-", 60, 92, { size: 130, wide: 1.8 })}
      {set("T", 10, 70, { size: 200, wide: 0.42, ink: ORANGE, halo: 8 })}
    </>,
  ],
};

export function Glyphs({ of }: { of: Maker }): ReactNode {
  const [box, type] = sheets[of];
  return (
    <svg viewBox={box} aria-hidden="true">
      {type}
    </svg>
  );
}
