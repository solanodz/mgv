// What is said in a video, for the person to read against it: the video plays with its captions
// on, each line is corrected in place, and they pick how the captions look on their film. The same
// words are how they cut the video: what they strike leaves it, and it plays here without it.
import { captionsPlace } from "@repo/video";
import { safeAreaFor } from "@repo/tokens";
import { stretches, type Stretch } from "./cuts.js";
import { baseCss, esc } from "./page.js";

type Word = { text: string; from: number; to: number; sure?: number | undefined };
export type TranscriptPageInput = {
  name: string;
  /** The video as the agent names it, and the file next to the page. */
  src: string;
  clip: string;
  width: number;
  height: number;
  timed: "word" | "line";
  lines: Word[][];
  /** Each line as the person left it, when they already sent it. */
  kept?: string[];
  /** Which transcript it is: what was changed over another one isn't brought back. */
  version: string;
  /** How long the video lasts. */
  seconds: number;
  /** What they already cut, in seconds of the video. */
  cuts?: Stretch[];
  /** What they could cut, each to take or to leave: words by their place, or a pause by the word after it. */
  proposals?: { kind: "pause" | "filler" | "repeat"; words: number[]; pause?: number }[];
  /** The other videos with captions, and their pages. */
  others?: { label: string; href: string }[];
  /** The page's own accent, readable on the captions' plate. */
  accent: string;
  style: string;
  faces: boolean;
  /** Where the film it was opened from is published: the captions show where they go on it. */
  apps?: string[];
};

/** Where the captions sit over the video, as <Captions> puts them on a film of its shape. */
function placeCss(i: TranscriptPageInput): string {
  const { width: w, height: h } = i;
  const at = captionsPlace(safeAreaFor(i.apps, w, h), w, h);
  if (!at) return `left: 7%; right: 7%; bottom: ${h > w ? "20%" : "14%"};`;
  const part = (n: number, of: number) => `${((n / of) * 100).toFixed(2)}%`;
  return `left: ${part(at.left, w)}; right: ${part(at.right, w)}; bottom: ${part(at.bottom, h)};`;
}

const STYLES = [
  { id: "plate", name: "Plate", says: "On a dark plate" },
  { id: "pop", name: "Pop", says: "Large, word by word" },
  { id: "plain", name: "Plain", says: "White, nothing else" },
];
/** Under this, the transcriber was guessing. */
const UNSURE = 0.6;
const clock = (s: number) =>
  `${String(Math.floor(s / 60))}:${(s % 60).toFixed(1).padStart(4, "0")}`;
/** Between two words, a pause worth showing: shorter ones are how people talk. */
const PAUSE = 0.5;
const secs = (n: number) => `${n.toFixed(1)} s`;

/** The words again, to strike: each one, each pause between them, and each line. */
function cutList(i: TranscriptPageInput): string {
  const all = i.lines.flat();
  const pause = (k: number) => {
    const long = (all[k]?.from ?? i.seconds) - (all[k - 1]?.to ?? 0);
    return long >= PAUSE
      ? ` <button type="button" class="p" data-p="${String(k)}" aria-pressed="false" tabindex="-1">${secs(long)} pause</button>`
      : "";
  };
  let n = 0;
  return i.lines
    .map((line, k) => {
      const from = line[0]?.from ?? 0;
      const words = line
        .map((w, j) => {
          const at = n++;
          const word =
            i.timed === "word"
              ? `<button type="button" class="w" data-w="${String(at)}" aria-pressed="false" tabindex="${j ? "-1" : "0"}">${esc(w.text)}</button>`
              : `<span class="w" data-w="${String(at)}">${esc(w.text)}</span>`;
          return `${at === 0 ? pause(0) : ""} ${word}${pause(at + 1)}`;
        })
        .join("");
      return `<li data-k="${String(k)}"><button type="button" class="at" aria-label="Play from ${clock(from)}">${clock(from)}</button><p class="words">${words}</p><button type="button" class="whole">Cut line</button></li>`;
    })
    .join("");
}

const KINDS = {
  pause: ["Long pauses", "Long pause"],
  filler: ["Fillers", "Filler"],
  repeat: ["Said twice", "Said twice"],
} as const;

/** What mgv found that could go. Nothing is cut until they take it. */
function ideas(i: TranscriptPageInput): string {
  const all = i.lines.flat();
  const list = i.proposals ?? [];
  if (!list.length) return "";
  const text = (from: number, to: number) =>
    esc(
      all
        .slice(Math.max(0, from), Math.max(0, to))
        .map((w) => w.text)
        .join(" "),
    );
  const groups = (["pause", "filler", "repeat"] as const).flatMap((kind) => {
    const of = list.flatMap((p, k) => (p.kind === kind ? [{ p, k }] : []));
    if (!of.length) return [];
    const items = of.map(({ p, k }) => {
      const first = p.words[0] ?? p.pause ?? 0;
      const last = p.words.at(-1) ?? first;
      const long = (all[first]?.from ?? i.seconds) - (all[first - 1]?.to ?? 0);
      const what =
        kind === "pause"
          ? `${secs(long)}${first > 0 ? `, after “${text(first - 2, first)}”` : ", before the first word"}`
          : `${text(first - 2, first)} <s>${text(first, last + 1)}</s> ${text(last + 1, last + (kind === "repeat" ? p.words.length + 2 : 3))}`;
      return `<li><button type="button" class="hear" data-i="${String(k)}" aria-label="Play it"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2v9.6l7.5-4.8z"/></svg></button><p>${what}</p><button type="button" class="take" data-i="${String(k)}" aria-pressed="false">Cut</button></li>`;
    });
    return [
      `<details${list.length <= 6 ? " open" : ""}><summary><b>${KINDS[kind][of.length > 1 ? 0 : 1]}</b>${of.length > 1 ? `<span>${String(of.length)}</span>` : ""}</summary>${of.length > 1 ? `<button type="button" class="all" data-kind="${kind}">Cut all</button>` : ""}<ul>${items.join("")}</ul></details>`,
    ];
  });
  return `<section class="ideas" aria-label="What you could cut"><h2>You could cut these</h2><p>Nothing goes unless you say so.</p>${groups.join("")}</section>`;
}

export function transcriptPage(i: TranscriptPageInput): string {
  const rows = i.lines
    .map((line, k) => {
      const text = i.kept?.[k] ?? line.map((w) => w.text).join(" ");
      const doubts = line.filter((w) => (w.sure ?? 1) < UNSURE).map((w) => w.text);
      const from = line[0]?.from ?? 0;
      return `<li data-k="${String(k)}"><button type="button" class="at" aria-label="Play from ${clock(from)}">${clock(from)}</button><div><input type="text" value="${esc(text)}" maxlength="300" placeholder="No caption here. The video still says it." aria-label="Line ${String(k + 1)}, at ${clock(from)}" autocomplete="off" spellcheck="true">${doubts.length ? `<p class="doubt">Not sure of: ${esc(doubts.join(", "))}</p>` : ""}<p class="gone" hidden></p></div></li>`;
    })
    .join("");
  const styles = STYLES.map(
    (s) =>
      `<label><input type="radio" name="style" value="${s.id}" ${s.id === i.style ? "checked" : ""}><span class="sample"><span class="cap ${s.id}"><span class="lit">Aa</span> Bb</span></span><b>${s.name}</b><i>${s.says}</i></label>`,
  ).join("");
  const unsure = i.lines.flat().filter((w) => (w.sure ?? 1) < UNSURE).length;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(i.name)}: captions</title>
<style>
  ${baseCss(i.faces)}
  main { max-width: 1180px; padding-top: 40px; padding-bottom: 40px; }
  h1 { font-size: 36px; } .concept { font-size: 17px; max-width: 62ch; }
  header a { color: var(--text); } .back { display: inline-flex; align-items: center; min-height: 36px; margin-bottom: 16px; padding: 0 14px; border: 1px solid var(--border); border-radius: 999px; font-size: 14px; text-decoration: none; } .back[hidden] { display: none; } .back:hover { border-color: var(--muted); }
  .both { margin-top: 24px; display: grid; grid-template-columns: minmax(0, var(--wide)) minmax(0, 1fr); gap: 40px; align-items: start; }
  .watch { position: sticky; top: 24px; }
  .screen { width: min(100%, calc((100svh - 390px) * ${(i.width / i.height).toFixed(4)})); min-width: 160px; margin: 0 auto; position: relative; overflow: hidden; border-radius: 14px; background: #000; container-type: inline-size; aspect-ratio: ${String(i.width)} / ${String(i.height)}; }
  .screen video { display: block; width: 100%; height: 100%; }
  .over { position: absolute; ${placeCss(i)} text-align: center; pointer-events: none; font-size: ${i.height > i.width ? "5.6cqw" : `${((5.6 * i.height) / i.width).toFixed(2)}cqw`}; }
  .cap { display: inline-block; font-family: var(--sans); font-weight: 700; line-height: 1.18; color: #fff; text-wrap: balance; } .cap:empty { display: none; }
  .cap.plate { padding: 0.34em 0.62em 0.4em; border-radius: 0.46em; background: rgb(10 12 20 / 0.84); }
  .cap.pop { font-size: 1.3em; text-transform: uppercase; -webkit-text-stroke: 0.16em #0a0c14; paint-order: stroke fill; }
  .cap.plain { text-shadow: 0 0.04em 0.1em rgb(0 0 0 / 0.75), 0 0 0.7em rgb(0 0 0 / 0.7); }
  .cap:not(.plain) .lit { color: ${esc(i.accent)}; } .cap .later { opacity: 0; }
  fieldset { margin: 16px 0 0; padding: 0; border: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; } legend { padding: 0; margin-bottom: 10px; font-weight: 500; }
  fieldset label { position: relative; display: grid; gap: 2px; padding: 8px; border: 1px solid var(--border); border-radius: 12px; cursor: pointer; }
  fieldset label:has(input:checked) { border-color: var(--text); background: var(--surface); } fieldset label:has(input:focus-visible) { outline: 2px solid var(--text); outline-offset: 2px; }
  fieldset input { position: absolute; opacity: 0; } fieldset b { margin-top: 6px; font-weight: 500; font-size: 14px; } fieldset i { font-style: normal; font-size: 12px; line-height: 1.35; color: var(--muted); }
  .sample { display: grid; place-items: center; height: 56px; border-radius: 7px; background: linear-gradient(135deg, #59606b, #2f3a4c); font-size: 19px; }
  ol { list-style: none; margin: 0; padding: 0; }
  li { display: grid; grid-template-columns: 62px minmax(0, 1fr); gap: 8px; align-items: start; padding: 3px 6px; border-radius: 10px; } li.now { background: var(--surface); }
  .at { min-height: 40px; padding: 0; border: 0; background: none; color: var(--muted); font: 400 12px/1 var(--mono); cursor: pointer; } .at:hover { color: var(--text); }
  li input { width: 100%; min-height: 40px; padding: 0 10px; border: 1px solid transparent; border-radius: 8px; background: none; color: var(--text); font: 400 16px/1.4 var(--sans); }
  li input:hover { border-color: var(--border); } li input:focus { outline: 0; border-color: var(--text); background: var(--bg); } li.changed input { border-color: #55554d; }
  .doubt { padding: 0 11px 6px; font-size: 13px; color: #f0b85a; } li.changed .doubt { display: none; }
  li .gone { padding: 0 11px 6px; font-size: 13px; color: var(--muted); } .gone button, .whole, .all, .take { min-height: 32px; padding: 0 10px; border: 1px solid var(--border); border-radius: 8px; background: none; color: var(--text); font: 500 13px/1 var(--sans); white-space: nowrap; cursor: pointer; } .gone button { margin-left: 6px; } :is(.gone button, .whole, .all, .take):hover { border-color: var(--muted); }
  li.out input { text-decoration: line-through; color: var(--muted); }
  /* What is written, or what is said: two things to change, never mixed. */
  .switch { max-width: 460px; margin-top: 24px; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 12px; background: var(--surface); } .switch button { min-height: 40px; border: 0; border-radius: 9px; background: none; color: var(--muted); font: 500 15px/1 var(--sans); cursor: pointer; } .switch button[aria-selected="true"] { background: #34342f; color: var(--text); } .switch span { margin-left: 6px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .means { margin: 0 6px 14px; font-size: 14px; color: var(--muted); } [role="tabpanel"][hidden] { display: none; }
  #cut ol li { grid-template-columns: 62px minmax(0, 1fr) auto; padding: 3px 6px; } #cut .at { min-height: 36px; } #cut ol :is(.at, .whole) { translate: 0 2px; } .words { padding: 4px 0; font-size: 16px; line-height: 1.75; } .whole { margin-top: 2px; border-color: transparent; color: var(--muted); } li.out .whole { color: var(--text); }
  #cut ol { user-select: none; -webkit-user-select: none; } .w { padding: 3px 1px; border: 0; border-radius: 5px; background: none; color: var(--text); font: inherit; } button.w { cursor: pointer; user-select: none; -webkit-user-select: none; } button.w:hover { background: #34342f; }
  .p { min-height: 26px; padding: 0 9px; border: 1px dashed #55554d; border-radius: 999px; background: none; color: var(--muted); font: 400 12px/1 var(--mono); cursor: pointer; user-select: none; -webkit-user-select: none; } .p:hover { color: var(--text); border-color: var(--muted); }
  .w.idea { box-shadow: inset 0 -2px #f0b85a; } .p.idea { border-color: #f0b85a; } .w.struck, .p.struck { color: #8a8981; text-decoration: line-through; text-decoration-color: var(--danger); text-decoration-thickness: 2px; box-shadow: none; } .p.struck { border-color: var(--danger); }
  .ideas { margin: 0 0 18px; padding: 16px; border: 1px solid var(--border); border-radius: 14px; } .ideas h2 { font: 500 16px/1.3 var(--sans); letter-spacing: 0; } .ideas > p { margin-top: 2px; font-size: 14px; color: var(--muted); }
  .ideas details { position: relative; margin: 12px 0 0; } .ideas summary { display: flex; align-items: center; gap: 6px; min-height: 36px; width: auto; padding-right: 110px; font: 400 14px/1 var(--sans); color: var(--text); } .ideas summary::before { content: ""; width: 6px; height: 6px; margin: 0 4px 0 2px; border: solid var(--muted); border-width: 0 1.5px 1.5px 0; rotate: -45deg; } .ideas details[open] summary::before { rotate: 45deg; } .ideas summary::-webkit-details-marker { display: none; } .ideas summary b { font-weight: 500; } .ideas summary span { color: var(--muted); }
  .all { position: absolute; right: 0; top: 2px; } .ideas details:not([open]) .all { display: inline-block; } .ideas ul { list-style: none; margin: 0; padding: 0; } .ideas li { grid-template-columns: 36px minmax(0, 1fr) auto; align-items: center; padding: 4px 0; font-size: 15px; } .ideas li p { overflow-wrap: anywhere; color: #c9c8c1; } .ideas s { color: var(--text); text-decoration-color: #f0b85a; text-decoration-thickness: 2px; } .ideas li.taken s { text-decoration-color: var(--danger); } .take { min-width: 76px; } .take[aria-pressed="true"] { color: var(--muted); }
  .hear { display: grid; place-items: center; width: 36px; height: 36px; padding: 0; border: 0; border-radius: 50%; background: var(--surface); color: var(--text); cursor: pointer; } .hear svg { width: 14px; height: 14px; fill: currentColor; } .hear:hover { background: #34342f; }
  .cutting fieldset { display: none; } @media (hover: none) { .mouse { display: none; } }
  .bar { position: sticky; bottom: 16px; z-index: 2; margin-top: 28px; display: flex; align-items: center; justify-content: space-between; gap: 12px 20px; padding: 12px 12px 12px 20px; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; box-shadow: 0 12px 40px rgb(0 0 0 / 0.45); }
  .bar p { font-size: 14px; color: var(--muted); } .bar p.bad { color: var(--danger); }
  .bar button, .copy button { flex: none; min-height: 44px; padding: 0 20px; border: 0; border-radius: 999px; background: var(--text); color: var(--bg); font: 500 15px/1 var(--sans); cursor: pointer; } .bar button:disabled { opacity: 0.4; cursor: default; }
  button:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
  .copy { margin-top: 16px; display: grid; gap: 10px; justify-items: start; } .copy[hidden] { display: none; } .copy textarea { width: 100%; min-height: 120px; padding: 12px; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 10px; font: 400 13px/1.5 var(--mono); }
  @media (max-width: 820px) { main { padding: 24px 16px 32px; } .both { grid-template-columns: minmax(0, 1fr); gap: 24px; } .watch { position: static; } .screen { width: min(100%, calc(62svh * ${(i.width / i.height).toFixed(4)})); } h1 { font-size: 30px; }
    .cutting .watch { position: sticky; top: 0; z-index: 3; margin: 0 -16px; padding: 8px 16px; background: var(--bg); } .cutting .screen { min-width: 0; width: min(100%, calc(28svh * ${(i.width / i.height).toFixed(4)})); } .switch { max-width: none; }
    #cut ol li { grid-template-columns: 44px minmax(0, 1fr) auto; } #cut .at { min-height: 40px; } .whole { margin: 0; } .words { padding: 2px 0; line-height: 2.2; } .w { padding: 6px 2px; } .p { min-height: 34px; } :is(.gone button, .whole, .all, .take) { min-height: 40px; } .hear { width: 40px; height: 40px; } .ideas li { grid-template-columns: 40px minmax(0, 1fr) auto; } .switch button { min-height: 44px; } .bar { gap: 10px 12px; padding-left: 14px; } .bar button { padding: 0 16px; } }
  /* In a sheet over the draft, which has its name and its way back. */
  .in-sheet :is(h1, .back) { display: none; } .in-sheet main { padding: 20px 24px 24px; } .in-sheet .concept { margin-top: 0; font-size: 15px; } .in-sheet .switch { margin-top: 16px; } .in-sheet .both { margin-top: 20px; gap: 28px; } .in-sheet main { --wide: ${i.height > i.width ? "300px" : "420px"} !important; }
  @media (max-width: 820px) { .in-sheet main { padding: 16px; } }
</style><script>if (parent !== window) document.documentElement.classList.add("in-sheet");</script></head><body><main style="--wide: ${i.height > i.width ? "340px" : "560px"}">
  <form id="choice" novalidate>
  <header><a class="back" hidden>Back to the film</a><h1>Check the captions</h1><p class="concept">This is what is said in your video. Correct how it is written, or cut what you don't want in the video.${unsure ? ` ${unsure === 1 ? "One word was" : `${String(unsure)} words were`} hard to hear: look at the lines that say so.` : ""}</p>${i.others?.length ? `<p class="note">Other videos: ${i.others.map((o) => `<a href="${esc(o.href)}">${esc(o.label)}</a>`).join(", ")}</p>` : ""}</header>
  <div class="switch" role="tablist" aria-label="What to change"><button type="button" role="tab" id="tab-write" aria-controls="write" aria-selected="true">Captions</button><button type="button" role="tab" id="tab-cut" aria-controls="cut" aria-selected="false" tabindex="-1">Cut the video${i.proposals?.length ? `<span aria-label="${String(i.proposals.length)} ideas">${String(i.proposals.length)}</span>` : ""}</button></div>
  <div class="both">
    <div class="watch">
      <div class="screen"><video src="${esc(i.clip)}" controls playsinline preload="auto"></video><div class="over"><span class="cap"></span></div></div>
      <fieldset><legend>How they look</legend>${styles}</fieldset>
    </div>
    <div>
      <div id="write" role="tabpanel" aria-labelledby="tab-write"><p class="means">Changes only what is written. Empty a line and it has no caption: the video still says it.</p><ol>${rows}</ol></div>
      <div id="cut" role="tabpanel" aria-labelledby="tab-cut" hidden><p class="means">${i.timed === "word" ? "Click a word to strike it<span class='mouse'>, or drag over several</span>. What you strike leaves the video, picture and sound." : "Cut a line and it leaves the video, picture and sound."} Play the video to hear it without them.</p>${ideas(i)}<ol>${cutList(i)}</ol></div>
      <div class="copy" hidden><textarea readonly aria-label="Your captions, to paste in the chat"></textarea><button type="button">Copy</button></div>
      <div class="bar"><p role="status">Click a time to hear that line.</p><button type="submit">Send to your agent</button></div>
    </div>
  </div>
  </form>
</main>
<script>
(() => {
  const SRC = ${JSON.stringify(i.src).replaceAll("<", "\\u003c")}, TIMED = ${JSON.stringify(i.timed)};
  const LINES = ${JSON.stringify(i.lines.map((l) => l.map(({ text, from, to }) => ({ text, from, to })))).replaceAll("<", "\\u003c")};
  const LONG = ${String(i.seconds)}, CUTS = ${JSON.stringify(i.cuts ?? [])}, IDEAS = ${JSON.stringify(i.proposals ?? [])}, VERSION = ${JSON.stringify(i.version)};
  const stretches = ${stretches.toString()};
  const form = document.getElementById("choice"), video = form.querySelector("video"), cap = form.querySelector(".over .cap");
  const rows = [...form.querySelectorAll("#write li")], fields = rows.map((r) => r.querySelector("input")), send = form.querySelector(".bar button"), said = form.querySelector(".bar p"), copy = form.querySelector(".copy");
  const lines = [...form.querySelectorAll("#cut ol li")], marks = [...form.querySelectorAll("#cut .w")], gaps = [...form.querySelectorAll("#cut .p")];
  // The draft it was opened from: its address is always its last version's.
  const from = new URLSearchParams(location.search).get("back") || "", back = form.querySelector(".back");
  if (/^[0-9a-f]{32}$/.test(from)) { back.href = "../" + from + "/"; back.hidden = false; }
  for (const a of form.querySelectorAll("header .note a")) a.search = "?back=" + (back.hidden ? "" : from);
  const was = LINES.map((l) => l.map((w) => w.text).join(" "));
  const words = (t) => t.split(/\\s+/).filter(Boolean);
  const WORDS = LINES.flat(), START = []; LINES.reduce((n, l, k) => { START[k] = n; return n + l.length; }, 0);
  const style = () => form.elements.style.value;

  // ── What is cut: words and pauses, by their place ──
  const inside = (t, list) => list.some(([a, b]) => t >= a && t < b);
  const gap = (k) => [k ? WORDS[k - 1].to : 0, k < WORDS.length ? WORDS[k].from : LONG];
  let gone = new Set(), hush = new Set();
  const read = (list) => {
    gone = new Set(WORDS.flatMap((w, n) => inside((w.from + w.to) / 2, list) ? [n] : []));
    hush = new Set(gaps.flatMap((g) => { const k = Number(g.dataset.p), [a, b] = gap(k); return inside((a + b) / 2, list) && !(gone.has(k - 1) && gone.has(k)) ? [k] : []; }));
  };
  read(CUTS);
  const cutNow = () => JSON.stringify([[...gone].sort((a, b) => a - b), [...hush].sort((a, b) => a - b)]);

  // What isn't sent yet stays through a reload, and through a new draft.
  const key = "mgv-captions-" + SRC;
  let base = { lines: fields.map((f) => f.value), cut: cutNow(), style: style(), out: CUTS };
  const save = () => {
    const kept = { v: VERSION };
    fields.forEach((f, k) => { if (f.value !== base.lines[k]) (kept.lines ||= {})[k] = f.value; });
    if (cutNow() !== base.cut) kept.cut = cutNow();
    if (style() !== base.style) kept.style = style();
    try { if (Object.keys(kept).length > 1) sessionStorage.setItem(key, JSON.stringify(kept)); else sessionStorage.removeItem(key); } catch {}
  };
  try {
    const kept = JSON.parse(sessionStorage.getItem(key));
    if (kept && kept.v !== VERSION) sessionStorage.removeItem(key);
    else if (kept) {
      for (const [k, t] of Object.entries(kept.lines || {})) if (fields[k]) fields[k].value = t;
      if (kept.cut) { const [g, h] = JSON.parse(kept.cut); gone = new Set(g); hush = new Set(h); }
      if (kept.style) form.elements.style.value = kept.style;
    }
  } catch {}

  const say = (t, bad) => { said.textContent = t; said.className = bad ? "bad" : ""; };
  let outs = [];
  const amount = (n) => n.toFixed(1) + " s";
  const total = () => outs.reduce((n, [a, b]) => n + b - a, 0);
  const tell = () => {
    if (gone.size === WORDS.length) say("That cuts everything that is said. Keep something.", true);
    else if (outs.length) say("Cut " + amount(total()) + ". The video goes from " + amount(LONG) + " to " + amount(LONG - total()) + ".");
    else say("Click a time to hear that line.");
    send.disabled = gone.size === WORDS.length;
  };
  const taken = (p) => p.words.length ? p.words.every((n) => gone.has(n)) : hush.has(p.pause) || (gone.has(p.pause - 1) && gone.has(p.pause));
  const ideaWords = new Set(IDEAS.flatMap((p) => p.words)), ideaGaps = new Set(IDEAS.map((p) => p.pause));
  const flag = (el, on, idea) => { el.classList.toggle("struck", on); el.classList.toggle("idea", idea && !on); if (el.tagName === "BUTTON") el.setAttribute("aria-pressed", String(on)); };
  const mark = () => {
    rows.forEach((r, k) => {
      const mine = LINES[k].map((_, j) => START[k] + j), out = mine.filter((n) => gone.has(n)), all = out.length === mine.length;
      r.classList.toggle("changed", words(fields[k].value).join(" ") !== was[k]);
      r.classList.toggle("out", all); lines[k].classList.toggle("out", all);
      lines[k].querySelector(".whole").textContent = all ? "Put back" : "Cut line";
      const note = r.querySelector(".gone"); note.hidden = !out.length;
      if (out.length) {
        const b = document.createElement("button"); b.type = "button"; b.textContent = "Put back"; b.onclick = () => { for (const n of mine) gone.delete(n); cutChanged(); };
        note.replaceChildren(all ? "Cut from the video." : "Cut from the video: " + out.map((n) => WORDS[n].text).join(" ") + ".", b);
      }
      // As they corrected it, when it is word for word.
      const now = words(fields[k].value); mine.forEach((n, j) => { marks[n].textContent = now.length === mine.length ? now[j] : WORDS[n].text; });
    });
    marks.forEach((m, n) => flag(m, gone.has(n), ideaWords.has(n)));
    gaps.forEach((g) => { const k = Number(g.dataset.p); flag(g, hush.has(k) || (gone.has(k - 1) && gone.has(k)), ideaGaps.has(k)); });
    for (const b of form.querySelectorAll(".take")) { const on = taken(IDEAS[b.dataset.i]); b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "Put back" : "Cut"; b.closest("li").classList.toggle("taken", on); }
    for (const b of form.querySelectorAll(".all")) b.textContent = IDEAS.filter((p) => p.kind === b.dataset.kind).every(taken) ? "Put back" : "Cut all";
  };
  const cutChanged = () => {
    // As it came, until they change it.
    outs = cutNow() === base.cut ? base.out : stretches(WORDS, [...gone], [...hush], LONG);
    mark(); tell(); save(); paint();
  };
  const take = (p, on) => {
    for (const n of p.words) if (on) gone.add(n); else gone.delete(n);
    if (p.pause === undefined) return;
    if (on) hush.add(p.pause); else hush.delete(p.pause);
  };

  // ── The captions over the video ──
  let shown = "";
  const paint = () => {
    const t = video.currentTime;
    const left = LINES.map((l) => l.filter((w) => !inside((w.from + w.to) / 2, outs)));
    const k = left.findLastIndex((l) => l.length && l[0].from <= t), line = LINES[k], stay = left[k], next = left.slice(k + 1).find((l) => l.length);
    const on = line && t < Math.min(stay[stay.length - 1].to + 0.4, next ? next[0].from : Infinity);
    rows.forEach((r, j) => { r.classList.toggle("now", Boolean(on) && j === k); lines[j].classList.toggle("now", Boolean(on) && j === k); });
    const list = on ? words(fields[k].value) : [], look = style();
    // Same number of words, same times; else, along the line.
    const span = (j) => { const a = line[0].from, b = line[line.length - 1].to; return list.length === line.length ? [line[j].from, line[j].to] : [a + (b - a) * j / list.length, a + (b - a) * (j + 1) / list.length]; };
    const said = list.map((w, j) => ({ w, at: span(j) })).filter(({ at }) => !inside((at[0] + at[1]) / 2, outs));
    let lit = -1; if (TIMED === "word") said.forEach(({ at }, j) => { if (at[0] <= t) lit = j; });
    const now = look + k + said.map((x) => x.w).join(" ") + lit;
    if (now === shown) return; shown = now;
    cap.className = "cap " + look;
    cap.replaceChildren(...said.flatMap(({ w }, j) => { const s = document.createElement("span"); s.textContent = w; if (j === lit) s.className = "lit"; else if (look === "pop" && TIMED === "word" && j > lit) s.className = "later"; return j ? [" ", s] : [s]; }));
  };

  // ── Playing it, without what is cut ──
  let stop = 0;
  const skip = () => {
    if (video.paused || video.seeking) return;
    const t = video.currentTime, cut = outs.find(([a, b]) => t >= a - 0.01 && t < b - 0.03);
    if (stop && t >= stop) { stop = 0; video.pause(); }
    else if (cut && cut[1] >= LONG - 0.05) { stop = 0; video.pause(); }
    else if (cut) video.currentTime = cut[1];
  };
  const tick = () => { skip(); paint(); if (!video.paused) requestAnimationFrame(tick); };
  video.addEventListener("play", tick); for (const e of ["seeked", "pause", "loadeddata"]) video.addEventListener(e, paint);
  video.addEventListener("timeupdate", skip);
  const hear = (a, b) => { video.currentTime = Math.max(0, a); stop = Math.min(b, LONG); video.play().catch(() => {}); };
  // A line, or what is around it when it is cut: the join is what there is to hear.
  const hearLine = (k) => { const l = LINES[k], cut = lines[k].classList.contains("out") && outs.find(([a, b]) => (l[0].from + l[0].to) / 2 >= a && (l[0].from + l[0].to) / 2 < b); if (cut) hear(cut[0] - 1.5, cut[1] + 1.5); else hear(l[0].from + 0.01, l[l.length - 1].to + 0.15); };

  rows.forEach((r, k) => {
    r.querySelector(".at").onclick = () => hearLine(k); lines[k].querySelector(".at").onclick = () => hearLine(k);
    fields[k].onfocus = () => { if (video.paused) video.currentTime = LINES[k][0].from + 0.01; };
    fields[k].oninput = () => { mark(); paint(); save(); };
    // Enter goes on to the next line: it doesn't send what isn't finished.
    fields[k].onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); (fields[k + 1] || send).focus(); } };
    lines[k].querySelector(".whole").onclick = () => {
      const on = !lines[k].classList.contains("out");
      LINES[k].forEach((_, j) => { if (on) gone.add(START[k] + j); else gone.delete(START[k] + j); }); cutChanged();
    };
  });

  // ── Striking: a click for one, a drag for several ──
  const cut = document.getElementById("cut"), stops = [...cut.querySelectorAll("button.w, .p")];
  const isOn = (el) => el.classList.contains("struck");
  const put = (el, on) => {
    const w = el.dataset.w, k = Number(el.dataset.p);
    if (w !== undefined) { if (on) gone.add(Number(w)); else gone.delete(Number(w)); }
    else if (on) hush.add(k);
    else { hush.delete(k); // Between two words that are cut it goes with them: put back, so is the one after.
      if (gone.has(k - 1) && gone.has(k)) gone.delete(k); }
  };
  let drag = null;
  cut.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button || e.target.closest(".ideas, .at, .whole")) return;
    drag = { from: -1, on: true, gone: new Set(gone), hush: new Set(hush) };
    const el = e.target.closest("button.w, .p"); if (el) strike(el);
  });
  // From the first word it touches: it can start in the space between two.
  const strike = (el) => {
    const to = stops.indexOf(el); if (drag.from < 0) { drag.from = to; drag.on = !isOn(el); }
    gone = new Set(drag.gone); hush = new Set(drag.hush);
    for (const s of stops.slice(Math.min(drag.from, to), Math.max(drag.from, to) + 1)) put(s, drag.on);
    cutChanged();
  };
  cut.addEventListener("pointerover", (e) => { const el = drag && e.target.closest("button.w, .p"); if (el) strike(el); });
  addEventListener("pointerup", () => { drag = null; }); addEventListener("pointercancel", () => { drag = null; });
  cut.addEventListener("click", (e) => {
    const el = e.target.closest("button.w, .p"), idea = e.target.closest(".take, .hear"), all = e.target.closest(".all");
    // A mouse already struck it on its way down.
    if (el && !(e.detail && e.pointerType === "mouse")) { put(el, !isOn(el)); cutChanged(); }
    if (all) { const mine = IDEAS.filter((p) => p.kind === all.dataset.kind), on = !mine.every(taken); for (const p of mine) take(p, on); cutChanged(); }
    if (!idea) return;
    const p = IDEAS[idea.dataset.i];
    if (idea.classList.contains("take")) { take(p, !taken(p)); return cutChanged(); }
    // As it is now: with it, or without it.
    const [a, b] = p.words.length ? [WORDS[p.words[0]].from, WORDS[p.words[p.words.length - 1]].to] : gap(p.pause);
    hear(a - 1, b + 1.2);
  });
  cut.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key], at = stops.indexOf(e.target);
    if (step && at >= 0 && stops[at + step]) { e.preventDefault(); stops[at + step].focus(); }
  });

  // ── Captions, or the video ──
  const tabs = [...form.querySelectorAll("[role=tab]")];
  const view = (cutting) => {
    tabs.forEach((t, j) => { const on = Boolean(j) === cutting; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute("aria-controls")).hidden = !on; });
    form.classList.toggle("cutting", cutting);
  };
  tabs.forEach((t, j) => { t.onclick = () => view(j === 1); t.onkeydown = (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { view(j === 0); tabs[1 - j].focus(); } }; });

  form.addEventListener("change", () => { paint(); save(); });
  if (parent !== window) addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.isComposing) parent.postMessage("mgv:close", location.origin); });
  const offer = (body) => {
    copy.hidden = false; const box = copy.querySelector("textarea");
    box.value = "Captions of " + body.src + ", style " + body.style + ":\\n" + body.lines.map((l, k) => (k + 1) + ". " + (l || "(no caption, keep the video)")).join("\\n") + "\\n\\nCut from the video, in seconds: " + (body.cuts.map(([a, b]) => a.toFixed(2) + " to " + b.toFixed(2)).join(", ") || "nothing");
    copy.querySelector("button").onclick = async () => { box.select(); try { await navigator.clipboard.writeText(box.value); say("Copied. Paste it to your agent in the chat."); } catch { say("Select the text and copy it."); } };
    say("This page can't reach your agent now. Copy this and paste it in the chat.");
  };
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); video.pause();
    const body = { src: SRC, style: style(), lines: fields.map((f) => words(f.value).join(" ")), cuts: outs.map(([a, b]) => [Math.max(0, a), b]) };
    const sent = { lines: fields.map((f) => f.value), cut: cutNow(), style: style(), out: outs };
    if (!location.protocol.startsWith("http")) return offer(body);
    send.disabled = true; say("Sending…");
    try {
      const r = await fetch("choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), answer = await r.json().catch(() => null);
      if (r.ok && answer && answer.ok) { base = sent; save(); copy.hidden = true; say(outs.length ? "Sent. Your agent makes the film with these captions, and without what you cut." : "Sent. Your agent writes them on the film like this."); if (parent !== window) parent.postMessage("mgv:sent", location.origin); }
      else say(answer && answer.errors ? answer.errors.map((x) => x.message).join(" ") : "Your agent didn't take it. Try again.", true);
    } catch { offer(body); } finally { send.disabled = false; }
  });
  cutChanged();
})();
</script>
</body></html>`;
}
