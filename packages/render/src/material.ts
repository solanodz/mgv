// The material page: after the brief, before the story. Everything the page has that a film can
// show (its components, the graphics it moves, its videos and pictures) laid out for the person,
// who picks what goes in the film. The story is told only with what they picked.
import { choicePage, pickHtml } from "./choice.js";
import { esc } from "./page.js";

/** The most a film is made of: past it, no beat has room to show each one. */
export const MOST_MATERIAL = 12;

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
  /** Why it goes with what the film says, when the agent suggests it. */
  why?: string;
};

export type MaterialPageInput = {
  name: string;
  /** The angle the person picked, the sentence the film says. */
  angle: string;
  items: MaterialShown[];
  faces: boolean;
};

const KIND: Record<MaterialShown["kind"], { one: string; all: string }> = {
  video: { one: "Moving", all: "What moves" },
  component: { one: "Component", all: "Components" },
  image: { one: "Picture", all: "Pictures" },
};

/** A component this small is a piece of something else: it is kept out of the way. */
const isSmall = (m: MaterialShown) => {
  const [w = 0, h = 0] = m.size.split("x").map(Number);
  return m.kind === "component" && !m.why && w > 0 && (h < 48 || w * h < 24_000);
};
/** With fewer things than this, there is nothing to look through. */
const MANY = 9;

const css = `
  .tool .fits > h3 { align-items: center; padding-bottom: 8px; } .tool .fits .use { margin-left: auto; } .item .why { font-size: 14px; font-weight: 500; line-height: 1.35; text-wrap: pretty; } .fits .item .label { margin-top: 4px; color: var(--muted); font-size: 13px; font-weight: 400; } .fits .item .about { align-self: start; }
  .sift { position: sticky; z-index: 4; top: 0; display: flex; align-items: center; gap: 8px; margin: 0 -4px 12px; padding: 8px 4px; background: var(--bg); } .fits + .sift { margin-top: 20px; } .sift .tabs { display: flex; gap: 2px; padding: 3px; border-radius: 9px; background: var(--well); } .tool .sift .tabs button { padding: 8px 11px; border-radius: 7px; color: #94938b; white-space: nowrap; } .tool .sift .tabs button[aria-pressed="true"] { background: var(--key); color: var(--text); }
  .sift input { flex: 0 1 240px; min-width: 0; height: 34px; margin-left: auto; padding: 0 11px; border: 1px solid #34342f; border-radius: 9px; background: var(--well); color: var(--text); font: 400 14px/1 var(--sans); } .sift input::placeholder { color: #94938b; } .tool .sift input:focus-visible { outline: 0; border-color: var(--you); } .sift input::-webkit-search-cancel-button { filter: invert(0.7); }
  .kind.small > summary { padding: 0 4px 10px; font: 500 14px/1.4 var(--sans); color: var(--text); } .kind.small > summary span { font-weight: 400; color: var(--muted); } .nothing { padding: 24px 4px; color: var(--muted); }
  .kind + .kind { margin-top: 28px; } .kind > h3 { display: flex; gap: 6px; padding: 0 4px 10px; font: 500 14px/1.4 var(--sans); letter-spacing: 0; text-transform: none; } .kind > h3 span { font-weight: 400; color: var(--muted); font-variant-numeric: tabular-nums; }
  .items { display: grid; grid-template-columns: repeat(auto-fill, minmax(212px, 1fr)); gap: 12px; }
  .tool .item { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto 1fr; gap: 10px 8px; align-items: end; padding: 8px; }
  .item .look { grid-column: 1 / -1; aspect-ratio: 4 / 3; display: grid; place-items: center; padding: 10px; overflow: hidden; min-height: 0; background: #2b2b27; }
  .item .look :is(img, video) { max-width: 100%; max-height: 100%; min-height: 0; object-fit: contain; border-radius: 6px; } .item .look video { width: 100%; height: 100%; } .item .none { color: var(--muted); font-size: 13px; }
  .item .about { min-width: 0; padding: 0 4px 2px; align-self: center; } .item .label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; font-weight: 500; line-height: 1.4; }
  @media (max-width: 819px) { .sift { flex-wrap: wrap; } .sift .tabs { width: 100%; } .tool .sift .tabs button { flex: 1; height: 38px; padding: 0 6px; } .sift input { flex: 1; height: 44px; margin: 0; font-size: 16px; } .items { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; } .tool .item { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto 1fr auto; } }`;

export function materialPage(i: MaterialPageInput): string {
  const item = (m: MaterialShown) => {
    const look = m.clip
      ? `<video src="${esc(m.clip)}" ${m.picture ? `poster="${esc(m.picture)}"` : ""} muted loop playsinline preload="metadata" aria-label="${esc(m.label)}"></video>`
      : m.picture
        ? `<img src="${esc(m.picture)}" alt="${esc(m.label)}">`
        : `<span class="none">No picture</span>`;
    return `<article class="card option whole item" data-id="${esc(m.id)}" data-kind="${m.kind}">
      <div class="well look">${look}</div>
      <div class="about">${m.why ? `<p class="why">${esc(m.why)}</p>` : ""}<p class="label" title="${esc(m.label)}">${esc(m.label)}</p><p class="tag-line">${esc(m.size)}</p></div>
      ${pickHtml(`<input type="checkbox" name="picked" value="${esc(m.id)}" data-label="${esc(m.label)}" data-about="${esc(`${KIND[m.kind].one}, ${m.size}`)}"${m.picture ? ` data-image="${esc(m.picture)}"` : ""} aria-label="${esc(`${KIND[m.kind].one}: ${m.label}`)}">`, "Use")}
    </article>`;
  };
  const fits = i.items.filter((m) => m.why);
  const rest = i.items.filter((m) => !m.why && !isSmall(m));
  const small = i.items.filter(isSmall);
  const has = (Object.keys(KIND) as MaterialShown["kind"][]).filter((k) =>
    i.items.some((m) => m.kind === k),
  );
  const suggested = fits.length
    ? `<section class="kind fits"><h3>Goes with your message <span>${String(fits.length)}</span><button type="button" class="key use">Use ${fits.length === 1 ? "it" : `these ${String(fits.length)}`}</button></h3><div class="items">${fits.map(item).join("")}</div></section>`
    : "";
  const sift =
    i.items.length >= MANY
      ? `<div class="sift">${has.length > 1 ? `<div class="tabs" role="group" aria-label="What to look through"><button type="button" data-kind="" aria-pressed="true">All</button>${has.map((k) => `<button type="button" data-kind="${k}" aria-pressed="false">${KIND[k].all}</button>`).join("")}</div>` : ""}<input type="search" placeholder="Search its words" aria-label="Search the material by its words" autocomplete="off"></div>`
      : "";
  const folded = small.length
    ? `<details class="kind small"><summary>Small pieces <span>${String(small.length)}, like tags and labels</span></summary><div class="items">${small.map(item).join("")}</div></details>`
    : "";
  const kinds = (Object.keys(KIND) as MaterialShown["kind"][])
    .map((kind) => ({ kind, own: rest.filter((m) => m.kind === kind) }))
    .filter(({ own }) => own.length > 0)
    .map(
      ({ kind, own }) =>
        `<section class="kind"><h3>${KIND[kind].all} <span>${String(own.length)}</span></h3><div class="items">${own.map(item).join("")}</div></section>`,
    )
    .join("");
  return choicePage({
    name: i.name,
    title: "what goes in the film",
    step: "Material",
    meta: `${String(i.items.length)} things on the page`,
    question: "What goes in the film?",
    help: `<p>Everything the page has that a film can show. The story is told only with what you pick, and the page's own words. Up to ${String(MOST_MATERIAL)} things.</p>`,
    table: `${suggested}${sift}${kinds}${folded}<p class="nothing" hidden>Nothing on the page says that.</p>`,
    css,
    says: i.angle,
    blank: {
      title: "Nothing picked yet",
      text: "Click what you want to see in the film. It is listed here as you pick it.",
    },
    own: {
      name: "note",
      label: "Anything else?",
      help: "Optional. What to lead with, or what of the page is missing here.",
      most: 300,
    },
    script,
    faces: i.faces,
  });
}

const script = `
    // In the order they were picked, as they are listed.
    let order = [], full = false;
    const MOST = ${String(MOST_MATERIAL)};
    const box = (id) => [...form.querySelectorAll('input[name="picked"]')].find((x) => x.value === id);
    const page = {
      given: (b) => {
        for (const id of b.picked) { const x = box(id); if (x && !x.checked) { x.checked = true; page.picked(x); } }
        if (b.note) form.elements.note.value = b.note;
      },
      picked: (x) => {
        if (x.checked && order.length >= MOST) { x.checked = false; full = true; return; }
        full = false; order = order.filter((id) => id !== x.value); if (x.checked) order.push(x.value);
      },
      drop: (id) => { const x = box(id); x.checked = false; page.picked(x); },
      picks: () => order.map((id) => { const x = box(id), d = x.dataset; return { id, title: d.label, about: d.about, image: d.image, clip: x.closest(".item").querySelector("video") }; }),
      state: () => ({ ready: order.length > 0, sum: full ? "That is the most: take one out first" : order.length ? order.length + " of " + MOST + " at most" : "Pick one or more" }),
      body: () => { const note = form.elements.note.value.trim(); return { picked: order, ...(note ? { note } : {}) }; },
      words: (b) => "Material: " + b.picked.join(", ") + "." + (b.note ? " " + b.note : ""),
    };
    // What goes with the message, all at once: picked as if each had been pressed.
    const use = $(".use");
    if (use) {
      const theirs = [...form.querySelectorAll(".fits input")], says = use.textContent;
      const left = () => theirs.filter((x) => !x.checked);
      use.onclick = () => { for (const x of left()) { x.checked = true; x.dispatchEvent(new Event("change", { bubbles: true })); } };
      const paint = () => { use.disabled = !left().length; use.textContent = left().length ? says : "Picked"; };
      form.addEventListener("change", paint); setTimeout(paint);
    }
    // Looking through it only hides: what is picked stays picked.
    const sift = $(".sift");
    if (sift) {
      const search = sift.querySelector("input"), tabs = [...sift.querySelectorAll("button")], folded = $(".small");
      let kind = "";
      const paint = () => {
        const words = search.value.trim().toLowerCase();
        for (const x of form.querySelectorAll(".item")) x.hidden = Boolean((kind && x.dataset.kind !== kind) || (words && !x.querySelector(".about").textContent.toLowerCase().includes(words)));
        const none = [...form.querySelectorAll(".kind")].filter((k) => (k.hidden = !k.querySelector(".item:not([hidden])")));
        if (folded) folded.open = Boolean(words) || Boolean(folded.querySelector("input:checked"));
        $(".nothing").hidden = none.length < form.querySelectorAll(".kind").length;
      };
      search.addEventListener("input", (e) => { e.stopPropagation(); paint(); });
      search.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
      for (const t of tabs) t.onclick = () => { kind = t.dataset.kind; for (const o of tabs) o.setAttribute("aria-pressed", String(o === t)); paint(); };
    }`;
