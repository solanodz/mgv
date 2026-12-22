// What a frame of a film written as code is made of: each thing a person could mean, with its
// box. The Look page marks them under the pointer, so a note is about one of them exactly.
import {
  area,
  blockOf,
  boxOf,
  clipOf,
  cutoutsOf,
  intersect,
  lookAt,
  rgba,
  rounded,
  short,
  shown,
  sourceOf,
  takes,
  turnOf,
  union,
  type Box,
  type Part,
} from "./code-inspect.js";

export { takes };

export const LAYERS_LOG = "__layers__";

/** Under this a thing is on its way in or out, not something to pick. */
const DIM = 0.3;
/** More than anyone picks from: past it, a frame is texture. */
const MOST = 60;

/**
 * Puts layers bottom to top. They come in the document's order, which is how most frames are
 * painted; `stacks` says what was really over what (each from the top down) at places looked at.
 */
export function inPaintOrder(count: number, stacks: number[][]): number[] {
  const under = Array.from({ length: count }, () => new Set<number>());
  for (const s of stacks)
    s.forEach((top, i) => {
      for (const low of s.slice(i + 1)) if (low !== top) under[top]?.add(low);
    });
  const left = Array.from({ length: count }, (_, i) => i);
  const out: number[] = [];
  while (left.length) {
    const next = left.findIndex((i) => !left.some((j) => j !== i && under[i]?.has(j)));
    // Two things each over the other somewhere: the document's order settles it.
    out.push(...left.splice(Math.max(0, next), 1));
  }
  return out;
}

const RANK: Record<Part["kind"], number> = {
  cutout: 4,
  component: 3,
  media: 2,
  words: 1,
  drawing: 0,
};
const same = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) <= 2 &&
  Math.abs(a.y - b.y) <= 2 &&
  Math.abs(a.w - b.w) <= 2 &&
  Math.abs(a.h - b.h) <= 2;

/** One thing once: a card and the video that fills it are the video to whoever points at it. */
export function apart<T extends Part & { els?: Element[] }>(parts: T[]): T[] {
  const kept: T[] = [];
  for (const p of parts) {
    const i = kept.findIndex(
      (k) => k.kind !== "cutout" && p.kind !== "cutout" && same(k.box, p.box),
    );
    const twin = kept[i];
    if (!twin) kept.push(p);
    else {
      // The roundest of the two is what is seen: a card cuts the video that fills it.
      const radius = Math.max(p.radius ?? 0, twin.radius ?? 0);
      const one = RANK[p.kind] >= RANK[twin.kind] ? p : twin;
      const els = [...(twin.els ?? []), ...(p.els ?? [])];
      kept[i] = { ...one, ...(radius ? { radius } : {}), ...(els.length ? { els } : {}) };
    }
  }
  return kept;
}

type Run = {
  text: string;
  box: Box;
  el: Element;
  look: string;
  /** Whether a new word starts here: a space before it, or room for one. */
  apart: boolean;
  /** Whether its own text ends in a space. */
  ends: boolean;
};

/** Whether what is at `b` is past the word that ends at `a`: beside it with a gap, or on another line. */
export const gapped = (a: Box, b: Box): boolean =>
  b.x - (a.x + a.w) > Math.min(a.h, b.h) * 0.12 ||
  b.x < a.x ||
  Math.abs(b.y + b.h / 2 - (a.y + a.h / 2)) > Math.max(a.h, b.h) * 0.6;

/** Runs in a row that are set the same way. A word is never parted, whatever its letters do. */
export function stretches<T extends { look: string; apart: boolean }>(runs: T[]): T[][] {
  const out: T[][] = [];
  for (const r of runs) {
    const last = out.at(-1);
    if (last && (!r.apart || last[0]?.look === r.look)) last.push(r);
    else out.push([r]);
  }
  return out;
}

/** What runs say together, with a space only where a word starts. */
export const saying = (runs: { text: string; apart: boolean }[]): string =>
  runs.map((r, i) => (i > 0 && r.apart ? " " : "") + r.text).join("");

/** The size of what takes up this room turned; null near 45 degrees, where many would. */
export function straight({ w, h }: { w: number; h: number }, turn: number) {
  const c = Math.abs(Math.cos((turn * Math.PI) / 180));
  const s = Math.abs(Math.sin((turn * Math.PI) / 180));
  const by = c * c - s * s;
  return Math.abs(by) < 0.2 ? null : { w: (w * c - h * s) / by, h: (h * c - w * s) / by };
}

/** How far a thing is turned by itself and what it is in, and its size as if it weren't. */
function tiltOf(el: Element, root: Element, box: Box, words: boolean): Pick<Part, "turn" | "size"> {
  const { turn, scale } = turnOf(el, root);
  if (Math.abs(turn) < 0.5) return {};
  const own = el instanceof HTMLElement && !words;
  const size = own
    ? { w: el.offsetWidth * scale, h: el.offsetHeight * scale }
    : straight(box, turn);
  if (!size) return { turn };
  // Cut by what it is in, what is seen isn't a turned box: it is taken as it shows.
  const room = takes(size, turn);
  if (size.w < 1 || size.h < 1 || Math.abs(room.w - box.w) > 4 || Math.abs(room.h - box.h) > 4)
    return {};
  return { turn, size: { w: Math.round(size.w), h: Math.round(size.h) } };
}

/** A thing on the frame, and the elements that draw it. */
export type Piece = Part & { els: Element[] };

/** Everything on the frame a person could pick, bottom to top. */
export const layersOf = (root: HTMLElement, base: string): Part[] =>
  piecesOf(root, base).map((p) => {
    const part: Part & { els?: Element[] } = { ...p };
    delete part.els;
    return part;
  });

export function piecesOf(root: HTMLElement, base: string): Piece[] {
  const frame = boxOf(root.getBoundingClientRect());
  const hits = document.createElement("style");
  hits.textContent = "* { pointer-events: auto !important; }";
  document.head.append(hits);
  try {
    const found: Piece[] = [];
    const at = new Map<Element, number[]>();
    const looks: { x: number; y: number }[] = [];
    const put = (
      kind: Part["kind"],
      name: string,
      box: Box,
      els: Element[],
      radius = 0,
      drawn = els,
    ) => {
      if (area(box) < 1 || found.length >= MOST) return;
      for (const e of els) at.set(e, [found.length, ...(at.get(e) ?? [])]);
      const [el] = els;
      const tilt = el ? tiltOf(el, root, box, kind === "words") : {};
      found.push({ kind, name, box, els: drawn, ...(radius ? { radius } : {}), ...tilt });
    };
    const fileOf = (url: string) => {
      const path = sourceOf(url);
      const i = path.indexOf(base);
      return i >= 0 ? decodeURIComponent(path.slice(i + base.length)) : path;
    };
    const cutouts = new Map(cutoutsOf(root, true).map((c) => [c.el, c]));
    /** Whether any of a few places of it is what a viewer sees. */
    const seen = (el: Element, b: Box) =>
      [0.5, 0.15, 0.85].some((k) =>
        [0.5, 0.2, 0.8].some((j) => {
          const p = { x: b.x + b.w * k, y: b.y + b.h * j };
          if (!lookAt(p, el, root).seen) return false;
          looks.push(p);
          return true;
        }),
      );

    // Words split into spans to move them one by one are the line they make.
    const lines = new Map<Element, Run[]>();
    const range = document.createRange();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim();
      const el = node.parentElement;
      if (!el || !text || shown(el, root) < DIM) continue;
      range.selectNodeContents(node);
      const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
      if (rects.length === 0) continue;
      const whole = rects.map(boxOf).reduce(union);
      const box = intersect(intersect(whole, clipOf(el, root)), frame);
      if (area(box) < area(whole) * 0.25 || !seen(el, box)) continue;
      const block = blockOf(el, root);
      const s = getComputedStyle(el);
      const look = [s.fontFamily, s.fontSize, s.fontWeight, s.color].join();
      const before = lines.get(block) ?? [];
      const last = before.at(-1);
      const raw = node.textContent ?? "";
      const apart = !last || last.ends || /^\s/.test(raw) || gapped(last.box, box);
      lines.set(block, [...before, { text, box, el, look, apart, ends: /\s$/.test(raw) }]);
    }
    const putWords = (runs: Run[]) => {
      // The line, and over it each stretch set its own way: a name, and the dates next to it.
      const parts = stretches(runs);
      for (const r of parts.length > 1 ? [runs, ...parts] : [runs])
        put(
          "words",
          short(saying(r)),
          r.map((x) => x.box).reduce(union),
          r.map((x) => x.el),
        );
    };

    // In the document's order: a component before what is in it, a card before its words.
    const said = new Set<Element>();
    const boxed = (el: Element) =>
      intersect(intersect(boxOf(el.getBoundingClientRect()), clipOf(el, root)), frame);
    for (const el of root.querySelectorAll("*")) {
      const line = lines.get(el);
      const mark = el.getAttribute("data-gtv-component");
      const cutout = cutouts.get(el);
      if (cutout) {
        // Its layer fills the frame, and it is only where its body is.
        const { part, src } = cutout;
        const places = part?.places.filter((p) => lookAt(p, el, root).seen) ?? [];
        if (part && places.length && found.length < MOST) {
          looks.push(...places);
          at.set(el, [found.length]);
          const { box, turn, size, outline } = part;
          found.push({
            kind: "cutout",
            name: fileOf(src),
            box,
            outline,
            els: [el],
            ...(turn && size ? { turn, size } : {}),
          });
        }
      } else if (el.parentElement?.hasAttribute("data-gtv-cutout")) {
        // Not loaded, or fading: its layer is still not something to pick.
      } else if (mark !== null) {
        const boxes = [...el.querySelectorAll("*")]
          .filter((e) => shown(e, root) >= DIM)
          .map(boxed)
          .filter((b) => area(b) > 64);
        if (boxes.length) put("component", mark, boxes.reduce(union), [], 0, [el]);
      } else if (!el.parentElement?.closest("svg") && shown(el, root) >= DIM) {
        const s = getComputedStyle(el);
        const tag = el.tagName.toLowerCase();
        const from =
          el.closest("[data-gtv-src]")?.getAttribute("data-gtv-src") ??
          (tag === "img" || tag === "video"
            ? (el as HTMLImageElement).currentSrc || (el as HTMLImageElement).src
            : /url\(["']?([^"')]+)["']?\)/.exec(s.backgroundImage)?.[1]);
        const art = tag === "svg" || tag === "canvas";
        const solid = (rgba(s.backgroundColor)?.[3] ?? 0) > 0.05;
        const filled = solid || s.backgroundImage !== "none";
        const lined = parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== "none";
        const picture = from && !from.startsWith("data:") && s.display !== "contents";
        if (picture || art || filled || lined) {
          const box = boxed(el);
          // The frame's own ground is behind everything: it is what no one points at.
          if (area(box) >= 1 && area(box) <= area(frame) * 0.9 && seen(el, box)) {
            const corner = parseFloat(s.borderTopLeftRadius);
            const least = Math.min(box.w, box.h);
            const radius = Math.round(
              Math.min(
                least / 2,
                s.borderTopLeftRadius.includes("%") ? (least * corner) / 100 : corner,
              ),
            );
            if (picture) {
              put("media", fileOf(from), box, [el], radius);
            } else {
              const text = art ? "" : el.textContent.trim();
              put(
                "drawing",
                text
                  ? `with ${short(text)}`
                  : art
                    ? tag
                    : solid
                      ? `a shape in ${s.backgroundColor}`
                      : filled
                        ? "a shape with a gradient"
                        : `an outline in ${s.borderTopColor}`,
                box,
                [el],
                radius,
              );
            }
          }
        }
      }
      if (line && !said.has(el)) {
        said.add(el);
        putWords(line);
      }
    }
    const loose = lines.get(root);
    if (loose) putWords(loose);

    const stacks = looks.map((p) => [
      ...new Set(document.elementsFromPoint(p.x, p.y).flatMap((e) => at.get(e) ?? [])),
    ]);
    return apart(
      inPaintOrder(found.length, stacks).flatMap((i) => {
        const f = found[i];
        return f ? [{ ...f, box: rounded(f.box) }] : [];
      }),
    );
  } finally {
    hits.remove();
  }
}
