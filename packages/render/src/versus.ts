// The draft against the one the person saw before it: which scenes changed, measured on the two
// videos, and a table of its own where one is wiped over the other. A scene can be asked for as it
// was: that is a note like any other, and goes with the rest.
import { buffer } from "node:stream/consumers";
import { ff, follow } from "./cutout.js";
import { esc } from "./page.js";

type Beat = { id: string; from: number; to: number };

/** The draft before, as the person saw it. */
export type DraftBefore = {
  /** Its video. */
  file: string;
  /** Which draft it was: 1 for the first they saw. */
  n: number;
  frames: number;
  beats: Beat[];
};

/** How a scene is against the same one before. */
export type SceneChange = "same" | "changed" | "new";

/** Wide enough to see a word move, small enough to hold a whole film. */
const WIDE = 96;
/** A pixel this far apart isn't the compression's doing. */
const FAR = 24;
/** A whole frame this much lighter, darker or tinted isn't either: its noise goes both ways. */
const SHIFT = 4;
/** The part of the frame that has to be apart for it to be another frame. */
const PART = 0.004;
/** How long a scene may still show the one next to it, in frames. */
const HANDOFF = 24;

/** A pixel's bytes: its color counts, since two grounds can be as light as each other. */
const RGB = 3;

/** Every frame of a video in color, `WIDE` pixels wide, one after another. */
async function frames(file: string, high: number): Promise<Buffer> {
  const child = ff("ffmpeg", [
    "-v",
    "error",
    "-i",
    file,
    "-map",
    "0:v:0",
    "-vf",
    `scale=${String(WIDE)}:${String(high)}:flags=area`,
    "-fps_mode",
    "passthrough",
    "-f",
    "image2pipe",
    "-c:v",
    "rawvideo",
    "-pix_fmt",
    "rgb24",
    "-",
  ]);
  const running = follow(child, "Comparing the drafts");
  const all = await buffer(child.stdout);
  await running.done;
  return all;
}

/** Whether two runs of frames show something else, for longer than a handoff's edge. `size` is the
 * pixels of a frame. */
export function differ(
  a: Buffer,
  b: Buffer,
  size: number,
  from: { a: number; b: number },
  long: number,
): boolean {
  let apart = 0;
  const enough = Math.max(3, Math.round(long * 0.06));
  const whole = size * RGB;
  for (let f = 0; f < long; f++) {
    const [x, y] = [(from.a + f) * whole, (from.b + f) * whole];
    if (x + whole > a.length || y + whole > b.length) break;
    let far = 0;
    const shift = [0, 0, 0];
    for (let p = 0; p < whole; p += RGB) {
      let most = 0;
      for (let c = 0; c < RGB; c++) {
        const off = (b[y + p + c] ?? 0) - (a[x + p + c] ?? 0);
        shift[c] = (shift[c] ?? 0) + off;
        most = Math.max(most, Math.abs(off));
      }
      if (most > FAR) far++;
    }
    const other = far > size * PART || shift.some((s) => Math.abs(s) > size * SHIFT);
    if (other && ++apart >= enough) return true;
  }
  return false;
}

/** What happened to each scene since the draft before, by its id. */
export async function changedScenes(
  before: DraftBefore,
  now: { file: string; beats: Beat[]; width: number; height: number },
): Promise<Record<string, SceneChange>> {
  const high = Math.max(2, Math.round((WIDE * now.height) / now.width / 2) * 2);
  const [a, b] = await Promise.all([frames(before.file, high), frames(now.file, high)]);
  const size = WIDE * high;
  // Each scene whole, and then the ones that differ only where they hand over to one that changed:
  // what is seen there is the other's.
  const pairs = now.beats.map((s) => ({ s, was: before.beats.find((x) => x.id === s.id) }));
  const apart = (k: number, skip: { start: number; end: number }) => {
    const { s, was } = pairs[k] ?? {};
    if (!s || !was) return true;
    const long = s.to - s.from;
    if (was.to - was.from !== long) return true;
    const from = { a: was.from + skip.start, b: s.from + skip.start };
    return differ(a, b, size, from, long - skip.start - skip.end);
  };
  const whole = pairs.map((_, k) => apart(k, { start: 0, end: 0 }));
  const own = pairs.map(({ s }, k) => {
    const edge = Math.min(HANDOFF, Math.floor((s.to - s.from) / 3));
    return whole[k] === true && apart(k, { start: edge, end: edge });
  });
  return Object.fromEntries(
    pairs.map(({ s, was }, k): [string, SceneChange] => {
      const beside = own[k - 1] === true || own[k + 1] === true;
      const changed = own[k] === true || (whole[k] === true && !beside);
      return [s.id, !was ? "new" : changed ? "changed" : "same"];
    }),
  );
}

// ── The page's part ───────────────────────────────────────────────────────────

/** What the draft's page is given of the draft before: its video is next to it. */
export type Versus = Omit<DraftBefore, "file"> & {
  file: string;
  changes: Record<string, SceneChange>;
};

const icon = (d: string) => `<svg viewBox="0 0 16 16" aria-hidden="true">${d}</svg>`;

export const versusCss = `
  .versus header { gap: 12px; } .versus h2 { flex: 1; } .sides { display: flex; gap: 2px; padding: 3px; border-radius: 9px; background: var(--well); } .tool .sides button { padding: 8px 11px; border-radius: 7px; color: #94938b; white-space: nowrap; } .tool .sides button[aria-pressed="true"] { background: var(--key); color: var(--text); }
  .versus .field { flex: 1; min-height: 0; container-type: size; display: grid; place-items: center; margin: 12px; } .versus .pair { position: relative; width: min(100cqw, calc(100cqh * var(--ratio))); aspect-ratio: var(--ratio); overflow: hidden; border-radius: 14px; background: var(--well); touch-action: none; }
  .versus .pair video { position: absolute; inset: 0; width: 100%; height: 100%; aspect-ratio: auto; object-fit: contain; border: 0; border-radius: 0; background: var(--well); } .versus .was-there { position: absolute; inset: 0; clip-path: inset(0 calc(100% - var(--cut)) 0 0); }
  .versus .none { position: absolute; inset: 0; display: grid; place-items: center start; padding: 24px; background: var(--well); color: var(--muted); font-size: 15px; }
  .versus .wipe { position: absolute; top: 0; bottom: 0; left: var(--cut); width: 44px; margin-left: -22px; cursor: ew-resize; display: grid; place-items: center; } .versus .wipe::before { content: ""; position: absolute; top: 0; bottom: 0; left: 50%; width: 2px; margin-left: -1px; background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.3); } .versus .wipe svg { position: relative; width: 34px; height: 34px; padding: 9px; border-radius: 50%; background: var(--text); color: var(--bg); box-shadow: 0 2px 8px rgb(0 0 0 / 0.4); } .versus .wipe:focus-visible { outline: 0; } .versus .wipe:focus-visible svg { box-shadow: 0 0 0 3px #6ea2ff; }
  .versus .name { position: absolute; bottom: 12px; padding: 7px 10px; border-radius: 7px; background: rgb(14 14 12 / 0.86); font-size: 12px; line-height: 1; pointer-events: none; } .versus .name.l { left: 12px; } .versus .name.r { right: 12px; }
  .versus:not([data-show="both"]) :is(.wipe, .name) { display: none; }
  .versus .under { flex: none; display: grid; gap: 8px; padding: 0 12px 12px; } .versus .say { flex: 1; min-width: 0; padding: 0 8px; font-size: 14px; line-height: 1.4; color: #bdbcb4; }
  .versus ol { list-style: none; margin: 0; padding: 8px; display: flex; gap: 2px; overflow-x: auto; scrollbar-width: none; } .versus li { flex: var(--s) 1 0; min-width: 84px; } .tool .versus li button { position: relative; width: 100%; padding: 11px 10px; display: flex; align-items: center; gap: 8px; border-radius: 6px; background: var(--key); text-align: left; overflow: hidden; } .versus li b { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; } .tool .versus li [aria-current] { background: var(--edge); }
  .versus li button::before { content: ""; flex: none; width: 7px; height: 7px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px #57574f; } .versus li :is([data-is="changed"], [data-is="new"])::before { background: var(--you); box-shadow: none; } .tool .versus li .gone { background: repeating-linear-gradient(135deg, var(--well) 0 6px, var(--key) 6px 12px); } .versus .gone b { color: var(--muted); text-decoration: line-through; }
  @media (max-width: 819px) { .versus header { flex-wrap: wrap; } .versus .sides { order: 3; width: 100%; } .tool .sides button { flex: 1; height: 38px; } .versus .feet { flex-wrap: wrap; } .versus .say { flex-basis: calc(100% - 60px); padding: 0 4px; } .tool .versus li button { height: 44px; } }`;

const scenesOf = (v: Versus, beats: Beat[]) => {
  const all = beats.map((b) => ({ ...b, is: v.changes[b.id] ?? "same" }) as const);
  const gone = v.beats.filter((b) => !beats.some((x) => x.id === b.id));
  return { all, gone };
};

/** The key that opens it, on the film's line. */
export const versusKey = (v: Versus) =>
  `<button type="button" class="key against">Compare with draft ${String(v.n)}</button>`;

export function versusHtml(v: Versus, now: { file: string; beats: Beat[] }): string {
  const { all, gone } = scenesOf(v, now.beats);
  const [was, is] = [`Draft ${String(v.n)}`, `Draft ${String(v.n + 1)}`];
  return `<dialog class="capsheet versus" data-show="both" aria-label="Compare the drafts"><header><h2>What changed</h2><div class="sides" role="group" aria-label="Which draft"><button type="button" data-side="was" aria-pressed="false">${was}</button><button type="button" data-side="both" aria-pressed="true">Both</button><button type="button" data-side="is" aria-pressed="false">${is}</button></div><button type="button" class="key only shut" aria-label="Close" title="Close">${icon('<path d="M4 4l8 8M12 4l-8 8"/>')}</button></header>
    <div class="field"><div class="pair" style="--cut: 50%"><video class="is" muted playsinline preload="none" data-src="${esc(now.file)}"></video><div class="was-there"><video class="was" muted playsinline preload="none" data-src="${esc(v.file)}"></video><p class="none" hidden>Not in ${was.toLowerCase()}</p></div><span class="name l">${was}</span><span class="name r">${is}</span><span class="wipe" role="slider" tabindex="0" aria-label="How much of ${was.toLowerCase()} shows" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">${icon('<path d="M6 4.500L2.500 8 6 11.500M10 4.500L13.500 8 10 11.500"/>')}</span></div></div>
    <div class="under"><div class="feet"><button type="button" class="key go">Play</button><p class="say" role="status"></p><button type="button" class="key back-to"></button></div>
    <ol class="well" aria-label="Scenes">${all.map((s, k) => `<li style="--s: ${String(s.to - s.from)}"><button type="button" data-k="${String(k)}" data-is="${s.is}"><b>${esc(s.id)}</b></button></li>`).join("")}${gone.map((s) => `<li style="--s: ${String(s.to - s.from)}"><button type="button" class="gone" data-gone="${esc(s.id)}"><b>${esc(s.id)}</b></button></li>`).join("")}</ol></div></dialog>`;
}

/** Runs inside the notes' script, on what it has: the notes, the film and its scenes. */
export const versusScript = (v: Versus, beats: Beat[]) => `
    // ── Against the draft before.
    const VERSUS = ${JSON.stringify({ n: v.n, ...scenesOf(v, beats), was: v.beats }).replaceAll("<", "\\u003c")};
    const vs = tool.querySelector(".versus"), $v = (s) => vs.querySelector(s), pair = $v(".pair"), vNew = $v("video.is"), vOld = $v("video.was"), wipe = $v(".wipe"), vGo = $v(".go"), vBack = $v(".back-to");
    // Which scene is looked at: one of this draft, or one that only the draft before had.
    let vAt = 0, vGone = null, vOn = false;
    const wasOf = (id) => VERSUS.was.find((b) => b.id === id);
    const vText = (id, gone) => gone ? "Bring back the scene “" + id + "” from draft " + VERSUS.n + "." : "Bring this scene back as it was in draft " + VERSUS.n + ".";
    const askedBack = () => { const id = vGone || VERSUS.all[vAt].id; return notes.findIndex((n) => n.text === vText(id, vGone) && (vGone || (n.span && n.span.from === VERSUS.all[vAt].from))); };
    const vPaint = () => {
      const s = VERSUS.all[vAt], had = vGone ? true : Boolean(wasOf(s.id)), asked = askedBack() >= 0;
      vs.querySelectorAll("li button").forEach((b) => { const on = vGone ? b.dataset.gone === vGone : b.dataset.k === String(vAt); if (!on) b.removeAttribute("aria-current"); else if (!b.hasAttribute("aria-current")) { b.setAttribute("aria-current", "true"); b.scrollIntoView({ block: "nearest", inline: "center" }); } });
      $v(".none").hidden = had; vGo.textContent = vOn ? "Pause" : "Play";
      const before = wasOf(vGone || s.id), long = before ? (before.to - before.from) / FPS : 0, now = (s.to - s.from) / FPS;
      $v(".say").textContent = vGone ? "“" + vGone + "” was in draft " + VERSUS.n + " and isn't in this one." : s.is === "new" ? "“" + s.id + "” is new in this draft." : s.is === "same" ? "“" + s.id + "” is as it was." : "“" + s.id + "” changed" + (Math.abs(long - now) > 0.05 ? ": " + long.toFixed(1) + " s before, " + now.toFixed(1) + " s now." : ".");
      vBack.hidden = !(vGone || s.is === "changed"); vBack.disabled = !asked && (busy || notes.length >= 30);
      vBack.textContent = asked ? "Leave it as it is now" : "Bring back draft " + VERSUS.n + "’s";
    };
    /** Puts the draft before on the same moment of the same scene. */
    const vMatch = (hard) => {
      if (vGone) return;
      const s = VERSUS.all[vAt], b = wasOf(s.id);
      if (!b) return vOld.pause();
      const to = b.from / FPS + Math.min((b.to - b.from - 0.5) / FPS, Math.max(0, vNew.currentTime - s.from / FPS));
      if (hard || Math.abs(vOld.currentTime - to) > 0.09) vOld.currentTime = to;
      const ended = to >= (b.to - 1) / FPS;
      if (vOn && !ended && vOld.paused) vOld.play().catch(() => {}); else if ((!vOn || ended) && !vOld.paused) vOld.pause();
    };
    const vSee = (k, into) => { vGone = null; vAt = k; const s = VERSUS.all[k]; vNew.currentTime = (s.from + (s.to - s.from) * (into || 0) + 0.5) / FPS; vMatch(true); vPaint(); };
    const vSide = (side) => { vs.dataset.show = side; vs.querySelectorAll("[data-side]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.side === side))); vCut(side === "was" ? 100 : side === "is" ? 0 : Math.min(94, Math.max(6, vKeep))); };
    let vKeep = 50;
    const vCut = (p) => { pair.style.setProperty("--cut", p + "%"); wipe.setAttribute("aria-valuenow", String(Math.round(p))); if (vs.dataset.show === "both") vKeep = p; };
    const vTick = () => {
      if (!vOn) return;
      if (vGone) { const b = wasOf(vGone); if (vOld.currentTime >= (b.to - 1) / FPS) vOld.currentTime = b.from / FPS; }
      else {
        const k = VERSUS.all.findIndex((s) => vNew.currentTime * FPS < s.to);
        if (k >= 0 && k !== vAt) { vAt = k; vMatch(true); vPaint(); } else vMatch(false);
      }
      requestAnimationFrame(vTick);
    };
    const vPlay = (on) => { vOn = on; if (vGone) { if (on) vOld.play().catch(() => {}); else vOld.pause(); } else if (on) { if (vNew.ended) vSee(0); vNew.play().catch(() => {}); } else { vNew.pause(); vMatch(true); } vPaint(); vTick(); };
    vNew.addEventListener("ended", () => { if (vOn && !vGone) { vSee(0); vNew.play().catch(() => {}); } });
    vGo.onclick = () => vPlay(!vOn);
    vs.querySelectorAll("[data-side]").forEach((b) => { b.onclick = () => vSide(b.dataset.side); });
    vs.querySelectorAll("li button").forEach((b) => { b.onclick = () => {
      if (b.dataset.gone) { vNew.pause(); vGone = b.dataset.gone; vSide("was"); vOld.currentTime = (wasOf(vGone).from + 0.5) / FPS; if (vOn) vOld.play().catch(() => {}); return vPaint(); }
      if (vGone) vSide("both");
      vSee(Number(b.dataset.k), vOn ? 0 : 0.6); if (vOn) vNew.play().catch(() => {});
    }; });
    const vDrag = (e) => { const r = pair.getBoundingClientRect(); vCut(Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100))); };
    pair.addEventListener("pointerdown", (e) => { if (vs.dataset.show !== "both" || e.button !== 0) return; e.preventDefault(); pair.setPointerCapture(e.pointerId); vDrag(e); pair.onpointermove = vDrag; });
    for (const on of ["pointerup", "pointercancel"]) pair.addEventListener(on, () => { pair.onpointermove = null; });
    wipe.addEventListener("keydown", (e) => { const by = { ArrowLeft: -4, ArrowRight: 4 }[e.key]; if (by) { e.preventDefault(); vCut(Math.min(100, Math.max(0, vKeep + by))); } });
    // Asked for as it was: a note on that scene, sent with the others.
    vBack.onclick = () => {
      const k = askedBack(), s = VERSUS.all[vAt];
      if (k >= 0) notes.splice(k, 1);
      else if (vGone) {
        const i = VERSUS.was.findIndex((b) => b.id === vGone), next = VERSUS.was.slice(i + 1).map((b) => VERSUS.all.find((x) => x.id === b.id)).find(Boolean);
        notes.push({ frame: next ? next.from : LAST, point: null, picks: [], text: vText(vGone, true) });
      } else { const at = SCENES.find((x) => x.id === s.id) || s; notes.push({ frame: at.from, point: null, picks: [], text: vText(s.id), span: { from: at.from, to: at.to } }); }
      draw(); vPaint(); if (k < 0) $v(".say").textContent = "Added to your notes. It goes when you press Send.";
    };
    const vShut = () => { vPlay(false); vs.close(); home(); };
    $v(".shut").onclick = vShut;
    vs.addEventListener("cancel", (e) => { e.preventDefault(); vShut(); });
    vs.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === " " && !e.target.closest("button")) { e.preventDefault(); vPlay(!vOn); } });
    const against = tool.querySelector(".against");
    against.onclick = () => {
      leave(); film.pause();
      for (const v of [vNew, vOld]) if (!v.src) { v.src = v.dataset.src; v.preload = "auto"; }
      vs.showModal(); vPaint();
      // On the first scene that is another one.
      const first = Math.max(0, VERSUS.all.findIndex((s) => s.is !== "same"));
      const ready = () => vSee(first, 0.6);
      if (vNew.readyState) ready(); else vNew.addEventListener("loadedmetadata", ready, { once: true });
      vOld.addEventListener("loadedmetadata", () => vMatch(true), { once: true });
    };`;
