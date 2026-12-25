// The angle page: before anything is drawn, two or three readings of what the film says, each
// with the page's own words it stands on. The person picks one, in their words if they want, and
// sends it back to the agent that read the page.
import { choicePage, pickHtml } from "./choice.js";
import { esc } from "./page.js";

export type AngleShown = {
  id: string;
  message: string;
  audience: string;
  remember: string;
  ask?: string;
  evidence: string[];
};

export type AnglesPageInput = {
  /** The page, by its extraction's name. */
  name: string;
  angles: AngleShown[];
  /** Whether our faces sit next to the page, in fonts/. */
  faces: boolean;
  /** False for a film with no page: its readings stand on what the person said and gave. */
  page?: boolean;
};

const css = `
  .angles { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; }
  .tool .angle { display: flex; flex-direction: column; gap: 14px; padding: 18px; }
  .angle .message { font: 700 23px/1.15 var(--display); letter-spacing: -0.025em; text-wrap: balance; }
  .angle dl { margin: 0; display: grid; gap: 2px; font-size: 14px; line-height: 1.45; } .angle dt { color: var(--muted); font-size: 13px; } .angle dd { margin: 0 0 8px; text-wrap: pretty; }
  .angle .quotes { margin: 0; padding: 10px 12px; list-style: none; display: grid; gap: 6px; font-size: 13px; line-height: 1.45; color: #bdbcb4; }
  .tool .angle > .pick { margin-top: auto; align-self: flex-start; }`;

export function anglesPage(i: AnglesPageInput): string {
  const cards = i.angles
    .map(
      (a) => `<article class="card option whole angle" id="${esc(a.id)}">
      <p class="message">${esc(a.message)}</p>
      <dl>
        <dt>For</dt><dd>${esc(a.audience)}</dd>
        <dt>The viewer remembers</dt><dd>${esc(a.remember)}</dd>
        ${a.ask ? `<dt>It asks them to</dt><dd>${esc(a.ask)}</dd>` : ""}
      </dl>
      <ul class="well quotes" aria-label="${i.page === false ? "What it stands on" : "The page's own words"}">${a.evidence.map((q) => `<li>${i.page === false ? esc(q) : `“${esc(q)}”`}</li>`).join("")}</ul>
      ${pickHtml(`<input type="radio" name="angle" value="${esc(a.id)}" data-message="${esc(a.message)}" aria-label="${esc(a.message)}">`)}
    </article>`,
    )
    .join("");
  return choicePage({
    name: i.name,
    title: "what the film says",
    step: "Message",
    meta: `${String(i.angles.length)} readings`,
    question: "What should the film say?",
    help: `<p>Each reading stands on ${i.page === false ? "what you asked and gave" : "the page's own words"}, and each would be a different film. Pick the one that is right. Nothing is drawn until you do.</p>`,
    table: `<section class="angles">${cards}</section>`,
    css,
    blank: {
      title: "Pick a reading",
      text: "Then you can rewrite its sentence, and the film says yours.",
    },
    own: {
      name: "message",
      label: "Say it your way",
      help: "Optional. The sentence of the one you picked, to rewrite.",
      most: 200,
      after: true,
    },
    script,
    faces: i.faces,
  });
}

const script = `
    const own = form.elements.message, picked = () => $('input[name="angle"]:checked');
    let last = null;
    const page = {
      given: (b) => {
        const p = [...form.querySelectorAll('input[name="angle"]')].find((x) => x.value === b.angle);
        if (!p) return;
        p.checked = true; page.picked(p); if (b.message) own.value = b.message;
      },
      picked: (p) => {
        // The sentence to rewrite is the one picked; what was typed for another goes.
        if (p === last) return;
        own.disabled = false;
        own.value = p.dataset.message;
        last = p;
      },
      picks: () => { const p = picked(); return p ? [{ title: p.dataset.message }] : []; },
      state: () => ({ ready: !!picked(), sum: picked() ? "1 picked" : "Pick one to send it" }),
      body: () => { const p = picked(), mine = own.value.trim(); return { angle: p.value, ...(mine && mine !== p.dataset.message ? { message: mine } : {}) }; },
      wrong: (b) => b.message && b.message.length < 12 ? "Your sentence is too short to be the film's message." : "",
      words: (b) => "Angle: " + b.angle + "." + (b.message ? " In my words: " + b.message : ""),
    };`;
