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

const css = `
  .kind + .kind { margin-top: 28px; } .kind > h3 { display: flex; gap: 6px; padding: 0 4px 10px; font: 500 14px/1.4 var(--sans); letter-spacing: 0; text-transform: none; } .kind > h3 span { font-weight: 400; color: var(--muted); font-variant-numeric: tabular-nums; }
  .items { display: grid; grid-template-columns: repeat(auto-fill, minmax(212px, 1fr)); gap: 12px; }
  .tool .item { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto 1fr; gap: 10px 8px; align-items: end; padding: 8px; }
  .item .look { grid-column: 1 / -1; aspect-ratio: 4 / 3; display: grid; place-items: center; padding: 10px; overflow: hidden; min-height: 0; }
  .item .look :is(img, video) { max-width: 100%; max-height: 100%; min-height: 0; object-fit: contain; border-radius: 6px; } .item .look video { width: 100%; height: 100%; } .item .none { color: var(--muted); font-size: 13px; }
  .item .about { min-width: 0; padding: 0 4px 2px; align-self: center; } .item .label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; font-weight: 500; line-height: 1.4; }
  @media (max-width: 819px) { .items { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; } .tool .item { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto 1fr auto; } }`;

export function materialPage(i: MaterialPageInput): string {
  const item = (m: MaterialShown) => {
    const look = m.clip
      ? `<video src="${esc(m.clip)}" ${m.picture ? `poster="${esc(m.picture)}"` : ""} muted loop playsinline preload="metadata" aria-label="${esc(m.label)}"></video>`
      : m.picture
        ? `<img src="${esc(m.picture)}" alt="${esc(m.label)}">`
        : `<span class="none">No picture</span>`;
    return `<article class="card option whole item" data-id="${esc(m.id)}">
      <div class="well look">${look}</div>
      <div class="about"><p class="label" title="${esc(m.label)}">${esc(m.label)}</p><p class="tag-line">${esc(m.size)}</p></div>
      ${pickHtml(`<input type="checkbox" name="picked" value="${esc(m.id)}" data-label="${esc(m.label)}" data-about="${esc(`${KIND[m.kind].one}, ${m.size}`)}"${m.picture ? ` data-image="${esc(m.picture)}"` : ""} aria-label="${esc(`${KIND[m.kind].one}: ${m.label}`)}">`, "Use")}
    </article>`;
  };
  const kinds = (Object.keys(KIND) as MaterialShown["kind"][])
    .map((kind) => ({ kind, own: i.items.filter((m) => m.kind === kind) }))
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
    table: kinds,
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
      sent: "Sent. Your agent tells the story with what you picked.",
      picked: (x) => {
        if (x.checked && order.length >= MOST) { x.checked = false; full = true; return; }
        full = false; order = order.filter((id) => id !== x.value); if (x.checked) order.push(x.value);
      },
      drop: (id) => { const x = box(id); x.checked = false; page.picked(x); },
      picks: () => order.map((id) => { const x = box(id), d = x.dataset; return { id, title: d.label, about: d.about, image: d.image, clip: x.closest(".item").querySelector("video") }; }),
      state: () => ({ ready: order.length > 0, sum: full ? "That is the most: take one out first" : order.length ? order.length + " of " + MOST + " at most" : "Pick one or more" }),
      body: () => { const note = form.elements.note.value.trim(); return { picked: order, ...(note ? { note } : {}) }; },
      words: (b) => "Material: " + b.picked.join(", ") + "." + (b.note ? " " + b.note : ""),
    };`;
