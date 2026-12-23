/** One pixel, as it is drawn: its color, whether a shape ends at it, and where it is. */
export type Cell = { r: number; g: number; b: number; end: boolean; x: number; y: number };
/** What it is before it is touched: a gray from 0 to 255, and how much of its square it fills. */
export type Bare = { gray: number; fill: number };

export type Look = {
  name: string;
  idea: string;
  /** Pixels for each unit of the drawing. */
  detail: number;
  /** Whether each pixel stands apart from the next. */
  apart: boolean;
  /** How many tones each color channel has. */
  tones: number;
  bare: (cell: Cell, light: boolean) => Bare;
};

/** How light it looks. The strongest channel counts more than for the eye, or reds and blues go black. */
const bright = ({ r, g, b }: Cell) =>
  ((r * 0.3 + g * 0.59 + b * 0.11) * 0.65 + Math.max(r, g, b) * 0.35) / 255;
const steps = (n: number, many: number) => Math.round(n * (many - 1)) / (many - 1);
/** Further from the middle: grays from colors come out too alike. */
const firm = (n: number) => Math.min(1, Math.max(0, (n - 0.5) * 1.35 + 0.52));

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export const looks: Look[] = [
  {
    name: "Grilla fina",
    idea: "Lo de ahora, con unas cinco veces más píxeles. Cada cuadradito sigue separado del otro.",
    ...{ detail: 0.74, apart: true, tones: 7 },
    bare: (cell) => ({ gray: 24 + steps(firm(bright(cell)), 6) * 231, fill: 1 }),
  },
  {
    name: "16 bits",
    idea: "Píxeles pegados, con luces, sombras y volumen, como un juego de los 90.",
    ...{ detail: 1.15, apart: false, tones: 14 },
    bare: (cell) => ({ gray: 14 + steps(firm(bright(cell)), 12) * 241, fill: 1 }),
  },
  {
    name: "Tramado",
    idea: "Solo blanco o negro, sin grises. Los tonos salen de cuán juntos están los puntos, como en las primeras Mac.",
    ...{ detail: 1.5, apart: false, tones: 14 },
    bare: (cell) => {
      const limit = ((BAYER[(cell.y % 4) * 4 + (cell.x % 4)] ?? 0) + 0.5) / 16;
      return { gray: firm(bright(cell)) > limit ? 255 : 0, fill: 1 };
    },
  },
  {
    name: "Píxel que crece",
    idea: "Un solo color. La luz es el tamaño de cada píxel, y al tocarlos crecen hasta juntarse y se pintan.",
    ...{ detail: 0.95, apart: false, tones: 14 },
    bare: (cell, light) => {
      const lit = firm(bright(cell));
      return { gray: light ? 0 : 255, fill: 0.16 + 0.74 * (light ? 1 - lit : lit) };
    },
  },
  {
    name: "Solo líneas",
    idea: "El dibujo en contornos finitos. Al tocarlo se rellena de color. La más liviana al lado del título.",
    ...{ detail: 1.35, apart: false, tones: 14 },
    bare: (cell, light) => ({ gray: light ? 0 : 255, fill: cell.end ? 1 : 0 }),
  },
];
