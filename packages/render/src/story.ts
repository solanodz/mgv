// The story page: two storyboards made of the page's own material, beat by beat. The person picks
// one and makes it theirs (moves beats, removes them, rewrites their lines) and sends it back to
// the agent that read the page.
import { baseCss, esc } from "./page.js";

export type StoryMaterialShown = {
  kind: "component" | "image" | "video" | "words";
  /** The component's name, the image's file, or the words themselves. */
  label: string;
  /** A picture of it next to the page, when there is one. */
  picture?: string;
};

export type StoryBeatShown = {
  id: string;
  role: string;
  shows: string;
  /** The part of the angle it carries, in words: "What the viewer remembers". */
  carries: string;
  material: StoryMaterialShown[];
  /** What of it stays on screen into the next beat, by its label. */
  handsOn?: string;
};

export type StoryShown = { id: string; title: string; beats: StoryBeatShown[] };

export type StoryPageInput = {
  name: string;
  /** The angle the person picked, the sentence the film says. */
  angle: string;
  stories: StoryShown[];
  faces: boolean;
};

const material = (m: StoryMaterialShown) =>
  m.kind === "words"
    ? `<figure class="m words"><blockquote>“${esc(m.label)}”</blockquote></figure>`
    : m.kind === "video" && m.picture
      ? `<figure class="m"><video src="${esc(m.picture)}" muted loop playsinline autoplay preload="metadata" aria-label="${esc(m.label)}"></video><figcaption>${esc(m.label)}</figcaption></figure>`
      : m.picture
        ? `<figure class="m"><img src="${esc(m.picture)}" alt="${esc(m.label)}" loading="lazy"><figcaption>${esc(m.label)}</figcaption></figure>`
        : `<figure class="m none"><figcaption>${esc(m.label)}</figcaption></figure>`;

const beat = (
  b: StoryBeatShown,
  n: number,
) => `<li class="beat" data-id="${esc(b.id)}" data-shows="${esc(b.shows)}">
        <div class="stuff">${b.material.map(material).join("")}</div>
        <div class="about">
          <p class="meta"><span class="n">${String(n)}</span> ${esc(b.role)} · ${esc(b.carries)}</p>
          <textarea class="line" maxlength="160" rows="2" aria-label="What the viewer watches in this beat" disabled>${esc(b.shows)}</textarea>
          ${b.handsOn ? `<p class="hands">${esc(b.handsOn)} stays on screen into the next beat.</p>` : ""}
          <div class="tools" hidden>
            <button type="button" data-do="up" aria-label="Move this beat earlier">Earlier</button>
            <button type="button" data-do="down" aria-label="Move this beat later">Later</button>
            <button type="button" data-do="drop">Remove</button>
          </div>
        </div>
      </li>`;

export function storyPage(i: StoryPageInput): string {
  const boards = i.stories
    .map(
      (s) => `<section class="board" id="${esc(s.id)}">
      <header class="head">
        <h2>${esc(s.title)}</h2>
        <label class="pick"><input type="radio" name="story" value="${esc(s.id)}"><span>Tell it this way</span></label>
      </header>
      <ol class="beats">${s.beats.map((b, n) => beat(b, n + 1)).join("")}</ol>
    </section>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(i.name)}: the story</title>
<style>
  ${baseCss(i.faces)}
  .angle { margin-top: 20px; max-width: 70ch; font: 500 18px/1.45 var(--sans); }
  .angle span { display: block; font: 400 12px/1.5 var(--mono); color: var(--muted); margin-bottom: 4px; }
  .board { margin-top: 48px; padding: 24px; border: 1px solid var(--border); border-radius: 16px; transition: border-color 160ms ease, background-color 160ms ease; }
  .board:has(.pick input:checked) { border-color: var(--text); background: var(--surface); }
  .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 20px; }
  .head h2 { font: 700 24px/1.2 var(--display); letter-spacing: -0.015em; text-wrap: balance; }
  .beats { list-style: none; margin: 24px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }
  .beat { display: flex; flex-direction: column; gap: 12px; padding: 12px; border: 1px solid var(--border); border-radius: 12px; background: var(--bg); transition: opacity 160ms ease; }
  .beat.dropped { opacity: 0.35; }
  .beat.dropped .line { text-decoration: line-through; }
  .stuff { display: grid; gap: 8px; }
  .m { margin: 0; border-radius: 8px; overflow: hidden; background: var(--surface); outline: 1px solid rgb(255 255 255 / 0.06); outline-offset: -1px; }
  .m img, .m video { display: block; width: 100%; height: 120px; object-fit: contain; background: var(--surface); }
  .m figcaption { padding: 6px 8px; font: 400 11px/1.4 var(--mono); color: var(--muted); overflow-wrap: anywhere; }
  .m.words blockquote { margin: 0; padding: 14px 12px; font: 600 15px/1.35 var(--display); text-wrap: balance; }
  .m.none figcaption { padding: 20px 8px; text-align: center; }
  .meta { font: 400 12px/1.5 var(--mono); color: var(--muted); }
  .hands { font: 400 12px/1.5 var(--mono); color: var(--muted); margin-top: 6px; }
  .meta .n { color: var(--text); font-variant-numeric: tabular-nums; }
  .line { width: 100%; resize: vertical; padding: 0; border: 0; background: none; color: var(--text); font: 400 15px/1.45 var(--sans); }
  .line:not(:disabled) { padding: 8px 10px; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; }
  .line:focus-visible { outline: 1px solid var(--text); outline-offset: 2px; }
  .tools { display: flex; flex-wrap: wrap; gap: 6px; } .tools[hidden] { display: none; }
  .tools button { min-height: 36px; padding: 0 12px; border: 1px solid var(--border); border-radius: 999px; background: none; color: var(--text); font: 500 13px/1 var(--sans); cursor: pointer; transition: border-color 160ms ease, transform 160ms ease; }
  .tools button:active { transform: scale(0.97); }
  .tools button:disabled { opacity: 0.35; cursor: default; transform: none; }
  .tools button:focus-visible { outline: 1px solid var(--text); outline-offset: 2px; }
  @media (hover: hover) { .tools button:hover:not(:disabled) { border-color: var(--muted); } }
  .pick { display: inline-flex; align-items: center; cursor: pointer; font: 500 14px/1 var(--sans); min-height: 44px; }
  .pick span { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border: 1px solid var(--border); border-radius: 999px; transition: border-color 160ms ease, transform 160ms ease; }
  .pick input { position: absolute; opacity: 0; pointer-events: none; }
  .pick:has(input:checked) span { border-color: var(--text); background: var(--text); color: var(--bg); }
  .pick:has(input:focus-visible) span { outline: 1px solid var(--text); outline-offset: 3px; }
  .pick:active span { transform: scale(0.97); }
  @media (hover: hover) { .pick:hover span { border-color: var(--muted); } }
  .bar { position: sticky; bottom: 16px; z-index: 2; margin-top: 40px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 20px; padding: 12px 12px 12px 20px; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; box-shadow: 0 12px 40px rgb(0 0 0 / 0.45); }
  .say { min-width: 0; flex: 1 1 280px; }
  .sum { font: 400 13px/1.5 var(--mono); color: var(--muted); }
  .said { margin-top: 2px; font: 400 13px/1.5 var(--sans); } .said:empty { display: none; } .said.bad { color: var(--danger); }
  .bar button { min-height: 44px; padding: 0 20px; border: 0; border-radius: 999px; background: var(--text); color: var(--bg); font: 500 15px/1 var(--sans); cursor: pointer; transition: transform 160ms ease, opacity 160ms ease; }
  .bar button:active { transform: scale(0.97); }
  .bar button:disabled { opacity: 0.4; cursor: default; transform: none; }
  .bar button:focus-visible { outline: 1px solid var(--text); outline-offset: 3px; }
  .copy { margin-top: 16px; display: grid; gap: 10px; max-width: 70ch; } .copy[hidden] { display: none; }
  .copy textarea { min-height: 72px; padding: 12px 14px; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 10px; font: 400 13px/1.5 var(--mono); }
  .copy button { justify-self: start; min-height: 44px; padding: 0 18px; border: 1px solid var(--border); border-radius: 999px; background: none; color: var(--text); font: 500 14px/1 var(--sans); cursor: pointer; }
  @media (max-width: 820px) { main { padding: 40px 20px 80px; } h1 { font-size: 34px; } .board { padding: 16px; } }
  @media (prefers-reduced-motion: reduce) { .board, .beat, .pick span, .tools button, .bar button { transition: none; } }
</style></head><body><main>
  <form id="choice" novalidate>
  <header>
    <h1>How should the film go?</h1>
    <p class="concept">Two ways to tell it, beat by beat, each made of your page. Pick one, then make it yours: move beats, remove them, rewrite what each shows.</p>
    <p class="angle"><span>The film says</span>${esc(i.angle)}</p>
  </header>
  ${boards}
  <div class="copy" hidden><textarea readonly aria-label="Your choice, to paste in the chat"></textarea><button type="button">Copy</button></div>
  <div class="bar"><div class="say"><p class="sum" aria-live="polite">Pick a storyboard to send it.</p><p class="said" role="status"></p></div><button type="submit" disabled>Send to your agent</button></div>
  </form>
</main>
<script>
  const form = document.getElementById("choice");
  const send = form.querySelector(".bar button");
  const sum = form.querySelector(".sum");
  const said = form.querySelector(".said");
  const copy = form.querySelector(".copy");
  const picked = () => form.querySelector('input[name="story"]:checked');
  const boardOf = (p) => p.closest(".board");
  const kept = (board) => [...board.querySelectorAll(".beat:not(.dropped)")];
  const renumber = (board) => {
    let n = 0;
    for (const b of board.querySelectorAll(".beat")) {
      const dropped = b.classList.contains("dropped");
      if (!dropped) n++;
      b.querySelector(".n").textContent = dropped ? "–" : String(n);
    }
    const beats = [...board.querySelectorAll(".beat")];
    beats.forEach((b, i) => {
      b.querySelector('[data-do="up"]').disabled = i === 0;
      b.querySelector('[data-do="down"]').disabled = i === beats.length - 1;
    });
  };
  const tell = () => {
    const p = picked();
    send.disabled = !p;
    if (!p) return;
    const board = boardOf(p);
    const n = kept(board).length;
    sum.textContent = board.querySelector("h2").textContent + " · " + n + " beat" + (n === 1 ? "" : "s");
  };
  form.addEventListener("change", (e) => {
    if (e.target.name !== "story") return;
    for (const board of form.querySelectorAll(".board")) {
      const on = board.contains(e.target);
      for (const t of board.querySelectorAll(".line")) t.disabled = !on;
      for (const t of board.querySelectorAll(".tools")) t.hidden = !on;
      if (on) renumber(board);
    }
    tell();
  });
  form.addEventListener("click", (e) => {
    const b = e.target.closest("[data-do]");
    if (!b) return;
    const beat = b.closest(".beat");
    const what = b.dataset.do;
    if (what === "up" && beat.previousElementSibling) beat.parentNode.insertBefore(beat, beat.previousElementSibling);
    if (what === "down" && beat.nextElementSibling) beat.parentNode.insertBefore(beat.nextElementSibling, beat);
    if (what === "drop") {
      const dropping = !beat.classList.contains("dropped");
      if (dropping && kept(beat.closest(".board")).length <= 3) {
        said.className = "said bad";
        said.textContent = "A story keeps three beats at least.";
        return;
      }
      beat.classList.toggle("dropped", dropping);
      b.textContent = dropping ? "Put back" : "Remove";
      beat.querySelector(".line").disabled = dropping;
    }
    said.textContent = "";
    renumber(beat.closest(".board"));
    tell();
    if (what !== "drop") b.focus();
  });
  const choiceOf = (p) => ({
    story: p.value,
    beats: kept(boardOf(p)).map((b) => {
      const line = b.querySelector(".line").value.trim();
      return line && line !== b.dataset.shows ? { id: b.dataset.id, shows: line } : { id: b.dataset.id };
    }),
  });
  const offer = (body) => {
    copy.hidden = false;
    const text = copy.querySelector("textarea");
    text.value = "Story: " + body.story + ". Beats, in order: " + body.beats.map((b) => b.id + (b.shows ? " (" + b.shows + ")" : "")).join(", ") + ".";
    copy.querySelector("button").onclick = async () => {
      text.select();
      try { await navigator.clipboard.writeText(text.value); said.textContent = "Copied. Paste it to your agent in the chat."; } catch { said.textContent = "Select the text and copy it."; }
    };
    said.className = "said";
    said.textContent = "This page can't reach your agent now. Copy your choice and paste it in the chat.";
    copy.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const p = picked();
    if (!p) return;
    const body = choiceOf(p);
    if (body.beats.some((b) => b.shows && b.shows.length < 8)) {
      said.className = "said bad";
      said.textContent = "A beat's line is too short to say what the viewer watches.";
      return;
    }
    if (!location.protocol.startsWith("http")) return offer(body);
    send.disabled = true;
    said.className = "said";
    said.textContent = "Sending…";
    try {
      const r = await fetch("choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const answer = await r.json().catch(() => null);
      if (r.ok && answer && answer.ok) {
        copy.hidden = true;
        said.textContent = "Sent. Your agent tells the film this way. Change anything and send again if you change your mind.";
      } else {
        said.className = "said bad";
        said.textContent = answer && answer.errors ? answer.errors.map((x) => x.message).join(" ") : "Your agent didn't take it. Try again.";
      }
    } catch {
      offer(body);
    } finally {
      send.disabled = !picked();
    }
  });
</script>
</body></html>`;
}
