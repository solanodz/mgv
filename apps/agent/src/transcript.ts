// What is said in a video, word by word and with its times. The agent transcribes it with what it
// has, or the person gives a subtitle file: nothing here listens to anything. The person reads it,
// corrects it and picks how it is written on their film; a film shows it with <Captions>.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { Stretch } from "@repo/render";
import { soundFile, tidyCuts } from "./cuts.ts";
import { seal, sealed } from "./seal.ts";
import { writeWhole } from "./files.ts";

export const CAPTION_STYLES = ["plate", "pop", "plain"] as const;
export type CaptionStyle = (typeof CAPTION_STYLES)[number];

/** Times are in seconds of the video. */
export type Said = { text: string; from: number; to: number; sure?: number | undefined };

export const SaidWord = z.strictObject({
  text: z.string().trim().min(1).max(60).describe("The word, with its punctuation."),
  from: z.number().min(0).describe("When it starts, in seconds of the video."),
  to: z.number().min(0).describe("When it ends, in seconds of the video."),
  sure: z
    .number()
    .min(0)
    .max(1)
    .optional()
    .describe(
      "How sure the transcriber is of it, 0 to 1, when it says: the person checks the low ones.",
    ),
});

export type Transcript = {
  src: string;
  at: string;
  /** Each word's own time, or only each line's: from a subtitle file, no word is lit as it is said. */
  timed: "word" | "line";
  lines: Said[][];
  chosen?: Chosen;
};
type Chosen = {
  style: CaptionStyle;
  lines: Said[][];
  /** What they took out of the video, in seconds of it. */
  cuts?: Stretch[];
  at: string;
  by: "page" | "chat";
  seal?: string;
};

export const TranscriptChoice = z.strictObject({
  src: z.string().describe("The video, as add_transcript was given it."),
  style: z.enum(CAPTION_STYLES).describe("How the captions look: the one the person picked."),
  lines: z
    .array(z.string().trim().max(300))
    .max(3000)
    .optional()
    .describe(
      "Every line as the person left it, in order: an empty one has no caption, and the video still says it. Leave it out when they changed no words.",
    ),
  cuts: z
    .array(z.tuple([z.number().min(0), z.number().min(0)]))
    .max(2000)
    .optional()
    .describe(
      "What the person takes out of the video itself, picture and sound: every stretch, [from, to] in seconds of the video, from where the first word they don't want starts to where the last one ends. It replaces the ones before; [] puts everything back; left out, what they cut before stays. Never cut anything they didn't ask for.",
    ),
});

type Problem = { path: string; message: string };
type Checked<T> = ({ ok: true } & T) | { ok: false; errors: Problem[] };
const no = (path: string, message: string) => ({ ok: false as const, errors: [{ path, message }] });

const LONGEST = 5;
const WIDEST = 28;
const width = (words: Said[]) => words.reduce((n, w) => n + w.text.length + 1, -1);

/** Words as they are read on a film: a few at a time, breaking where the voice does. */
export function linesOf(words: Said[]): Said[][] {
  const phrases: Said[][] = [];
  let now: Said[] = [];
  words.forEach((w, i) => {
    now.push(w);
    const next = words[i + 1];
    const stops = /[.?!…]["”»)]?$/.test(w.text) || (/[,;:]$/.test(w.text) && now.length > 1);
    if (!next || stops || next.from - w.to > 0.5) {
      phrases.push(now);
      now = [];
    }
  });
  return phrases.flatMap((phrase) => {
    // Lines of a like length, rather than full ones and a word left alone.
    const parts = Math.max(Math.ceil(phrase.length / LONGEST), Math.ceil(width(phrase) / WIDEST));
    const each = width(phrase) / parts;
    const lines: Said[][] = [[]];
    for (const w of phrase) {
      const line = lines.at(-1) ?? [];
      const over = width([...line, w]) - each;
      if (line.length && lines.length < parts && over > (w.text.length + 1) / 2) lines.push([w]);
      else line.push(w);
    }
    return lines;
  });
}

/** Words shared over a stretch of time, the longer ones longer. */
function spread(texts: string[], from: number, to: number): Said[] {
  const all = texts.reduce((n, t) => n + t.length + 1, 0);
  let at = from;
  return texts.map((text) => {
    const start = at;
    at += ((to - from) * (text.length + 1)) / all;
    return { text, from: round(start), to: round(at) };
  });
}
const round = (n: number) => Math.round(n * 1000) / 1000;
const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** A line as the person wrote it: the words they kept keep their time, new ones take that of what they replace. */
export function retime(was: Said[], text: string): Said[] {
  const words = text.split(/\s+/).filter(Boolean);
  const first = was[0];
  const last = was.at(-1);
  if (!words.length || !first || !last) return [];
  if (words.length === was.length)
    return was.map((w, i) => ({ text: words[i] ?? w.text, from: w.from, to: w.to }));
  // The longest run of words both have, in order.
  const best = Array.from({ length: was.length + 1 }, () =>
    new Array<number>(words.length + 1).fill(0),
  );
  const same = (i: number, j: number) => plain(was[i]?.text ?? "") === plain(words[j] ?? "");
  const cell = (i: number, j: number) => best[i]?.[j] ?? 0;
  for (let i = was.length - 1; i >= 0; i--)
    for (let j = words.length - 1; j >= 0; j--) {
      const row = best[i];
      if (row)
        row[j] = same(i, j) ? cell(i + 1, j + 1) + 1 : Math.max(cell(i + 1, j), cell(i, j + 1));
    }
  const out: Said[] = [];
  let fresh: string[] = [];
  const settle = (until: number) => {
    if (!fresh.length) return;
    let from = out.at(-1)?.to ?? first.from;
    // No room between two words they kept: the one before gives some of its own.
    if (until - from < 0.08 * fresh.length) {
      const before = out.at(-1);
      if (before) {
        from = before.from + (until - before.from) / (fresh.length + 1);
        before.to = round(from);
      } else from = Math.min(from, until);
    }
    out.push(...spread(fresh, from, until));
    fresh = [];
  };
  let i = 0;
  let j = 0;
  while (j < words.length) {
    const w = was[i];
    if (w && same(i, j)) {
      if (!out.length && fresh.length && w.from - first.from < 0.08) {
        // Before the first word: they share its time.
        out.push(...spread([...fresh, words[j] ?? ""], w.from, w.to));
        fresh = [];
      } else {
        settle(w.from);
        out.push({ text: words[j] ?? w.text, from: w.from, to: w.to });
      }
      i++;
      j++;
    } else if (w && cell(i + 1, j) >= cell(i, j + 1)) i++;
    else {
      fresh.push(words[j] ?? "");
      j++;
    }
  }
  settle(last.to);
  return out;
}

const CLOCK = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/;
const seconds = (t: string) => {
  const [, h = "0", m = "0", s = "0", ms = "0"] = CLOCK.exec(t) ?? [];
  return Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms.padEnd(3, "0")) / 1000;
};

/** The lines of a subtitle file, .srt or .vtt, each word given a part of its line's time. */
export function readSubtitles(text: string): Said[][] {
  return text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .flatMap((block) => {
      const rows = block.split("\n");
      const at = rows.findIndex((r) => r.includes("-->"));
      const [a = "", b = ""] = (rows[at] ?? "").split("-->");
      if (at < 0 || !CLOCK.test(a) || !CLOCK.test(b)) return [];
      const words = rows
        .slice(at + 1)
        .join(" ")
        .replace(/<[^>]*>|\{\\[^}]*\}/g, "")
        .split(/\s+/)
        .filter(Boolean);
      return words.length ? linesOf(spread(words, seconds(a), seconds(b))) : [];
    });
}

/** The words, checked against the video they are said in. */
export function checkWords(words: Said[], long: number): Checked<{ words: Said[] }> {
  const last = words.at(-1);
  if (!last) return no("words", "There are no words: leave the transcript out if nobody talks.");
  if (last.from > long * 10)
    return no(
      "words",
      `Times are in seconds, and the video lasts ${String(long)}: these look like milliseconds.`,
    );
  const errors: Problem[] = [];
  const out: Said[] = [];
  words.forEach((w, i) => {
    const before = out.at(-1);
    const at = `words.${String(i)}`;
    if (w.to < w.from) errors.push({ path: at, message: `"${w.text}" ends before it starts.` });
    else if (w.from > long)
      errors.push({
        path: at,
        message: `"${w.text}" is said at ${String(w.from)} s, after the video ends (${String(long)} s).`,
      });
    else if (before && w.from < before.from)
      errors.push({
        path: at,
        message: `"${w.text}" is said before the word ahead of it: words go in the order they are said.`,
      });
    // Transcribers let one word run a little into the next.
    if (before && before.to > w.from) before.to = Math.max(before.from, w.from);
    out.push({ ...w, to: Math.min(Math.max(w.to, w.from), long) });
  });
  return errors.length ? { ok: false, errors: errors.slice(0, 8) } : { ok: true, words: out };
}

const file = (dir: string) => join(dir, "transcripts", "transcripts.json");
const statement = (t: Pick<Transcript, "src" | "at">, c: Omit<Chosen, "seal">) =>
  `transcript:${t.src}:${t.at}:${JSON.stringify([c.style, c.at, c.lines.map((l) => l.map((w) => [w.text, w.from, w.to])), ...(c.cuts?.length ? [c.cuts] : [])])}`;

export function transcriptsIn(dir: string): Transcript[] {
  if (!existsSync(file(dir))) return [];
  try {
    return (JSON.parse(readFileSync(file(dir), "utf8")) as Transcript[]).filter((t) =>
      existsSync(join(dir, t.src)),
    );
  } catch {
    return [];
  }
}
export const transcriptOf = (dir: string, src: string) =>
  transcriptsIn(dir).find((t) => t.src === src) ?? null;

function write(dir: string, one: Transcript) {
  mkdirSync(join(dir, "transcripts"), { recursive: true });
  // Each keeps its place: the captions' pages are numbered by it.
  const was = transcriptsIn(dir);
  const all = was.some((t) => t.src === one.src)
    ? was.map((t) => (t.src === one.src ? one : t))
    : [...was, one];
  writeWhole(file(dir), JSON.stringify(all, null, 2) + "\n");
}

/** Keeps what is said in a video. Given again, it takes the place of what was there, corrections too. */
export function saveTranscript(
  dir: string,
  src: string,
  timed: Transcript["timed"],
  lines: Said[][],
) {
  const one: Transcript = { src, at: new Date().toISOString(), timed, lines };
  write(dir, one);
  return one;
}

/** Records the words as the person left them, and the look they picked. */
export function saveTranscriptChoice(
  dir: string,
  input: unknown,
  by: "page" | "chat",
  /** How long the video lasts, in seconds. */
  long = Infinity,
): Checked<{ chosen: Chosen }> {
  const r = TranscriptChoice.safeParse(input);
  if (!r.success)
    return {
      ok: false,
      errors: r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  const { src, style, lines: texts, cuts: asked } = r.data;
  const t = transcriptOf(dir, src);
  if (!t) return no("src", `There is no transcript of "${src}": add_transcript first.`);
  if (texts && texts.length !== t.lines.length)
    return no(
      "lines",
      `There are ${String(t.lines.length)} lines, and ${String(texts.length)} came: give every one, empty when it isn't shown.`,
    );
  const lines = t.lines.map((l, i) => {
    const text = texts?.[i];
    return text === undefined || text === l.map((w) => w.text).join(" ") ? l : retime(l, text);
  });
  const wrong = asked?.findIndex(([from, to]) => to <= from || from >= long) ?? -1;
  if (wrong >= 0)
    return no(`cuts.${String(wrong)}`, "A cut ends after it starts, and starts inside the video.");
  const cuts = asked ? tidyCuts(asked, long) : (t.chosen?.cuts ?? []);
  const said = t.lines.flat();
  if (cuts.length && said.every((w) => isOut(w, cuts)))
    return no("cuts", "That takes out all that is said: keep something of the video.");
  const c = {
    style,
    lines,
    ...(cuts.length ? { cuts } : {}),
    at: new Date().toISOString(),
    by,
  };
  const chosen: Chosen = { ...c, ...(by === "page" ? { seal: seal(statement(t, c)) } : {}) };
  write(dir, { ...t, chosen });
  return { ok: true, chosen };
}

/** Whether a word went with what was cut: most of it is in there. */
export const isOut = (w: Said, cuts: Stretch[]) =>
  cuts.some(([from, to]) => (w.from + w.to) / 2 >= from && (w.from + w.to) / 2 < to);

/** What "cutside:brand" gives a film as `cuts`, by video: each file is still to be an address. */
export const cutsFor = (dir: string) =>
  transcriptsIn(dir).map(({ src, chosen }) => {
    const out = chosen?.cuts ?? [];
    const sound = soundFile(src, out);
    return { src, sound: out.length && existsSync(join(dir, sound)) ? sound : null, out };
  });

/** What the person chose, and whether it came from the page. */
export function chosenTranscript(dir: string, src: string): Chosen | null {
  const t = transcriptOf(dir, src);
  const c = t?.chosen;
  if (!t || !c) return null;
  return { ...c, by: c.by === "page" && sealed(statement(t, c), c.seal) ? "page" : "chat" };
}

/** The word being said, when the page has no color for it. */
const LIT = "#ffd84d";
/** The ground the captions' own plate has, and the darkest their outline gets. */
const PLATE = [10, 12, 20] as const;
const light = (rgb: readonly number[]) => {
  const [r = 0, g = 0, b = 0] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** The page's accent, lightened until a word in it reads on the captions' plate. */
export function captionAccent(color: string | null | undefined): string {
  const hex = /^#([0-9a-f]{6})/i.exec(color ?? "")?.[1];
  const parts = hex
    ? [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
    : (/^rgba?\(([^)]+)\)/i
        .exec(color ?? "")?.[1]
        ?.split(/[\s,/]+/)
        .slice(0, 3)
        .map(Number) ?? []);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return LIT;
  // A gray one would leave the word being said dimmer than the white ones around it.
  if (Math.max(...parts) - Math.min(...parts) < 48) return LIT;
  let rgb = parts;
  while ((light(rgb) + 0.05) / (light(PLATE) + 0.05) < 6)
    rgb = rgb.map((v) => Math.min(255, v + (255 - v) * 0.1 + 1));
  return `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
}

/** What "cutside:brand" gives a film as `captions`: the words as the person left them, by video. */
export function captionsFor(
  dir: string,
  look: { font: string; weight: number; accent: string | null },
) {
  return Object.fromEntries(
    transcriptsIn(dir).map((t) => [
      t.src,
      {
        src: t.src,
        style: t.chosen?.style ?? "plate",
        timed: t.timed,
        lines: (t.chosen?.lines ?? t.lines)
          .filter((l) => l.length)
          .map((l) => l.map(({ text, from, to }) => ({ text, from, to }))),
        font: look.font,
        weight: look.weight,
        accent: captionAccent(look.accent),
      },
    ]),
  );
}
