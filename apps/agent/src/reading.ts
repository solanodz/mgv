import { isMono, normText } from "@repo/schema";

/**
 * What a page says and how it feels, measured: the words it repeats, what it asks its visitor to
 * do, how it backs its claims, and its pace, palette, type, density and corners. Facts for the
 * agent to read the brand from before it writes a film, each one from the extraction, none of
 * them a judgment of ours.
 */

export type ReadDna = {
  url: string;
  pageHeight?: number;
  colors: unknown;
  type: {
    family: string;
    size: number;
    weight: number;
    letterSpacing: string;
    transform?: string;
    tag: string;
    chars: number;
  }[];
  components: { kind: string; text: string }[];
  content: unknown;
  motion: {
    easings: { value: string; count: number }[];
    durations: { value: string; count: number }[];
    reveals: unknown[];
    transitions?: { transition: string; count: number }[];
    running?: { duration: number; iterations: number | string | null }[];
  };
  measured?: {
    bg?: unknown;
    accent?: unknown;
    heading?: { family: string; weight: number } | null;
    radius?: { card: number | null; button: number | null; pill: boolean };
  };
  libs?: { canvases?: number; videos?: number };
};

// ── What it says ────────────────────────────────────────────────────────────────

const STOP = new Set(
  `a about after all also an and any are as at be been before but by can could do does each every
for from get had has have here how if in into is it its just like made make more most much my new
no not now of on one only or other our out over own per same see so some such than that the their
them then there these they this those through to too under up us use very was we were what when
where which while who why will with without you your yours it's you're we're don't can't that's
el la los las un una y o de del en con por para que es su sus se lo al como más tu tus
learn read click sign log start started try free today`
    .split(/\s+/)
    .filter(Boolean),
);

/** The page's lines that are sentences or headings, not labels of its interface. */
const prose = (text: string) =>
  text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.split(/\s+/).length >= 3);

const wordsOf = (line: string) =>
  line.toLowerCase().match(/[\p{L}][\p{L}'’-]*[\p{L}]|[\p{L}]/gu) ?? [];

/** One word for a word and its plural. */
const stem = (w: string) =>
  w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w;

const tally = <T>(items: T[]) => {
  const counts = new Map<T, number>();
  for (const i of items) counts.set(i, (counts.get(i) ?? 0) + 1);
  return counts;
};

const times = (word: string, n: number) => `${word} ×${String(n)}`;
const count = (n: number, thing: string) => `${String(n)} ${thing}${n === 1 ? "" : "s"}`;

type Content = {
  hero?: { headline?: string | null; ctas?: string[] };
  figures?: unknown[];
  quotes?: { face?: string | null }[];
};

/** What the page says most, what it asks for and what it stands on. */
export function saysOf(dna: ReadDna, text: string, figuresInText: number) {
  const host = new Set(
    new URL(dna.url).hostname
      .replace(/^www\./, "")
      .split(/[.-]/)
      .map((p) => p.toLowerCase()),
  );
  const lines = prose(text);
  const keep = (w: string) => w.length >= 4 && !STOP.has(w) && !host.has(w);

  // Words, a word and its plural as one, shown the way the page writes it most.
  const forms = new Map<string, Map<string, number>>();
  for (const line of lines) {
    for (const w of wordsOf(line).filter(keep)) {
      const f = forms.get(stem(w)) ?? new Map<string, number>();
      f.set(w, (f.get(w) ?? 0) + 1);
      forms.set(stem(w), f);
    }
  }
  const repeats = [...forms.values()]
    .map((f) => {
      const total = [...f.values()].reduce((a, b) => a + b, 0);
      const shown = [...f].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
      return [shown, total] as const;
    })
    .filter(([, n]) => n >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([w, n]) => times(w, n));

  // Phrases of two or three words the page says three times or more.
  const grams: string[] = [];
  for (const line of lines) {
    for (const part of line.split(/[.,;:!?()|/]+/)) {
      const ws = wordsOf(part);
      for (const size of [2, 3]) {
        for (let i = 0; i + size <= ws.length; i++) {
          const g = ws.slice(i, i + size);
          const ends = [g[0] ?? "", g[g.length - 1] ?? ""];
          if (ends.every((w) => w.length >= 3 && !STOP.has(w))) grams.push(g.join(" "));
        }
      }
    }
  }
  const counted = [...tally(grams)].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]);
  const phrases: string[] = [];
  const kept: string[] = [];
  for (const [g, n] of counted) {
    // A phrase inside one already kept, or holding one, says the same thing twice.
    if (kept.some((k) => k.includes(g) || g.includes(k))) continue;
    kept.push(g);
    phrases.push(times(g, n));
    if (phrases.length >= 6) break;
  }

  // What it asks its visitor to do: its buttons, by how often the page shows each.
  const content = (dna.content ?? {}) as Content;
  const page = ` ${normText(text).replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  const tidy = (c: string) => c.replace(/\s+/g, " ").trim();
  const buttons = dna.components.filter((c) => c.kind === "button").map((c) => tidy(c.text));
  const asked = [
    // A link of one word in the first screen is navigation; a button of one word is a button.
    ...(content.hero?.ctas ?? []).map(tidy).filter((c) => c.includes(" ")),
    ...buttons,
  ]
    // A button's words, not a banner's, and not the link that skips the navigation.
    .filter((c) => c.length >= 3 && c.length <= 28 && !/^skip to/i.test(c));
  const asks = [...new Set(asked)]
    .map((c) => {
      // Whole words, and two of the same in a row are two: the space between them is shared.
      const words = normText(c)
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
      return [c, page.match(new RegExp(`(?<= )${words}(?= )`, "g"))?.length ?? 0] as const;
    })
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([c, n]) => (n > 1 ? times(c, n) : c));

  const quotes = content.quotes ?? [];
  const faces = quotes.filter((q) => q.face).length;
  const figures = (content.figures?.length ?? 0) + figuresInText;
  const stands = [
    figures > 0 ? count(figures, "figure") : null,
    quotes.length ? `${count(quotes.length, "quote")} (${String(faces)} with a face)` : null,
    dna.components.some((c) => c.kind === "logos") ? "its customers' logos" : null,
  ].filter((s): s is string => s !== null);

  return {
    repeats,
    phrases,
    asks,
    standsOn: stands.length ? stands.join(", ") : "no figures, quotes or logos: its own words only",
  };
}

// ── How it feels ────────────────────────────────────────────────────────────────

const seconds = (v: string) => {
  const n = parseFloat(v);
  if (!Number.isFinite(n)) return null;
  return /ms\s*$/.test(v) ? n : n * 1000;
};

/** A weighted list's value at a share of its weight: 0.5 is its median. */
function at(samples: [number, number][], share: number): number | null {
  const sorted = [...samples].sort((a, b) => a[0] - b[0]);
  const total = sorted.reduce((n, [, w]) => n + w, 0);
  if (total === 0) return null;
  let seen = 0;
  for (const [v, w] of sorted) {
    seen += w;
    if (seen >= total * share) return v;
  }
  return sorted[sorted.length - 1]?.[0] ?? null;
}

/** How long the page takes to bring something in: what moves or appears, not color changes. */
function entranceTimes(dna: ReadDna): [number, number][] {
  // What ran while the page was read is an entrance for sure; a rule may be a hover.
  const ran = (dna.motion.running ?? [])
    .filter((r) => r.iterations === 1 && r.duration >= 80 && r.duration <= 3000)
    .map((r): [number, number] => [r.duration, 1]);
  if (ran.length >= 5) return ran;
  const out: [number, number][] = [...ran];
  for (const t of dna.motion.transitions ?? []) {
    if (!/transform|opacity|translate|scale|clip|filter|height|width|all\b/.test(t.transition))
      continue;
    const ms = (t.transition.match(/\d*\.?\d+m?s\b/g) ?? [])
      .map(seconds)
      .filter((n): n is number => n !== null && n >= 80 && n <= 3000);
    // One rule on many elements is still one decision: its weight is capped.
    if (ms.length) out.push([Math.max(...ms), Math.min(t.count, 30)]);
  }
  if (out.length) return out;
  for (const d of dna.motion.durations) {
    const ms = seconds(d.value);
    if (ms !== null && ms >= 80 && ms <= 3000) out.push([ms, Math.min(d.count, 30)]);
  }
  return out;
}

/** A curve in words: how it leaves and how it lands. */
export function curveInWords(css: string | null): string | null {
  if (!css) return null;
  if (css === "linear") return "linear, no easing";
  if (css === "ease-out") return "eases out";
  if (css === "ease-in-out") return "eases in and out";
  if (css === "ease" || css === "ease-in") return css === "ease" ? "a plain ease" : "eases in";
  const m = /cubic-bezier\(([^)]+)\)/.exec(css);
  const [x1, y1, x2, y2] = (m?.[1] ?? "").split(",").map((n) => parseFloat(n));
  if (x1 === undefined || y1 === undefined || x2 === undefined || y2 === undefined) return null;
  if (y1 > 1.02 || y2 > 1.02 || y1 < -0.02) return "overshoots and settles, a spring";
  if (x1 <= 0.35 && y1 >= 0.7) return "a sharp ease-out: fast off the mark, a long settle";
  if (x1 >= 0.5 && x2 <= 0.5) return "eases in and out, firmly";
  if (y1 <= 0.1 && x2 <= 0.4) return "a soft start and a softer landing";
  return "eases out";
}

type Reveal = {
  from?: { opacity?: string; transform?: string; filter?: string };
  to?: { opacity?: string; transform?: string };
  count?: number;
};

const matrix = (t: string | undefined) => {
  const n = /matrix\(([^)]+)\)/
    .exec(t ?? "")?.[1]
    ?.split(",")
    .map(Number);
  return n?.length === 6
    ? { scale: n[0] ?? 1, x: n[4] ?? 0, y: n[5] ?? 0 }
    : { scale: 1, x: 0, y: 0 };
};

/** How the page brings things in, from the reveal it uses most. */
function entranceInWords(reveals: unknown[]): string | null {
  const entering = (reveals as Reveal[])
    .filter(
      (r) => parseFloat(r.from?.opacity ?? "1") < 0.5 && parseFloat(r.to?.opacity ?? "1") > 0.9,
    )
    .sort((a, b) => (b.count ?? 0) - (a.count ?? 0))[0];
  if (!entering) return null;
  const from = matrix(entering.from?.transform);
  const to = matrix(entering.to?.transform);
  const dy = Math.round(from.y - to.y);
  const dx = Math.round(from.x - to.x);
  const moves = [
    Math.abs(dy) >= 2 ? `${dy > 0 ? "rise" : "drop"} ${String(Math.abs(dy))}px` : null,
    Math.abs(dx) >= 2
      ? `slide ${String(Math.abs(dx))}px from the ${dx > 0 ? "right" : "left"}`
      : null,
    Math.abs(from.scale - to.scale) >= 0.01
      ? `scale from ${String(Math.round((from.scale / (to.scale || 1)) * 100) / 100)}`
      : null,
    /blur/.test(entering.from?.filter ?? "") ? "unblur" : null,
  ].filter((m): m is string => m !== null);
  return moves.length
    ? `things fade in and ${moves.join(", ")}`
    : "things fade in where they stand";
}

const rgb = (hex: string) => {
  const m = /^#([0-9a-f]{6})/i.exec(hex);
  if (!m?.[1]) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255) as [number, number, number];
};

/** Hue (0 to 360), saturation and lightness of a color, or null for one that isn't a hex. */
function hsl(hex: string) {
  const c = rgb(hex);
  if (!c) return null;
  const [r, g, b] = c;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

/** A color the eye reads as a color: not a gray, a near white or a near black. */
const colored = (hex: string) => {
  const c = hsl(hex);
  return c !== null && c.s >= 0.35 && c.l >= 0.16 && c.l <= 0.9;
};
const opaque = (color: string) => parseFloat(color.split("/")[1] ?? "1") >= 0.5;

type Colors = {
  backgrounds?: { color: string; area?: number }[];
  text?: { color: string; chars?: number }[];
};

function paletteOf(dna: ReadDna): string {
  const colors = (dna.colors ?? {}) as Colors;
  const grounds = (colors.backgrounds ?? []).filter((b) => opaque(b.color));
  const inks = (colors.text ?? []).filter((t) => opaque(t.color));
  const ground = typeof dna.measured?.bg === "string" ? dna.measured.bg : (grounds[0]?.color ?? "");
  const dark = (hsl(ground)?.l ?? 1) < 0.5;
  const area = grounds.reduce((n, b) => n + (b.area ?? 0), 0) || 1;
  const chars = inks.reduce((n, t) => n + (t.chars ?? 0), 0) || 1;
  const accent = (dna.measured?.accent as { color?: string } | undefined)?.color ?? null;
  // The colors that are colors, each with enough of the page to be seen.
  const seen = [
    ...grounds.filter((b) => (b.area ?? 0) / area >= 0.005).map((b) => b.color),
    ...inks.filter((t) => (t.chars ?? 0) / chars >= 0.01).map((t) => t.color),
    ...(accent ? [accent] : []),
  ].filter(colored);
  const hues = new Map<number, string>();
  for (const c of seen) {
    const bin = Math.round((hsl(c)?.h ?? 0) / 30) % 12;
    if (!hues.has(bin)) hues.set(bin, c.slice(0, 7));
  }
  const list = [...hues.values()];
  const kind =
    list.length === 0
      ? "monochrome, no color but its neutrals"
      : list.length === 1
        ? `monochrome with one color (${list[0] ?? ""})`
        : list.length <= 3
          ? `a few colors (${list.join(", ")})`
          : `colorful (${list.slice(0, 5).join(", ")})`;
  // A ground of the other lightness that takes real room: sections that break the page.
  const other = grounds.find(
    (b) => (hsl(b.color)?.l ?? 1) < 0.5 !== dark && (b.area ?? 0) / area >= 0.08,
  );
  return `${dark ? "Dark" : "Light"} ground (${ground.slice(0, 7)}), ${kind}${
    accent && !colored(accent) ? `; its buttons are a neutral (${accent.slice(0, 7)})` : ""
  }${other ? `; ${dark ? "light" : "dark"} sections (${other.color.slice(0, 7)}) break it` : ""}.`;
}

const firstFamily = (stack: string) => (stack.split(",")[0] ?? "").replace(/["']/g, "").trim();

function typeOf(dna: ReadDna): string | null {
  const display = [...dna.type].sort((a, b) => b.size - a.size)[0];
  if (!display) return null;
  const stack = dna.measured?.heading?.family ?? display.family;
  const family = firstFamily(stack) || display.family;
  const weight = dna.measured?.heading?.weight ?? display.weight;
  const size = Math.round(display.size);
  const tracking = (parseFloat(display.letterSpacing) || 0) / (display.size || 1);
  const body = [...dna.type].filter((t) => t.size <= 24).sort((a, b) => b.chars - a.chars)[0];
  const traits = [
    isMono(family) ? "monospace" : /serif/i.test(stack) && !/sans/i.test(stack) ? "a serif" : null,
    weight <= 350 ? "light" : weight >= 650 ? "heavy" : null,
    tracking <= -0.015 ? "tight" : tracking >= 0.03 ? "wide" : null,
    display.transform === "uppercase" ? "in capitals" : null,
  ].filter((t): t is string => t !== null);
  const ratio = body ? Math.round((display.size / body.size) * 10) / 10 : null;
  return `${family} ${String(weight)}, its largest at ${String(size)}px${
    Math.abs(tracking) >= 0.005 ? `, tracking ${String(Math.round(tracking * 1000) / 1000)}em` : ""
  }${traits.length ? `: ${traits.join(", ")}` : ""}${
    ratio && body
      ? `; ${String(ratio)} times its running text (${String(Math.round(body.size))}px)`
      : ""
  }.`;
}

function cornersOf(dna: ReadDna): string | null {
  const r = dna.measured?.radius;
  if (!r) return null;
  const card = r.card;
  const kind = card === null ? null : card <= 4 ? "Sharp" : card <= 12 ? "Soft" : "Round";
  const parts = [
    card !== null ? `${String(Math.round(card))}px cards` : null,
    r.pill
      ? "pill buttons"
      : r.button !== null
        ? `${String(Math.round(r.button))}px buttons`
        : null,
  ].filter((p): p is string => p !== null);
  if (!parts.length) return null;
  const list = parts.join(", ");
  return kind ? `${kind}: ${list}.` : `${list.charAt(0).toUpperCase()}${list.slice(1)}.`;
}

/**
 * Frames at 30 a second for a time on the page, with room above it: where an entrance starts.
 * Kept between 8 and 36, since a film's entrance is read once, not waited for.
 */
const framesFor = (ms: number): [number, number] => {
  const lo = Math.min(24, Math.max(8, Math.round((ms / 1000) * 30)));
  return [lo, Math.min(36, Math.max(lo + 4, Math.round((ms / 1000) * 30 * 1.6)))];
};

/** The page's feel, measured, and what it means for how its film moves. */
export function feelOf(dna: ReadDna, text: string, entrance: string | null) {
  const samples = entranceTimes(dna);
  const mid = at(samples, 0.5);
  const lo = at(samples, 0.2);
  const hi = at(samples, 0.8);
  const speed = mid === null ? null : mid < 260 ? "Quick" : mid < 650 ? "Medium" : "Slow";
  const curve = curveInWords(entrance);
  const enters = entranceInWords(dna.motion.reveals);
  const loops = (dna.motion.running ?? []).filter((r) => r.iterations !== 1).length;
  const drawn = (dna.libs?.canvases ?? 0) + (dna.libs?.videos ?? 0);
  const pace =
    mid === null
      ? "No entrance was measured: the page barely moves."
      : `${speed ?? ""}: its entrances take about ${String(Math.round(mid))} ms${
          lo !== null && hi !== null && hi > lo
            ? ` (${String(Math.round(lo))} to ${String(Math.round(hi))})`
            : ""
        }${curve ? `, on a curve that ${curve.replace(/^a /, "is a ")}` : ""}${enters ? `; ${enters}` : ""}. ${
          [
            loops > 0 ? `${count(loops, "animation")} loop${loops === 1 ? "s" : ""}` : null,
            drawn === 1 ? "1 canvas or video plays" : null,
            drawn > 1 ? `${String(drawn)} canvases or videos play` : null,
          ]
            .filter(Boolean)
            .join(" and ") || "Nothing loops"
        }.`;

  const words = text.split(/\s+/).filter(Boolean).length;
  const screens = (dna.pageHeight ?? 0) / 900;
  const perScreen = screens >= 2 ? Math.round(words / screens) : null;
  const density =
    perScreen === null
      ? null
      : `${perScreen < 70 ? "Sparse" : perScreen < 115 ? "Even" : "Dense"}: about ${String(perScreen)} words a screen.`;

  const palette = paletteOf(dna);
  const type = typeOf(dna);
  const corners = cornersOf(dna);

  // What the measurements mean for the film. Where to start, never a rule.
  const inFilm: string[] = [];
  if (mid !== null) {
    const [a, b] = framesFor(mid);
    inFilm.push(
      `Start entrances at ${String(a)} to ${String(b)} frames: the page's own take ${String(Math.round(mid))} ms, and a film much slower or faster than its page stops feeling like it.`,
    );
  }
  if (curve?.includes("spring"))
    inFilm.push("Its curve overshoots: a small pop on landing (scale 0.92 to 1) is in character.");
  else if (curve?.includes("sharp"))
    inFilm.push("Its curve lands hard and settles: let things arrive fast and rest. No bounce.");
  if (enters?.includes("where they stand"))
    inFilm.push(
      "The page fades things in where they stand: prefer opacity and blur to long travels.",
    );
  else if (enters)
    inFilm.push(
      `The page's own entrance (${enters.replace(/^things /, "")}) is its move: start from it.`,
    );
  inFilm.push(
    loops + drawn > 0
      ? "The page keeps things moving on their own: a marquee, a spinning icon or its video playing is in character."
      : "Nothing moves on its own on the page: keep ambient motion low and let the camera carry the scene.",
  );
  if (palette.includes("monochrome"))
    inFilm.push(
      palette.includes("one color")
        ? "One color on a monochrome page: keep it for the moment that matters (the figure, the button pressed), not for decoration."
        : "A monochrome page: contrast comes from ground and size, so alternate its light and dark grounds between scenes if it has both.",
    );
  else
    inFilm.push(
      "The page uses several colors: change the ground between scenes with its own colors, one per idea.",
    );
  if (density?.startsWith("Sparse"))
    inFilm.push("A sparse page: few things per scene and plenty of ground around them.");
  if (density?.startsWith("Dense"))
    inFilm.push(
      "A dense page: lift one thing out per scene. Its density is not what the film shows.",
    );
  if (type?.includes("light"))
    inFilm.push("Its display face is light: keep it large, since small it thins out in video.");
  if (type?.includes("heavy") || type?.includes("tight"))
    inFilm.push(
      "Its display type is built to be large: it can carry a scene alone at 140px or more.",
    );

  return {
    pace,
    palette,
    ...(type ? { type } : {}),
    ...(density ? { density } : {}),
    ...(corners ? { corners } : {}),
    inFilm,
  };
}
