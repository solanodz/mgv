// What is said in a video, for the person to read against it: the video plays with its captions
// on, each line is corrected in place, and they pick how the captions look on their film. The same
// words are how they cut the video: what they strike leaves it, and it plays here without it.
import { captionsPlace } from "@repo/video";
import { safeAreaFor } from "@repo/tokens";
import { choiceCss, CROSS, stepsCss, stepsHtml } from "./choice.js";
import { stretches, type Stretch } from "./cuts.js";
import { baseCss, esc } from "./page.js";
import { toolCss } from "./tool-css.js";
import { liveCss, liveScript } from "./live.js";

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
      return `<li data-k="${String(k)}"><button type="button" class="at" aria-label="Play from ${clock(from)}">${clock(from)}</button><p class="words">${words}</p><button type="button" class="key small whole">Cut line</button></li>`;
    })
    .join("");
}

const KINDS = {
  pause: ["Long pauses", "Long pause"],
  filler: ["Fillers", "Filler"],
  repeat: ["Said twice", "Said twice"],
} as const;

/** What Cutside found that could go. Nothing is cut until they take it. */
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
      return `<li><button type="button" class="key small only bare hear" data-i="${String(k)}" aria-label="Play it"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2v9.6l7.5-4.8z"/></svg></button><p>${what}</p><button type="button" class="key small take" data-i="${String(k)}" aria-pressed="false">Cut</button></li>`;
    });
    return [
      `<details${list.length <= 6 ? " open" : ""}><summary><b>${KINDS[kind][of.length > 1 ? 0 : 1]}</b>${of.length > 1 ? `<span>${String(of.length)}</span>` : ""}</summary>${of.length > 1 ? `<button type="button" class="key small bare all" data-kind="${kind}">Cut all</button>` : ""}<ul>${items.join("")}</ul></details>`,
    ];
  });
  return `<section class="ideas card" aria-label="What you could cut"><h2>You could cut these</h2><p>Nothing goes unless you say so.</p>${groups.join("")}</section>`;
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
      `<label class="look"><input type="radio" name="style" value="${s.id}" ${s.id === i.style ? "checked" : ""}><span class="sample"><span class="cap ${s.id}"><span class="lit">Aa</span> Bb</span></span><span><b>${s.name}</b><i>${s.says}</i></span></label>`,
  ).join("");
  const unsure = i.lines.flat().filter((w) => (w.sure ?? 1) < UNSURE).length;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(i.name)}: captions</title>
<style>
  ${baseCss(i.faces)}
  .tool main { max-width: none; } ${toolCss}${stepsCss}${choiceCss}${liveCss}
  .bar .steps + .back { margin-left: 4px; } .others { padding: 0 4px 16px; font-size: 13px; color: var(--muted); } .others a { color: var(--text); }
  .question { padding-bottom: 16px; }
  .both { display: grid; grid-template-columns: minmax(0, ${i.height > i.width ? "300px" : "1fr"}) minmax(0, 1fr); gap: 12px; align-items: start; }
  .watch { position: sticky; top: 1px; padding: 1px; }
  .screen { width: min(100%, calc((100dvh - 80px) * ${(i.width / i.height).toFixed(4)})); min-width: 160px; margin: 0 auto; position: relative; overflow: hidden; border-radius: 14px; background: #000; container-type: inline-size; aspect-ratio: ${String(i.width)} / ${String(i.height)}; }
  .screen video { display: block; width: 100%; height: 100%; }
  .over { position: absolute; ${placeCss(i)} text-align: center; pointer-events: none; font-size: ${i.height > i.width ? "5.6cqw" : `${((5.6 * i.height) / i.width).toFixed(2)}cqw`}; }
  .cap { display: inline-block; font-family: var(--sans); font-weight: 700; line-height: 1.18; color: #fff; text-wrap: balance; } .cap:empty { display: none; }
  .cap.plate { padding: 0.34em 0.62em 0.4em; border-radius: 0.46em; background: rgb(10 12 20 / 0.84); }
  .cap.pop { font-size: 1.3em; text-transform: uppercase; -webkit-text-stroke: 0.16em #0a0c14; paint-order: stroke fill; }
  .cap.plain { text-shadow: 0 0.04em 0.1em rgb(0 0 0 / 0.75), 0 0 0.7em rgb(0 0 0 / 0.7); }
  .cap:not(.plain) .lit { color: ${esc(i.accent)}; } .cap .later { opacity: 0; }

  /* What is written, or what is said: two things to change, never mixed. */
  .switch { display: inline-flex; gap: 2px; margin: 0 4px 12px; padding: 3px; border-radius: 9px; background: var(--well); } .tool .switch button { min-height: 32px; padding: 0 14px; border-radius: 7px; color: var(--muted); } .tool .switch button[aria-selected="true"] { background: var(--key); color: var(--text); } .switch span { margin-left: 6px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .means { padding: 4px 6px 10px; font-size: 13px; line-height: 1.45; color: var(--muted); }
  .lines ol { list-style: none; margin: 0; padding: 0; }
  .lines ol li { display: grid; grid-template-columns: 48px minmax(0, 1fr); gap: 4px; align-items: start; padding: 2px; border-radius: 9px; } .lines li.now { background: var(--well); }
  .tool .at { min-height: 36px; padding: 0; color: var(--muted); font: 400 13px/1 var(--sans); font-variant-numeric: tabular-nums; }
  .lines li input { width: 100%; min-height: 36px; padding: 0 10px; border: 1px solid transparent; border-radius: 9px; background: none; color: var(--text); font: 400 15px/1.45 var(--sans); }
  .lines li input:hover { background: var(--well); } .tool .lines li input:focus { outline: 0; border-color: var(--you); background: var(--well); } .lines li.changed .at { color: var(--you); }
  .doubt { padding: 0 11px 6px; font-size: 13px; color: #bdbcb4; } li.changed .doubt { display: none; }
  .lines li .gone { padding: 0 11px 6px; font-size: 13px; color: var(--muted); } .gone .key { margin-left: 6px; }
  .lines li.out input { text-decoration: line-through; color: var(--muted); }
  #cut ol li { grid-template-columns: 48px minmax(0, 1fr) auto; } #cut ol { user-select: none; -webkit-user-select: none; } .words { padding: 4px 0; font-size: 15px; line-height: 1.85; } .tool .whole { margin: 4px 4px 0 0; } .tool .whole:not(:hover) { background: none; color: var(--muted); } .lines li.out .whole { color: var(--text); }
  .tool .w { padding: 2px 1px; border-radius: 5px; font: inherit; } .tool button.w { user-select: none; -webkit-user-select: none; } .tool button.w:hover { background: var(--key); }
  .tool .p { min-height: 24px; padding: 0 8px; border-radius: 7px; background: var(--well); color: var(--muted); font-weight: 400; font-size: 12px; font-variant-numeric: tabular-nums; user-select: none; -webkit-user-select: none; } .tool .p:hover { background: var(--key); color: var(--text); }
  /* What could go is only underlined. What they strike is theirs, so it has their color. */
  .tool .w.idea { border-radius: 0; box-shadow: inset 0 -1.5px #94938b; } .p.idea { box-shadow: 0 0 0 1px #94938b; } .tool :is(.w, .p).struck { color: #94938b; text-decoration: line-through; text-decoration-color: var(--you); text-decoration-thickness: 2px; box-shadow: none; }

  .tool .ideas { margin-bottom: 12px; } .ideas h2 { padding: 2px 6px 0; font: 500 14px/1.4 var(--sans); letter-spacing: 0; } .ideas > p { padding: 0 6px; font-size: 13px; color: var(--muted); }
  .ideas details { position: relative; margin: 8px 0 0; } .ideas summary { display: flex; align-items: center; gap: 6px; min-height: 32px; width: auto; padding: 0 100px 0 6px; font: 400 13px/1 var(--sans); color: var(--text); } .ideas summary::before { content: ""; width: 5px; height: 5px; margin: 0 4px 0 2px; border: solid var(--muted); border-width: 0 1.5px 1.5px 0; rotate: -45deg; } .ideas details[open] summary::before { rotate: 45deg; } .ideas summary::-webkit-details-marker { display: none; } .ideas summary b { font-weight: 500; } .ideas summary span { color: var(--muted); }
  .tool .all { position: absolute; right: 6px; top: 2px; } .ideas ul { list-style: none; margin: 0; padding: 0 6px 0 2px; border-radius: 9px; background: var(--well); } .ideas li { display: grid; grid-template-columns: 28px minmax(0, 1fr) auto; gap: 6px; align-items: center; padding: 5px 0 5px 4px; font-size: 14px; line-height: 1.45; } .ideas li p { overflow-wrap: anywhere; color: #bdbcb4; } .ideas s { color: var(--text); text-decoration-color: #94938b; text-decoration-thickness: 2px; } .ideas li.taken s { text-decoration-color: var(--you); } .take { min-width: 72px; } .tool .take[aria-pressed="true"] { background: none; color: var(--muted); } .hear svg { fill: currentColor; stroke: none; }

  /* The side: how they look while they are read, and what is gone while it is cut. */
  .tool fieldset { margin: 0; min-width: 0; border: 0; display: grid; gap: 6px; } fieldset h2 { padding: 2px 2px 4px; font: 500 14px/1.4 var(--sans); letter-spacing: 0; }
  .look { position: relative; display: grid; grid-template-columns: 104px minmax(0, 1fr); gap: 12px; align-items: center; padding: 6px; border-radius: 9px; background: var(--well); cursor: pointer; transition: box-shadow 140ms var(--out), background-color 140ms ease; }
  .look:has(input:checked) { background: #1b2130; box-shadow: 0 0 0 2px var(--pick); } .look:has(input:focus-visible) { outline: 2px solid #6ea2ff; outline-offset: 3px; }
  .look input { position: absolute; opacity: 0; } .look b { display: block; font-weight: 500; font-size: 14px; line-height: 1.35; } .look i { font-style: normal; font-size: 13px; line-height: 1.35; color: var(--muted); }
  .sample { display: grid; place-items: center; height: 52px; border-radius: 6px; background: linear-gradient(135deg, #59606b, #2f3a4c); font-size: 18px; }
  .tool.cutting fieldset, .tool:not(.cutting) :is(.mine, .blank) { display: none; }
  .tool .screen + p { margin-top: 8px; }
  @media (hover: none) { .mouse { display: none; } } @media (hover: hover) { .look:not(:has(input:checked)):hover { background: var(--key); } }
  @media (max-width: 1240px) { .both { grid-template-columns: minmax(0, ${i.height > i.width ? "240px" : "0.8fr"}) minmax(0, 1fr); } }
  @media (max-width: 819px) { .both { grid-template-columns: minmax(0, 1fr); } .watch { position: static; } .screen { width: min(100%, calc(56svh * ${(i.width / i.height).toFixed(4)})); }
    .cutting .watch { position: sticky; top: 0; z-index: 3; margin: 0 -12px; padding: 8px 12px; background: var(--bg); } .cutting .screen { min-width: 0; width: min(100%, calc(28svh * ${(i.width / i.height).toFixed(4)})); }
    .switch { display: flex; margin: 0 0 12px; } .tool .switch button { flex: 1; min-height: 44px; } .lines li input { min-height: 44px; font-size: 16px; } .tool .at { min-height: 44px; } .words { line-height: 2.3; } .tool .w { padding: 6px 2px; } .tool .p { min-height: 34px; } .tool .whole { margin: 0; height: 44px; } .ideas li { grid-template-columns: 44px minmax(0, 1fr) auto; } .ideas summary { min-height: 44px; } .tool .all { top: 0; } }
  /* On the draft's own table, which has its name and its way back. */
  .in-sheet :is(.bar, .question h2) { display: none; } .in-sheet .tool.choice { padding-top: 8px; } .in-sheet .question { padding-top: 0; } .in-sheet .question p { margin-top: 0; } @media (max-width: 819px) { .in-sheet .tool.choice { padding-top: 12px; } }
</style><script>if (parent !== window) document.documentElement.classList.add("in-sheet");</script></head><body>
  <form id="choice" novalidate><div class="tool choice">
  <header class="bar"><h1>${esc(i.name)}</h1><p>Captions, ${secs(i.seconds)}</p>${stepsHtml(i.apps ? "Draft" : "Material")}<a class="key back" hidden>Back to the film</a></header>
  <main class="table"><header class="question"><h2>Check the captions</h2><p>This is what is said in your video. Correct how it is written, or cut what you don't want in the video.${unsure ? ` ${unsure === 1 ? "One word was" : `${String(unsure)} words were`} hard to hear: look at the lines that say so.` : ""}</p></header>
  ${i.others?.length ? `<p class="others">Other videos: ${i.others.map((o) => `<a href="${esc(o.href)}">${esc(o.label)}</a>`).join(", ")}</p>` : ""}
  <div class="switch" role="tablist" aria-label="What to change"><button type="button" role="tab" id="tab-write" aria-controls="write" aria-selected="true">Captions</button><button type="button" role="tab" id="tab-cut" aria-controls="cut" aria-selected="false" tabindex="-1">Cut the video${i.proposals?.length ? `<span aria-label="${String(i.proposals.length)} ideas">${String(i.proposals.length)}</span>` : ""}</button></div>
  <div class="both">
    <div class="watch"><div class="screen"><video src="${esc(i.clip)}" controls playsinline preload="auto"></video><div class="over"><span class="cap"></span></div></div></div>
    <div>
      <div id="write" role="tabpanel" aria-labelledby="tab-write"><div class="card lines"><p class="means">Changes only what is written. Empty a line and it has no caption: the video still says it.</p><ol>${rows}</ol></div></div>
      <div id="cut" role="tabpanel" aria-labelledby="tab-cut" hidden>${ideas(i)}<div class="card lines"><p class="means">${i.timed === "word" ? "Click a word to strike it<span class='mouse'>, or drag over several</span>. What you strike leaves the video, picture and sound." : "Cut a line and it leaves the video, picture and sound."} Play the video to hear it without them.</p><ol>${cutList(i)}</ol></div></div>
    </div>
  </div></main>
  <aside class="notes" aria-label="Your captions"><div class="stack">
    <fieldset class="card" aria-label="How they look"><h2>How they look</h2>${styles}</fieldset>
    <div class="card blank"><b>Nothing is cut</b>What you strike is listed here, and you can put it back.</div><ol class="mine" aria-label="Cut from the video"></ol>
    </div><div class="foot card"><div class="head"><span class="face" aria-hidden="true">${"<i></i>".repeat(9)}</span><p class="who"><b>Your agent</b> <span class="doing">is waiting for you</span></p></div><p class="said" role="status"></p>
      <div class="copy" hidden><textarea readonly aria-label="Your captions, to paste in the chat"></textarea><button type="button" class="key">Copy</button></div>
      <div class="feet"><p class="sum" aria-live="polite"></p><button class="key main send">Send</button></div></div></aside>
  </div></form>
<script>
(() => {${liveScript}
  const SRC = ${JSON.stringify(i.src).replaceAll("<", "\\u003c")}, TIMED = ${JSON.stringify(i.timed)};
  const LINES = ${JSON.stringify(i.lines.map((l) => l.map(({ text, from, to }) => ({ text, from, to })))).replaceAll("<", "\\u003c")};
  const LONG = ${String(i.seconds)}, CUTS = ${JSON.stringify(i.cuts ?? [])}, IDEAS = ${JSON.stringify(i.proposals ?? [])}, VERSION = ${JSON.stringify(i.version)};
  const stretches = ${stretches.toString()};
  const form = document.getElementById("choice"), video = form.querySelector("video"), cap = form.querySelector(".over .cap");
  const rows = [...form.querySelectorAll("#write li")], fields = rows.map((r) => r.querySelector("input")), tool = form.querySelector(".tool"), send = form.querySelector(".send"), said = form.querySelector(".said"), copy = form.querySelector(".copy");
  const lines = [...form.querySelectorAll("#cut ol li")], marks = [...form.querySelectorAll("#cut .w")], gaps = [...form.querySelectorAll("#cut .p")];
  // The draft it was opened from: its address is always its last version's.
  const from = new URLSearchParams(location.search).get("back") || "", back = form.querySelector(".back");
  if (/^[0-9a-f]{32}$/.test(from)) { back.href = "../" + from + "/"; back.hidden = false; }
  for (const a of form.querySelectorAll(".others a")) a.search = "?back=" + (back.hidden ? "" : from);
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
  const key = "cutside-captions-" + SRC;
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

  const say = (t, bad) => { said.textContent = t; said.className = bad ? "said bad" : "said"; };
  let outs = [];
  const amount = (n) => n.toFixed(1) + " s";
  const total = () => outs.reduce((n, [a, b]) => n + b - a, 0);
  const tell = () => {
    const fixed = fields.filter((f, k) => words(f.value).join(" ") !== was[k]).length;
    form.querySelector(".sum").textContent = outs.length ? amount(LONG) + " to " + amount(LONG - total()) : fixed ? fixed + (fixed > 1 ? " lines" : " line") + " corrected" : "As they were heard";
    agent.again();
    if (gone.size === WORDS.length) say("That cuts everything that is said. Keep something.", true); else say("");
    send.disabled = gone.size === WORDS.length;
  };
  // Each stretch that goes, in the order it would be heard.
  const showCuts = () => {
    const list = form.querySelector(".mine"), blank = form.querySelector(".blank");
    blank.hidden = outs.length > 0;
    list.replaceChildren(...outs.map(([a, b], k) => {
      const mine = WORDS.flatMap((w, n) => inside((w.from + w.to) / 2, [[a, b]]) ? [n] : []), still = gaps.map((g) => Number(g.dataset.p)).filter((n) => { const [x, y] = gap(n); return inside((x + y) / 2, [[a, b]]); });
      const li = document.createElement("li"), num = document.createElement("span"), what = document.createElement("div"), t = document.createElement("b"), i = document.createElement("i"), x = document.createElement("button");
      li.className = "card"; num.className = "num"; num.textContent = String(k + 1);
      t.textContent = mine.length ? mine.map((n) => marks[n].textContent).join(" ") : "A pause"; i.textContent = amount(b - a) + ", at " + amount(a);
      x.type = "button"; x.className = "key small only bare"; x.innerHTML = ${JSON.stringify(CROSS)}; x.title = "Put it back"; x.setAttribute("aria-label", "Put back " + t.textContent);
      x.onclick = () => { for (const n of mine) gone.delete(n); for (const n of still) hush.delete(n); cutChanged(); };
      what.append(t, i); li.append(num, what, x); return li;
    }));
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
        const b = document.createElement("button"); b.type = "button"; b.className = "key small"; b.textContent = "Put back"; b.onclick = () => { for (const n of mine) gone.delete(n); cutChanged(); };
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
    mark(); showCuts(); tell(); save(); paint();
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
    fields[k].oninput = () => { mark(); tell(); paint(); save(); };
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
    tool.classList.toggle("cutting", cutting);
  };
  tabs.forEach((t, j) => { t.onclick = () => view(j === 1); t.onkeydown = (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { view(j === 0); tabs[1 - j].focus(); } }; });

  form.addEventListener("change", (e) => { if (e.target.name === "style") tell(); paint(); save(); });
  if (parent !== window) addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.isComposing) parent.postMessage("cutside:close", location.origin); });
  const agent = follow({
    tool, send, said, doing: form.querySelector(".doing"), label: () => "Send",
    dirty: () => !agent.isSent && (cutNow() !== base.cut || style() !== base.style || fields.some((f, k) => f.value !== base.lines[k])),
    offer: (go) => {
      if (form.querySelector(".fresh")) return;
      const card = document.createElement("div"), b = document.createElement("button"), t = document.createElement("b"), p = document.createElement("p");
      card.className = "fresh card"; card.setAttribute("role", "status"); t.textContent = "What comes next is ready"; p.textContent = "What you changed here is kept.";
      b.type = "button"; b.className = "key main"; b.textContent = "Show it"; b.onclick = go; card.append(t, b, p); form.querySelector(".foot").before(card);
    },
  });
  const offer = (body) => {
    form.querySelector(".doing").textContent = "can't be reached";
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
    agent.sending(); say("");
    try {
      const r = await fetch("choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), answer = await r.json().catch(() => null);
      if (r.ok && answer && answer.ok) { base = sent; save(); copy.hidden = true; agent.sent(answer.heard); if (parent !== window) parent.postMessage("cutside:sent", location.origin); }
      else say(answer && answer.errors ? answer.errors.map((x) => x.message).join(" ") : "Your agent didn't take it. Try again.", true);
    } catch { offer(body); } finally { if (!agent.isSent) { send.textContent = "Send"; send.disabled = false; } }
  });
  cutChanged();
})();
</script>
</body></html>`;
}
