// What a film written as code does wrong, measured on its rendered frame without knowing how it
// was written: words cut by the frame or by their own box, ink a viewer can't read on its ground,
// a button a video can't be clicked through, a picture or a face that isn't the page's.

import { outlineOf } from "./outline.js";
import { drawnUnder, safeMessage, wordsUnder } from "./safe-inspect.js";

export type CodeRule =
  "cut" | "ink" | "overlap" | "behind" | "safe" | "button" | "material" | "font";

export type CodeFinding = {
  rule: CodeRule;
  /** The words or the element the finding is about, as the agent will recognize it. */
  item: string;
  message: string;
  /** Box to outline on the still, in frame pixels. */
  box: { x: number; y: number; w: number; h: number };
};

/** What a frame shows: the words on it, and the files its pictures and videos come from. */
export type Seen = {
  words: string;
  media: string[];
  /** The words by the line they are set in. */
  lines?: string[];
};

/** A place a person pointed at, as parts of the frame's width and height from its top left. */
export type Mark = {
  /** The things they picked, and how they left them. Boxes are straight: `turn` turns them. */
  things?: { box: Box; turn?: number; to?: { box: Box; turn?: number } }[];
  frame: number;
  x: number;
  y: number;
  label: string;
};

/** Something on the frame a person could be pointing at. */
export type Part = {
  /** A cutout is a person or a thing told apart in a video. */
  kind: "words" | "media" | "component" | "drawing" | "cutout";
  /** The words, the file in the extraction, the component, or what a drawing says or is. */
  name: string;
  /** In frame pixels. */
  box: { x: number; y: number; w: number; h: number };
  /** How round its corners are, in frame pixels, when they are. */
  radius?: number;
  /** How far it is turned, in degrees to the right, when it is; `box` is then what it takes up. */
  turn?: number;
  /** Its own size when it is turned, as it would be straight. */
  size?: { w: number; h: number };
  /**
   * Its shape when it isn't its box: lines [x, y, x, y…] from 0 to 1000 across its own width and
   * height, filled together with the even-odd rule.
   */
  outline?: number[][];
};

export type CodeReport = {
  frame: number;
  findings: CodeFinding[];
  underCamera: string[];
  seen: Seen;
  /** For each mark on this frame, what is there, the most specific first. */
  pointed?: { label: string; parts: Part[] }[];
};

/** The nearest block that holds `el`: the line or paragraph a run of words belongs to. */
export function blockOf(el: Element, root: Element): Element {
  for (let n: Element | null = el; n && n !== root; n = n.parentElement) {
    const d = getComputedStyle(n).display;
    if (d !== "inline" && d !== "inline-block" && d !== "contents") return n;
  }
  return root;
}

/** What a film's frames may show: the page's own material, faces and buttons to keep out. */
export type Allowed = {
  /** Where the reference is served: every picture and video comes from under it. */
  base: string;
  /** The page's font families. */
  fonts: string[];
  /** The words of the page's buttons: a film shows none of them as a button. */
  buttons: string[];
};

export type Box = CodeFinding["box"];

/** Pixels a box may stray past an edge before it counts. */
const TOLERANCE = 2;
/** Below this opacity a thing is passing, not shown. */
const SEEN = 0.9;

export const intersect = (a: Box, b: Box): Box => {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    x,
    y,
    w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x),
    h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y),
  };
};
export const area = (b: Box) => b.w * b.h;
export const boxOf = (r: DOMRect): Box => ({ x: r.left, y: r.top, w: r.width, h: r.height });
export const short = (text: string) => {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > 48 ? `"${t.slice(0, 45)}…"` : `"${t}"`;
};
const norm = (family: string) => family.toLowerCase().replace(/["'\s_-]/g, "");

/** Product of opacities from `el` up to `root`, or 0 when hidden. */
export function shown(el: Element, root: Element): number {
  let o = 1;
  for (let n: Element | null = el; n && n !== root.parentElement; n = n.parentElement) {
    const s = getComputedStyle(n);
    if (s.display === "none" || s.visibility === "hidden") return 0;
    o *= Number(s.opacity);
  }
  return o;
}

/** What an inset() clip-path leaves of `b`. Other shapes are left to hit testing. */
export function insetOf(path: string, b: Box): Box {
  const m = /^inset\(([^)]*?)(?:\s+round\b.*)?\)/.exec(path);
  if (!m?.[1]) return b;
  const v = m[1].trim().split(/\s+/);
  const t = v[0] ?? "0";
  const r = v[1] ?? t;
  const px = (x: string, side: number) =>
    x.endsWith("%") ? (parseFloat(x) / 100) * side : parseFloat(x) || 0;
  const top = px(t, b.h);
  const right = px(r, b.w);
  const bottom = px(v[2] ?? t, b.h);
  const left = px(v[3] ?? r, b.w);
  return {
    x: b.x + left,
    y: b.y + top,
    w: Math.max(0, b.w - left - right),
    h: Math.max(0, b.h - top - bottom),
  };
}

/** Where `el` can be seen: what its ancestors clip (overflow, inset clip-paths), intersected. */
export function clipOf(el: Element, root: Element): Box {
  let box: Box = { x: -1e6, y: -1e6, w: 2e6, h: 2e6 };
  for (let n: Element | null = el; n && n !== root; n = n.parentElement) {
    const s = getComputedStyle(n);
    const own = boxOf(n.getBoundingClientRect());
    // Its own box clips it too, unless it is inline, where overflow does nothing.
    if (s.display !== "inline" && (s.overflowX !== "visible" || s.overflowY !== "visible"))
      box = intersect(box, own);
    if (s.clipPath.startsWith("inset(")) box = intersect(box, insetOf(s.clipPath, own));
  }
  return box;
}

type RGBA = [number, number, number, number];
export function rgba(css: string): RGBA | null {
  const m = /rgba?\(([^)]+)\)/.exec(css);
  if (!m?.[1]) return null;
  const p = m[1]
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map(Number);
  return [p[0] ?? 0, p[1] ?? 0, p[2] ?? 0, p[3] ?? 1];
}
const lum = ([r, g, b]: RGBA) => {
  const c = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
};
const contrast = (a: RGBA, b: RGBA) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
};

type Point = { x: number; y: number };

/**
 * Whether `text` is what a viewer sees at a point, and the flat color behind it there. Not seen
 * when a clip leaves it out (it isn't hit) or something opaque is drawn over it. The ground is
 * null when a picture, a gradient or something half transparent is behind.
 */
export function lookAt(
  p: Point,
  text: Element,
  root: Element,
): { seen: boolean; ground: RGBA | null } {
  const stack = document.elementsFromPoint(p.x, p.y);
  const at = stack.indexOf(text);
  if (at < 0) return { seen: false, ground: null };
  const opaque = (e: Element) => {
    const c = rgba(getComputedStyle(e).backgroundColor);
    return c !== null && c[3] >= 0.95 && shown(e, root) >= SEEN ? c : null;
  };
  if (stack.slice(0, at).some((e) => root.contains(e) && !text.contains(e) && opaque(e)))
    return { seen: false, ground: null };
  for (const e of stack.slice(at)) {
    const tag = e.tagName.toLowerCase();
    if (tag === "img" || tag === "video" || tag === "canvas" || tag === "svg")
      return { seen: true, ground: null };
    const s = getComputedStyle(e);
    if (s.backgroundImage !== "none") return { seen: true, ground: null };
    const solid = opaque(e);
    if (solid) return { seen: true, ground: solid };
    const c = rgba(s.backgroundColor);
    if (c && c[3] > 0.05 && shown(e, root) > 0.05) return { seen: true, ground: null };
  }
  return { seen: true, ground: null };
}

/** Where a point of a box falls on a picture that covers it, as parts of the picture. */
export function onCover(p: Point, box: Box, natural: { w: number; h: number }): Point {
  const k = Math.max(box.w / natural.w, box.h / natural.h);
  return {
    x: 0.5 + (p.x - box.x - box.w / 2) / (natural.w * k),
    y: 0.5 + (p.y - box.y - box.h / 2) / (natural.h * k),
  };
}

/** The room a thing of this size takes up once it is turned. */
export function takes({ w, h }: { w: number; h: number }, turn: number) {
  const c = Math.abs(Math.cos((turn * Math.PI) / 180));
  const s = Math.abs(Math.sin((turn * Math.PI) / 180));
  return { w: w * c + h * s, h: w * s + h * c };
}

/** How far a thing is turned, in degrees to the right, and scaled, by itself and what it is in. */
export function turnOf(el: Element, root: Element): { turn: number; scale: number } {
  let turn = 0;
  let scale = 1;
  for (let e: Element | null = el; e && e !== root; e = e.parentElement) {
    const s = getComputedStyle(e);
    if (s.transform !== "none") {
      const m = new DOMMatrix(s.transform);
      turn += (Math.atan2(m.b, m.a) * 180) / Math.PI;
      scale *= Math.hypot(m.a, m.b);
    }
    if (s.rotate !== "none") turn += parseFloat(s.rotate) || 0;
    if (s.scale !== "none") scale *= parseFloat(s.scale) || 1;
  }
  return { turn: Math.round((turn - 360 * Math.round(turn / 360)) * 10) / 10, scale };
}

/** Someone or something cut out of a video, where it is on the frame. */
export type Cutout = {
  el: Element;
  /** The address of its layer. */
  src: string;
  /** Whether it is at a point, its own shape and not its box. */
  at: (p: Point) => boolean;
  /** Its shape and the room it takes; null when none of it is on the frame. */
  part: (Pick<Part, "box" | "turn" | "size"> & { outline: number[][]; places: Point[] }) | null;
};

/**
 * The people and things cut out of a video on this frame. Read for the person to pick from, those
 * in a video that plays whole too, and those not all there yet.
 */
export function cutoutsOf(root: Element, reading = false): Cutout[] {
  const least = reading ? 0.3 : SEEN;
  const frame = boxOf(root.getBoundingClientRect());
  return [...root.querySelectorAll("[data-gtv-cutout] > *")].flatMap((el): Cutout[] => {
    const picture = el as HTMLImageElement & HTMLCanvasElement;
    const natural = {
      w: picture.naturalWidth || picture.width,
      h: picture.naturalHeight || picture.height,
    };
    // In a video that plays whole its layer is there to be read, not seen: what shows is the video.
    const showing = el.closest("[data-gtv-unseen]")?.parentElement ?? el;
    if (showing !== el && !reading) return [];
    if (!natural.w || !natural.h || !picture.offsetWidth || shown(showing, root) < least) return [];
    const canvas = document.createElement("canvas");
    // Small: where a body is, not the shape of its hair.
    const k = Math.min(1, 360 / Math.max(natural.w, natural.h));
    const w = (canvas.width = Math.max(1, Math.round(natural.w * k)));
    const h = (canvas.height = Math.max(1, Math.round(natural.h * k)));
    const draw = canvas.getContext("2d", { willReadFrequently: true });
    if (!draw) return [];
    draw.drawImage(picture, 0, 0, w, h);
    const { data } = draw.getImageData(0, 0, w, h);

    const { turn, scale } = turnOf(el, root);
    const own = { x: 0, y: 0, w: picture.offsetWidth, h: picture.offsetHeight };
    const around = boxOf(el.getBoundingClientRect());
    const middle = { x: around.x + around.w / 2, y: around.y + around.h / 2 };
    const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
    const cover = Math.max(own.w / natural.w, own.h / natural.h);
    /** A place of the picture, in cells, on the frame. */
    const onFrame = (x: number, y: number): Point => {
      const dx = (x / w - 0.5) * natural.w * cover * scale;
      const dy = (y / h - 0.5) * natural.h * cover * scale;
      return { x: middle.x + dx * c - dy * s, y: middle.y + dx * s + dy * c };
    };
    const at = (p: Point) => {
      const [dx, dy] = [(p.x - middle.x) / scale, (p.y - middle.y) / scale];
      const inside = { x: own.w / 2 + dx * c + dy * s, y: own.h / 2 - dx * s + dy * c };
      const on = onCover(inside, own, natural);
      if (on.x < 0 || on.x >= 1 || on.y < 0 || on.y >= 1) return false;
      return (data[(Math.floor(on.y * h) * w + Math.floor(on.x * w)) * 4 + 3] ?? 0) > 127;
    };

    // What of it is on the frame: its box and its shape are of that.
    const limit = intersect(clipOf(el, root), frame);
    const on = new Uint8Array(w * h);
    let [x0, y0, x1, y1] = [w, h, -1, -1];
    const cells: number[] = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if ((data[(y * w + x) * 4 + 3] ?? 0) <= 127) continue;
        const p = onFrame(x + 0.5, y + 0.5);
        if (p.x < limit.x || p.y < limit.y || p.x > limit.x + limit.w || p.y > limit.y + limit.h)
          continue;
        on[y * w + x] = 1;
        cells.push(y * w + x);
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x + 1);
        y1 = Math.max(y1, y + 1);
      }
    const src = el.closest("[data-gtv-src]")?.getAttribute("data-gtv-src") ?? "";
    // A few cells are an edge that hasn't left yet, not someone.
    if (cells.length < w * h * 0.0005) return [{ el, src, at, part: null }];
    const size = {
      w: ((x1 - x0) / w) * natural.w * cover * scale,
      h: ((y1 - y0) / h) * natural.h * cover * scale,
    };
    const turned = Math.abs(turn) >= 0.5;
    const room = turned ? takes(size, turn) : size;
    const mid = onFrame((x0 + x1) / 2, (y0 + y1) / 2);
    return [
      {
        el,
        src,
        at,
        part: {
          box: { x: mid.x - room.w / 2, y: mid.y - room.h / 2, ...room },
          ...(turned ? { turn, size: { w: Math.round(size.w), h: Math.round(size.h) } } : {}),
          outline: outlineOf(on, w, h).map((line) =>
            line.map((v, i) =>
              Math.round(i % 2 ? ((v - y0) / (y1 - y0)) * 1000 : ((v - x0) / (x1 - x0)) * 1000),
            ),
          ),
          places: Array.from({ length: 12 }, (_, i) => {
            const cell = cells[Math.floor(((i + 0.5) / 12) * cells.length)] ?? 0;
            return onFrame((cell % w) + 0.5, Math.floor(cell / w) + 0.5);
          }),
        },
      },
    ];
  });
}

/** The address a picture really comes from: a video frame is served through the renderer's proxy. */
export function sourceOf(url: string): string {
  try {
    const u = new URL(url, window.location.href);
    const proxied = u.searchParams.get("src");
    return proxied && u.pathname.includes("proxy") ? sourceOf(proxied) : u.pathname;
  } catch {
    return url;
  }
}

/** How near something a point has to be to be about it, as a part of the frame's width. */
const NEAR = 0.012;

/**
 * What a point is on, from the top down: a word, its card, the picture behind. With nothing
 * under it, what is near enough that a hand could have meant it, the smallest first.
 */
export function partsAt(parts: (Part & { depth: number })[], p: Point, frameWidth: number): Part[] {
  const within = (room: number) =>
    parts.filter(
      ({ box: b }) =>
        p.x >= b.x - room &&
        p.x <= b.x + b.w + room &&
        p.y >= b.y - room &&
        p.y <= b.y + b.h + room,
    );
  const on = within(0);
  return (on.length ? on : within(frameWidth * NEAR))
    .sort((a, b) => (on.length ? a.depth - b.depth : 0) || area(a.box) - area(b.box))
    .slice(0, 3)
    .map(({ kind, name, box }) => ({ kind, name, box }));
}

/** The place in a box nearest to a point, a little inside its edges: a click beside a thin line is about the line. */
export function nearestIn(b: Box, p: Point): Point {
  const room = Math.min(8, b.w / 2, b.h / 2);
  return {
    x: Math.min(Math.max(p.x, b.x + room), b.x + b.w - room),
    y: Math.min(Math.max(p.y, b.y + room), b.y + b.h - room),
  };
}

export const union = (a: Box, b: Box): Box => {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    w: Math.max(a.x + a.w, b.x + b.w) - x,
    h: Math.max(a.y + a.h, b.y + b.h) - y,
  };
};
export const rounded = (b: Box): Box => ({
  x: Math.round(b.x),
  y: Math.round(b.y),
  w: Math.round(b.w),
  h: Math.round(b.h),
});

/** Whether a shape of a drawing has any ink: one that is still to be drawn isn't there. */
function drawnIn(el: Element): boolean {
  const s = getComputedStyle(el);
  const tag = el.tagName.toLowerCase();
  if (tag === "image" || tag === "use") return true;
  return (
    (s.fill !== "none" && (rgba(s.fill)?.[3] ?? 1) > 0.05) ||
    (s.stroke !== "none" && (rgba(s.stroke)?.[3] ?? 1) > 0.05 && parseFloat(s.strokeWidth) > 0)
  );
}

export function measureCodeFrame(
  root: HTMLElement,
  allowed: Allowed,
  frame: number,
  marks: Mark[] = [],
  /** Where it will be published: what they cover is judged only then. */
  apps: readonly string[] = [],
): CodeReport {
  const findings: CodeFinding[] = [];
  const frameBox = boxOf(root.getBoundingClientRect());
  const fonts = new Set(allowed.fonts.map(norm));
  const buttons = new Set(allowed.buttons.map((b) => b.toLowerCase().trim()).filter(Boolean));
  const seen = new Set<string>();
  const add = (f: CodeFinding) => {
    const key = `${f.rule}:${f.item}`;
    if (seen.has(key)) return;
    seen.add(key);
    findings.push(f);
  };
  // Words split into spans to move one by one are one line to the agent: a finding on several
  // of them is said once, for the line they're in.
  const lines = new Map<string, { finding: CodeFinding; words: string[] }>();
  const addWords = (el: Element, words: string, f: Omit<CodeFinding, "item">) => {
    const key = `${f.rule}:${f.message}`;
    const block = blockOf(el, root);
    const id = `${key}@${String(blocks.indexOf(block) < 0 ? blocks.push(block) - 1 : blocks.indexOf(block))}`;
    const at = lines.get(id);
    if (at) {
      at.words.push(words);
      const b = at.finding.box;
      const x = Math.min(b.x, f.box.x);
      const y = Math.min(b.y, f.box.y);
      at.finding.box = {
        x,
        y,
        w: Math.max(b.x + b.w, f.box.x + f.box.w) - x,
        h: Math.max(b.y + b.h, f.box.y + f.box.h) - y,
      };
      return;
    }
    const finding = { ...f, item: "" };
    lines.set(id, { finding, words: [words] });
    findings.push(finding);
  };
  const blocks: Element[] = [];

  // Hit testing is how a covered or clipped word is told from a seen one: everything takes hits
  // while the frame is measured.
  const hits = document.createElement("style");
  hits.textContent = "* { pointer-events: auto !important; }";
  document.head.append(hits);

  const cutouts = cutoutsOf(root);
  const said: string[] = [];
  const runs: { text: string; el: Element; box: Box }[] = [];
  const media = new Set<string>();
  // Judged whole at the end: a line's letters may move one by one, and only some be behind someone.
  const safe = new Map<Element, { words: string[]; rows: Box[]; behind: boolean; size: number }>();
  const local = (b: Box): Box => ({ ...b, x: b.x - frameBox.x, y: b.y - frameBox.y });
  // A component that fills the frame is what the film happens on, words and all.
  // So is what the person wants there all the same.
  const grounds = apps.length
    ? [
        ...root.querySelectorAll("[data-gtv-covered]"),
        ...[...root.querySelectorAll("[data-gtv-component]")].filter((mark) => {
          const boxes = [...mark.querySelectorAll("*")]
            .filter((el) => shown(el, root) >= 0.3)
            .map((el) =>
              intersect(intersect(boxOf(el.getBoundingClientRect()), clipOf(el, root)), frameBox),
            )
            .filter((b) => area(b) > 64);
          return boxes.length > 0 && area(boxes.reduce(union)) > area(frameBox) * 0.5;
        }),
      ]
    : [];

  // Words: each run of text where it actually landed.
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? "";
    const el = node.parentElement;
    if (!el || !text.trim()) continue;
    // Dimmed on purpose, words are still seen; only words shown in full are judged.
    const opacity = shown(el, root);
    if (opacity < 0.3) continue;
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    if (rects.length === 0) continue;
    const box = rects.map(boxOf).reduce((a, b) => {
      const x = Math.min(a.x, b.x);
      const y = Math.min(a.y, b.y);
      return {
        x,
        y,
        w: Math.max(a.x + a.w, b.x + b.w) - x,
        h: Math.max(a.y + a.h, b.y + b.h) - y,
      };
    });
    const clip = clipOf(el, root);
    const inBox = intersect(box, clip);
    // Hidden by its own box, as a word waiting to rise: not shown, nothing to judge.
    if (area(inBox) < area(box) * 0.25) continue;
    const onFrame = intersect(inBox, frameBox);
    if (area(onFrame) <= 0) continue;
    // Each line of the run, looked at in five places: covered or clipped away, it isn't seen.
    const looks = rects.flatMap((r) => {
      const line = intersect(intersect(boxOf(r), clip), frameBox);
      if (area(line) <= 0) return [];
      return [0.1, 0.3, 0.5, 0.7, 0.9].map((k) =>
        lookAt({ x: line.x + line.w * k, y: line.y + line.h / 2 }, el, root),
      );
    });
    const visible = looks.filter((l) => l.seen);
    if (visible.length < looks.length * 0.25) continue;
    said.push(text.trim());
    if (opacity >= 0.5 && visible.length >= looks.length * 0.6)
      runs.push({ text: text.trim(), el, box: onFrame });
    if (opacity < SEEN) continue;
    const words = short(text);
    const style = getComputedStyle(el);

    // Behind a person is where some words go; lost behind them, they say nothing. Looked at
    // finely: a head between two words hides neither.
    if (cutouts.length) {
      const places = rects.flatMap((r) => {
        const row = intersect(intersect(boxOf(r), clip), frameBox);
        if (area(row) <= 0) return [];
        return [0.35, 0.5, 0.65].flatMap((v) =>
          Array.from({ length: 16 }, (_, i) => ({
            x: row.x + (row.w * (i + 0.5)) / 16,
            y: row.y + row.h * v,
          })),
        );
      });
      const lost = places.filter((p) => {
        const stack = document.elementsFromPoint(p.x, p.y);
        const me = stack.indexOf(el);
        return cutouts.some((c) => {
          const over = stack.indexOf(c.el);
          return over >= 0 && (me < 0 || over < me) && c.at(p);
        });
      });
      if (lost.length > places.length * 0.4)
        addWords(el, text, {
          rule: "behind",
          message:
            "is mostly hidden behind the person or thing in front of it: move it to where they aren't (their reach says where they are), or make it larger than they are.",
          box: onFrame,
        });
    }

    if (apps.length && !grounds.some((g) => g.contains(el))) {
      const block = blockOf(el, root);
      const line = safe.get(block) ?? { words: [], rows: [], behind: false, size: 0 };
      const before = line.rows.at(-1);
      const at = local(onFrame);
      // A word with its first letter in another color is still one word.
      const joined =
        before !== undefined &&
        !/^\s/.test(text) &&
        !/\s$/.test(line.words.at(-1) ?? "") &&
        at.x >= before.x &&
        at.x - before.x - before.w < Math.min(at.h, before.h) * 0.12 &&
        Math.abs(at.y + at.h / 2 - before.y - before.h / 2) < before.h * 0.5;
      line.words.push(joined ? `${line.words.pop() ?? ""}${text}` : text);
      line.rows.push(
        ...rects
          .map((r) => intersect(intersect(boxOf(r), clip), frameBox))
          .filter((r) => area(r) > 0)
          .map(local),
      );
      line.behind ||= rects.some((r) =>
        cutouts.some((c) => {
          // Where the two meet, and it is the person who is in front: that is why they are there.
          const both = c.part ? intersect(boxOf(r), intersect(c.part.box, frameBox)) : null;
          if (!both || area(both) <= 0) return false;
          const stack = document.elementsFromPoint(both.x + both.w / 2, both.y + both.h / 2);
          const over = stack.indexOf(c.el);
          const me = stack.indexOf(el);
          return over >= 0 && (me < 0 || over < me);
        }),
      );
      line.size = Math.max(line.size, Math.max(...rects.map((r) => r.height)) / 1.15);
      safe.set(block, line);
    }

    // A run's box is its font's whole height, above the caps and below the descenders: a sliver
    // past the top or bottom is room, not words. Its sides are tight: a tenth of its height lost
    // there is a letter or its full stop.
    const line = Math.min(...rects.map((r) => r.height));
    const cut = (a: Box, b: Box, share: number) => {
      const kept = intersect(a, b);
      return a.w - kept.w > Math.max(TOLERANCE, line * 0.1) || a.h - kept.h > a.h * share;
    };
    // Words on their way in or out are cut too: whoever reads the reports keeps only what holds.
    // The box is the part that is seen: a wipe opening over still words moves it.
    if (cut(inBox, frameBox, 0.04))
      addWords(el, text, {
        rule: "cut",
        message: "is cut by the frame's edge: bring it whole into the frame, or smaller.",
        box: onFrame,
      });
    else if (cut(box, clip, 0.18))
      addWords(el, text, {
        rule: "cut",
        message:
          "is cut by the box it sits in (an ancestor that clips, with overflow or clip-path): make the box fit its words.",
        box: onFrame,
      });

    const family = (style.fontFamily.split(",")[0] ?? "").trim();
    if (fonts.size > 0 && !fonts.has(norm(family)))
      addWords(el, text, {
        rule: "font",
        message: `is set in ${family}, which the page doesn't use: set it in ${allowed.fonts.join(" or ")}.`,
        box,
      });

    const ink = rgba(style.color);
    if (ink && ink[3] >= SEEN) {
      const size = parseFloat(style.fontSize);
      const need = size >= 24 ? 3 : 4.5;
      const ratios = visible.flatMap((l) => (l.ground ? [contrast(ink, l.ground)] : []));
      const weak = ratios.filter((r) => r < need);
      // Most of what is seen of it: a highlight crossing under a word isn't its ground yet.
      if (weak.length > 0 && weak.length >= visible.length / 2)
        addWords(el, text, {
          rule: "ink",
          message: `reads at ${Math.min(...weak).toFixed(1)}:1 on its ground (needs ${String(need)}:1): use the ink the page sets on this ground.`,
          box,
        });
    }

    if (buttons.has(text.toLowerCase().trim()))
      add({
        rule: "button",
        item: words,
        message:
          "is a button's label on the page, and a video can't be clicked: say it as words, or leave it out.",
        box,
      });
  }

  for (const { finding, words } of lines.values()) finding.item = short(words.join(" "));

  // Under what an app the person chose puts over the film.
  if (apps.length) {
    const size = { w: frameBox.w, h: frameBox.h };
    const put = (item: string, box: Box, under: ReturnType<typeof wordsUnder>) => {
      if (under.length)
        add({
          rule: "safe",
          item,
          message: safeMessage(under, apps, size),
          box: { ...box, x: box.x + frameBox.x, y: box.y + frameBox.y },
        });
    };
    for (const { words, ...line } of safe.values())
      if (line.rows.length)
        put(
          short(words.join(" ").replace(/\s+/g, " ")),
          line.rows.reduce(union),
          wordsUnder(line, apps, size),
        );
    // What a viewer sees of it, with its line's width: a straight stroke has no box of its own.
    const boxed = (el: Element, stroke = 0) => {
      const b = boxOf(el.getBoundingClientRect());
      const round = { x: b.x - stroke, y: b.y - stroke, w: b.w + stroke * 2, h: b.h + stroke * 2 };
      return local(intersect(intersect(round, clipOf(el, root)), frameBox));
    };
    const skipped = (el: Element) =>
      Boolean(el.closest('[aria-hidden="true"], [data-gtv-cutout]')) ||
      grounds.some((g) => g.contains(el));
    for (const svg of root.querySelectorAll("svg")) {
      if (svg.parentElement?.closest("svg") || skipped(svg) || shown(svg, root) < SEEN) continue;
      const shapes = [
        ...svg.querySelectorAll("path, line, polyline, polygon, rect, circle, ellipse, image, use"),
      ]
        .filter((el) => !el.closest("defs, clipPath, mask, pattern, marker, symbol"))
        .filter((el) => shown(el, root) >= SEEN && drawnIn(el))
        .map((el) => boxed(el, 1))
        .filter((b) => area(b) > 0);
      if (shapes.length === 0) continue;
      const first = svg.querySelector("path")?.getAttribute("d")?.slice(0, 24);
      put(
        `the drawing <svg${svg.getAttribute("viewBox") ? ` viewBox="${svg.getAttribute("viewBox") ?? ""}"` : ""}>${first ? ` that starts with "${first}"` : ""}`,
        shapes.reduce(union),
        drawnUnder(shapes, apps, size),
      );
    }
    for (const el of root.querySelectorAll("img, canvas, [data-gtv-src] > *")) {
      if (skipped(el) || shown(el, root) < SEEN) continue;
      const box = boxed(el);
      if (area(box) < 64) continue;
      const url =
        el.closest("[data-gtv-src]")?.getAttribute("data-gtv-src") ??
        (el as HTMLImageElement).currentSrc;
      const file = url ? decodeURIComponent(sourceOf(url).split("/").at(-1) ?? "") : "";
      put(
        url && file && !url.startsWith("data:")
          ? `the picture ${short(file)}`
          : `<${el.tagName.toLowerCase()}>`,
        box,
        drawnUnder([box], apps, size),
      );
    }
  }

  // Two lines in one place. The same words twice are one line in two inks, as a highlight has.
  runs.forEach((a, i) => {
    for (const b of runs.slice(i + 1)) {
      if (a.text === b.text || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const la = blockOf(a.el, root);
      const lb = blockOf(b.el, root);
      if (la === lb || la.textContent === lb.textContent) continue;
      const both = intersect(a.box, b.box);
      const h = Math.min(a.box.h, b.box.h);
      if (both.h < h * 0.35 || both.w < h * 0.35) continue;
      add({
        rule: "overlap",
        item: `${short(a.text)} and ${short(b.text)}`,
        message: "are on top of each other: let one leave before the other arrives, or part them.",
        box: both,
      });
    }
  });

  // Things a viewer would try to click.
  for (const el of root.querySelectorAll(
    'button, [role="button"], input[type="submit"], input[type="button"]',
  )) {
    const box = intersect(boxOf(el.getBoundingClientRect()), frameBox);
    if (area(box) < 16 || shown(el, root) < SEEN) continue;
    add({
      rule: "button",
      item: el.textContent.trim() ? short(el.textContent) : `<${el.tagName.toLowerCase()}>`,
      message: "is a button, and a video can't be clicked: hide it in every beat.",
      box,
    });
  }

  // Pictures and videos: the page's own, served from its extraction.
  const pictures: { el: Element; url: string }[] = [];
  for (const el of root.querySelectorAll("img, video, source")) {
    // A video's frame is drawn from a blob, maybe not yet: its mark says where it comes from.
    if (el.closest("[data-gtv-src]")) continue;
    const url =
      (el as HTMLImageElement).currentSrc || (el as HTMLImageElement).src || el.getAttribute("src");
    if (url) pictures.push({ el, url });
  }
  // Components redrawn in code, marked as the page's: on screen when any of their parts is.
  for (const mark of root.querySelectorAll("[data-gtv-component]")) {
    const name = mark.getAttribute("data-gtv-component");
    if (!name) continue;
    const on = [...mark.querySelectorAll("*")].some(
      (el) =>
        area(intersect(boxOf(el.getBoundingClientRect()), frameBox)) > 64 && shown(el, root) >= 0.3,
    );
    if (on) media.add(`components/${name}`);
  }
  for (const mark of root.querySelectorAll("[data-gtv-src]")) {
    const url = mark.getAttribute("data-gtv-src");
    const el = mark.firstElementChild ?? mark.parentElement;
    if (url && el) pictures.push({ el, url });
  }
  for (const el of root.querySelectorAll("*")) {
    const bg = getComputedStyle(el).backgroundImage;
    for (const m of bg.matchAll(/url\(["']?([^"')]+)["']?\)/g))
      if (m[1]) pictures.push({ el, url: m[1] });
  }
  for (const { el, url } of pictures) {
    if (url.startsWith("data:image/svg+xml")) continue;
    const path = url.startsWith("data:") ? "data:" : sourceOf(url);
    const box = intersect(boxOf(el.getBoundingClientRect()), frameBox);
    if (area(box) < 1 || shown(el, root) < 0.05) continue;
    const at = path.indexOf(allowed.base);
    if (at >= 0) {
      if (shown(el, root) >= 0.5)
        media.add(decodeURIComponent(path.slice(at + allowed.base.length)));
      continue;
    }
    add({
      rule: "material",
      item: path.length > 60 ? `${path.slice(0, 57)}…` : path,
      message:
        "is not from the page's extraction: use the page's own pictures and videos (cutside:brand's asset()), or draw it in code.",
      box,
    });
  }

  const here = marks.filter((m) => m.frame === frame);
  const pointed = here.map((m): { label: string; parts: Part[] } => {
    const at = { x: frameBox.x + m.x * frameBox.w, y: frameBox.y + m.y * frameBox.h };
    const stack = document.elementsFromPoint(at.x, at.y);
    /** How many things are drawn over the first of `els` that is under the point. */
    const depthOf = (els: Element[]) => {
      const i = stack.findIndex((e) => els.includes(e));
      return i < 0 ? stack.length : i;
    };
    const parts: (Part & { depth: number })[] = [];
    const put = (kind: Part["kind"], name: string, box: Box, depth: number) => {
      if (area(box) >= 1) parts.push({ kind, name, box: rounded(box), depth });
    };
    // A line split into spans to move them one by one is one line to whoever points at it.
    const said = new Map<Element, { words: string[]; box: Box; els: Element[] }>();
    for (const r of runs) {
      const block = blockOf(r.el, root);
      const line = said.get(block);
      if (line) {
        line.words.push(r.text);
        line.box = union(line.box, r.box);
        line.els.push(r.el);
      } else said.set(block, { words: [r.text], box: r.box, els: [block, r.el] });
    }
    for (const { words, box, els } of said.values())
      // Letters moved one by one are a word; words moved one by one are a line.
      put(
        "words",
        short(words.join(words.every((w) => w.length === 1) ? "" : " ")),
        box,
        depthOf(els),
      );
    for (const mark of root.querySelectorAll("[data-gtv-component]")) {
      const boxes = [...mark.querySelectorAll("*")]
        .filter((el) => shown(el, root) >= 0.3)
        .map((el) =>
          intersect(intersect(boxOf(el.getBoundingClientRect()), clipOf(el, root)), frameBox),
        )
        .filter((b) => area(b) > 64);
      if (boxes.length)
        put(
          "component",
          mark.getAttribute("data-gtv-component") ?? "",
          boxes.reduce(union),
          // Under its own words, over everything it is drawn on.
          depthOf([mark, ...mark.querySelectorAll("*")]) + 0.5,
        );
    }
    // What something opaque covers isn't what they see there.
    const sees = (el: Element) => {
      if (shown(el, root) < 0.3) return false;
      const box = intersect(boxOf(el.getBoundingClientRect()), frameBox);
      return area(box) >= 1 && lookAt(nearestIn(box, at), el, root).seen;
    };
    const taken = new Set<Element>();
    for (const { el, url } of pictures) {
      taken.add(el);
      if (!sees(el) || url.startsWith("data:")) continue;
      const path = sourceOf(url);
      const from = path.indexOf(allowed.base);
      if (el.closest("[data-gtv-cutout]")) {
        // Its layer is as large as the video: it is only where its body is.
        const c = cutouts.find((x) => x.el === el);
        const file = from >= 0 ? path.slice(from + allowed.base.length) : path;
        if (c?.part && c.at(at)) put("cutout", decodeURIComponent(file), c.part.box, depthOf([el]));
        continue;
      }
      put(
        "media",
        from >= 0 ? decodeURIComponent(path.slice(from + allowed.base.length)) : path,
        intersect(boxOf(el.getBoundingClientRect()), frameBox),
        depthOf([el]),
      );
    }
    for (const el of root.querySelectorAll("*")) {
      if (taken.has(el) || el.parentElement?.closest("svg")) continue;
      const s = getComputedStyle(el);
      const tag = el.tagName.toLowerCase();
      const art = tag === "svg" || tag === "canvas";
      const solid = (rgba(s.backgroundColor)?.[3] ?? 0) > 0.05;
      const filled = solid || s.backgroundImage !== "none";
      const lined = parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== "none";
      if (!art && !filled && !lined) continue;
      const box = intersect(boxOf(el.getBoundingClientRect()), frameBox);
      // The frame's own ground is behind everything: it is what no one points at.
      if (area(box) > area(frameBox) * 0.9 || !sees(el)) continue;
      const text = el.textContent.trim();
      const looks = art
        ? tag
        : solid
          ? `a shape in ${s.backgroundColor}`
          : filled
            ? "a shape with a gradient"
            : `an outline in ${s.borderTopColor}`;
      put("drawing", text ? `with ${short(text)}` : looks, box, depthOf([el]));
    }
    if (m.things) return { label: m.label, parts: [] };
    return { label: m.label, parts: partsAt(parts, at, frameBox.w) };
  });

  hits.remove();
  const set = new Map<Element, string[]>();
  for (const r of runs) {
    const block = blockOf(r.el, root);
    set.set(block, [...(set.get(block) ?? []), r.text.trim()]);
  }
  return {
    frame,
    findings,
    underCamera: [],
    seen: {
      words: said.join(" ").replace(/\s+/g, " "),
      media: [...media].sort(),
      // Letters moved one by one are a word; words moved one by one are a line.
      lines: [...set.values()].map((w) =>
        w.join(w.every((x) => x.length === 1) ? "" : " ").replace(/\s+/g, " "),
      ),
    },
    ...(here.length ? { pointed } : {}),
  };
}
