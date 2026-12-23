// The scenes under the film, as long as each one lasts: a click is about a whole scene, a drag
// about any stretch of frames. What is said of it goes to the agent with that stretch.
import { esc } from "./page.js";

/** What a scene's button draws: a bin to take it out, an arrow to put it back. */
const BIN =
  '<svg class="bin" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4.500h10M6.500 4.500V3h3v1.500M4.500 4.500l.5 8.500h6l.5-8.500"/></svg><svg class="undo" viewBox="0 0 16 16" aria-hidden="true"><path d="M5.500 3L2.500 6l3 3M2.500 6H9.500a3.500 3.500 0 0 1 0 7H6"/></svg>';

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
  .strip { position: relative; flex: none; width: 100%; height: 48px; border-radius: 6px; touch-action: pan-y; cursor: pointer; user-select: none; -webkit-user-select: none; }
  .tool .strip .scene { position: absolute; top: 0; bottom: 0; display: flex; align-items: center; gap: 8px; min-width: 0; padding: 4px 8px 4px 4px; overflow: hidden; border-radius: 0; text-align: left; background: var(--key); box-shadow: inset -2px 0 0 var(--well); container-type: size; touch-action: pan-y; }
  .tool .strip .scene:first-of-type { border-radius: 6px 0 0 6px; } .tool .strip .scene:last-of-type { border-radius: 0 6px 6px 0; box-shadow: none; } .tool .strip .scene:only-of-type { border-radius: 6px; }
  .tool .strip .scene:active { transform: none; } .tool .strip .scene:focus-visible { outline-offset: -2px; }
  .tool .strip .scene img { flex: none; width: auto; height: 38px; aspect-ratio: var(--ratio); max-width: 68px; object-fit: cover; border: 0; border-radius: 4px; background: none; pointer-events: none; }
  .strip .scene span { min-width: 0; display: grid; gap: 3px; } .strip .scene :is(b, i) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 500 13px/1.2 var(--sans); } .strip .scene i { font-weight: 400; font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
  @container (max-width: 118px) { .strip .scene img { display: none; } .strip .scene span { padding-left: 4px; } }
  @container (max-width: 44px) { .strip .scene i { display: none; } .strip .scene b { font-size: 11px; } }
  .strip .cuts { position: absolute; inset: 0; pointer-events: none; } .tool .strip .cut { position: absolute; z-index: 1; top: 10px; width: 28px; height: 28px; min-width: 0; min-height: 0; margin-left: -34px; padding: 0; display: grid; place-items: center; border-radius: 7px; background: var(--edge); color: var(--text); pointer-events: auto; } .tool .strip .cut[hidden] { display: none; }
  .strip .cut svg { width: 15px; height: 15px; } .strip .cut .undo, .strip .cut[aria-pressed="true"] .bin { display: none; } .strip .cut[aria-pressed="true"] .undo { display: block; }
  .tool .strip .scene.out { background: repeating-linear-gradient(135deg, var(--well) 0 6px, var(--key) 6px 12px); } .strip .scene.out img { opacity: 0.3; } .strip .scene.out b { text-decoration: line-through; color: var(--muted); }
  .strip .chosen { position: absolute; z-index: 1; top: 0; bottom: 0; border-radius: 6px; background: rgb(26 109 255 / 0.24); box-shadow: inset 0 0 0 2px var(--you); pointer-events: none; } .strip .chosen[hidden] { display: none; }
  .strip .end { position: absolute; top: 0; bottom: 0; width: 12px; padding: 0; background: var(--you); cursor: ew-resize; pointer-events: auto; touch-action: none; display: grid; place-items: center; } .strip .end::before { content: ""; width: 2px; height: 14px; border-radius: 1px; background: #fff; } .strip .end::after { content: ""; position: absolute; inset: 0 -8px; }
  .strip .end.a { left: 0; border-radius: 6px 0 0 6px; } .strip .end.b { right: 0; border-radius: 0 6px 6px 0; } .strip .end:focus-visible { outline: 2px solid #fff; outline-offset: -2px; }
  .strip .now { position: absolute; z-index: 2; top: -8px; bottom: 0; width: 2px; margin-left: -1px; border-radius: 1px; background: var(--text); box-shadow: 0 0 0 1px rgb(0 0 0 / 0.35); pointer-events: none; }
  /* By touch, a scene's note takes it out: here it would cover the names. */
  @media (hover: none) { .tool .strip .cut:not([aria-pressed="true"]) { display: none; } }
  @media (hover: hover) { .tool .strip .scene:not(.out):hover { background: var(--key-over); } .strip .cut:not([aria-pressed="true"], .near, :focus-visible) { opacity: 0; } .tool .strip .cut:not(:disabled):hover { background: #45453e; } }`;

export function stripHtml(
  scenes: StripScene[],
  { fps, frames }: { fps: number; frames: number },
): string {
  const secs = (f: number) => (f / fps).toFixed(1);
  const part = (f: number) => `${((f / Math.max(1, frames)) * 100).toFixed(3)}%`;
  return `<div class="strip" role="group" aria-label="Scenes">${scenes
    .map(
      (s) =>
        `<button type="button" class="scene" aria-pressed="false" style="left:${part(s.from)};width:${part(s.to - s.from)}" title="${esc(named(s.id))}" aria-label="Note on ${esc(named(s.id))}, ${secs(s.from)} to ${secs(s.to)} s">${s.image ? `<img src="${s.image}" alt="" draggable="false">` : ""}<span><b>${esc(named(s.id))}</b><i>${secs(s.to - s.from)} s</i></span></button>`,
    )
    .join("")}${
    scenes.length > 1
      ? `<div class="cuts">${scenes
          .map(
            (s) =>
              `<button type="button" class="cut" aria-pressed="false" style="left:${part(s.to)}" title="Remove ${esc(named(s.id))}" aria-label="Remove ${esc(named(s.id))}">${BIN}</button>`,
          )
          .join("")}</div>`
      : ""
  }<div class="chosen" hidden><span class="end a" role="slider" tabindex="0" aria-label="Start of the stretch"></span><span class="end b" role="slider" tabindex="0" aria-label="End of the stretch"></span></div><div class="now"></div></div>`;
}

/** Runs inside the notes' script, on what it has: the film, the note being written, its marks. */
export const stripScript = (scenes: StripScene[], stops: number[]) => `
    // ── The scenes under the film: a stretch of it is picked there, as a thing is in the frame.
    const SCENES = ${JSON.stringify(scenes.map(({ id, from, to }) => ({ id, from, to }))).replaceAll("<", "\\u003c")};
    const EDGES = ${JSON.stringify([...new Set([0, ...scenes.map((s) => s.to), ...stops])])};
    const strip = tool.querySelector(".strip"), chosen = strip.querySelector(".chosen"), needle = strip.querySelector(".now");
    const blocks = [...strip.querySelectorAll(".scene")], ends = [...chosen.querySelectorAll(".end")], bins = [...strip.querySelectorAll(".cut")];
    // ── A scene taken out: a note like the others, so it is undone, kept on a reload and sent as they are.
    const outAt = (k) => notes.findIndex((n) => n.remove && n.span.from === SCENES[k].from && n.span.to === SCENES[k].to);
    const isOut = (k) => outAt(k) >= 0;
    const stays = () => SCENES.filter((s, k) => !isOut(k));
    const markCuts = () => {
      const last = stays().length < 2;
      blocks.forEach((b, k) => b.classList.toggle("out", isOut(k)));
      bins.forEach((c, k) => {
        const out = isOut(k), name = SCENES[k].id;
        c.setAttribute("aria-pressed", String(out));
        c.title = out ? "Put " + name + " back" : last ? "The film needs a scene" : "Remove " + name;
        c.setAttribute("aria-label", c.title); c.disabled = busy || (!out && (last || notes.length >= 30));
        // Too narrow for it: its note has the same button.
        c.hidden = !out && (SCENES[k].to - SCENES[k].from) / (LAST + 1) * strip.clientWidth < 40;
      });
    };
    /** Takes scenes out, or puts them back. One always stays. */
    const cutScenes = (list, out) => {
      if (busy) return;
      leave();
      const were = notes.length;
      for (const k of list) {
        const at = outAt(k), s = SCENES[k];
        if (!out && at >= 0) notes.splice(at, 1);
        if (out && at < 0 && stays().length > 1 && notes.length < 30) notes.push({ frame: s.from, point: null, picks: [], text: "Remove this scene", span: { from: s.from, to: s.to }, remove: true });
      }
      if (notes.length === were) return;
      film.pause(); draw();
      const left = stays().reduce((sum, s) => sum + s.to - s.from, 0);
      say(left === LAST + 1 ? "" : "Without what you removed, the film is " + secs(left) + ". Play skips it.");
    };
    bins.forEach((c, k) => {
      c.onclick = () => cutScenes([k], !isOut(k));
      for (const x of [c, blocks[k]]) { x.addEventListener("pointerenter", () => c.classList.add("near")); x.addEventListener("pointerleave", () => c.classList.remove("near")); }
    });
    /** Where the film goes on from a frame: past what was taken out, or null when nothing is left. */
    const goesOn = (f) => {
      const k = SCENES.findIndex((s) => f < s.to);
      if (k < 0 || !isOut(k)) return f;
      const next = SCENES.find((s, j) => j > k && !isOut(j));
      return next ? next.from : null;
    };
    /** The scenes a stretch has all of, when it is made of whole ones. */
    const wholes = ({ from, to }) => {
      const s = SCENES.filter((s) => s.from >= from && s.to <= to);
      return s.length && s[0].from === from && s[s.length - 1].to === to ? s : [];
    };
    const stretch = ({ from, to }) => (from / FPS).toFixed(1) + " to " + secs(to);
    /** A scene's name as the strip writes it. */
    const read = (x) => { const w = x.id.replaceAll("-", " ").trim(); return w.charAt(0).toUpperCase() + w.slice(1); };
    const spanName = (span) => {
      const s = wholes(span);
      if (s.length) return s.length === 1 ? read(s[0]) : s.length === SCENES.length ? "The whole film" : s.length > 3 ? s.length + " scenes" : s.slice(0, -1).map((x) => read(x)).join(", ") + " and " + read(s[s.length - 1]);
      const under = SCENES.filter((x) => x.from < span.to && x.to > span.from);
      return "Part of " + (under.length > 2 ? under.length + " scenes" : under.map((x) => read(x)).join(" and "));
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
      // Out of the film, there is nothing to say of it but putting it back.
      if (isOut(k) && !had) { leave(); go(shown); return; }
      // Another one keeps what was written about the first.
      if (!more && open && open.span && text.value.trim() && !(open.span.from === s.from && open.span.to === s.to)) leave();
      if (about(had ? Math.min(had.from, s.from) : s.from, had ? Math.max(had.to, s.to) : s.to, shown)) text.focus({ preventScroll: true });
    };
    blocks.forEach((b, k) => { b.onkeydown = (e) => { if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); cutScenes([k], !isOut(k)); } }; b.onclick = (e) => { if (e.detail === 0 && !busy) pickScene(k, Math.floor((SCENES[k].from + SCENES[k].to) / 2), e.shiftKey); }; });
    let pull = null;
    strip.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || !e.isPrimary || busy || pull || e.target.closest(".cut")) return;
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

/** A scene's id as the person reads it: "the-claim" is "The claim". */
export function named(id: string): string {
  const words = id.replaceAll("-", " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
