// What each frame of a draft is made of, as the film said it while it rendered: packed small,
// next to the page that marks it under the pointer.
import type { PointedAt } from "./sheet.js";

/** Its name in the film's page: kept equal to the host's. */
export const LAYERS_LOG = "__layers__";

export type Layers = {
  names: [PointedAt["kind"], string][];
  /** Per frame, bottom to top: [name, x, y, w, h]. A number is the earlier frame it is equal to. */
  at: ([number, number, number, number, number][] | number)[];
};

export function packLayers(byFrame: Map<number, PointedAt[]>, total: number): Layers {
  const names: Layers["names"] = [];
  const known = new Map<string, number>();
  const seen = new Map<string, number>();
  const at = Array.from({ length: total }, (_, frame) => {
    const list = (byFrame.get(frame) ?? []).map((l): [number, number, number, number, number] => {
      const key = `${l.kind}:${l.name}`;
      const i = known.get(key) ?? names.push([l.kind, l.name]) - 1;
      known.set(key, i);
      return [i, l.box.x, l.box.y, l.box.w, l.box.h];
    });
    const key = JSON.stringify(list);
    const before = seen.get(key);
    if (before !== undefined) return before;
    seen.set(key, frame);
    return list;
  });
  return { names, at };
}

/** Reads what the film logged for one frame, if that is what the line is. */
export function readLayers(text: string, into: Map<number, PointedAt[]>) {
  if (!text.startsWith(LAYERS_LOG)) return;
  const r = JSON.parse(text.slice(LAYERS_LOG.length)) as { frame: number; layers: PointedAt[] };
  into.set(r.frame, r.layers);
}
