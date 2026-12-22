// What is said in a video, for the person to read against it: the video plays with its captions
// on, each line is corrected in place, and they pick how the captions look on their film.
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
  /** Which words these are: what was typed over others isn't brought back. */
  version: string;
  /** The other videos with captions, and their pages. */
  others?: { label: string; href: string }[];
  /** The page's own accent, readable on the captions' plate. */
  accent: string;
  style: string;
  faces: boolean;
};

const STYLES = [
  { id: "plate", name: "Plate", says: "On a dark plate" },
  { id: "pop", name: "Pop", says: "Large, word by word" },
  { id: "plain", name: "Plain", says: "White, nothing else" },
];
/** Under this, the transcriber was guessing. */
const UNSURE = 0.6;
const clock = (s: number) =>
  `${String(Math.floor(s / 60))}:${(s % 60).toFixed(1).padStart(4, "0")}`;

export function transcriptPage(i: TranscriptPageInput): string {
  const rows = i.lines
    .map((line, k) => {
      const text = i.kept?.[k] ?? line.map((w) => w.text).join(" ");
      const doubts = line.filter((w) => (w.sure ?? 1) < UNSURE).map((w) => w.text);
      const from = line[0]?.from ?? 0;
      return `<li data-k="${String(k)}"><button type="button" class="at" aria-label="Play from ${clock(from)}">${clock(from)}</button><div><input type="text" value="${esc(text)}" maxlength="300" aria-label="Line ${String(k + 1)}, at ${clock(from)}" autocomplete="off" spellcheck="true">${doubts.length ? `<p class="doubt">Not sure of: ${esc(doubts.join(", "))}</p>` : ""}</div></li>`;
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
  .both { margin-top: 32px; display: grid; grid-template-columns: minmax(0, var(--wide)) minmax(0, 1fr); gap: 40px; align-items: start; }
  .watch { position: sticky; top: 24px; }
  .screen { width: min(100%, calc((100svh - 390px) * ${(i.width / i.height).toFixed(4)})); min-width: 160px; margin: 0 auto; position: relative; overflow: hidden; border-radius: 14px; background: #000; container-type: inline-size; aspect-ratio: ${String(i.width)} / ${String(i.height)}; }
  .screen video { display: block; width: 100%; height: 100%; }
  .over { position: absolute; left: 7%; right: 7%; bottom: ${i.height > i.width ? "20%" : "14%"}; text-align: center; pointer-events: none; font-size: ${i.height > i.width ? "5.6cqw" : `${((5.6 * i.height) / i.width).toFixed(2)}cqw`}; }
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
  .bar { position: sticky; bottom: 16px; z-index: 2; margin-top: 28px; display: flex; align-items: center; justify-content: space-between; gap: 12px 20px; padding: 12px 12px 12px 20px; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; box-shadow: 0 12px 40px rgb(0 0 0 / 0.45); }
  .bar p { font-size: 14px; color: var(--muted); } .bar p.bad { color: var(--danger); }
  .bar button, .copy button { flex: none; min-height: 44px; padding: 0 20px; border: 0; border-radius: 999px; background: var(--text); color: var(--bg); font: 500 15px/1 var(--sans); cursor: pointer; } .bar button:disabled { opacity: 0.4; cursor: default; }
  button:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
  .copy { margin-top: 16px; display: grid; gap: 10px; justify-items: start; } .copy[hidden] { display: none; } .copy textarea { width: 100%; min-height: 120px; padding: 12px; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 10px; font: 400 13px/1.5 var(--mono); }
  @media (max-width: 820px) { main { padding: 24px 16px 32px; } .both { grid-template-columns: minmax(0, 1fr); gap: 24px; } .watch { position: static; } .screen { width: min(100%, calc(62svh * ${(i.width / i.height).toFixed(4)})); } h1 { font-size: 30px; } }
  /* In a sheet over the draft, which has its name and its way back. */
  .in-sheet :is(h1, .back) { display: none; } .in-sheet main { padding: 20px 24px 24px; } .in-sheet .concept { margin-top: 0; font-size: 15px; } .in-sheet .both { margin-top: 20px; gap: 28px; } .in-sheet main { --wide: ${i.height > i.width ? "300px" : "420px"} !important; }
  @media (max-width: 820px) { .in-sheet main { padding: 16px; } }
</style><script>if (parent !== window) document.documentElement.classList.add("in-sheet");</script></head><body><main style="--wide: ${i.height > i.width ? "340px" : "560px"}">
  <form id="choice" novalidate>
  <header><a class="back" hidden>Back to the film</a><h1>Check the captions</h1><p class="concept">This is what is said in your video. Correct any word, and empty a line to leave it without captions.${unsure ? ` ${unsure === 1 ? "One word was" : `${String(unsure)} words were`} hard to hear: look at the lines that say so.` : ""}</p>${i.others?.length ? `<p class="note">Other videos: ${i.others.map((o) => `<a href="${esc(o.href)}">${esc(o.label)}</a>`).join(", ")}</p>` : ""}</header>
  <div class="both">
    <div class="watch">
      <div class="screen"><video src="${esc(i.clip)}" controls playsinline preload="auto"></video><div class="over"><span class="cap"></span></div></div>
      <fieldset><legend>How they look</legend>${styles}</fieldset>
    </div>
    <div>
      <ol>${rows}</ol>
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
  const form = document.getElementById("choice"), video = form.querySelector("video"), cap = form.querySelector(".over .cap");
  const rows = [...form.querySelectorAll("li")], fields = rows.map((r) => r.querySelector("input")), send = form.querySelector(".bar button"), said = form.querySelector(".bar p"), copy = form.querySelector(".copy");
  // The draft it was opened from: its address is always its last version's.
  const from = new URLSearchParams(location.search).get("back") || "", back = form.querySelector(".back");
  if (/^[0-9a-f]{32}$/.test(from)) { back.href = "../" + from + "/"; back.hidden = false; }
  for (const a of form.querySelectorAll("header .note a")) a.search = "?back=" + (back.hidden ? "" : from);
  const was = LINES.map((l) => l.map((w) => w.text).join(" "));
  const words = (t) => t.split(/\\s+/).filter(Boolean);
  // A reload doesn't lose what was corrected.
  const key = "mgv-captions-" + SRC + "-" + ${JSON.stringify(i.version)};
  try { const kept = JSON.parse(sessionStorage.getItem(key)); if (kept && kept.length === fields.length) fields.forEach((f, k) => { f.value = kept[k]; }); } catch {}
  const mark = () => rows.forEach((r, k) => r.classList.toggle("changed", words(fields[k].value).join(" ") !== was[k]));
  const style = () => form.elements.style.value;
  let shown = "";
  const paint = () => {
    const t = video.currentTime, k = LINES.findLastIndex((l) => l[0].from <= t), line = LINES[k];
    const on = line && t < Math.min(line[line.length - 1].to + 0.4, LINES[k + 1] ? LINES[k + 1][0].from : Infinity);
    rows.forEach((r, j) => r.classList.toggle("now", Boolean(on) && j === k));
    const list = on ? words(fields[k].value) : [], look = style();
    // Same number of words, same times; else, along the line.
    const from = (j) => list.length === line.length ? line[j].from : line[0].from + (line[line.length - 1].to - line[0].from) * j / list.length;
    let lit = -1; if (TIMED === "word") list.forEach((_, j) => { if (from(j) <= t) lit = j; });
    const next = look + k + list.join(" ") + lit;
    if (next === shown) return; shown = next;
    cap.className = "cap " + look;
    cap.replaceChildren(...list.flatMap((w, j) => { const s = document.createElement("span"); s.textContent = w; if (j === lit) s.className = "lit"; else if (look === "pop" && TIMED === "word" && j > lit) s.className = "later"; return j ? [" ", s] : [s]; }));
  };
  const tick = () => { paint(); if (!video.paused) requestAnimationFrame(tick); };
  video.addEventListener("play", tick); for (const e of ["seeked", "pause", "loadeddata"]) video.addEventListener(e, paint);
  let stop = 0;
  video.addEventListener("timeupdate", () => { if (stop && video.currentTime >= stop) { stop = 0; video.pause(); } });
  rows.forEach((r, k) => {
    const see = () => { video.currentTime = LINES[k][0].from + 0.01; };
    r.querySelector(".at").onclick = () => { see(); stop = LINES[k][LINES[k].length - 1].to + 0.15; video.play().catch(() => {}); };
    fields[k].onfocus = () => { if (video.paused) see(); };
    fields[k].oninput = () => { mark(); paint(); try { sessionStorage.setItem(key, JSON.stringify(fields.map((f) => f.value))); } catch {} };
    // Enter goes on to the next line: it doesn't send what isn't finished.
    fields[k].onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); (fields[k + 1] || send).focus(); } };
  });
  form.addEventListener("change", paint);
  if (parent !== window) addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.isComposing) parent.postMessage("mgv:close", location.origin); });
  const say = (t, bad) => { said.textContent = t; said.className = bad ? "bad" : ""; };
  const offer = (body) => {
    copy.hidden = false; const box = copy.querySelector("textarea");
    box.value = "Captions of " + body.src + ", style " + body.style + ":\\n" + body.lines.map((l, k) => (k + 1) + ". " + l).join("\\n");
    copy.querySelector("button").onclick = async () => { box.select(); try { await navigator.clipboard.writeText(box.value); say("Copied. Paste it to your agent in the chat."); } catch { say("Select the text and copy it."); } };
    say("This page can't reach your agent now. Copy your captions and paste them in the chat.");
  };
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); video.pause();
    const body = { src: SRC, style: style(), lines: fields.map((f) => words(f.value).join(" ")) };
    if (!location.protocol.startsWith("http")) return offer(body);
    send.disabled = true; say("Sending…");
    try {
      const r = await fetch("choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), answer = await r.json().catch(() => null);
      if (r.ok && answer && answer.ok) { copy.hidden = true; say("Sent. Your agent writes them on the film like this."); if (parent !== window) parent.postMessage("mgv:sent", location.origin); }
      else say(answer && answer.errors ? answer.errors.map((x) => x.message).join(" ") : "Your agent didn't take it. Try again.", true);
    } catch { offer(body); } finally { send.disabled = false; }
  });
  mark(); paint();
})();
</script>
</body></html>`;
}
