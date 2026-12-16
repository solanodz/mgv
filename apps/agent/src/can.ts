/**
 * What a component can do in a film, read from its HTML copy: the rows that can be added, moved
 * or lifted, the fields that can be typed into, the buttons that can be pressed, the states the
 * page stacks in one place, the figures that roll, the list it clips and the layers it comes
 * apart into. The copy carries each element's own styles inline, so this is read without a
 * browser, the same way the film finds them when it plays.
 */

type El = {
  tag: string;
  style: Map<string, string>;
  attrs: string;
  kids: (El | string)[];
};

const VOID = new Set(
  "area base br col embed hr img input link meta param source track wbr".split(" "),
);
/** Subtrees that hold no words of the component's: their text is never a line. */
const OPAQUE = new Set(["svg", "style", "script", "template", "noscript"]);

const decode = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");

function styleOf(attrs: string): Map<string, string> {
  const raw = /\sstyle\s*=\s*"([^"]*)"/i.exec(attrs)?.[1] ?? "";
  const out = new Map<string, string>();
  for (const d of decode(raw).split(";")) {
    const i = d.indexOf(":");
    if (i > 0) out.set(d.slice(0, i).trim().toLowerCase(), d.slice(i + 1).trim());
  }
  return out;
}

/** The copy as a tree. It is our own serializer's output, so a tag stack is enough. */
export function parse(html: string): El {
  const root: El = { tag: "#root", style: new Map(), attrs: "", kids: [] };
  const stack: El[] = [root];
  const top = () => stack[stack.length - 1] ?? root;
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+)/g;
  let opaque: string | null = null;
  for (const m of html.matchAll(re)) {
    const [, close, name, attrs = "", text] = m;
    if (text !== undefined) {
      if (!opaque && text.trim()) top().kids.push(decode(text).replace(/\s+/g, " ").trim());
      continue;
    }
    if (name === undefined) continue;
    const tag = name.toLowerCase();
    if (opaque) {
      if (close && tag === opaque) {
        opaque = null;
        stack.pop();
      }
      continue;
    }
    if (close) {
      const at = stack.map((e) => e.tag).lastIndexOf(tag);
      if (at > 0) stack.length = at;
      continue;
    }
    const el: El = { tag, style: styleOf(attrs), attrs, kids: [] };
    top().kids.push(el);
    if (VOID.has(tag) || attrs.trimEnd().endsWith("/")) continue;
    stack.push(el);
    if (OPAQUE.has(tag)) opaque = tag;
  }
  return root;
}

const els = (e: El) => e.kids.filter((k): k is El => typeof k !== "string");
const px = (e: El, prop: string) => {
  const v = parseFloat(e.style.get(prop) ?? "");
  return Number.isFinite(v) ? v : null;
};
const isLine = (t: string) => t.length >= 2 && t.length <= 80;

/** Not drawn at all: a menu the page keeps closed, a state for another width. */
const hidden = (e: El) => e.style.get("display") === "none";
/** The elements inside a box that show. */
const shown = (e: El) => els(e).filter((k) => !OPAQUE.has(k.tag) && !hidden(k));
/** Laid out but see-through: a row the page hasn't brought in yet. */
const unseen = (e: El) => parseFloat(e.style.get("opacity") ?? "1") === 0;
/** Put in its place by the page itself, out of the flow: a row of a stack it animates. */
const placed = (e: El) => /^(absolute|fixed)$/.test(e.style.get("position") ?? "");
/** Most of these are placed by the page: there is no flow to open a place in or reorder. */
const mostlyPlaced = (kids: El[]) =>
  kids.length > 0 && kids.filter(placed).length >= kids.length * 0.6;

/** An element's lines, in reading order. */
function linesOf(e: El, out: string[] = []): string[] {
  for (const k of e.kids) {
    if (typeof k === "string") {
      if (isLine(k)) out.push(k);
    } else if (!OPAQUE.has(k.tag) && !hidden(k)) linesOf(k, out);
  }
  return out;
}

function walk(e: El, visit: (e: El, depth: number) => void, depth = 0) {
  visit(e, depth);
  for (const k of shown(e)) walk(k, visit, depth + 1);
}

/** Whether a box lays its children side by side: a row of chips, a grid of cells. */
function sideBySide(e: El): boolean {
  const display = e.style.get("display") ?? "";
  if (display.includes("flex"))
    return !(e.style.get("flex-direction") ?? "row").startsWith("column");
  if (display.includes("grid")) {
    const tracks = (e.style.get("grid-template-columns") ?? "")
      .replace(/\([^)]*\)/g, "")
      .split(/\s+/)
      .filter(Boolean);
    return tracks.length > 1;
  }
  return false;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
};

/**
 * Lists: three or more siblings of the same tag and about the same height, each with words.
 * What a row act (add, move, lift) reaches.
 */
function listsOf(root: El): { rows: string[][]; across: boolean; placed: boolean }[] {
  const lists: { rows: string[][]; across: boolean; placed: boolean; depth: number }[] = [];
  walk(root, (e, depth) => {
    const kids = shown(e);
    if (kids.length < 3) return;
    const byTag = new Map<string, El[]>();
    for (const k of kids) byTag.set(k.tag, [...(byTag.get(k.tag) ?? []), k]);
    for (const group of byTag.values()) {
      if (group.length < 3) continue;
      const heights = group.map((k) => px(k, "height")).filter((h): h is number => h !== null);
      const mid = median(heights);
      // Rows are alike: most of them within a third of the usual height, and not hairlines.
      const alike = heights.filter((h) => Math.abs(h - mid) <= mid * 0.34).length;
      if (mid < 14 || heights.length < group.length * 0.6 || alike < heights.length * 0.6) continue;
      // A row the page keeps see-through is not there to act on.
      const rows = group
        .filter((k) => !unseen(k))
        .map((k) => linesOf(k))
        .filter((l) => l.length > 0);
      if (rows.length >= 3)
        lists.push({ rows, across: sideBySide(e), placed: mostlyPlaced(group), depth });
    }
  });
  // The lists with the most rows first; of two with the same rows, the outer one.
  return lists.sort((a, b) => b.rows.length - a.rows.length || a.depth - b.depth);
}

/** A time of day a message was said at: 9:14 AM, 18:02. */
const CLOCK = /\b(\d{1,2}):(\d{2})(?:\s?([ap])\.?m\.?)?(?![\d:])/i;

/** Minutes into the day of the first time a row says, or null. */
function minuteOf(row: string[]): number | null {
  for (const l of row) {
    const m = CLOCK.exec(l);
    if (!m) continue;
    let h = Number(m[1]) % 24;
    const half = m[3]?.toLowerCase();
    if (half === "p" && h < 12) h += 12;
    if (half === "a" && h === 12) h = 0;
    return h * 60 + Number(m[2]);
  }
  return null;
}

/**
 * Which way time runs down a list whose rows say when they were said: "down" for a
 * conversation (the newest at the bottom), "up" for a feed of the newest first, null when its
 * times don't say (none, or all the same).
 */
function timeRuns(list: { rows: string[][]; across: boolean }): "down" | "up" | null {
  if (list.across) return null;
  const times = list.rows.map(minuteOf).filter((t): t is number => t !== null);
  if (times.length < 2) return null;
  const steps = times.slice(1).map((t, i) => t - (times[i] ?? t));
  if (steps.every((d) => d >= 0) && steps.some((d) => d > 0)) return "down";
  if (steps.every((d) => d <= 0) && steps.some((d) => d < 0)) return "up";
  return null;
}

const bodyOf = (html: string) =>
  parse(html.replace(/^[\s\S]*?<body[^>]*>/i, "").replace(/<\/body>[\s\S]*$/i, ""));

/**
 * The lists in a component's copy that run in time, each with its rows' lines top to bottom and
 * where the newest is: a conversation ("down") gets new messages below the last, a feed of the
 * newest first ("up") gets them above the first. Never between two.
 */
export function timelinesOf(html: string): { rows: string[][]; newest: "down" | "up" }[] {
  return listsOf(bodyOf(html)).flatMap((l) => {
    const newest = timeRuns(l);
    return newest ? [{ rows: l.rows, newest }] : [];
  });
}

const first = (v: string | undefined) => (v ?? "").split("/")[0]?.trim();

/** Stacks: a grid whose children share its first cell, the page's way of holding two states. */
function stacksOf(root: El): string[][] {
  const stacks: string[][] = [];
  walk(root, (e) => {
    if (!/grid/.test(e.style.get("display") ?? "")) return;
    const cell = els(e).filter((k) => {
      const area = k.style.get("grid-area");
      const row = first(k.style.get("grid-row") ?? k.style.get("grid-row-start") ?? area);
      const col = first(
        k.style.get("grid-column") ?? k.style.get("grid-column-start") ?? area?.split("/")[1],
      );
      return row === "1" && col === "1";
    });
    if (cell.length >= 2) stacks.push(cell.map((k) => linesOf(k)[0] ?? ""));
  });
  return stacks;
}

/** What the component clips: a box that hides its overflow around something taller than itself. */
function clippedOf(root: El): string[] | null {
  let found: string[] | null = null;
  walk(root, (e) => {
    if (found) return;
    const flow = e.style.get("overflow-y") ?? e.style.get("overflow") ?? "visible";
    const h = px(e, "height");
    if (flow === "visible" || h === null || h < 60) return;
    const taller = (k: El, depth: number): El | null => {
      const kh = px(k, "height");
      if (kh !== null && kh > h * 1.15) return k;
      if (depth >= 3) return null;
      for (const c of shown(k)) {
        const t = taller(c, depth + 1);
        if (t) return t;
      }
      return null;
    };
    for (const k of shown(e)) {
      const t = taller(k, 0);
      // Rows the page places itself don't move with a scroll: they are its own animation.
      if (t && mostlyPlaced(shown(t))) continue;
      const lines = t ? linesOf(t) : [];
      if (lines.length >= 3) {
        found = lines;
        return;
      }
    }
  });
  return found;
}

/** The parts it comes apart into: the first level with several large boxes, as explode finds it. */
function layersOf(root: El): number {
  const area = (e: El) => (px(e, "width") ?? 0) * (px(e, "height") ?? 0);
  let el = root;
  const whole = (() => {
    let e = root;
    while (area(e) === 0 && shown(e).length === 1) e = shown(e)[0] ?? e;
    return area(e);
  })();
  if (whole === 0) return 0;
  for (let depth = 0; depth < 12; depth++) {
    const kids = shown(el);
    const big = kids.filter((k) => area(k) / whole > 0.03);
    if (big.length === 1 && big[0]) {
      el = big[0];
      continue;
    }
    if (big.length === 0 && kids.length === 1) {
      el = kids[0] ?? el;
      continue;
    }
    return big.length;
  }
  return 0;
}

/** A line that is a figure: an amount, a share, a count, a time. Not a year or a day number. */
const isFigure = (l: string) =>
  l.length <= 18 &&
  /^[^a-z]*[$€£]?\d[\d.,:]*\s?(%|x|×|k|m|b|ms|s|h|min|hrs?|am|pm|\+)?[^a-z]*$/i.test(l) &&
  !/^(19|20)\d\d$/.test(l) &&
  (/[^\d\s]/.test(l) || l.trim().length >= 3);

const quoted = (lines: string[], most: number) =>
  lines
    .slice(0, most)
    .map((l) => `"${l.length > 36 ? `${l.slice(0, 35)}…` : l}"`)
    .join(", ");

export type Parts = { fields: string[]; buttons: string[]; lines: string[] };

/** What the component is on the page: its kind and its size there. */
export type Seen = { kind: string; w: number; h: number };

/**
 * What a component can do, one line per kind of act, naming the lines an act would use. Only
 * lines the component's parts list are named, since those are the ones an act may point at.
 */
export function canDo(html: string, parts: Parts, seen: Seen): string[] {
  const can: string[] = [];
  if (parts.fields.length) can.push(`type: ${quoted(parts.fields, 3)}`);
  if (parts.buttons.length) can.push(`press: ${quoted(parts.buttons, 4)}`);
  // A navigation bar is pressed, not rearranged: its menus are lists only in the markup.
  if (seen.kind === "nav") return can;

  const root = bodyOf(html);
  const known = new Set(parts.lines);
  const named = (lines: string[]) => lines.find((l) => known.has(l));
  const said = new Set<string>();
  for (const list of listsOf(root)) {
    const rows = [...new Set(list.rows.map(named).filter((l): l is string => l !== undefined))];
    const key = rows.slice(0, 3).join("|");
    if (rows.length < 2 || said.has(key)) continue;
    said.add(key);
    const names = `${quoted(rows, 4)}${rows.length > 4 ? "…" : ""}`;
    can.push(
      list.across
        ? `lift: ${String(list.rows.length)} side by side (${names})`
        : timeRuns(list)
          ? // Said in an order: a new one arrives at the newest end, and none changes places.
            `add, lift: ${timeRuns(list) === "down" ? "a conversation" : "a feed, newest first,"} of ${String(list.rows.length)} (${names}), in the order they were said: a new one arrives ${timeRuns(list) === "down" ? "below the last" : "above the first"}, never between two`
          : list.placed
            ? // The page puts each row in its place: one can rise out, none can arrive or reorder.
              `lift: ${String(list.rows.length)} rows the page places itself (${names})`
            : `add, move, lift: a list of ${String(list.rows.length)} rows (${names})`,
    );
    if (said.size >= 2) break;
  }
  const stacks = stacksOf(root)
    .filter((s) => s.some((l) => known.has(l)))
    .map((s) => s.map((l) => (l ? `"${l.slice(0, 36)}"` : "(an icon)")).join(" / "));
  for (const s of [...new Set(stacks)].slice(0, 2)) can.push(`swap: ${s}`);
  const figures = parts.lines.filter(isFigure);
  if (figures.length) can.push(`edit, rolling: ${quoted(figures, 4)}`);
  const clipped = clippedOf(root);
  const last = clipped && [...clipped].reverse().find((l) => known.has(l));
  if (last) can.push(`scroll: it clips a taller list, down to "${last.slice(0, 36)}"`);
  // Taken apart only where there is something to take apart: the product's window, a large card.
  const layers = layersOf(root);
  const large = seen.w * seen.h >= 240_000 && !["logos", "button", "badge"].includes(seen.kind);
  if ((seen.kind === "ui" && layers >= 2 && layers <= 8) || (large && layers >= 3 && layers <= 6))
    can.push(`explode: ${String(layers)} layers`);
  return can;
}
