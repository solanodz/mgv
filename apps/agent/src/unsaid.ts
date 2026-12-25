// What a film says that its page doesn't. No check can tell a slip from what the person asked for,
// so nothing is refused here: the agent is told, and the person vouches for it when they approve.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { figuresIn, pageText } from "./film.ts";
import { startOf } from "./start.ts";
import { transcriptsIn } from "./transcript.ts";

export type Unsaid = {
  /** Figures the page doesn't give: the ones that make a false claim. */
  figures: string[];
  /** Lines whose words the page doesn't have together. */
  lines: string[];
};

/** How many looks a line is there for before it counts: what is typed or counts up passes by. */
const HELD = 3;

const wordsOf = (text: string) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’']/g, "")
    .match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}.,%$€£]*/gu)
    // Figures are looked at on their own: here one stands for any other.
    ?.map((w) => (/\d/.test(w) ? "#" : w.replace(/[.,]+$/, ""))) ?? [];

/** Three words in a row, the least that says something. */
const threes = (words: string[]) =>
  words.slice(2).map((w, i) => `${words[i] ?? ""} ${words[i + 1] ?? ""} ${w}`);

const numbersIn = (text: string) =>
  (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replaceAll(",", ""));

/** Compares the lines held on screen with every word there is to say. */
export function unsaidIn(looks: { lines?: string[] }[], known: string): Unsaid {
  const times = new Map<string, number>();
  for (const l of looks)
    for (const line of new Set(l.lines ?? [])) times.set(line, (times.get(line) ?? 0) + 1);
  const held = [...times].filter(([, n]) => n >= HELD).map(([line]) => line);
  const page = new Set(threes(wordsOf(known)));
  const numbers = new Set(numbersIn(known));
  const figures = new Set<string>();
  const lines: string[] = [];
  for (const line of held) {
    for (const f of figuresIn(line))
      if (numbersIn(f.value).some((n) => !numbers.has(n))) figures.add(f.value);
    const own = threes(wordsOf(line));
    // Half of it can be the join between two things the page does say.
    if (own.length && own.filter((t) => page.has(t)).length < own.length / 2) lines.push(line);
  }
  return { figures: [...figures], lines: lines.slice(0, 12) };
}

/** All a film of this page may say: the page's words, and what is said in the person's videos. */
export const knownWords = (dir: string, more: string[] = []): string =>
  existsSync(join(dir, "dna.json"))
    ? [
        pageText(dir),
        startOf(dir)?.asked ?? "",
        ...transcriptsIn(dir).flatMap((t) =>
          [t.lines, t.chosen?.lines ?? []].map((all) =>
            all.map((l) => l.map((w) => w.text).join(" ")).join(" "),
          ),
        ),
        ...more,
      ].join("\n")
    : more.join("\n");

/** Said in one list, figures first: they are what makes a claim false. */
export const inWords = (u: Unsaid): string[] => [
  ...u.figures.map((f) => `the figure ${f}`),
  ...u.lines.map((l) => `"${l}"`),
];
