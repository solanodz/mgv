// The shape of someone cut out of a video, drawn as lines: what a person points at is a body, not
// the box around it.

type P = [number, number];

/** How far `p` is from the line between `a` and `b`. */
const off = (p: P, a: P, b: P) => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return long === 0
    ? Math.hypot(p[0] - a[0], p[1] - a[1])
    : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / long;
};

/** The points a line can't do without, for it to stray at most `by`. */
function fewer(line: P[], by: number): P[] {
  const [a, b] = [line[0], line.at(-1)];
  if (line.length < 3 || !a || !b) return line;
  let far = 0;
  let at = 0;
  line.forEach((p, i) => {
    const d = off(p, a, b);
    if (d > far) [far, at] = [d, i];
  });
  if (far <= by) return [a, b];
  return [...fewer(line.slice(0, at + 1), by).slice(0, -1), ...fewer(line.slice(at), by)];
}

/**
 * The lines around what is on in a grid, holes too, each as [x, y, x, y…] in cells. Drawn
 * together with the even-odd rule they fill what was on, but for crumbs.
 */
export function outlineOf(on: ArrayLike<number | boolean>, w: number, h: number): number[][] {
  const is = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && Boolean(on[y * w + x]);
  // Each side of a cell with nothing beyond it, walked with the cell on its right.
  const from = new Map<number, number[]>();
  const id = (x: number, y: number) => y * (w + 1) + x;
  const side = (a: number, b: number) => {
    const has = from.get(a);
    if (has) has.push(b);
    else from.set(a, [b]);
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!is(x, y)) continue;
      if (!is(x, y - 1)) side(id(x, y), id(x + 1, y));
      if (!is(x + 1, y)) side(id(x + 1, y), id(x + 1, y + 1));
      if (!is(x, y + 1)) side(id(x + 1, y + 1), id(x, y + 1));
      if (!is(x - 1, y)) side(id(x, y + 1), id(x, y));
    }
  const point = (i: number): P => [i % (w + 1), Math.floor(i / (w + 1))];
  const loops: { size: number; line: P[] }[] = [];
  for (const [start, ends] of from)
    while (ends.length) {
      const corners: P[] = [];
      let i: number | undefined = start;
      do {
        corners.push(point(i));
        i = from.get(i)?.pop();
      } while (i !== undefined && i !== start);
      // Through the middle of each side, a diagonal is a line and not a stair.
      const line = corners.map((p, k): P => {
        const q = corners[(k + 1) % corners.length] ?? p;
        return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      });
      const size = Math.abs(
        line.reduce((sum, p, k) => {
          const q = line[(k + 1) % line.length] ?? p;
          return sum + p[0] * q[1] - q[0] * p[1];
        }, 0) / 2,
      );
      loops.push({ size, line });
    }
  const most = Math.max(0, ...loops.map((l) => l.size));
  return loops
    .filter((l) => l.size >= Math.max(4, most * 0.002))
    .sort((a, b) => b.size - a.size)
    .slice(0, 12)
    .map(({ line }) => {
      const half = Math.floor(line.length / 2);
      const first = line[0];
      if (!first) return [];
      return [
        ...fewer(line.slice(0, half + 1), 0.7).slice(0, -1),
        ...fewer([...line.slice(half), first], 0.7).slice(0, -1),
      ].flat();
    });
}
