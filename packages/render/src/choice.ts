// What every page a person decides on shares: the table of the notes (its cards, its keys, its
// panel at the side with the agent at its foot), with what there is to pick on it. What the film
// says, what it is made of, its story and how it moves are all picked here, and sent the same way.
import { liveCss, liveScript } from "./live.js";
import { baseCss, esc } from "./page.js";
import { toolCss } from "./tool-css.js";

/** The decisions of a film, in their order; the draft and its notes come after them. */
export const STEPS = ["Start", "Message", "Material", "Story", "Motion", "Draft"] as const;
export type Step = (typeof STEPS)[number];

/** Where the person is among the decisions: the same line on every page, the draft's too. */
export const stepsHtml = (now: Step) =>
  `<ol class="steps" aria-label="Steps">${STEPS.map((s, i) => {
    const at = STEPS.indexOf(now);
    return `<li data-step="${s.toLowerCase()}"${i === at ? ` aria-current="step" data-of="${String(i + 1)} of ${String(STEPS.length)}"` : i < at ? ' class="past"' : ""}>${s}</li>`;
  }).join("")}</ol>`;

/**
 * The steps that have a page lead to it: the agent's server says which. Opened as a file, they are
 * only words. `leave` is called before the tab goes.
 */
export const stepsScript = `
    const stepsOpen = async (leave) => {
      if (!location.protocol.startsWith("http") || parent !== window) return [];
      let open = [];
      try { const r = await fetch("steps", { cache: "no-store" }); open = r.ok ? await r.json() : []; } catch {}
      // The steps nobody was asked in this film aren't in its line.
      const skipped = Array.isArray(open?.skipped) ? open.skipped : [];
      open = Array.isArray(open?.open) ? open.open : [];
      const all = [...document.querySelectorAll(".steps [data-step]")], left = all.filter((li) => !skipped.includes(li.dataset.step));
      for (const li of all) li.hidden = !left.includes(li);
      left.forEach((li, i) => { if (li.dataset.of) li.dataset.of = (i + 1) + " of " + left.length; });
      for (const li of document.querySelectorAll(".steps [data-step]")) {
        if (li.hasAttribute("aria-current") || !open.includes(li.dataset.step) || li.querySelector("a")) continue;
        const a = document.createElement("a");
        a.href = "step-" + li.dataset.step; a.textContent = li.textContent; a.addEventListener("click", () => leave());
        li.replaceChildren(a); li.className = "past";
      }
      return open;
    };`;

export const stepsCss = `
  .steps { display: flex; gap: 2px; margin: 0 0 0 auto; padding: 3px; list-style: none; border-radius: 9px; background: var(--well); font-size: 13px; line-height: 1; color: #94938b; }
  .steps li { padding: 7px 10px; border-radius: 7px; white-space: nowrap; } .steps li[hidden] { display: none; } .steps .past { color: var(--text); } .steps [aria-current] { background: var(--key); color: var(--text); font-weight: 500; }
  .steps li:has(a) { padding: 0; } .steps a { display: block; padding: 7px 10px; border-radius: 7px; color: inherit; text-decoration: none; transition: background-color 120ms ease; } .steps a:focus-visible { outline: 2px solid #6ea2ff; outline-offset: 1px; } @media (hover: hover) { .steps a:hover { background: var(--key); } }
  @media (max-width: 1000px) { .steps li:not([aria-current], :has(a)) { display: none; } .steps [aria-current]::after { content: attr(data-of); margin-left: 6px; font-weight: 400; color: #94938b; } } @media (max-width: 819px) { .bar p { display: none; } }`;

const icon = (d: string) => `<svg viewBox="0 0 16 16" aria-hidden="true">${d}</svg>`;
export const CHECK = icon('<path d="M3.5 8.500l3 3 6-7"/>');
export const CROSS = icon('<path d="M4 4l8 8M12 4l-8 8"/>');
export const EARLIER = icon('<path d="M10 3.500L5.500 8l4.500 4.500"/>');
export const LATER = icon('<path d="M6 3.500l4.500 4.500L6 12.500"/>');
export const BIN = icon(
  '<path d="M3 4.500h10M6.500 4.500V3h3v1.500M4.500 4.500l.5 8.500h6l.5-8.500"/>',
);
export const UNDO = icon('<path d="M5.500 3L2.500 6l3 3M2.500 6H9.500a3.500 3.500 0 0 1 0 7H6"/>');

export const choiceCss = `
  body:has(.tool.choice) { background: var(--bg); }
  .tool.choice { grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) 332px; grid-template-areas: "bar side" "table side"; }
  #choice { display: contents; }
  .table { grid-area: table; min-width: 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain; margin: 0 -12px -12px; padding: 0 12px 24px; scrollbar-width: thin; scrollbar-color: var(--edge) transparent; }
  .question { padding: 20px 4px 24px; } .question h2 { font-size: 34px; line-height: 1.05; letter-spacing: -0.03em; text-wrap: balance; } .question p { margin-top: 10px; max-width: 64ch; color: var(--muted); font-size: 15px; line-height: 1.5; text-wrap: pretty; } .question p.bad { color: var(--danger); }

  /* What can be picked is a card. Picked, it has the ring that marks what is picked in the film. */
  .tool .option { position: relative; min-width: 0; transition: box-shadow 140ms var(--out), background-color 140ms ease; }
  .tool .option:has(> .pick input:checked, > .head .pick input:checked) { background: #1b2130; box-shadow: 0 0 0 2px var(--pick); }
  .tool .pick { position: static; border-radius: 9px; cursor: pointer; transition: background-color 120ms ease, color 120ms ease; font: 500 13px/1 var(--sans); } .pick input { position: absolute; opacity: 0; pointer-events: none; }
  /* The whole card takes the press, not only its key. */
  .tool .option.whole > .pick::after { content: ""; position: absolute; inset: 0; border-radius: 14px; }
  .pick .yes, .pick:has(input:checked) .no { display: none; } .pick:has(input:checked) .yes { display: inline-flex; align-items: center; gap: 6px; }
  .tool .pick:has(input:checked) { background: var(--pick); color: #fff; }
  .tool .option:has(.pick input:focus-visible) { outline: 2px solid #6ea2ff; outline-offset: 3px; }
  .tool .num.off { background: var(--key); color: var(--muted); }
  .tag-line { color: var(--muted); font-size: 13px; line-height: 1.45; }

  /* The side: what is decided so far, what is picked here, and what they want to add. */
  .choice .stack { display: grid; gap: 8px; align-content: start; }
  .choice .says { font-size: 14px; line-height: 1.45; } .choice .says b { display: block; margin-bottom: 4px; font-weight: 500; font-size: 13px; color: var(--muted); }
  .tool.choice .blank { display: block; }
  .choice .mine { gap: 6px; } .choice .mine:empty { display: none; }
  .choice .mine li { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; align-items: center; gap: 8px; min-height: 48px; padding: 8px 8px 8px 10px; }
  .choice .mine li > div { min-width: 0; font-size: 14px; line-height: 1.35; } .choice .mine :is(b, i) { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; font: 500 14px/1.35 var(--sans); } .choice .mine b:has(+ i) { -webkit-line-clamp: 2; } .choice .mine i { -webkit-line-clamp: 1; font-weight: 400; font-size: 13px; color: var(--muted); } .choice .mine i::first-letter { text-transform: uppercase; }
  .choice .mine :is(img, canvas) { width: 52px; height: 36px; object-fit: contain; border: 0; border-radius: 5px; background: var(--well); aspect-ratio: auto; }
  .choice .mine .end { display: flex; align-items: center; gap: 4px; }
  .own label { display: block; padding: 2px 2px 8px; font-size: 14px; font-weight: 500; } .own label span { display: block; margin-top: 2px; font-weight: 400; font-size: 13px; line-height: 1.45; color: var(--muted); }
  .own textarea { display: block; width: 100%; min-height: 76px; max-height: 200px; padding: 9px 11px; field-sizing: content; resize: none; color: var(--text); border: 1px solid #34342f; font: 400 15px/1.45 var(--sans); } .tool .own textarea:focus-visible { outline: 0; border-color: var(--you); } .own textarea:disabled { opacity: 0.45; }
  .again ul { margin: 8px 0 0; padding: 2px 11px; list-style: none; } .again li { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; font-size: 13px; line-height: 1.3; } .again li + li { border-top: 1px solid #22221f; } .again li span { color: #ffc46b; } .again li.kept span { color: var(--muted); } .again > b { font-size: 14px; font-weight: 500; } .again > p { margin-top: 8px; color: var(--muted); font-size: 13px; line-height: 1.45; }
  .choice .foot .sum { margin-right: auto; padding: 0 2px; min-width: 0; font-size: 13px; line-height: 1.35; color: var(--muted); font-variant-numeric: tabular-nums; }
  .choice.sent:not(.working) .face i { background: var(--done); }
  .choice details.card > summary { padding: 2px; font: 500 13px/1.4 var(--sans); } .choice details.card { margin: 0; } .choice details dl { margin: 10px 2px 2px; display: grid; gap: 2px; font-size: 13px; line-height: 1.45; } .choice details dt { color: var(--muted); } .choice details dd { margin: 0 0 8px; }
  @media (hover: hover) { .tool .option.whole:hover { background: #22221f; } .tool .option.whole:has(> .pick input:checked):hover { background: #1b2130; } .tool .option.whole:hover > .pick:not(:has(input:checked)) { background: var(--key-over); } }
  @media (max-width: 1100px) { .tool.choice { grid-template-columns: minmax(0, 1fr) 288px; } }
  /* A phone: one page that scrolls, with the agent's card always in reach. */
  @media (max-width: 819px) {
    body:has(.tool.choice) { overflow: auto; }
    .tool.choice { height: auto; min-height: 100dvh; padding-top: 12px; } .choice .table { overflow: visible; margin: 0; padding: 0; } .question { padding: 8px 2px 16px; } .question h2 { font-size: 30px; }
    .choice .notes, .choice .stack { display: contents; } .choice .stack > .blank { display: none; }
    .choice .foot { position: sticky; z-index: 5; bottom: calc(8px + env(safe-area-inset-bottom)); margin-top: auto; box-shadow: var(--hand); } .choice .own textarea { font-size: 16px; }
  }
  @media (prefers-reduced-motion: reduce) { .tool .option { transition: none; } }`;

/** A key that picks one thing: it says so, and that it is picked. */
export const pickHtml = (input: string, say = "Pick") =>
  `<label class="key pick">${input}<span class="no">${esc(say)}</span><span class="yes">${CHECK}Picked</span></label>`;

export type ChoicePage = {
  /** The page the film is of, by its extraction's name. */
  name: string;
  title: string;
  step: Step;
  /** What is on the table, in a few words, next to the name. */
  meta: string;
  question: string;
  /** Ready HTML: what to do, under the question. */
  help: string;
  /** Ready HTML: what there is to pick. */
  table: string;
  css: string;
  /** The sentence the film says, once it is picked. */
  says?: string;
  /** What the side says until something is picked. */
  blank: { title: string; text: string };
  /** Ready HTML for the top of the side, over what is picked. */
  side?: string;
  /** What they can add in their words. */
  own?: {
    name: string;
    label: string;
    help: string;
    most: number;
    /** Nothing to write until something is picked. */
    after?: boolean;
  };
  read?: { label: string; text: string }[] | undefined;
  /**
   * The page's own part of the script: an object with `picks()` (what the side lists), `state()`
   * ({ ready, sum }), `body()` (what is sent), `words(body)` (the same, to paste in the chat),
   * `given(body)` (picks again what they had sent), and, if it needs them, `wrong(body)` and
   * `drop(id)`. Null when there is nothing to pick yet.
   */
  script: string | null;
  faces: boolean;
};

export function choicePage(i: ChoicePage): string {
  const ask = i.script !== null;
  const side = `<aside class="notes" aria-label="Your choice"><div class="stack">
    ${i.says ? `<div class="card says"><b>The film says</b>${esc(i.says)}</div>` : ""}
    ${ask && i.side ? i.side : ""}
    ${ask ? `<div class="card again" role="status" hidden><b>If you send this change</b><ul class="well"></ul><p></p></div><div class="card blank"><b>${esc(i.blank.title)}</b>${esc(i.blank.text)}</div><ol class="mine" aria-label="Picked"></ol>` : ""}
    ${
      ask && i.own
        ? `<div class="card own"><label for="own">${esc(i.own.label)}<span>${esc(i.own.help)}</span></label><textarea id="own" class="well" name="${esc(i.own.name)}" rows="3" maxlength="${String(i.own.most)}"${i.own.after ? " disabled" : ""}></textarea></div>`
        : ""
    }
    ${i.read?.length ? `<details class="card"><summary>What it stands on</summary><dl>${i.read.map((r) => `<dt>${esc(r.label)}</dt><dd>${esc(r.text)}</dd>`).join("")}</dl></details>` : ""}
    </div>${
      ask
        ? `<div class="foot card"><div class="head"><span class="face" aria-hidden="true">${"<i></i>".repeat(9)}</span><p class="who"><b>Your agent</b> <span class="doing">is waiting for you</span></p></div><p class="said" role="status"></p>
      <div class="copy" hidden><textarea readonly aria-label="Your choice, to paste in the chat"></textarea><button type="button" class="key">Copy</button></div>
      <div class="feet"><p class="sum" aria-live="polite"></p><button class="key main send" disabled>Send</button></div></div>`
        : ""
    }</aside>`;
  const tool = `<div class="tool choice">
  <header class="bar"><h1>${esc(i.name)}</h1><p>${esc(i.meta)}</p>${stepsHtml(i.step)}</header>
  <main class="table"><header class="question"><h2>${esc(i.question)}</h2>${i.help}</header>${i.table}</main>
  ${side}</div>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(i.name)}: ${esc(i.title)}</title>
<style>${baseCss(i.faces)}
  .tool main { max-width: none; } ${toolCss}${stepsCss}${choiceCss}${liveCss}${i.css}
</style></head><body>${ask ? `<form id="choice" novalidate>${tool}</form>` : tool}
<script>
  // What moves plays while it is on screen. With reduced motion asked for, nothing plays by itself.
  const clips = [...document.querySelectorAll("video")];
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) for (const v of clips) v.controls = true;
  else {
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause();
    }, { threshold: 0.25 });
    for (const v of clips) seen.observe(v);
  }
  ${i.script === null ? "" : `(() => {${shared}\n${i.script}\n    start(page);\n  })();`}
</script>
</body></html>`;
}

/**
 * Sends what was picked to the agent that proposed it: its tool serves this page, on this computer.
 * Opened as a file, or once that tool has stopped, the choice becomes words to paste instead.
 */
const shared = `${liveScript}${stepsScript}
    const form = document.getElementById("choice"), tool = form.querySelector(".tool"), $ = (s) => form.querySelector(s);
    const send = $(".send"), said = $(".said"), copy = $(".copy"), list = $(".mine"), blank = $(".blank");
    const say = (t, bad) => { said.textContent = t; said.className = bad ? "said bad" : "said"; };
    const el = (tag, cls, t) => { const e = document.createElement(tag); if (cls) e.className = cls; if (t !== undefined) e.textContent = t; return e; };
    let show = () => {}, touched = false;
    // What they had sent from here, and the steps that came from it.
    let had = null, reached = [];
    const STEPS = ${JSON.stringify(STEPS)}, step = document.querySelector(".steps [aria-current]").dataset.step;
    const KEEP = "cutside-picks-" + location.pathname + document.lastModified;
    const start = (page) => {
      const offer = (body) => {
        copy.hidden = false;
        $(".doing").textContent = "can't be reached";
        const text = copy.querySelector("textarea");
        text.value = page.words(body);
        copy.querySelector("button").onclick = async () => {
          text.select();
          try { await navigator.clipboard.writeText(text.value); say("Copied. Paste it to your agent in the chat."); } catch { say("Select the text and copy it."); }
        };
        say("This page can't reach your agent now. Copy your choice and paste it in the chat.");
      };
      const agent = follow({
        tool, send, said, doing: $(".doing"), label: () => "Send",
        dirty: () => touched && !agent.isSent,
        offer: (go) => {
          if (form.querySelector(".fresh")) return;
          const card = el("div", "fresh card"), b = el("button", "key main", "Show it");
          card.setAttribute("role", "status"); b.type = "button"; b.onclick = go;
          card.append(el("b", "", "What comes next is ready"), b, el("p", "", touched && !agent.isSent ? "What you picked here and didn't send stays behind." : "To change your mind instead, pick something else here and send it again."));
          $(".foot").before(card);
        },
      });
      const same = () => had !== null && JSON.stringify(page.body()) === had;
      const cost = () => {
        const box = $(".again"), at = STEPS.findIndex((s) => s.toLowerCase() === step);
        const later = STEPS.slice(at + 1).filter((s) => reached.includes(s.toLowerCase()));
        box.hidden = had === null || agent.isSent || !later.length || !page.state().ready || same();
        if (box.hidden) return;
        // The message doesn't change what they picked of the page.
        const kept = [...STEPS.slice(0, at).filter((s) => s !== "Start" || reached.includes("start")), ...(step === "message" ? later.filter((s) => s === "Material") : [])], redone = later.filter((s) => !kept.includes(s));
        const line = (s, cls, says) => { const li = el("li", cls, s); li.append(el("span", "", says)); return li; };
        box.querySelector("ul").replaceChildren(...(kept.length ? [line(kept.join(", "), "kept", "Stays")] : []), ...redone.map((s) => line(s, "", "Made again")));
        box.querySelector("p").textContent = redone.includes("Draft") ? "The draft you have stays until the new one is ready." : "Nothing changes until you send it.";
      };
      show = () => {
        const { ready, sum } = page.state(), picks = page.picks();
        if (!agent.isSent) send.disabled = !ready || same();
        $(".sum").textContent = !agent.isSent && same() ? "What you sent" : sum;
        cost();
        blank.style.display = picks.length ? "none" : "";
        list.replaceChildren(...picks.map((p, n) => {
          const li = el("li", "card"), what = el("div"), end = el("div", "end");
          what.append(el("b", "", p.title));
          if (p.about) what.append(el("i", "", p.about));
          const v = p.clip;
          // A clip often opens on an empty frame: it is known by the one on screen as it is picked.
          if (v && v.currentTime > 0) { const c = el("canvas"); c.width = 104; c.height = Math.round((104 * v.videoHeight) / v.videoWidth); c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); end.append(c); }
          else if (p.image) { const img = el("img"); img.src = p.image; img.alt = ""; end.append(img); }
          if (p.id && page.drop) {
            const x = el("button", "key small only bare");
            x.type = "button"; x.innerHTML = ${JSON.stringify(CROSS)}; x.setAttribute("aria-label", "Take out " + p.title);
            x.onclick = () => { page.drop(p.id); changed(); };
            end.append(x);
          }
          li.append(el("span", p.open ? "num off" : "num", String(n + 1)), what, end);
          return li;
        }));
      };
      // Something changed after it was sent: it is to be sent again.
      // A reload keeps what was picked on this page, sent or not.
      const store = () => { try { sessionStorage.setItem(KEEP, JSON.stringify({ sent: agent.isSent, on: [...form.querySelectorAll("[type=radio]:checked, [type=checkbox]:checked")].map((x) => [x.name, x.value]), own: $("#own") ? $("#own").value : "", more: page.keep ? page.keep() : null })); } catch {} };
      const changed = () => { touched = true; agent.again(); say(""); show(); store(); };
      form.addEventListener("change", (e) => { if (e.target.matches("[type=radio], [type=checkbox]")) { page.picked?.(e.target); changed(); } });
      form.addEventListener("input", (e) => { if (e.target.matches("textarea")) { touched = true; if (agent.isSent) changed(); else if (had !== null) show(); store(); } });
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!page.state().ready || send.disabled) return;
        const body = page.body(), wrong = page.wrong?.(body);
        if (wrong) return say(wrong, true);
        if (!location.protocol.startsWith("http")) return offer(body);
        agent.sending(); say("");
        try {
          const r = await fetch("choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
          const answer = await r.json().catch(() => null);
          if (r.ok && answer && answer.ok) {
            copy.hidden = true;
            agent.sent(answer.heard); had = JSON.stringify(body); show(); store();
          } else say(answer && answer.errors ? answer.errors.map((x) => x.message).join(" ") : "Your agent didn't take it. Try again.", true);
        } catch {
          offer(body);
        } finally {
          if (!agent.isSent) { send.textContent = "Send"; send.disabled = !page.state().ready || same(); }
        }
      });
      let kept = false;
      try {
        const was = JSON.parse(sessionStorage.getItem(KEEP));
        if (was) {
          kept = was.on.length > 0;
          for (const [name, value] of was.on) for (const x of form.elements) if (x.name === name && x.value === value) x.checked = true;
          if (page.restore) page.restore(was.more);
          if ($("#own") && was.own) { $("#own").value = was.own; $("#own").disabled = false; }
          touched = !was.sent && was.on.length > 0;
        }
      } catch {}
      // A reload can bring back what was picked.
      for (const x of form.querySelectorAll("[type=radio]:checked, [type=checkbox]:checked")) page.picked?.(x);
      show();
      // Back on a step from before: it is as they sent it, and says what a change would make again.
      stepsOpen(() => {}).then(async (open) => {
        reached = open;
        if (!open.length) return;
        const r = await fetch("chosen", { cache: "no-store" }), sent = r.ok ? await r.json() : null;
        if (!sent) return;
        had = JSON.stringify(sent);
        if (!kept && !touched) page.given(sent);
        show();
      }).catch(() => {});
    };`;
