// One frame of a film with something taken off it: a thing alone, the frame without it, and what
// passes in front of it. The Look page moves these, so what follows the pointer is the thing
// itself and not a piece of the picture.
import type { Part } from "./code-inspect.js";
import { piecesOf, type Piece } from "./code-layers.js";

export const PART_LOG = "__part__";

/** Things are named by their place in the frame, bottom to top, as layersOf gives them. */
export type PartAsked = {
  show: "alone" | "without" | "over";
  /** Everything the person has picked or changed on the frame. */
  taken: number[];
  /** Which of them is drawn alone, or what is over it is. */
  of?: number;
};

/** What was asked for, as this frame has it: for whoever asked to check it is the same thing. */
export type PartFound = { things: (Pick<Part, "kind" | "name" | "box"> | null)[] };

const holds = (a: Element[], b: Element[]) => a.some((x) => b.some((y) => x.contains(y)));

/** What is painted over a thing, and is neither in it, nor around it, nor taken as well. */
export function overIt(pieces: Piece[], of: number, taken: number[]): Piece[] {
  const it = pieces[of];
  if (!it) return [];
  return pieces.filter(
    (p, i) => i > of && !taken.includes(i) && !holds(p.els, it.els) && !holds(it.els, p.els),
  );
}

const CSS = `
  [data-gtv-only] *, [data-gtv-only] { visibility: hidden !important; }
  [data-gtv-only] [data-gtv-on] { visibility: visible !important; }
  [data-gtv-off] { visibility: hidden !important; }
  [data-gtv-bare] { background-color: transparent !important; border-color: transparent !important; box-shadow: none !important; outline: none !important; }
  [data-gtv-bare]:not([data-gtv-inked]) { background-image: none !important; }
  [data-gtv-mute] { color: transparent !important; fill: transparent !important; stroke: transparent !important; -webkit-text-fill-color: transparent !important; -webkit-text-stroke-color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; }
  [data-gtv-mute][data-gtv-inked] { background-image: none !important; }`;

/** Leaves on the frame only what was asked for. */
export function showPart(root: HTMLElement, base: string, asked: PartAsked): PartFound {
  const pieces = piecesOf(root, base);
  const { show, taken, of = -1 } = asked;
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.append(style);
  const within = (p: Piece) =>
    p.kind === "words" ? p.els : p.els.flatMap((e) => [e, ...e.querySelectorAll("*")]);
  const hidden = (e: Element) => getComputedStyle(e).visibility === "hidden";
  const inked = (e: Element) => {
    // Letters filled with a gradient: their ground is their ink.
    if (getComputedStyle(e).backgroundClip.includes("text")) e.setAttribute("data-gtv-inked", "");
  };
  const mute = (p: Piece) => {
    for (const e of within(p)) {
      if (p.kind === "words") inked(e);
      e.setAttribute(p.kind === "words" ? "data-gtv-mute" : "data-gtv-off", "");
    }
  };
  if (show === "without") taken.flatMap((i) => pieces[i] ?? []).forEach(mute);
  else {
    const it = pieces[of];
    const on = show === "over" ? overIt(pieces, of, taken) : it ? [it] : [];
    // What a card holds goes with it, unless that was picked by itself.
    if (it && show === "alone")
      for (const i of taken) {
        const p = pieces[i];
        if (p && i !== of && holds(it.els, p.els) && !holds(p.els, it.els)) mute(p);
      }
    const all = on.map((p) => ({ p, els: within(p).filter((e) => !hidden(e)) }));
    const whole = new Set(all.flatMap(({ p, els }) => (p.kind === "words" ? [] : els)));
    for (const { p, els } of all)
      for (const e of els) {
        e.setAttribute("data-gtv-on", "");
        // Words are their letters: the box they may be set in is another thing.
        if (p.kind === "words" && !whole.has(e)) {
          inked(e);
          e.setAttribute("data-gtv-bare", "");
        }
      }
    root.setAttribute("data-gtv-only", "");
  }
  return {
    things: taken.map((i) => {
      const p = pieces[i];
      return p ? { kind: p.kind, name: p.name, box: p.box } : null;
    }),
  };
}
