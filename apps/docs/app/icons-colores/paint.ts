import type { Maker } from "../_landing/things";

/** One pixel of a piece: where it is in it, and how much ink it has, from 1 to 3. */
export type Pixel = {
  make: Maker;
  i: number;
  x: number;
  y: number;
  w: number;
  h: number;
  ink: number;
};
export type Paint = (p: Pixel, light: boolean) => string;

export const plain: Paint = ({ ink }, light) =>
  (light ? ["#e2e2e2", "#8c8c8c", "#000000"] : ["#262626", "#808080", "#fafafa"])[ink - 1] ??
  "#808080";

const by = (ink: number, one: string, two: string, three: string) =>
  ink === 1 ? one : ink === 2 ? two : three;

/** Each thing in the colors it has out in the world. */
const real: Paint = (p, light) => {
  const { make, x, y, ink } = p;
  const base = plain(p, light);
  switch (make) {
    case "clapper":
      if (y > 7 && y < 10) return ink === 3 ? base : light ? "#8c8c8c" : "#3a3a3a";
      if (y < 10) {
        const bars = ["#f2c21a", "#22b8cf", "#2fb457", "#c13fc4", "#e23b32", "#3563e9"];
        return ink === 3 ? base : (bars[Math.floor((x / 19) * 6)] ?? base);
      }
      return by(
        ink,
        "#1f4d40",
        "#8fc4b2",
        x === 0 || x === 18 || y === 10 || y === 18 ? "#b9793f" : "#f3fbf7",
      );
    case "address":
      return ink === 2 ? "#2f7bff" : base;
    case "strip":
      return y < 3 || y > 11
        ? "#94633a"
        : by(ink, light ? "#bfe0f7" : "#17395a", "#38a85a", "#f7c52b");
    case "letters":
      return ink === 3 ? "#e8372c" : "#2f6bff";
    case "reel":
      return by(ink, "#5a3826", light ? "#a9b4bf" : "#7f8b97", light ? "#66727e" : "#d5dde5");
    case "page":
      if (y === 1 && x === 2) return "#ff5f57";
      if (y === 1 && x === 4) return "#febc2e";
      if (y === 1 && x === 6) return "#28c840";
      if (y > 2 && y < 20 && x > 0 && x < 18 && ink === 3) return "#2f7bff";
      return y < 3 ? (light ? "#c3cad3" : "#d9dfe6") : base;
    case "pin":
      return ink === 3 ? "#ea3a2f" : "#ffffff";
    case "player":
      if (y > 13 && y < 17 && x > 1 && x < 25)
        return by(ink, light ? "#d9ecfa" : "#142c44", base, "#f0281e");
      if (x > 0 && x < 26 && y > 0 && y < 18)
        return by(ink, light ? "#d9ecfa" : "#142c44", "#5b9bd0", "#f7c52b");
      return base;
    default:
      return base;
  }
};

const dim = (color: string, light: boolean, ink: number) => {
  if (ink === 3) return color;
  const to = light ? 255 : 0;
  const keep = ink === 2 ? 0.55 : 0.2;
  const part = (at: number) =>
    Math.round(parseInt(color.slice(at, at + 2), 16) * keep + to * (1 - keep))
      .toString(16)
      .padStart(2, "0");
  return `#${part(1)}${part(3)}${part(5)}`;
};

/** The logo's three, in the uneven bands it has them in. */
const logo: Paint = (p, light) => {
  const { x, y, w, h, ink, i } = p;
  if (ink === 1) return plain(p, light);
  const wave = Math.sin(x * 0.9 + i) * 0.07 + Math.sin(x * 0.37 + i * 2) * 0.06;
  const at = y / h + wave + (x / w) * 0.08;
  const color = light
    ? at < 0.38
      ? "#22c55e"
      : at < 0.7
        ? "#ec5f75"
        : "#4a9ff0"
    : at < 0.38
      ? "#4ade80"
      : at < 0.7
        ? "#f07a8c"
        : "#6fb7f5";
  return dim(color, light, ink);
};

/** The bars a television shows to be set by: one to each piece. */
const bars: Paint = ({ i, ink }, light) => {
  const all = light
    ? ["#e0b400", "#00a9bd", "#12a63d", "#cf27bd", "#e02a22", "#2447ea"]
    : ["#ffe11a", "#19dcec", "#2be058", "#f23fe0", "#ff3b30", "#4166ff"];
  return dim(all[(i * 5) % 6] ?? "#ffffff", light, ink);
};

/** The four greens of a pocket console's screen. */
const pocket: Paint = ({ ink }, light) =>
  light ? by(ink, "#cfdc8a", "#7a9a1c", "#1c4a1c") : by(ink, "#17391a", "#4f8420", "#b5d521");

export type Look = {
  name: string;
  idea: string;
  paint: Paint;
  /** Only what is touched has it. */
  touched?: boolean;
  chips: string[];
};

export const looks: Look[] = [
  {
    name: "Colores del logo",
    idea: "Verde, rosa y celeste en franjas desparejas, igual que tu logo. Cada pieza parece cortada de él.",
    paint: logo,
    chips: ["#4ade80", "#f07a8c", "#6fb7f5"],
  },
  {
    name: "Colores reales",
    idea: "Cada objeto con el color que tiene de verdad: pizarra verde y madera, pin rojo, ventana con sus tres botones.",
    paint: real,
    chips: ["#1f4d40", "#b9793f", "#ea3a2f", "#f7c52b", "#2f7bff", "#38a85a"],
  },
  {
    name: "Blanco y negro, color al tocar",
    idea: "Todo queda como ahora. El color real aparece píxel por píxel donde pasa el mouse, y cada tanto en una pieza sola.",
    paint: real,
    touched: true,
    chips: ["#fafafa", "#808080", "#262626", "#ea3a2f", "#f7c52b", "#2f7bff"],
  },
  {
    name: "Barras de TV",
    idea: "Los seis colores de la señal de ajuste, uno por pieza. Video puro, y la más ruidosa.",
    paint: bars,
    chips: ["#ffe11a", "#19dcec", "#2be058", "#f23fe0", "#ff3b30", "#4166ff"],
  },
  {
    name: "Pantalla de bolsillo",
    idea: "Los cuatro verdes de una consola vieja. Un solo color, muy pixel.",
    paint: pocket,
    chips: ["#17391a", "#4f8420", "#b5d521"],
  },
];
