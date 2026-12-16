/** The mgv mark: a square of cells in three colors, with a light that turns around it. */
export const LOGO_GRID = 6;

/** At rest the light comes from the bottom (radians, 0 = from the right). */
export const LOGO_REST = Math.PI / 2;

/** A fixed pseudo-random number in 0..1 for a cell, so the mark is scattered but stable. */
function grain(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263 + 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * The mark as the light turns: which layer (0 page, 1 rules, 2 person) each cell belongs to at
 * `angle`, row by row.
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
