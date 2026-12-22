// The scenes under the film, as long as each one lasts: a click is about a whole scene, a drag
// about any stretch of frames. What is said of it goes to the agent with that stretch.
import { esc } from "./page.js";

export type StripScene = { id: string; from: number; to: number; image?: string };

/** The film cut into its scenes with no gaps: each reaches until the next one begins. */
export function stripScenes(
  scenes: { id: string; from: number; to: number; image?: string | undefined }[],
  frames: number,
): StripScene[] {
  if (scenes.length === 0) return [{ id: "The whole film", from: 0, to: frames }];
  return scenes
    .map(({ id, from, image }, i) => ({
      id,
      from: i === 0 ? 0 : from,
      to: scenes[i + 1]?.from ?? frames,
      ...(image ? { image } : {}),
    }))
    .filter((s) => s.to > s.from);
}

export const stripCss = `
  .strip { position: relative; flex: none; width: 100%; height: 44px; border-radius: 8px; touch-action: pan-y; cursor: pointer; user-select: none; -webkit-user-select: none; }
  .tool .strip .scene { position: absolute; top: 0; bottom: 0; display: flex; align-items: center; gap: 8px; min-width: 0; padding: 4px 8px 4px 4px; overflow: hidden; border-radius: 0; text-align: left; background: #1f1f1c; box-shadow: inset -2px 0 0 var(--bg); container-type: size; touch-action: pan-y; }
  .tool .strip .scene:first-of-type { border-radius: 8px 0 0 8px; } .tool .strip .scene:last-of-type { border-radius: 0 8px 8px 0; box-shadow: none; } .tool .strip .scene:only-of-type { border-radius: 8px; }
  .tool .strip .scene:active { transform: none; } .tool .strip .scene:focus-visible { outline-offset: -2px; }
  .tool .strip .scene img { flex: none; width: auto; height: 36px; aspect-ratio: var(--ratio); max-width: 64px; object-fit: cover; border: 0; border-radius: 5px; background: none; pointer-events: none; }
  .strip .scene span { min-width: 0; display: grid; gap: 3px; } .strip .scene :is(b, i) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 500 13px/1.2 var(--sans); } .strip .scene i { font-weight: 400; font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
  @container (max-width: 118px) { .strip .scene img { display: none; } .strip .scene span { padding-left: 4px; } }
  @container (max-width: 44px) { .strip .scene i { display: none; } .strip .scene b { font-size: 11px; } }
  .strip .chosen { position: absolute; z-index: 1; top: 0; bottom: 0; border-radius: 6px; background: rgb(26 109 255 / 0.24); box-shadow: inset 0 0 0 2px #5b95ff; pointer-events: none; } .strip .chosen[hidden] { display: none; }
  .strip .end { position: absolute; top: 0; bottom: 0; width: 12px; padding: 0; background: #5b95ff; cursor: ew-resize; pointer-events: auto; touch-action: none; display: grid; place-items: center; } .strip .end::before { content: ""; width: 2px; height: 14px; border-radius: 1px; background: #fff; } .strip .end::after { content: ""; position: absolute; inset: 0 -8px; }
  .strip .end.a { left: 0; border-radius: 6px 0 0 6px; } .strip .end.b { right: 0; border-radius: 0 6px 6px 0; } .strip .end:focus-visible { outline: 2px solid #fff; outline-offset: -2px; }
  .strip .now { position: absolute; z-index: 2; top: -8px; bottom: 0; width: 2px; margin-left: -1px; border-radius: 1px; background: var(--text); box-shadow: 0 0 0 1px rgb(0 0 0 / 0.35); pointer-events: none; }
  @media (hover: hover) { .tool .strip .scene:hover { background: #2b2b27; } }`;

export function stripHtml(
  scenes: StripScene[],
  { fps, frames }: { fps: number; frames: number },
): string {
  const secs = (f: number) => (f / fps).toFixed(1);
  const part = (f: number) => `${((f / Math.max(1, frames)) * 100).toFixed(3)}%`;
  return `<div class="strip" role="group" aria-label="Scenes">${scenes
    .map(
      (s) =>
        `<button type="button" class="scene" aria-pressed="false" style="left:${part(s.from)};width:${part(s.to - s.from)}" title="${esc(s.id)}" aria-label="Note on ${esc(s.id)}, ${secs(s.from)} to ${secs(s.to)} s">${s.image ? `<img src="${s.image}" alt="" draggable="false">` : ""}<span><b>${esc(s.id)}</b><i>${secs(s.to - s.from)} s</i></span></button>`,
    )
    .join(
      "",
    )}<div class="chosen" hidden><span class="end a" role="slider" tabindex="0" aria-label="Start of the stretch"></span><span class="end b" role="slider" tabindex="0" aria-label="End of the stretch"></span></div><div class="now"></div></div>`;
}

/** Runs inside the notes' script, on what it has: the film, the note being written, its marks. */
export const stripScript = (scenes: StripScene[], stops: number[]) => `
    // ── The scenes under the film: a stretch of it is picked there, as a thing is in the frame.
    const SCENES = ${JSON.stringify(scenes.map(({ id, from, to }) => ({ id, from, to }))).replaceAll("<", "\\u003c")};
    const EDGES = ${JSON.stringify([...new Set([0, ...scenes.map((s) => s.to), ...stops])])};
    const strip = tool.querySelector(".strip"), chosen = strip.querySelector(".chosen"), needle = strip.querySelector(".now");
    const blocks = [...strip.querySelectorAll(".scene")], ends = [...chosen.querySelectorAll(".end")];
    /** The scenes a stretch has all of, when it is made of whole ones. */
    const wholes = ({ from, to }) => {
      const s = SCENES.filter((s) => s.from >= from && s.to <= to);
      return s.length && s[0].from === from && s[s.length - 1].to === to ? s : [];
    };
    const stretch = ({ from, to }) => (from / FPS).toFixed(1) + " to " + secs(to);
    const spanName = (span) => {
      const s = wholes(span);
      if (s.length) return s.length === 1 ? s[0].id : s.length === SCENES.length ? "The whole film" : s.length > 3 ? s.length + " scenes" : s.slice(0, -1).map((x) => x.id).join(", ") + " and " + s[s.length - 1].id;
      const under = SCENES.filter((x) => x.from < span.to && x.to > span.from);
      return "Part of " + (under.length > 2 ? under.length + " scenes" : under.map((x) => x.id).join(" and "));
    };
    const frameAt = (x) => { const r = strip.getBoundingClientRect(); return Math.max(0, Math.min(LAST + 1, Math.round((x - r.left) / r.width * (LAST + 1)))); };
    const markSpan = () => {
      const span = open && open.span;
      chosen.hidden = !span; tool.classList.toggle("spanning", Boolean(span));
      blocks.forEach((b, i) => b.setAttribute("aria-pressed", String(Boolean(span && SCENES[i].from >= span.from && SCENES[i].to <= span.to))));
      if (!span) return;
      chosen.style.left = span.from / (LAST + 1) * 100 + "%"; chosen.style.width = (span.to - span.from) / (LAST + 1) * 100 + "%";
      ends.forEach((e, i) => { const v = i ? span.to : span.from; e.setAttribute("aria-valuemin", "0"); e.setAttribute("aria-valuemax", String(LAST + 1)); e.setAttribute("aria-valuenow", String(v)); e.setAttribute("aria-valuetext", secs(v)); });
    };
    /** The note is about these frames; "shown" is the one to look at. */
    const setSpan = (from, to, shown) => {
      open.span = { from: Math.max(0, Math.min(from, to - 1)), to: Math.min(LAST + 1, Math.max(to, from + 1)) };
      open.frame = Math.max(open.span.from, Math.min(open.span.to - 1, shown));
      go(open.frame); tell(); markSpan();
    };
    const about = (from, to, shown) => {
      if (!open || !open.span) { leave(); if (notes.length >= 30) return false; start(null, true); }
      setSpan(from, to, shown); pins();
      return true;
    };
    const pickScene = (k, shown, more) => {
      const s = SCENES[k], had = more && open && open.span;
      // Another one keeps what was written about the first.
      if (!more && open && open.span && text.value.trim() && !(open.span.from === s.from && open.span.to === s.to)) leave();
      if (about(had ? Math.min(had.from, s.from) : s.from, had ? Math.max(had.to, s.to) : s.to, shown)) text.focus({ preventScroll: true });
    };
    blocks.forEach((b, k) => { b.onclick = (e) => { if (e.detail === 0 && !busy) pickScene(k, Math.floor((SCENES[k].from + SCENES[k].to) / 2), e.shiftKey); }; });
    let pull = null;
    strip.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || !e.isPrimary || busy || pull) return;
      const end = ends.indexOf(e.target.closest(".end"));
      pull = { id: e.pointerId, x: e.clientX, f: frameAt(e.clientX), end, on: false };
      if (end >= 0) { e.preventDefault(); pull.on = true; pull.f = end ? open.span.from : open.span.to; strip.setPointerCapture(e.pointerId); }
    });
    strip.addEventListener("pointermove", (e) => {
      if (!pull || e.pointerId !== pull.id) return;
      const near = e.altKey ? 0 : 7 * (LAST + 1) / strip.clientWidth;
      const catches = (f) => EDGES.reduce((best, v) => Math.abs(v - f) <= Math.min(near, Math.abs(best - f) || (best === f ? near : 0)) ? v : best, f);
      if (!pull.on) {
        if (Math.abs(e.clientX - pull.x) < 5) return;
        pull.f = catches(pull.f);
        if (open && open.span && text.value.trim()) leave();
        if (!about(pull.f, pull.f + 1, pull.f)) { pull = null; return; }
        pull.on = true; strip.setPointerCapture(e.pointerId);
      }
      const f = catches(frameAt(e.clientX)), from = Math.min(f, pull.f), to = Math.max(f, pull.f);
      // The film shows the end that is being pulled.
      setSpan(from, to, f >= pull.f ? to - 1 : from);
    });
    const release = (e) => {
      if (!pull || e.pointerId !== pull.id) return;
      const p = pull; pull = null;
      if (e.type === "pointercancel") return;
      if (!p.on) { const f = Math.min(LAST, p.f); pickScene(SCENES.findIndex((s) => f < s.to), f, e.shiftKey); }
      else if (e.pointerType !== "touch") text.focus({ preventScroll: true });
      place();
    };
    strip.addEventListener("pointerup", release); strip.addEventListener("pointercancel", release);
    ends.forEach((el, i) => el.addEventListener("keydown", (e) => {
      const by = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 }[e.key];
      if (!by || !open || !open.span) return;
      e.preventDefault();
      const step = by * (e.shiftKey ? 10 : 1), { from, to } = open.span;
      if (i) setSpan(from, Math.max(from + 1, to + step), to + step - 1); else setSpan(Math.min(to - 1, from + step), to, from + step);
    }));`;
