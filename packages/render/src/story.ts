// The story page: two storyboards made of the page's own material, beat by beat. The person picks
// one and makes it theirs (moves beats, removes them, rewrites their lines) and sends it back to
// the agent that read the page.
import { BIN, choicePage, EARLIER, LATER, pickHtml, UNDO } from "./choice.js";
import { esc } from "./page.js";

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
  /** Something of it stays on screen into the next beat. */
  handsOn?: boolean;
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
      ? `<figure class="m"><video src="${esc(m.picture)}" muted loop playsinline preload="metadata" aria-label="${esc(m.label)}"></video></figure>`
      : m.picture
        ? `<figure class="m"><img src="${esc(m.picture)}" alt="${esc(m.label)}"></figure>`
        : `<figure class="m none"><figcaption>${esc(m.label)}</figcaption></figure>`;

const beat = (
  b: StoryBeatShown,
  n: number,
) => `<li class="beat" data-id="${esc(b.id)}" data-shows="${esc(b.shows)}">
        <div class="head"><span class="num n">${String(n)}</span><p class="who"><b>${esc(b.role)}</b></p><div class="tools" hidden>
            <button type="button" class="key small only bare" data-do="up" title="Move earlier" aria-label="Move this beat earlier">${EARLIER}</button>
            <button type="button" class="key small only bare" data-do="down" title="Move later" aria-label="Move this beat later">${LATER}</button>
            <button type="button" class="key small only bare" data-do="drop" title="Remove" aria-label="Remove this beat"><span class="bin">${BIN}</span><span class="undo">${UNDO}</span></button>
          </div></div>
        <textarea class="line" maxlength="160" rows="2" aria-label="What the viewer watches in this beat" disabled>${esc(b.shows)}</textarea>
        <div class="stuff">${b.material.map(material).join("")}</div>
        <p class="tag-line">Carries ${esc(b.carries)}.${b.handsOn ? " What it shows stays on screen into the next beat." : ""}</p>
      </li>`;

const css = `
  .tool .board { padding: 14px; } .board + .board { margin-top: 12px; }
  .board > .head h2 { flex: 1; min-width: 0; font-size: 22px; text-wrap: balance; } .tool .board > .head { padding: 0 2px; }
  .beats { list-style: none; margin: 14px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px; } @media (min-width: 1280px) { .beats { grid-template-columns: repeat(var(--n), minmax(0, 1fr)); } }
  .beat { display: flex; flex-direction: column; gap: 8px; min-width: 0; padding: 8px; border-radius: 10px; background: var(--well); transition: opacity 140ms ease; }
  .board:not(:has(> .head input:checked)) .num { background: var(--key); color: var(--muted); }
  .beat .who b::first-letter { text-transform: uppercase; }
  .beat.dropped > :not(.head) { opacity: 0.35; } .beat.dropped .line { text-decoration: line-through; } .beat .undo, .beat.dropped .bin { display: none; } .beat .bin, .beat.dropped .undo { display: grid; }
  .stuff { display: flex; flex-wrap: wrap; gap: 6px; } .stuff .m { flex: 1 1 120px; min-width: 0; } .stuff .m.words { flex-basis: 100%; }
  .m { margin: 0; border-radius: 7px; overflow: hidden; background: var(--card); }
  .m :is(img, video) { display: block; width: 100%; height: 112px; object-fit: contain; }
  .m figcaption { padding: 5px 8px; color: var(--muted); font-size: 12px; line-height: 1.4; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .m.words blockquote { margin: 0; padding: 14px 12px; font: 700 16px/1.25 var(--display); letter-spacing: -0.015em; text-wrap: balance; } .m.none figcaption { padding: 20px 8px; text-align: center; }
  .beat .line { width: 100%; resize: none; field-sizing: content; padding: 8px 9px; border: 1px solid transparent; border-radius: 9px; background: none; color: var(--text); font: 400 14px/1.45 var(--sans); opacity: 1; } .beat .line:not(:disabled) { background: var(--card); border-color: #34342f; } .tool .beat .line:focus-visible { outline: 0; border-color: var(--you); }
  .beat .tag-line { margin-top: auto; padding: 0 2px; font-size: 12px; } .beat .tools { display: flex; }
  @media (max-width: 819px) { .beat .line { font-size: 16px; } }`;

export function storyPage(i: StoryPageInput): string {
  const boards = i.stories
    .map(
      (s) => `<section class="card option board" id="${esc(s.id)}">
      <header class="head">
        <h2>${esc(s.title)}</h2>
        ${pickHtml(`<input type="radio" name="story" value="${esc(s.id)}" aria-label="${esc(s.title)}">`)}
      </header>
      <ol class="beats" style="--n:${String(s.beats.length > 5 ? (s.beats.length % 3 ? 4 : 3) : s.beats.length)}">${s.beats.map((b, n) => beat(b, n + 1)).join("")}</ol>
    </section>`,
    )
    .join("");
  return choicePage({
    name: i.name,
    title: "the story",
    step: "Story",
    meta: i.stories.length === 1 ? "1 storyboard" : `${String(i.stories.length)} storyboards`,
    question: "How should the film go?",
    help:
      i.stories.length === 1
        ? "<p>What happens in it, moment by moment. Pick it if it is what you asked for, and make it yours: move beats, remove them, rewrite what each shows.</p>"
        : "<p>Two ways to tell it, beat by beat, each made of what you picked. Pick one, then make it yours: move beats, remove them, rewrite what each shows.</p>",
    table: boards,
    css,
    says: i.angle,
    blank: {
      title: "Pick a storyboard",
      text: "Its beats are listed here, in their order, and you can change any of them.",
    },
    script,
    faces: i.faces,
  });
}

const script = `
    const picked = () => $('input[name="story"]:checked'), boardOf = (p) => p.closest(".board");
    const kept = (board) => [...board.querySelectorAll(".beat:not(.dropped)")];
    const lineOf = (b) => b.querySelector(".line").value.trim() || b.dataset.shows;
    const renumber = (board) => {
      let n = 0;
      const beats = [...board.querySelectorAll(".beat")];
      beats.forEach((b, i) => {
        const dropped = b.classList.contains("dropped");
        b.querySelector(".n").textContent = dropped ? "–" : String(++n);
        b.querySelector('[data-do="up"]').disabled = i === 0;
        b.querySelector('[data-do="down"]').disabled = i === beats.length - 1;
      });
    };
    const page = {
      given: (b) => {
        const p = [...form.querySelectorAll('input[name="story"]')].find((x) => x.value === b.story);
        if (!p) return;
        p.checked = true;
        const all = [...boardOf(p).querySelectorAll(".beat")], stay = new Map(b.beats.map((x) => [x.id, x.shows]));
        const line = (x) => stay.get(x.dataset.id) || x.dataset.shows;
        page.restore([...b.beats.map((x) => [x.id, false, x.shows || (all.find((y) => y.dataset.id === x.id) || { dataset: {} }).dataset.shows]), ...all.filter((x) => !stay.has(x.dataset.id)).map((x) => [x.dataset.id, true, line(x)])]);
        page.picked(p);
      },
      picked: (p) => {
        for (const board of form.querySelectorAll(".board")) {
          const on = board.contains(p);
          for (const b of board.querySelectorAll(".beat")) b.querySelector(".line").disabled = !on || b.classList.contains("dropped");
          for (const t of board.querySelectorAll(".tools")) t.hidden = !on;
          if (on) renumber(board);
        }
      },
      picks: () => { const p = picked(); return p ? kept(boardOf(p)).map((b) => ({ title: lineOf(b), about: b.querySelector(".who b").textContent })) : []; },
      keep: () => { const p = picked(); return p ? [...boardOf(p).querySelectorAll(".beat")].map((b) => [b.dataset.id, b.classList.contains("dropped"), b.querySelector(".line").value]) : null; },
      restore: (beats) => {
        const p = picked(); if (!p || !beats) return;
        const list = boardOf(p).querySelector(".beats"), all = [...list.children];
        for (const [id, dropped, line] of beats) { const b = all.find((x) => x.dataset.id === id); if (!b) continue; b.classList.toggle("dropped", dropped); b.querySelector(".line").value = line; list.append(b); }
      },
      state: () => { const p = picked(); return { ready: !!p, sum: p ? kept(boardOf(p)).length + " beats" : "Pick one to send it" }; },
      body: () => {
        const p = picked();
        return { story: p.value, beats: kept(boardOf(p)).map((b) => lineOf(b) !== b.dataset.shows ? { id: b.dataset.id, shows: lineOf(b) } : { id: b.dataset.id }) };
      },
      wrong: (b) => b.beats.some((x) => x.shows && x.shows.length < 8) ? "A beat's line is too short to say what the viewer watches." : "",
      words: (b) => "Story: " + b.story + ". Beats, in order: " + b.beats.map((x) => x.id + (x.shows ? " (" + x.shows + ")" : "")).join(", ") + ".",
    };
    form.addEventListener("input", (e) => { if (e.target.matches(".line")) show(); });
    form.addEventListener("click", (e) => {
      const b = e.target.closest("[data-do]");
      if (!b) return;
      const beat = b.closest(".beat"), board = beat.closest(".board"), what = b.dataset.do;
      if (what === "up" && beat.previousElementSibling) beat.previousElementSibling.before(beat);
      if (what === "down" && beat.nextElementSibling) beat.nextElementSibling.after(beat);
      if (what === "drop") {
        const dropping = !beat.classList.contains("dropped");
        const least = Math.min(3, board.querySelectorAll(".beat").length);
        if (dropping && kept(board).length <= least) return say(least === 3 ? "A story keeps three beats at least." : "It is too short to lose a beat: rewrite it instead.", true);
        beat.classList.toggle("dropped", dropping);
        b.title = dropping ? "Put back" : "Remove";
        b.setAttribute("aria-label", dropping ? "Put this beat back" : "Remove this beat");
        beat.querySelector(".line").disabled = dropping;
      }
      renumber(board);
      picked().dispatchEvent(new Event("change", { bubbles: true }));
      b.focus();
    });`;
