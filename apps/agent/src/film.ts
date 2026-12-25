import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { filmTimeline, validateFilm, type Film, type FilmFacts } from "@repo/schema";
import { LIKE } from "@repo/render";
import { DNA_AGAIN, readJson } from "./files.ts";
import { footageIn, picturesIn } from "./footage.ts";
import { hasPage, isEdit, startOf } from "./start.ts";
import { canDo, timelinesOf } from "./can.ts";
import { feelOf, saysOf } from "./reading.ts";

/**
 * Films: videos made only from what an extraction found on a page. `extract_reference` reads
 * the page into work/.references/<name>/ (its dna.json, faces, media, components and a board to
 * look at); `write_film` checks every color, corner, face, curve, file and word of a film
 * against it. Stills, approval and render are the storyboard's gates, unchanged.
 */

export const referenceDir = (workDir: string, name: string) => join(workDir, ".references", name);

export type DnaLike = {
  url: string;
  /** What may be wrong with the page as it was read: a login, another address, no words. */
  warnings?: string[];
  title?: string;
  pageHeight?: number;
  libs?: { canvases?: number; videos?: number };
  colors: unknown;
  type: {
    family: string;
    size: number;
    weight: number;
    lineHeight: string;
    letterSpacing: string;
    transform?: string;
    sample: string;
    tag: string;
    chars: number;
  }[];
  radii: { radius: string; count: number }[];
  fonts: { family: string; weight: string; style: string; file: string }[];
  components: {
    id: string;
    kind: string;
    text: string;
    w: number;
    h: number;
    png: string | null;
    html: string | null;
    likeness?: { score: number; size: [number, number] } | null;
    /** A picture of the HTML copy as it renders on its own. */
    copy?: string | null;
  }[];
  content: unknown;
  motion: {
    easings: { value: string; count: number }[];
    durations: { value: string; count: number }[];
    reveals: unknown[];
    transitions?: { transition: string; count: number }[];
    running?: { duration: number; iterations: number | string | null }[];
  };
  media: {
    images: { file: string | null; w: number; h: number; alt: string }[];
    svgs: { file: string; w: number; h: number; count: number }[];
    /** The logo recorded as it moves on the page, when it does. */
    logoMotion?: string | null;
    videos: {
      /** What the person calls it, when it is a video of theirs. */
      label?: string;
      file: string | null;
      poster?: string | null;
      w: number;
      h: number;
      seconds?: number | null;
      natural?: [number, number];
    }[];
  };
  measured?: {
    logo: string | null;
    bg?: unknown;
    ink?: unknown;
    headingInk?: unknown;
    accent?: unknown;
    heading?: { family: string; weight: number } | null;
    radius?: { card: number | null; button: number | null; pill: boolean };
  };
  sections?: unknown;
  screens?: { file: string; heading: string }[];
};

/** What was read in the page, with the videos and pictures the person added to it. */
export const readDna = (dir: string): DnaLike => {
  const dna = readJson(join(dir, "dna.json"), DNA_AGAIN) as DnaLike;
  const own = footageIn(dir);
  const pictures = picturesIn(dir);
  return own.length || pictures.length
    ? {
        ...dna,
        media: {
          ...dna.media,
          videos: [...own, ...dna.media.videos],
          images: [...pictures, ...dna.media.images],
        },
      }
    : dna;
};

/** Every file under a folder, named with "/" on Windows too: these are what a film asks for. */
function files(dir: string, root = dir): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p, root) : [relative(root, p).split(sep).join("/")];
  });
}

/** Every string inside a value. */
function strings(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(strings);
  if (v && typeof v === "object") return Object.values(v).flatMap(strings);
  return [];
}

const componentName = (c: { kind: string; id: string }) => `${c.kind}-${c.id}`;

const attr = (tag: string, name: string) =>
  new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, "i").exec(tag)?.[1]?.trim() || null;
const plain = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

/** A component's fields (by placeholder, label or name) and buttons (by text), for its acts. */
export function partsOf(html: string): { fields: string[]; buttons: string[]; lines: string[] } {
  const fields = [...html.matchAll(/<(input|textarea)\b[^>]*>/gi)]
    .filter((m) => !/type\s*=\s*"(submit|button|hidden|checkbox|radio)"/i.test(m[0]))
    .map((m) => attr(m[0], "placeholder") ?? attr(m[0], "aria-label") ?? attr(m[0], "name"))
    .filter((f): f is string => Boolean(f));
  const buttons = [
    ...[...html.matchAll(/<(button|a)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => plain(m[2] ?? "")),
    ...[...html.matchAll(/<input\b[^>]*type\s*=\s*"submit"[^>]*>/gi)].map(
      (m) => attr(m[0], "value") ?? "",
    ),
  ].filter((b) => b.length > 0 && b.length <= 60);
  const body = html.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<svg[\s\S]*?<\/svg>/gi, "");
  const lines = [...body.matchAll(/>([^<>]+)</g)]
    .map((m) => plain(m[1] ?? ""))
    .filter((l) => l.length >= 2 && l.length <= 80);
  return {
    fields: [...new Set(fields)],
    buttons: [...new Set(buttons)],
    // Every line, so an act may point at any of them; the digest shows the first ones.
    lines: [...new Set(lines)].slice(0, 400),
  };
}

/** How many of a component's lines the digest lists. */
const LINES_SHOWN = 30;

const partsIn = (dir: string, html: string) =>
  existsSync(join(dir, html)) ? partsOf(readFileSync(join(dir, html), "utf8")) : null;

/** The colors the page gives a job: its ground, its text, its headings and its accent. */
const roles = (dna: DnaLike) => ({
  ground: dna.measured?.bg ?? null,
  text: dna.measured?.ink ?? null,
  headings: dna.measured?.headingInk ?? null,
  accent: dna.measured?.accent ?? null,
});

/** The curve the page's own entrances most likely use: its most frequent cubic-bezier. */
const entranceCurve = (dna: DnaLike) =>
  dna.motion.easings.find((e) => e.value.startsWith("cubic-bezier"))?.value ??
  dna.motion.easings.find((e) => e.value === "ease-out")?.value ??
  dna.motion.easings[0]?.value ??
  null;

type Quote = { text: string; name: string | null; role: string | null; face: string | null };

/** The page's quotes, each with who said it and their face (photo or company logo), if any. */
const quotesOf = (dna: DnaLike): Quote[] => {
  const list = (dna.content as { quotes?: Partial<Quote>[] } | null)?.quotes ?? [];
  return list
    .filter((q): q is Partial<Quote> & { text: string } => typeof q.text === "string")
    .map((q) => ({
      text: q.text,
      name: q.name ?? null,
      role: q.role ?? null,
      face: q.face ?? null,
    }));
};

/** What the page wrote, as it was read: its text, top to bottom. */
const writtenText = (dir: string) =>
  existsSync(join(dir, "text.txt")) ? readFileSync(join(dir, "text.txt"), "utf8") : "";

/** Every word the page has, wherever the extraction found it: what a film or a brief may quote. */
const allText = (dir: string, dna: DnaLike) =>
  [
    writtenText(dir),
    ...strings(dna.content),
    ...dna.type.map((t) => t.sample),
    ...dna.components.map((c) => c.text),
    // A component's whole copy: its summary above is cut short, and a field's placeholder is
    // words the page shows too.
    ...dna.components.flatMap((c) => {
      const parts = c.html ? partsIn(dir, c.html) : null;
      return parts ? [...parts.lines, ...parts.fields, ...parts.buttons] : [];
    }),
    ...dna.media.images.map((i) => i.alt),
    dna.title ?? "",
  ].join("\n");

/** Every word of an extraction's page. */
export const pageText = (dir: string) => allText(dir, readDna(dir));

/**
 * What evidence is held against: the page's words and what the person asked. Null when there is no
 * page to quote, or when the film is their own video edited, which says what they want it to say.
 */
export const quotable = (dir: string) =>
  hasPage(dir) && !isEdit(dir) ? `${pageText(dir)}\n${startOf(dir)?.asked ?? ""}` : null;

/**
 * Which ink the page sets on which ground. A picture or video ground is named by the page's
 * address for it, and here by its file in the extraction, the name a film gives it.
 */
function inksOn(dna: DnaLike): NonNullable<FilmFacts["pairs"]> {
  const pairs = (dna.colors as { pairs?: FilmFacts["pairs"] } | null)?.pairs ?? [];
  const media = dna.media as unknown as Record<
    string,
    { src?: string; file?: string }[] | undefined
  >;
  const files = new Map<string, string>();
  for (const list of Object.values(media))
    for (const m of Array.isArray(list) ? list : []) if (m.src && m.file) files.set(m.src, m.file);
  return pairs.flatMap((p) => {
    if (!p.ground.startsWith("media:")) return [p];
    const file = files.get(p.ground.slice(6));
    return file ? [{ ...p, ground: `media:${file}` }] : [];
  });
}

/** What the film checks need, from an extraction's folder. */
export function filmFacts(dir: string, reference: string): FilmFacts {
  const dna = readDna(dir);
  const colors = [
    ...new Set(
      JSON.stringify([dna.colors, roles(dna)])
        .toLowerCase()
        .match(/#[0-9a-f]{6}/g) ?? [],
    ),
  ];
  const weights = (w: string): [number, number] => {
    const [a = 400, b] = w.split(/\s+/).map(Number);
    return [a, b ?? a];
  };
  return {
    reference,
    colors,
    fonts: dna.fonts.map((f) => ({ family: f.family, weights: weights(f.weight) })),
    radii: dna.radii.map((r) => parseFloat(r.radius)).filter((r) => Number.isFinite(r)),
    easings: dna.motion.easings.map((e) => e.value),
    files: files(dir),
    components: dna.components.filter((c) => c.html).map(componentName),
    parts: Object.fromEntries(
      dna.components.flatMap((c) => {
        const parts = c.html ? partsIn(dir, c.html) : null;
        return parts ? [[componentName(c), parts]] : [];
      }),
    ),
    quotes: quotesOf(dna).filter((q) => q.face !== null && q.name !== null),
    text: allText(dir, dna),
    pairs: inksOn(dna),
  };
}

/** The extraction, cut to what an agent writing a film needs to choose from. */
/**
 * The figures the page's text says, each with its sentence: an article's "40% less" or
 * "680,000 lines" live in paragraphs, not in stat blocks. Years and dates are left out.
 */
export function figuresIn(text: string): { value: string; said: string }[] {
  const out: { value: string; said: string }[] = [];
  const seen = new Set<string>();
  for (const sentence of text.split(/(?<=[.!?])\s+|\n+/)) {
    for (const m of sentence.matchAll(
      /(?<![\w.-])([$€£])?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s?(%|x|×|ms|k|K|M|B|\+)?(?![\w]|\.\d)/g,
    )) {
      const [value, currency, whole = "", decimals, unit] = m;
      // A figure has a unit, thousands, or many digits; a bare "5.5" or "4.0" is a version.
      const figure =
        !!currency || !!unit || whole.includes(",") || (!decimals && whole.length >= 4);
      if (!figure || /^(19|20)\d\d$/.test(value)) continue;
      if (seen.has(value)) continue;
      seen.add(value);
      out.push({ value, said: sentence.trim().slice(0, 140) });
      if (out.length >= 16) return out;
    }
  }
  return out;
}

/** What a film with no page is made from: what the person asked, and what they gave. */
function ownDigest(dir: string, dna: DnaLike) {
  const start = startOf(dir);
  return {
    ...(start ? { goal: start.goal, asked: start.asked } : {}),
    page: null,
    colors: { roles: roles(dna) },
    faces: dna.fonts.map((f) => `${f.family} ${f.weight} ${f.style}`),
    media: {
      videos: dna.media.videos.map((v) => ({
        src: v.file,
        label: v.label ?? "",
        size: `${String(v.w)}x${String(v.h)}`,
        seconds: v.seconds ?? null,
        poster: v.poster ? join(dir, v.poster) : null,
      })),
      images: dna.media.images.map((i) => ({
        src: i.file,
        label: i.alt,
        size: `${String(i.w)}x${String(i.h)}`,
        picture: join(dir, i.file ?? ""),
      })),
    },
  };
}

export function digest(dir: string) {
  const dna = readDna(dir);
  if (!hasPage(dir)) return ownDigest(dir, dna);
  const start = startOf(dir);
  const text = writtenText(dir);
  const figuresInText = figuresIn(text);
  return {
    ...(start ? { goal: start.goal, asked: start.asked } : {}),
    url: dna.url,
    board: join(dir, "board.png"),
    dna: join(dir, "dna.json"),
    // What the page says and how it feels, measured: what the brief is written from.
    reading: saysOf(dna, text, figuresInText.length),
    feel: feelOf(dna, text, entranceCurve(dna)),
    colors: { roles: roles(dna), ...(dna.colors as object) },
    type: dna.type.slice(0, 12).map((t) => ({
      tag: t.tag,
      family: t.family,
      size: t.size,
      weight: t.weight,
      leading: t.lineHeight,
      tracking: t.letterSpacing,
      sample: t.sample.slice(0, 90),
    })),
    radii: dna.radii.map((r) => r.radius),
    faces: dna.fonts.map((f) => `${f.family} ${f.weight} ${f.style}`),
    motion: {
      entrance: entranceCurve(dna),
      easings: dna.motion.easings.slice(0, 10).map((e) => e.value),
      durations: dna.motion.durations.slice(0, 8).map((d) => d.value),
      reveals: dna.motion.reveals.slice(0, 6),
    },
    content: dna.content,
    figuresInText,
    components: dna.components
      .filter((c) => c.html)
      .map((c) => ({
        component: componentName(c),
        size: `${String(c.w)}x${String(c.h)}`,
        text: c.text.slice(0, 120),
        picture: c.png && join(dir, c.png),
        // A copy unlike the page's picture says so, with a picture of the copy: the page's picture
        // is often another state of a component that animates itself, and the copy the better one.
        ...(c.likeness && c.likeness.score < LIKE
          ? {
              differs: `Its copy and the page's picture differ (${String(Math.round(c.likeness.score * 100))}% alike). Often the page's picture caught it in another state (a demo that plays by itself, a menu open, a zoom) and the copy is whole. Look at the copy's own picture${c.copy ? ` (${join(dir, c.copy)})` : ""}: if it reads well, use the component, the part that acts. Use the page's picture only if the copy is broken (lost layout, missing paint).`,
            }
          : {}),
        ...(() => {
          const html =
            c.html && existsSync(join(dir, c.html))
              ? readFileSync(join(dir, c.html), "utf8")
              : null;
          if (html === null) return {};
          const parts = partsOf(html);
          // What its HTML lets an act do, naming the lines to point at.
          const can = canDo(html, parts, c);
          const more = parts.lines.length - LINES_SHOWN;
          return {
            parts: {
              ...parts,
              lines: parts.lines.slice(0, LINES_SHOWN),
              ...(more > 0
                ? {
                    more: `${String(more)} more lines, in reading order after these; "can" names the ones its acts use, and any line of its HTML copy can be pointed at.`,
                  }
                : {}),
            },
            ...(can.length ? { can } : {}),
          };
        })(),
      })),
    media: {
      logo: dna.measured?.logo ?? null,
      ...(dna.media.logoMotion
        ? {
            logoMoving: {
              src: dna.media.logoMotion,
              note: "The page's logo moves (it is animated in the page). This is it recorded as it moves, on the page's ground, looping: show the logo with a video of this src, not logo.svg.",
            },
          }
        : {}),
      images: dna.media.images
        .filter((i) => i.file)
        .map((i) => ({ src: i.file, size: `${String(i.w)}x${String(i.h)}`, alt: i.alt })),
      svgs: dna.media.svgs.map((s) => ({
        src: s.file,
        size: `${String(s.w)}x${String(s.h)}`,
        count: s.count,
      })),
      videos: dna.media.videos.flatMap((v) =>
        v.file
          ? [
              {
                src: v.file,
                size:
                  v.w > 0
                    ? `${String(v.w)}x${String(v.h)}`
                    : `${String(v.natural?.[0] ?? 0)}x${String(v.natural?.[1] ?? 0)}, hidden on the page at this width`,
                seconds: v.seconds ?? null,
                poster: v.poster ? join(dir, v.poster) : null,
              },
            ]
          : [],
      ),
      // What the page's videos and canvases showed when it was read, and the clip a canvas was
      // recorded into as it played: a film shows it moving, as a video.
      moving: dna.components
        .filter((c) => !c.html && c.png)
        .map((c) => {
          const clip = dna.media.videos.find((v) => v.file === `videos/${c.kind}-${c.id}.mp4`);
          return {
            what: c.kind,
            size: `${String(c.w)}x${String(c.h)}`,
            picture: join(dir, c.png ?? ""),
            ...(clip?.file ? { plays: clip.file } : {}),
          };
        }),
    },
    screens: (dna.screens ?? []).map((s) => ({ picture: join(dir, s.file), heading: s.heading })),
  };
}

/** Puts an extraction where the renderer serves it: public/films/<name>/. */
export function stageReference(workDir: string, publicDir: string, name: string) {
  const from = referenceDir(workDir, name);
  if (!existsSync(from))
    throw new Error(`There is no extraction "${name}". Run extract_reference first.`);
  const to = join(publicDir, "films", name);
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

export type FilmCheck =
  | { ok: true; film: Film; seconds: number; notes: string[] }
  | { ok: false; errors: { path: string; message: string }[] };

/** Validates a film against its extraction; or a sketch, which is a film of one moment. */
export function checkFilm(
  workDir: string,
  input: unknown,
  as: "film" | "sketch" = "film",
): FilmCheck {
  const reference =
    input &&
    typeof input === "object" &&
    "reference" in input &&
    typeof input.reference === "string"
      ? input.reference
      : null;
  const dir = reference ? referenceDir(workDir, reference) : null;
  if (!reference || !dir || !existsSync(join(dir, "dna.json"))) {
    return {
      ok: false,
      errors: [
        {
          path: "reference",
          message: `No extraction "${String(reference)}". Run extract_reference first.`,
        },
      ],
    };
  }
  const r = validateFilm(input, filmFacts(dir, reference), as);
  if (!r.ok) return r;
  const music = r.film.sound.music;
  if (music && (!isAbsolute(music) || !existsSync(music))) {
    return {
      ok: false,
      errors: [
        {
          path: "sound.music",
          message: `No file at ${music}. Give the full path of the track the person gave you.`,
        },
      ],
    };
  }
  const order = outOfOrder(dir, r.film);
  if (order.length) return { ok: false, errors: order };
  return {
    ok: true,
    film: r.film,
    seconds: Math.round((filmTimeline(r.film).duration / r.film.fps) * 10) / 10,
    notes: [...unlike(dir, r.film), ...pictured(dir, r.film)],
  };
}

/**
 * Messages that arrive out of the order they were said. A conversation is read top to bottom: a
 * message that arrives, is written or answers (add, write, swap) while a message said after it
 * is already there makes the product do what it never does. The messages after it arrive later.
 */
function outOfOrder(dir: string, film: Film): { path: string; message: string }[] {
  const errors: { path: string; message: string }[] = [];
  const said = new Map<string, ReturnType<typeof timelinesOf>>();
  const talks = (component: string) => {
    let c = said.get(component);
    if (!c) {
      const file = join(dir, "components", `${component}.html`);
      c = existsSync(file) ? timelinesOf(readFileSync(file, "utf8")) : [];
      said.set(component, c);
    }
    return c;
  };
  const norm = (t: string) => t.replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
  const holds = (row: string[], line: string) => {
    const l = norm(line);
    return row.some((x) => {
      const y = norm(x);
      return y === l || (l.length >= 6 && y.includes(l)) || (y.length >= 6 && l.includes(y));
    });
  };
  type Node = { type: string; component?: string; acts?: unknown[]; children?: Node[] };
  type Act = { do: string; at: number; line?: string; text?: string; to?: string; near?: string };
  const lineOf = (a: Act) =>
    a.do === "add" ? a.line : a.do === "write" ? a.text : a.do === "swap" ? (a.near ?? a.to) : null;
  const verb = { add: "arrives", write: "is written", swap: "changes" } as Record<string, string>;
  film.scenes.forEach((scene, i) => {
    const walk = (list: Node[], at: string) => {
      list.forEach((n, k) => {
        const q = `${at}.${String(k)}`;
        if (n.children) walk(n.children, `${q}.children`);
        if (n.type !== "component" || !n.component || !n.acts) return;
        const acts = n.acts as Act[];
        for (const { rows: down, newest } of talks(n.component)) {
          // Read from the oldest: a feed of the newest first is read from its bottom.
          const rows = newest === "down" ? down : [...down].reverse();
          // When each message is first there: when it is added, or from the start.
          const arrives = rows.map((row) => {
            const adds = acts.filter((a) => a.do === "add" && a.line && holds(row, a.line));
            return adds.length ? Math.min(...adds.map((a) => a.at)) : 0;
          });
          acts.forEach((a, j) => {
            const line = lineOf(a);
            // A line said whole in a message names it before a message that only quotes it.
            const r = !line
              ? -1
              : rows.findIndex((row) => row.some((x) => norm(x) === norm(line))) >= 0
                ? rows.findIndex((row) => row.some((x) => norm(x) === norm(line)))
                : rows.findIndex((row) => holds(row, line));
            if (r < 0) return;
            const later = rows.findIndex((_, x) => x > r && (arrives[x] ?? 0) <= a.at);
            if (later < 0) return;
            const name = (x: number) =>
              `"${(rows[x]?.find((l) => l.length > 12) ?? rows[x]?.[0] ?? "").slice(0, 40)}"`;
            errors.push({
              path: `${q}.acts.${String(j)}`,
              message: `${n.component} ${newest === "down" ? "is a conversation, newest at the bottom" : "is a feed, newest at the top"}: its messages are in the order they were said. Here ${name(r)} ${verb[a.do] ?? "acts"} while ${name(later)}, said after it, is already there: nothing new comes between two messages, and a reply can't come before what it answers. Make it the newest to arrive (add the ones said after it later than frame ${String(a.at)}), or act on the newest.`,
            });
          });
        }
      });
    };
    walk(scene.children as Node[], `scenes.${String(i)}.children`);
  });
  return errors;
}

/**
 * The components a film plays from their HTML whose copy came out unlike the page: allowed, as
 * the camera may only show the part that matches, but said every time, so it is looked at.
 */
function unlike(dir: string, film: Film): string[] {
  const scores = new Map(
    readDna(dir).components.map((c) => [componentName(c), c.likeness?.score ?? null]),
  );
  const used = new Set<string>();
  const walk = (nodes: unknown[]) => {
    for (const n of nodes as { type?: string; component?: string; children?: unknown[] }[]) {
      if (n.type === "component" && n.component) used.add(n.component);
      if (n.children) walk(n.children);
    }
  };
  for (const s of film.scenes) walk(s.children);
  return [...used].flatMap((c) => {
    const score = scores.get(c);
    return score != null && score < LIKE
      ? [
          `"${c}" differs from the page's picture (${String(Math.round(score * 100))}% alike). Check it on the sheet: whole and readable is right, even in another state than the page's picture.`,
        ]
      : [];
  });
}

/**
 * Components a film shows as their picture although their HTML copy exists: the picture can't
 * act and reads as a screenshot. Said every time, since the component is what a film is for.
 */
function pictured(dir: string, film: Film): string[] {
  const copies = new Set(
    readDna(dir)
      .components.filter((c) => c.html)
      .map(componentName),
  );
  const found = new Set<string>();
  const walk = (nodes: unknown[]) => {
    for (const n of nodes as { type?: string; src?: string; children?: unknown[] }[]) {
      const m = n.type === "image" && n.src ? /^components\/(.+)\.png$/.exec(n.src) : null;
      if (m?.[1] && copies.has(m[1])) found.add(m[1]);
      if (n.children) walk(n.children);
    }
  };
  for (const s of film.scenes) walk(s.children);
  return [...found].map(
    (c) =>
      `"${c}" is shown as its picture, a screenshot that can't act. Its HTML copy exists: show it as the component "${c}" and give it acts (build, write, press, type, scroll), unless its copy is broken.`,
  );
}

/** Text for the agent: how a film is put together. */
export const FILM_GUIDE = `A film is made only from the extraction: the page's colors, faces, corners, curves, media, components and words. Nothing of ours.

Read the brand first. Before anything is drawn, propose_angles: two or three readings of what the film says, each a sentence with the page's own words, different enough to be different films (another message, another audience, another thing to remember), and the person picks one. Then write it down with write_brief, carrying the angle they picked. The digest has the facts. content.hero and the sections' headings, in order, are the page's argument. reading.repeats and reading.phrases are the words it keeps saying; reading.asks is what it wants its visitor to do; reading.standsOn is how it backs its claims. feel is how the page looks and moves, measured (its pace, palette, type, density and corners), and feel.inFilm says what that means for the film. From them say what the page tells its visitor, to whom, what it promises and in what tone, each with the page's own words as evidence, and what the film must make the viewer notice. write_film refuses a film whose page has no brief. The brief comes back with every later answer: write each scene against it, and when the stills come, look for what it asks attention for.
The tone decides how the film moves: pick one to three from the list write_brief gives with its "tone" field, the strongest first. write_brief answers with how each of them moves; start from feel.inFilm, which is measured, and let the tone tune it.

Then propose_story: two storyboards of four to six beats, each beat one thing the viewer watches, made of the page's own components, images or words, its role (hook, product, proof, payoff) and the part of the angle it carries. They differ in what the viewer watches, not in wording. The person keeps one, reorders, removes or rewrites beats, and the film tells that story. Then propose_motion, before any film: the person picks how each beat moves from things they can watch. It takes every beat of the story they kept, in its order, each in two or three ways, every one a sketch: one scene, six seconds at most, made of that beat's own material, checked like a film and shown playing on one page.
- The ways of one beat differ in what happens: what acts, and how. Not one motion at three speeds or three camera moves. One stays closest to how the page itself moves (feel.inFilm); the others take a real step away. Each beat's sketch is that beat as it will play in the film, not a title card.
- The components are the product: animate the ones the person's story puts on screen, in the beats that put them there, and no more (propose_motion refuses any other): a film that carries every component is a salad. In a beat that puts a component on screen, every way shows it acting, with the camera close. Write the motion for each component instead of picking it from a list: read_component gives its tree, and the motion that fits it is in what it is already built to do. Rows that hold two states stacked (a dot and a check, one status and the next) cross from one to the other; a chart whose paths are drawable draws itself point by point; a carousel whose slots are transforms turns to the next slot; a figure rolls on wheels in the order its sum adds up; a tree unfolds level by level along its guide lines; a status ring fills toward its next state in the page's own colours. That is a "script" act: a few lines over the component's copy, run on every frame (see its fields). The listed acts (build, write, add, lift, swap, edit, press...) still serve, alone or under a script, but a proposal whose components all do list acts moves like every other film. Two scripts differ by what they do, said in their "what". Two ways of a beat that move the same are refused. Name each way by what the viewer sees happen ("rows-resolve").
- Give the person the link propose_motion returns and call wait_for_choice: they pick one way per beat on the page and send it. If they answer in the chat, choose records it, naming by id the way they picked for each beat.
- Then propose_ending: two or three ways the film closes, each a one-scene sketch made of the story's own material (its figure landing, what it showed settling into the logo, its last line with the domain, the product at rest), never on a button (a video can't be clicked) and never the way the brand's last film ended. The person picks one on its page (wait_for_choice with step "ending"; choose_ending for an answer in the chat).
- The film is their story, one scene per beat in its order, each moving the way they picked, then the ending they picked as the last scene (write_film refuses a film with another number of scenes, or where a component doesn't do the acts of its way), joined by handoffs, and the changes they asked for.
- After the draft, when the person wants one beat to move another way, redo_beat proposes new ways for that beat alone; every other beat and the ending stay.
- A brand's films don't repeat: a beat's first ways that open the way its last film opened are refused, and so are endings that close the way it closed.

Start from a concept, before any scene ("concept"): one sentence that says what the film shows happening, and the structure that tells it. Not what the page lists: what a person would remember. Read the page's components and words first and find the moment in them: the task its product finishes, the number it is proud of, the conversation its chat has, the thing that changes. Every scene serves that one idea; a scene that doesn't is cut. Two films of two pages should not look alike: the concept is where they differ.
Structures (pick the one the page's material can carry; write_film checks that the film does what its structure says; get_ideas has each with what it needs, and pictures of the moves):
- live-task: one real task done in the product from start to end, in several scenes: a field typed into, a button pressed, a row added, a status edited to done. The camera follows the work.
- zoom-through: each scene is inside a detail of the last: the camera dives into a row, a card or a word, and the next scene opens out of it (zoom, iris, grow).
- the-number: one figure of the page's carries the film: it counts up, its words orbit it, the product is shown producing it, and it returns at the end larger.
- conversation: the page's chat or messages tell the film, lines arriving one after another (write, type, add), short cuts to what each line causes.
- the-wall: many of the page's things at once (customers' logos, integrations, cards) in a wall the camera travels ("wall", or a marquee), then one of them made the story in the next scene.
- before-after: the same thing in two states, the change shown happening: a line edited, a state swapped, a word replaced.
- builds-itself: the product assembles in front of the viewer: its parts arrive, it is taken apart into its layers and put back, rows are added.
- one-word: one word of the page's swaps through its meanings on the beat, each swap cutting to the product doing that thing.

A film is a promo, not a tour of the page, and never slides.
- Open on a hook, in the first two seconds, that belongs to the concept: type alone on the ground filling the frame, a figure counting, a component's line being written, a word swapping on the beat. Not the same opening every time: choose it for this film. No logo, no navigation, no hero layout.
- Then one idea per scene, each told by the page's own material: what it is, what it does (its product pictures, videos and components), the proof (its figures, its customers).
- Close on the payoff, not on the hero again, and out of this film's own story: its figure landing, what it showed settling into the logo, its last line, the product at rest after it worked. Never a button in the last scene, pressed or standing still (write_film refuses both): a video can't be clicked, so a button at the end promises what it can't do. The call to action, when the film has one, is the page's own words and its domain, as type. Earlier, one of the page's buttons appears only in a scene that presses it. Each film of a brand, and each brand's film, ends its own way.
- Recompose, don't copy. Lift one thing out of a section and make it the scene: one card large, one figure huge. A scene that looks like a screenshot of the page is a tour.
- The product moves, and its content changes. Every product scene has its component acting, and acting toward the concept, not decorating it: its lines edited to other words of the page (edit), rows added (add), a part lifted out of it and shown large while the rest dims (lift), its layers taken apart in depth and put back (explode), besides build, write, type, press, scroll and swap. Typing and writing are one move among many: a film that only types is unfinished. Vary how things arrive (flat, in depth, from a side, growing from a detail, already there); don't bring every component in the same way.
- Keep something moving in every scene, layered: the camera pushes toward the detail while it acts, then pulls back; words swap; a video plays. One slow push on a still picture is not motion.
- No two scenes in a row with the same layout (headline left, picture right is one layout). Alternate type alone, product large, product with a line, proof.
- Rhythm: type scenes are short (1.5 to 3 s), product scenes longer (4 to 6 s). Vary them; a film of equal scenes reads as slides.
- Handoffs: never the same kind twice in a row, each chosen for what it says, not to tick a list (a film can live on two or three kinds that fit its concept): zoom dives into a detail that leads to the next scene; iris opens the next scene from the thing that leads to it; grow and morph carry a box that exists on both sides; cover and deck start a new chapter (deck when the two scenes are both product, as cards); blinds closes a section before a change of tone; whip is a fast jump between two things side by side, best on a beat; push and scroll move along.

Styles: a film has a style ("style"): the one that carries the ways the person picked for its beats, and the tone of the brief. A style's line wins over the promo's where they disagree (its pace, its handoffs, how much moves); the rest of the promo's still holds: a hook, the page's material, a payoff. write_film checks each style's rules. In every style the page's own material carries the film: its key visual (the hero picture, canvas or video the page opens on) appears, and pictures, videos and components acting fill at least a third of the scenes. A film of type alone is not a style, it is unfinished.
- promo: everything above.
- editorial: a launch told slowly. Large type in the page's display or serif face with lots of ground around it, one line per scene, scenes of 2.5 s or more (75 frames), entrances of 30 frames or more, the camera barely moving. Hand off only by cover, scroll, morph, grow, iris or deck.
- kinetic: the words are the show. Mostly type-alone scenes of 4 s or less (120 frames), words entering byWord or swapping steps (at least three such texts), scale and blur on landing, a whip, blinds or push on the beat. Product appears in flashes between the words.
- tour: the product being used. Components acting in most scenes (at least half show a component, picture or video), a field typed into or a button pressed, and the camera going close (scale 1.6 or more, in two scenes or more) to each thing as it acts, then pulling back. Few words, each naming what is shown.
- terminal: for developer products. The page's monospace face (the style is refused if the page has none). Letter by letter is a component's write act (on a code block, a command line) or type act (on a field); a plain text in the mono face can only enter byWord, word by word. Dark grounds from the page if it has them, quick cuts by push or whip. Look at a code component's picture first: one caught before its text appeared is blank, and a light component on a dark ground reads as a pasted card, so give it room or keep the scene light.

How it works:
- Scenes overlap: each hands off to the next with a transition, never a cut.
  - scroll: the page scrolls on, up or down.
  - push: the next scene pushes this one out sideways.
  - morph: a top-level box (with an id and a frame) travels to a top-level box of the next scene, taking its position, size, corners and fill; its children ride inside it and give way to the other box's children halfway. When both boxes hold the same one thing (the same component, video or picture, alone in its box), it is one thing travelling: it stays whole and keeps moving, never fading out and back. A component or video on screen in two scenes in a row must travel this way: a cut away from it and back is refused.
  - grow: a top-level box expands into the next scene, which is revealed inside it; its children ride inside and zoom through. Give "to" to land on a box of that scene, or none for the whole frame.
  - zoom: the camera dives into a point of this scene (focus) and the next scene opens out of it.
  - cover: the next scene slides over this one like a sheet, up or from the right, while this one sinks and darkens.
  - iris: the next scene opens in a circle from a point of this one (focus).
  - blinds: the next scene closes over this one in horizontal slats (slats, 3 to 12), top to bottom.
  - whip: a fast sideways whip, left or right, blurred by the speed; 8 to 30 frames.
  - deck: this scene sinks back and darkens like a card, and the next one is dealt over it from below.
- Vary the handoffs: a film of only scrolls is a page recording. Morph and grow need a box that makes sense on both sides: choose it from what the two scenes have in common.
- Length: a promo is 15 to 30 seconds. A scene's duration counts its transition out, and the next scene starts when that transition starts; write_film returns the total.
- format: "16:9" (default) is 1920x1080; "9:16" (stories, reels, shorts) is 1080x1920; "1:1" (feeds) is 1080x1080. All at 30 fps. Children without a frame are centered in a column; give a frame to place them. Keep text inside the safe area: 16:9 x 96..1824, y 54..1026; 9:16 x 64..1016, y 160..1680 (the bottom is under the app's own buttons); 1:1 x 80..1000, y 80..1000. Give a text's frame room for all its lines.
- 9:16 is not 16:9 cropped: stack instead of placing side by side, put the hook in the top third, set type larger against the narrower frame (a hook of 140 to 200px across 950px), one component at a time, and keep films to 15 to 25 seconds. Focus points and frames are in the format's own pixels; a focus left out is the center.
- Text: the page's own words, whole or any part of one of its sentences, in its faces at its weights, sizes from its type scale scaled up for video (an h1 of 56px is 96 to 120px here; a hook can go to 180px). Its color is the ink the page sets on that ground: colors.pairs says which ink the page writes on each color, picture and video ("media:<file>"). If the page writes white on its orange, a film's words on orange are white; write_film refuses an ink the page never puts there.
- byWord: a text's words enter one at a time, that many frames apart (4 to 8 reads well). steps swap its words in place, and with byWord the new words enter the same way.
- camera: moves over a scene, each with a frame to start, a duration, a scale (1 is the whole frame) and the point to move toward. Morph and grow carry boxes by their frames, so around them you keep the camera still yourself: a scene reached by one starts its camera only after the handoff's duration; a scene leaving by one has a last move back to scale 1 that ends before (scene duration - handoff duration). Point the focus at what should stay in frame: text the camera pushes past the edge is reported.
- path: moves an element over its scene, each move from where the last left it (x and y from its frame, scale for a click: 0.85 then back to 1). For a pointer or a bot of the page's going from one thing to the next; not for whole cards.
- A "ui" component is the product itself as the page draws it in HTML (its app window: sidebar, lists, rows), with any panel the page lays over it. It is the best material a page has: make it a scene, large and in depth, and bring it to life with its acts: a pointer pressing its rows and tabs, its lines written, its list scrolled, the camera going close to each as it happens. Show it whole from the first frame of its scene, or build it once; don't rebuild a panel it already carries from a separate component. Marked "differs", look at its copy's picture: it is usually whole, in another state than the page's picture.
- Changing a component's content: "edit" puts other words or figures the page says in place of one of its lines, in the line's own style (a status from Todo to Done, a price from monthly to yearly, a name); figures on both sides roll from one to the other. "add" makes one of its rows arrive: before the act the row isn't there, then it opens its place, pushing the rows after it, and drops in (a new message, a notification, an item). "lift" raises the part one of its lines belongs to (a row, a card, a button) out of the component, larger and with a shadow, while the rest dims behind; give "until" to settle it back. "explode" tips the component back and floats its layers apart in depth (sidebar, list, panel), then puts it back together flat: the product shown as what it is made of. "move" drags one of its rows to the place of another in the same list, a pointer holding it while the rows between make way (cursor: false and the list reorders by itself): priorities changing, a playlist reordered.
- Words and the product meeting: a text with "through" (a video or picture of the extraction) shows it only through its letters, the words as windows onto the page's key visual; give it a frame, one or two lines, large. A text with "becomes" travels into one of a component's lines in the same scene (the component by its id) and lands as it: the headline becomes the product's own words, a match cut. Bring the component in as the words travel.
- A "wall" fills its frame with the page's components (by name) and pictures (by path) in a grid of cells, leaning back by "tilt" degrees and sliding by "drift" pixels a frame, so the camera travels many things at once: customers, integrations, templates.
- What each component can do is listed with it ("can"), read from its HTML, naming the lines to point at: a list of rows (add, move, lift), things side by side (lift), fields (type), buttons (press), states the page stacks in one place (swap), figures that roll when edited (edit), a list it clips (scroll), layers (explode). Start from it when choosing what a component does: an act it lists has something real to act on. write and build work on any component, so they are not listed.
- Every act is something the product really does, in the order it does it, with the hand it is used with. Before an act, ask: would this happen like this in the product? A phone is touched, never clicked: nothing on a phone's screen gets a mouse pointer (press and move there take cursor: false). A conversation runs in time: messages arrive one after another at its newest end, a reply comes after what it answers, and no message arrives, is written or finishes thinking between two that are already there (write_film refuses it). The same for a feed of the newest first, at its top. A form is filled before it is sent; a status changes after what changes it; a total adds up from its lines. Nothing moves only to move: a motion that doesn't show the product doing something is left out.
- A component's acts, from its parts: "build" brings its pieces in one by one in reading order; "write" writes out one of its own lines letter by letter, with a caret; "type" fills one of its fields with the page's words; "press" presses one of its buttons, with a pointer that travels to it first (cursor: false for none). Only real fields can be typed into; any of its lines can be written. "spin" keeps the icon by one of its lines turning from the start (a loader by "Working"). "swap" changes a state the page stacks in one place (two children in the same grid cell): in the row that holds "near", every stack turns to the one that holds "to", so a dot becomes a check and a time becomes "Solved" when a pointer clicks the row; before the act it shows the other state. A component caught between two states is marked "differs": swap fixes it. "scroll" slides what the component clips (a chat, a list) until "to" sits in the middle; a component marked "differs" because its picture was scrolled is put right this way.
- "script": motion written for one component. Its code is the body of a function (t, f, $) run on every frame over the component's HTML copy; t is the act's progress 0..1 over its duration, f the scene's frame. Every frame starts from the page's state, so compute everything from t and f; nothing carries over. Find parts by their words ($.text("Queued")) or by selector inside the component ($.all("path[pathLength]")), and move them with $.set (opacity, translate, scale, rotate, clipPath, strokeDashoffset, color, background...), $.attr for SVG attributes, $.html to split a line into pieces (letters on wheels, words) and $.shape for a plain line, ring or highlight in the page's colours. Stagger with $.span(a, b) between scene frames, ease with $.ease.out or the page's own curve ($.ease.curve). What it shows is run and checked before anything renders: a frame that throws, words the page doesn't say (figures on their way to the page's own are fine), a script that changes nothing visible and a frame that renders differently twice are refused. No clock, randomness ($.noise(seed) is the same on every frame), network, window or document. Keep the house's taste: no 3D tilt, nothing that bounces.
- respell: a component's line with other capitals, only when the person asks (the page writes @alex, they want @Alex): same letters, same element and style. Never to change words.
- A phone: a box with "device": {"model": "iphone"} is an iPhone drawn by us, its frame the whole phone (about 1:2.06, so 460x950), its children on the screen from the screen's corner. Put the page's own phone screen in it as a component scaled to fill the screen (screen width = 0.944 x the phone's), with "island": false when that screen draws its own island. Never put a picture of a phone in it.
- Sound: effects are placed for you on what the film does (landings, swaps, counts, handoffs, writing and typing, presses, builds), so those moments are also where it is heard. "sounds" lists every effect there is and what it is for; there are no others. Leave the placed ones unless one doesn't fit: sound.swap changes the sound of one kind of moment in a scene (a deeper hit for its landing, a softer air for its handoff), and sound.add puts a sound where nothing sounds on its own (a hit as the logo lands, a riser into the closing). A few, chosen; never a sound on everything. Music only comes from the person: ask whether they have a track (their own, or one they licensed) and pass its full path as sound.music; without one the film has effects only. Never choose, download or make up music.
- Figures count: a text with a number and count counts up from zero to what the page says, keeping its format. Proof scenes are figures counting, customers' logos, and now and then a quote, not two cards side by side.
- Quotes are optional: use one only when it is short and says something the film doesn't (a customer's result, in their words), never as filler. Cut it to the part that lands (24 words at most; a text of more is refused), or show the page's own quote card when it is a card worth showing (colored, with a photo). content.quotes gives each quote's name, role and face (the person's photo or their company's logo): show the face and the name with the quote, in the same scene; write_film refuses a quote whose face is left out. Press a button that changes nothing visible (an already selected tab) and nothing shows. Let the camera be close when they happen; the sheet shows each act.
- A component's size is its size on the page times its scale; its frame only places it. Give it a scale that fills its frame: one that covers less than 60% of its frame is reported, small in its corner. An image fills its frame unless w and h say otherwise. Sizes in the digest are as the page shows them; the files may hold more pixels.
- Colors: only the page's, alpha allowed as #rrggbb/0.4. colors.roles names its ground, its text, its headings and its accent; the rest are ranked by area and by characters.
- A logo the page animates comes as media.logoMoving, a video of it moving that loops: when it is there, the logo in the film is that video, never the still logo.svg.
- A video plays from its scene's first frame and loops; "start" picks the second it starts from. Each video in media.videos has its size, length and a poster of what it shows.
- The page's own components come as HTML ("component"): real elements, rebuilt from the page, that the film can move, write into, press and recompose. That is what the tool is for, so product scenes show components acting, not pictures. Each also comes as a picture (components/<name>.png), only for looking, or for a copy that came out broken. A component marked "differs" was pictured by the page in another state than its copy, or its copy lost something: look at the copy's own picture to tell. The pictures of its videos and canvases are under media.moving; a canvas the page draws on as it plays was recorded, and "plays" is its clip in media.videos: show it as a video, moving, never as its still picture.
- motion.ease: use motion.entrance, the page's most used entrance curve, unless the digest shows a better one. motion.enter is its reveal (rise, blur, scale, duration).
- Stagger a box's children instead of timing each by hand.
- The numbers in this guide are where to start, not a recipe: change them when the concept asks for it.
- After write_film, render_stills; once its stills are clean it renders the film as a draft and opens its Look page in front of the person, playing. Tell them what the film does and ask what they would change; write it again and render the stills again as often as they ask. render_video is the final video in full quality: call it only when they ask for it. It asks them to approve, then renders.`;
