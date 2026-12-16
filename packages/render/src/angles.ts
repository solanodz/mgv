// The angle page: before anything is drawn, two or three readings of what the film says, each
// with the page's own words it stands on. The person picks one, in their words if they want, and
// sends it back to the agent that read the page.
import { baseCss, esc } from "./page.js";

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
};

export function anglesPage(i: AnglesPageInput): string {
  const cards = i.angles
    .map(
      (a) => `<article class="angle" id="${esc(a.id)}">
      <p class="message">${esc(a.message)}</p>
      <dl>
        <dt>For</dt><dd>${esc(a.audience)}</dd>
        <dt>The viewer remembers</dt><dd>${esc(a.remember)}</dd>
        ${a.ask ? `<dt>It asks them to</dt><dd>${esc(a.ask)}</dd>` : ""}
      </dl>
      <ul class="quotes" aria-label="The page's own words">${a.evidence.map((q) => `<li>“${esc(q)}”</li>`).join("")}</ul>
      <label class="pick"><input type="radio" name="angle" value="${esc(a.id)}" data-message="${esc(a.message)}"><span>This is it</span></label>
    </article>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(i.name)}: what the film says</title>
<style>
  ${baseCss(i.faces)}
  .angles { margin-top: 48px; display: grid; grid-template-columns: repeat(${String(Math.max(1, i.angles.length))}, minmax(0, 1fr)); gap: 20px; align-items: stretch; }
  .angle { display: flex; flex-direction: column; padding: 24px; border: 1px solid var(--border); border-radius: 16px; transition: border-color 160ms ease, background-color 160ms ease; }
  .angle:has(input:checked) { border-color: var(--text); background: var(--surface); }
  .message { font: 700 22px/1.25 var(--display); letter-spacing: -0.015em; text-wrap: balance; }
  .angle dl { margin: 20px 0 0; display: grid; gap: 2px; }
  .angle dt { font: 400 12px/1.5 var(--mono); color: var(--muted); margin-top: 10px; }
  .angle dd { margin: 0; text-wrap: pretty; }
  .quotes { margin: 20px 0 0; padding: 16px 0 0; list-style: none; display: grid; gap: 8px; border-top: 1px solid var(--border); color: var(--muted); font-size: 14px; }
  .pick { margin-top: auto; padding-top: 24px; align-self: flex-start; }
  .pick { display: inline-flex; align-items: center; gap: 10px; cursor: pointer; font: 500 14px/1 var(--sans); min-height: 44px; }
  .pick span { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border: 1px solid var(--border); border-radius: 999px; transition: border-color 160ms ease, transform 160ms ease; }
  .pick input { position: absolute; opacity: 0; pointer-events: none; }
  .pick:has(input:checked) span { border-color: var(--text); background: var(--text); color: var(--bg); }
  .pick:has(input:focus-visible) span { outline: 1px solid var(--text); outline-offset: 3px; }
  .pick:active span { transform: scale(0.97); }
  @media (hover: hover) { .pick:hover span { border-color: var(--muted); } }
  .own { margin-top: 56px; padding-top: 32px; border-top: 1px solid var(--border); }
  .own textarea { display: block; width: 100%; max-width: 70ch; min-height: 88px; margin-top: 16px; padding: 12px 14px; resize: vertical; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 10px; font: 400 16px/1.5 var(--sans); }
  .own textarea:focus-visible { outline: 1px solid var(--text); outline-offset: 2px; }
  .own textarea:disabled { opacity: 0.5; }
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
  @media (max-width: 820px) { main { padding: 40px 20px 80px; } h1 { font-size: 34px; } .angles { grid-template-columns: minmax(0, 1fr); } }
  @media (prefers-reduced-motion: reduce) { .angle, .pick span, .bar button { transition: none; } }
</style></head><body><main>
  <form id="choice" novalidate>
  <header>
    <h1>What should the film say?</h1>
    <p class="concept">${String(i.angles.length)} readings of ${esc(i.name)}, each with the page's own words it stands on. Pick the one that is right. Nothing is drawn until you do.</p>
  </header>
  <section class="angles">${cards}</section>
  <section class="own">
    <h2>Say it your way</h2>
    <p class="note">Optional. Rewrite the sentence of the one you picked, and the film says that.</p>
    <textarea name="message" maxlength="200" disabled aria-label="The sentence, in your words"></textarea>
    <div class="copy" hidden><textarea readonly aria-label="Your choice, to paste in the chat"></textarea><button type="button">Copy</button></div>
  </section>
  <div class="bar"><div class="say"><p class="sum" aria-live="polite">Pick a reading to send it.</p><p class="said" role="status"></p></div><button type="submit" disabled>Send to your agent</button></div>
  </form>
</main>
<script>
  const form = document.getElementById("choice");
  const send = form.querySelector(".bar button");
  const sum = form.querySelector(".sum");
  const said = form.querySelector(".said");
  const own = form.elements.message;
  const copy = form.querySelector(".copy");
  let last = null;
  const picked = () => form.querySelector('input[name="angle"]:checked');
  form.addEventListener("change", (e) => {
    const p = picked();
    send.disabled = !p;
    if (!p) return;
    sum.textContent = "Picked: " + p.dataset.message;
    if (e.target === p && p !== last) {
      // The sentence to rewrite is the one picked; what was typed for another goes.
      own.disabled = false;
      own.value = p.dataset.message;
      last = p;
    }
  });
  const offer = (body) => {
    copy.hidden = false;
    const text = copy.querySelector("textarea");
    text.value = "Angle: " + body.angle + "." + (body.message ? " In my words: " + body.message : "");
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
    const mine = own.value.trim();
    const body = { angle: p.value, ...(mine && mine !== p.dataset.message ? { message: mine } : {}) };
    if (body.message && body.message.length < 12) {
      said.className = "said bad";
      said.textContent = "Your sentence is too short to be the film's message.";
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
        said.textContent = "Sent. Your agent writes the brief from it and comes back with ways to tell the film.";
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
