// What could go from a video of someone talking, worked out from when each word is said: long
// pauses, fillers, and what is said twice. They are proposals: the person takes each or leaves it.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { Stretch } from "@repo/render";

type Word = { text: string; from: number; to: number };

export type CutProposal = {
  kind: "pause" | "filler" | "repeat";
  /** The words it takes, by their place in the video: none for a pause. */
  words: number[];
  /** The pause it takes, by the word after it. */
  pause?: number;
};

/** Seconds without a word that are long to wait: people breathe in less. */
export const LONG_PAUSE = 0.7;

const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** Sounds made while thinking, in no language a word. */
const FILLER = /^(e+h+m*|e+j+m+|e{2,}m*|e+m+|u+h+|u+h*m+|m{2,}|h+m+|a+h*m+|a{2,}h*|er+m+|e+r{2,})$/;
/** Those that are a word too: only drawn out, or left hanging. */
const HANGING = /^(este|er|pues|bueno|like)$/;
/** Words people say twice on purpose. */
const TWICE = new Set(
  "no sí si yes yeah muy very really so ya ja ha je bye más more casi well poco nunca never always siempre todo gracias".split(
    " ",
  ),
);

/** Where one of the fillers is a word of the language spoken: "um" and "em" in Portuguese, "er" in German. */
function spoken(words: Word[]): Set<string> {
  const said = new Set(words.map((w) => plain(w.text)));
  return new Set([
    ...(["não", "uma", "você", "é"].some((w) => said.has(w)) ? ["um", "em"] : []),
    ...(["und", "nicht", "ist"].some((w) => said.has(w)) ? ["er"] : []),
  ]);
}

/** What the person could take out. Lines timed whole say nothing of their words: only pauses. */
export function proposeCuts(words: Word[], long: number, timed: "word" | "line"): CutProposal[] {
  const found: CutProposal[] = [];
  const taken = new Set<number>();
  if (timed === "word") {
    const theirs = spoken(words);
    const isFiller = (i: number) => {
      const text = words[i]?.text ?? "";
      const t = plain(text);
      return (
        (FILLER.test(t) && !theirs.has(t)) || (HANGING.test(t) && /(\.{2,}|…|-|–|—)$/.test(text))
      );
    };
    const fillers = words.flatMap((_, i) => (isFiller(i) ? [i] : []));
    const said = words.map((_, i) => i).filter((i) => !fillers.includes(i));
    const at = (k: number) => words[said[k] ?? -1];
    const same = (a: number, b: number) => {
      const [x, y] = [plain(at(a)?.text ?? ""), plain(at(b)?.text ?? "")];
      return x !== "" && x === y;
    };
    for (let k = 0; k < said.length; k++) {
      // The longest thing said over: the first time goes, with what was hummed in between.
      let n = Math.min(6, Math.floor((said.length - k) / 2));
      for (; n > 0; n--) {
        const again = at(k + n);
        const before = at(k + n - 1);
        if (!again || !before || again.from - before.to > 1.5) continue;
        if (!Array.from({ length: n }, (_, j) => same(k + j, k + n + j)).every(Boolean)) continue;
        const text = plain(at(k)?.text ?? "");
        if (n === 1 && (TWICE.has(text) || /\d/.test(text))) continue;
        break;
      }
      // A word left halfway and said again: "trab- trabajan".
      const [half, whole] = [at(k), at(k + 1)];
      if (!n && half && whole && /(-|–|—|\.{3}|…)$/.test(half.text)) {
        const start = plain(half.text);
        if (start.length > 1 && plain(whole.text).startsWith(start)) n = 1;
      }
      if (!n) continue;
      const [from, to] = [said[k] ?? 0, said[k + n] ?? 0];
      const all = Array.from({ length: to - from }, (_, j) => from + j);
      for (const i of all) taken.add(i);
      found.push({ kind: "repeat", words: all });
      k += n - 1;
    }
    for (const i of fillers) {
      if (taken.has(i)) continue;
      const one = found.find((f) => f.kind === "filler" && f.words.at(-1) === i - 1);
      if (one) one.words.push(i);
      else found.push({ kind: "filler", words: [i] });
      taken.add(i);
    }
  }
  for (let k = 0; k <= words.length; k++) {
    const from = words[k - 1]?.to ?? 0;
    const to = words[k]?.from ?? long;
    // Inside something that goes already, it goes with it.
    const within = taken.has(k - 1) && taken.has(k);
    // A film may end on a moment of silence.
    const least = k === words.length ? LONG_PAUSE + 0.4 : LONG_PAUSE;
    if (words.length && to - from > least && !within)
      found.push({ kind: "pause", words: [], pause: k });
  }
  const start = (p: CutProposal) => words[p.words[0] ?? p.pause ?? 0]?.from ?? long;
  return found.sort((a, b) => start(a) - start(b));
}

/**
 * The person's cuts as they are kept: in order, joined where they touch, inside the video, and on
 * the edges of a film's frames, thirty a second.
 */
export function tidyCuts(cuts: Stretch[], long: number): Stretch[] {
  const edge = (s: number) => Math.round((Math.round(s * 30) / 30) * 1e5) / 1e5;
  const out: Stretch[] = [];
  for (const [a, b] of [...cuts].sort((x, y) => x[0] - y[0])) {
    const [from, to] = [edge(Math.max(0, a)), edge(Math.min(b, long))];
    const last = out.at(-1);
    if (last && from - last[1] < 0.05) last[1] = Math.max(last[1], to);
    else if (to > from) out.push([from, to]);
  }
  return out;
}

export const secondsOf = (cuts: Stretch[]) =>
  Math.round(cuts.reduce((n, [from, to]) => n + to - from, 0) * 10) / 10;

/** The sound of a video with these cuts, beside its transcript: another cut is another file. */
export const soundFile = (src: string, cuts: Stretch[]) =>
  `transcripts/${src.replace(/[^a-z0-9]+/gi, "-")}-${createHash("sha256").update(JSON.stringify(cuts)).digest("hex").slice(0, 10)}.wav`;

/** Makes the sound each video needs for its cuts, and drops those of cuts that are no more. */
export async function makeSounds(
  dir: string,
  videos: { src: string; cuts: Stretch[] }[],
  make: (video: string, cuts: Stretch[], out: string) => Promise<boolean>,
): Promise<void> {
  const at = join(dir, "transcripts");
  const wanted = videos
    .filter((v) => v.cuts.length)
    .map((v) => ({ ...v, file: soundFile(v.src, v.cuts) }));
  if (existsSync(at))
    for (const f of readdirSync(at))
      if (f.endsWith(".wav") && !wanted.some((w) => w.file === `transcripts/${f}`))
        rmSync(join(at, f), { force: true });
  mkdirSync(at, { recursive: true });
  for (const w of wanted)
    if (!existsSync(join(dir, w.file))) await make(join(dir, w.src), w.cuts, join(dir, w.file));
}
