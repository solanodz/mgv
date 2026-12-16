/**
 * The mark: the dither loader on a 6×6 grid. At rest the light rises from the bottom; which
 * cells are lit, and in which of the terminal's colors, is scattered by a fixed seed, so the
 * mark is random-looking but always the same. The brightest cells stay in ink.
 */
export const LOGO_GRID = 6;

/** The seed the mark was picked with. */
const SEED = 6;

/** A fixed pseudo-random number in 0..1 for a cell and a salt. */
function noise(x: number, y: number, salt: number): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647 + SEED * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export type LogoTone = "ink" | "blue" | "red" | "green" | "off";

/** At rest the light comes from the bottom. */
export const LOGO_REST = Math.PI / 2;

/**
 * Each cell's tone, row by row, with the light coming from `angle` (radians, 0 = from the
 * right, π/2 = from below). Turning the angle once around is the loader's motion.
 */
export function logoCells(angle = LOGO_REST): LogoTone[] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // The farthest a cell center reaches along the light, so the gradient spans 0..1 exactly.
  const half = (LOGO_GRID - 1) / LOGO_GRID;
  const reach = half * (Math.abs(cos) + Math.abs(sin));
  const out: LogoTone[] = [];
  for (let y = 0; y < LOGO_GRID; y++) {
    for (let x = 0; x < LOGO_GRID; x++) {
      const u = ((x + 0.5) / LOGO_GRID) * 2 - 1;
      const v = ((y + 0.5) / LOGO_GRID) * 2 - 1;
      // How near the cell is to the light: 0 on the far side, 1 on the near one.
      const g = 0.5 + (0.5 * (u * cos + v * sin)) / reach;
      // Lower cells are more often lit.
      if (noise(x, y, 1) > 0.15 + 0.8 * g) {
        out.push("off");
        continue;
      }
      const c = g + (noise(x, y, 2) - 0.5) * 0.45;
      if (c > 0.85) out.push("ink");
      else if (c > 0.55) out.push("blue");
      else if (c > 0.28) out.push("red");
      else out.push("green");
    }
  }
  return out;
}

/** A fixed pseudo-random number in 0..1 for a cell, so the mark is scattered but stable. */
function grain(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263 + 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * The mark as it is drawn now: every cell lit in one of the three colors, as the light turns: which layer
 * (0 page, 1 rules, 2 person) each cell belongs to at `angle`.
 */
export function logoLayers(angle: number): number[] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const reach = ((LOGO_GRID - 1) / LOGO_GRID) * (Math.abs(cos) + Math.abs(sin));
  const out: number[] = [];
  for (let y = 0; y < LOGO_GRID; y++) {
    for (let x = 0; x < LOGO_GRID; x++) {
      const u = ((x + 0.5) / LOGO_GRID) * 2 - 1;
      const v = ((y + 0.5) / LOGO_GRID) * 2 - 1;
      const g = 0.5 + (0.5 * (u * cos + v * sin)) / reach;
      const c = g + (grain(x, y) - 0.5) * 0.5;
      out.push(c > 0.64 ? 0 : c > 0.36 ? 1 : 2);
    }
  }
  return out;
}
