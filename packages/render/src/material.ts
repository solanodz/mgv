// The material page: after the brief, before the story. Everything the page has that a film can
// show (its components, the graphics it moves, its videos and pictures) laid out for the person,
// who picks what goes in the film. The story is told only with what they picked.
import { baseCss, esc } from "./page.js";

export type MaterialShown = {
  /** How the agent names it: a component's name, or the file of a picture or video. */
  id: string;
  kind: "component" | "video" | "image";
  /** What it is, in a few words: a component's own text, a picture's alt. */
  label: string;
  /** A picture of it next to the page, or the clip itself for a video. */
  picture?: string;
  clip?: string;
  size: string;
};

export type MaterialPageInput = {
  name: string;
  /** The angle the person picked, the sentence the film says. */
  angle: string;
  items: MaterialShown[];
  faces: boolean;
};

const KIND: Record<MaterialShown["kind"], string> = {
  component: "Component",
  video: "Moving",
  image: "Picture",
};

export function materialPage(i: MaterialPageInput): string {
  const items = i.items
    .map((m) => {
      const look = m.clip
        ? `<video src="${esc(m.clip)}" ${m.picture ? `poster="${esc(m.picture)}"` : ""} muted loop playsinline autoplay preload="metadata" aria-label="${esc(m.label)}"></video>`
        : m.picture
          ? `<img src="${esc(m.picture)}" alt="${esc(m.label)}" loading="lazy">`
          : `<span class="none">No picture</span>`;
      return `<label class="item" data-id="${esc(m.id)}">
      <div class="look">${look}</div>
      <div class="about">
        <p class="meta">${KIND[m.kind]} · ${esc(m.size)}</p>
        <p class="label">${esc(m.label)}</p>
      </div>
      <input type="checkbox" name="picked" value="${esc(m.id)}" aria-label="${esc(`${KIND[m.kind]}: ${m.label}`)}">
      <span class="tick" aria-hidden="true">In the film</span>
    </label>`;
    })
    .join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(i.name)}: what goes in the film</title>
<style>
  ${baseCss(i.faces)}
  .items { margin-top: 48px; display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; }
  .item { position: relative; display: flex; flex-direction: column; border: 1px solid var(--border); border-radius: 16px; overflow: hidden; cursor: pointer; transition: border-color 160ms ease, background-color 160ms ease; }
  .item:has(input:checked) { border-color: var(--text); background: var(--surface); }
  .look { aspect-ratio: 4 / 3; display: grid; place-items: center; padding: 16px; background: var(--surface); }
  .look img, .look video { max-width: 100%; max-height: 100%; object-fit: contain; border-radius: 8px; }
  .none { font: 400 13px/1.5 var(--mono); color: var(--muted); }
  .about { padding: 14px 16px 0; }
  .meta { font: 400 12px/1.5 var(--mono); color: var(--muted); }
  .label { margin-top: 4px; font-size: 14px; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .item input { position: absolute; opacity: 0; pointer-events: none; }
  .tick { align-self: flex-start; margin: 14px 16px 16px; display: inline-flex; align-items: center; min-height: 36px; padding: 0 14px; border: 1px solid var(--border); border-radius: 999px; font: 500 13px/1 var(--sans); transition: border-color 160ms ease, transform 160ms ease; }
  .item:has(input:checked) .tick { border-color: var(--text); background: var(--text); color: var(--bg); }
  .item:has(input:focus-visible) { outline: 1px solid var(--text); outline-offset: 3px; }
  .item:active .tick { transform: scale(0.97); }
  @media (hover: hover) { .item:hover { border-color: var(--muted); } }
  .own { margin-top: 56px; padding-top: 32px; border-top: 1px solid var(--border); }
  .own textarea { display: block; width: 100%; max-width: 70ch; min-height: 88px; margin-top: 16px; padding: 12px 14px; resize: vertical; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 10px; font: 400 16px/1.5 var(--sans); }
  .own textarea:focus-visible { outline: 1px solid var(--text); outline-offset: 2px; }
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
  @media (max-width: 820px) { main { padding: 40px 20px 80px; } h1 { font-size: 34px; } }
  @media (prefers-reduced-motion: reduce) { .item, .tick, .bar button { transition: none; } .look video { display: none; } }
</style></head><body><main>
  <form id="choice" novalidate>
  <header>
    <h1>What goes in the film?</h1>
    <p class="concept">${String(i.items.length)} things ${esc(i.name)} shows, as the film can use them. Pick what the film is made of: the story is told only with what you pick, and the page's own words.</p>
    <p class="note">The film says: ${esc(i.angle)}</p>
  </header>
  <section class="items">${items}</section>
  <section class="own">
    <h2>Anything else?</h2>
    <p class="note">Optional. What you want it to lead with, or what of the page is missing here.</p>
    <textarea name="note" maxlength="300" aria-label="Anything else about the material"></textarea>
    <div class="copy" hidden><textarea readonly aria-label="Your choice, to paste in the chat"></textarea><button type="button">Copy</button></div>
  </section>
  <div class="bar"><div class="say"><p class="sum" aria-live="polite">Pick what goes in the film to send it.</p><p class="said" role="status"></p></div><button type="submit" disabled>Send to your agent</button></div>
  </form>
</main>
<script>
  const form = document.getElementById("choice");
  const send = form.querySelector(".bar button");
  const sum = form.querySelector(".sum");
  const said = form.querySelector(".said");
  const copy = form.querySelector(".copy");
  const picked = () => [...form.querySelectorAll('input[name="picked"]:checked')].map((x) => x.value);
  form.addEventListener("change", () => {
    const p = picked();
    send.disabled = p.length === 0;
    sum.textContent = p.length ? p.length + " picked for the film" : "Pick what goes in the film to send it.";
  });
  const offer = (body) => {
    copy.hidden = false;
    const text = copy.querySelector("textarea");
    text.value = "Material: " + body.picked.join(", ") + "." + (body.note ? " " + body.note : "");
    copy.querySelector("button").onclick = async () => {
      text.select();
      try { await navigator.clipboard.writeText(text.value); said.textContent = "Copied. Paste it to your agent in the chat."; } catch { said.textContent = "Select the text and copy it."; }
    };
    said.className = "said";
    said.textContent = "This page can't reach your agent now. Copy your choice and paste it in the chat.";
  };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const p = picked();
    if (!p.length) return;
    const note = form.elements.note.value.trim();
    const body = { picked: p, ...(note ? { note } : {}) };
    if (!location.protocol.startsWith("http")) return offer(body);
    send.disabled = true;
    said.className = "said";
    said.textContent = "Sending…";
    try {
      const r = await fetch("choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const answer = await r.json().catch(() => null);
      if (r.ok && answer && answer.ok) {
        copy.hidden = true;
        said.textContent = "Sent. Your agent tells the story with what you picked.";
      } else {
        said.className = "said bad";
        said.textContent = answer && answer.errors ? answer.errors.map((x) => x.message).join(" ") : "Your agent didn't take it. Try again.";
      }
    } catch {
      offer(body);
    } finally {
      send.disabled = picked().length === 0;
    }
  });
</script>
</body></html>`;
}
