// The notes on the Look page: the person pauses the draft, points at what they would change, says
// it and sends it to the agent. Without a server behind the page, the notes are copied instead.
import { inPlace, wayOf, type Layers, type Move, type Moved } from "./layers.js";
import { esc } from "./page.js";

export const notesCss = `
  .stage { position: relative; }
  .aim { position: absolute; inset: 0; border-radius: 10px; cursor: crosshair; touch-action: manipulation; -webkit-tap-highlight-color: transparent; } .aim.playing { cursor: pointer; } .aim.can { cursor: grab; } .aim.held { cursor: grabbing; } .aim.picked { touch-action: none; }
  .aim:focus-visible { outline: 1px solid var(--text); outline-offset: 3px; }
  .veil, .ghost { position: absolute; pointer-events: none; } .ghost { filter: drop-shadow(0 6px 16px rgb(0 0 0 / 0.22)); border-radius: var(--r, 0); }
  .veil { border-radius: calc(var(--r, 0px) + 3px); } .veil::after { content: ""; position: absolute; inset: -2px; border-radius: inherit; border: 1.5px dashed rgb(26 109 255 / 0.55); background: repeating-linear-gradient(135deg, rgb(26 109 255 / 0.16) 0 1.5px, transparent 1.5px 8px); }
  .guide { position: absolute; z-index: 1; background: #ff3d71; box-shadow: 0 0 0 0.5px rgb(255 255 255 / 0.5); pointer-events: none; } .guide.v { top: 0; bottom: 0; width: 1px; } .guide.h { left: 0; right: 0; height: 1px; }
  /* One color, kept for what is picked: it reads on light and dark films, and a white hairline parts it from a film of its own hue. */
  .stage { --pick: #1a6dff; --glide: 140ms cubic-bezier(0.23, 1, 0.32, 1); }
  .ring, .corners { position: absolute; z-index: 1; pointer-events: none; }
  .ring::before { content: ""; position: absolute; inset: -3px; border-radius: calc(var(--r, 0px) + 4px); box-shadow: 0 0 0 1.5px var(--pick), 0 0 0 2.5px rgb(255 255 255 / 0.6), inset 0 0 0 1px rgb(255 255 255 / 0.35); }
  .ring.on::before { background: rgb(26 109 255 / 0.07); }
  .ring.on.went::before { background: none; }
  .ring.of::before { box-shadow: 0 0 0 1px var(--pick), 0 0 0 1.75px rgb(255 255 255 / 0.5); }
  .ring.over { transition: left var(--glide), top var(--glide), width var(--glide), height var(--glide), opacity 100ms ease; }
  .ring.over[data-off] { opacity: 0; transition: none; }
  .corners i { position: absolute; width: var(--c, 12px); height: var(--c, 12px); border: 0 solid var(--pick); filter: drop-shadow(0 0 0.75px #fff) drop-shadow(0 1px 2px rgb(0 0 0 / 0.25)); transition: transform var(--glide), opacity var(--glide); }
  .corners i:nth-child(1) { left: -9px; top: -9px; border-width: 3px 0 0 3px; border-top-left-radius: 6px; }
  .corners i:nth-child(2) { right: -9px; top: -9px; border-width: 3px 3px 0 0; border-top-right-radius: 6px; }
  .corners i:nth-child(3) { right: -9px; bottom: -9px; border-width: 0 3px 3px 0; border-bottom-right-radius: 6px; }
  .corners i:nth-child(4) { left: -9px; bottom: -9px; border-width: 0 0 3px 3px; border-bottom-left-radius: 6px; }
  @starting-style { .corners i { opacity: 0; } .corners i:nth-child(1) { transform: translate(-5px, -5px); } .corners i:nth-child(2) { transform: translate(5px, -5px); } .corners i:nth-child(3) { transform: translate(5px, 5px); } .corners i:nth-child(4) { transform: translate(-5px, 5px); } }
  .tag { position: absolute; left: -9px; bottom: calc(100% + 15px); display: flex; align-items: center; gap: 6px; width: max-content; max-width: 280px; height: 26px; padding: 0 9px 0 7px; border-radius: 8px; background: var(--pick); color: #fff; box-shadow: 0 0 0 1px rgb(255 255 255 / 0.25), 0 4px 14px rgb(0 0 0 / 0.28); font: 500 12px/1 var(--sans); font-variant-numeric: tabular-nums; }
  .tag b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; line-height: 1.4; } .tag svg { flex: none; width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
  .ring.over .tag { left: -4px; bottom: calc(100% + 9px); background: #0e0e0c; }
  .below > .tag { bottom: auto; top: calc(100% + 15px); } .ring.over.below > .tag { bottom: auto; top: calc(100% + 9px); }
  .within > .tag, .ring.over.within > .tag { bottom: auto; top: 6px; left: 6px; }
  .end > .tag { left: auto; right: -9px; } .ring.over.end > .tag { left: auto; right: -4px; }
  .corners { z-index: 3; } .drawing .corners i { opacity: 0; }
  @media (max-width: 640px) { .tag { height: 22px; padding: 0 7px 0 5px; border-radius: 7px; font-size: 11px; } .tag svg { width: 11px; height: 11px; } }
  .lasso { position: absolute; z-index: 2; border-radius: 5px; background: rgb(26 109 255 / 0.1); box-shadow: 0 0 0 1.5px var(--pick), 0 0 0 2.5px rgb(255 255 255 / 0.6); pointer-events: none; }
  .player { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 8px; } .player[hidden] { display: none; }
  .player button { min-width: 44px; min-height: 44px; padding: 0 10px; border: 0; border-radius: 8px; background: none; color: var(--text); font: 500 14px/1 var(--sans); cursor: pointer; }
  .player .toggle { min-width: 64px; } .player button[hidden] { display: none; }
  .player button:disabled, .player input:disabled { opacity: 0.4; cursor: default; }
  .player button:focus-visible, .player input:focus-visible { outline: 1px solid var(--text); outline-offset: 2px; }
  @media (hover: hover) { .player button:not(:disabled):hover { background: var(--surface); } }
  .player input { flex: 1 1 160px; min-width: 0; height: 44px; margin: 0 8px; accent-color: var(--text); }
  .player output { min-width: 96px; font: 400 12px/1 var(--mono); color: var(--muted); font-variant-numeric: tabular-nums; }
  .compose[hidden], .copy[hidden], .notes .row[hidden], .notes button[hidden] { display: none; }
  .pin { position: absolute; z-index: 1; width: 28px; height: 28px; margin: -28px 0 0 0; display: grid; place-items: center; border-radius: 999px 999px 999px 5px; background: var(--pick); color: #fff; box-shadow: 0 0 0 2px #fff, 0 4px 14px rgb(0 0 0 / 0.3); font: 600 12px/1 var(--sans); pointer-events: none; }
  .notes { margin-top: 28px; max-width: 70ch; }
  .notes .note { margin-top: 6px; }
  .notes button { min-height: 44px; padding: 0 18px; border: 1px solid var(--border); border-radius: 999px; background: none; color: var(--text); font: 500 14px/1 var(--sans); cursor: pointer; transition: transform 160ms ease, border-color 160ms ease; }
  .notes button:active { transform: scale(0.97); }
  .notes button:focus-visible, .notes textarea:focus-visible { outline: 1px solid var(--text); outline-offset: 3px; }
  .notes button:disabled { opacity: 0.4; cursor: default; transform: none; }
  .notes button[aria-pressed="true"] { border-color: #1a6dff; box-shadow: inset 0 0 0 1px #1a6dff; }
  .notes button.main { border-color: var(--text); background: var(--text); color: var(--bg); }
  @media (hover: hover) { .notes button:not(.main):not(:disabled):hover { border-color: var(--muted); } }
  .notes textarea { display: block; width: 100%; min-height: 76px; margin-top: 12px; padding: 12px 14px; resize: vertical; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 10px; font: 400 16px/1.5 var(--sans); }
  .notes .row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
  .notes ol { list-style: none; margin: 20px 0 0; padding: 0; } .notes ol:empty { display: none; }
  .notes li { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; gap: 4px 12px; align-items: start; padding: 12px 0; border-top: 1px solid var(--border); }
  .notes li .n { padding-top: 11px; font: 400 12px/1.8 var(--mono); color: var(--muted); }
  .notes li p { padding-top: 10px; overflow-wrap: anywhere; white-space: pre-wrap; }
  .notes li button { min-height: 44px; padding: 0 10px; border: 0; color: var(--muted); font: 400 12px/1 var(--mono); }
  .notes li button:hover { color: var(--text); }
  .notes .did { padding: 4px 0 10px; color: var(--muted); } .notes .did b { font-weight: 500; color: var(--text); }
  .notes li .time { padding: 0 0 10px; font: 400 12px/1.5 var(--mono); color: var(--muted); }
  .notes li .on { padding: 10px 0 0; font: 400 12px/1.5 var(--mono); color: var(--muted); } .notes li .on + p { padding-top: 2px; }
  .notes .said { margin-top: 12px; font-size: 14px; } .notes .said:empty { display: none; } .notes .said.bad { color: var(--danger); }
  @media (max-width: 560px) { .player input { order: -1; flex-basis: 100%; margin: 0; } .player output { min-width: 0; margin: 0 auto 0 6px; } .player button { padding: 0 6px; } .player .toggle { min-width: 52px; } .notes li { grid-template-columns: 26px minmax(0, 1fr); } .notes li .acts { grid-column: 2; margin-left: -10px; } }
  @media (prefers-reduced-motion: reduce) { .notes button, .ring.over, .corners i { transition: none; } }`;

/** A note on the draft before, and what the agent did with it. */
export type AnsweredNote = {
  note: number;
  text: string;
  done: boolean;
  did: string;
  /** Where the change can be seen in this draft. */
  frame?: number | undefined;
  /** The beat it was about, and how long it was on that draft. */
  beat?: { id: string; frames: number };
  /** What they dragged, when they did. */
  moved?: Moved;
  /** How far each is now from where it was, measured in this draft; null when it isn't found. */
  landed?: (Move | null)[];
};

/** The person's last notes, answered: read first, then checked on the film. */
export function answeredHtml(
  earlier: AnsweredNote[],
  {
    fps,
    frames,
    beats,
  }: { fps: number; frames: number; beats: { id: string; from: number; to: number }[] },
): string {
  if (earlier.length === 0) return "";
  const secs = (f: number) => (f / fps).toFixed(1);
  /** Measured, whatever the answer says. */
  const length = ({ beat }: AnsweredNote) => {
    const now = beat && beats.find((b) => b.id === beat.id);
    return now && now.to - now.from !== beat.frames
      ? `<p class="time">${esc(beat.id)}: ${secs(beat.frames)} s before, ${secs(now.to - now.from)} s now</p>`
      : "";
  };
  /** Measured too: where what they dragged is now. */
  const place = ({ moved, landed, done }: AnsweredNote) => {
    if (!moved || !landed || !done) return "";
    const { things } = moved;
    const off = things.flatMap(({ picked, move }, i) => {
      const now = landed[i];
      if (now && inPlace(move, now)) return [];
      const called = {
        words: picked.name,
        media: "the picture",
        component: picked.name,
        drawing: "the shape",
      };
      const it = things.length > 1 ? called[picked.kind] : "it";
      return [
        now
          ? `You moved ${it} ${wayOf(move)}. Now it is ${wayOf(now)} from where it was`
          : `You moved ${it} ${wayOf(move)}. It couldn't be measured in this draft`,
      ];
    });
    const ways = new Set(things.map((t) => wayOf(t.move)));
    const all = `Now where you put ${things.length > 1 ? "them" : "it"}${ways.size === 1 ? `, ${[...ways].join("")}` : ""}`;
    const some = things.length - off.length;
    const said = off.length
      ? [
          ...(some ? [`${String(some)} of ${String(things.length)} are where you put them`] : []),
          ...off,
        ]
      : [all];
    return said.map((t) => `<p class="time">${esc(t)}</p>`).join("");
  };
  /** The agent's frame, unless it falls outside the beat the note is about: then its middle. */
  const seenAt = ({ frame, beat }: AnsweredNote) => {
    if (frame === undefined) return null;
    const now = beat && beats.find((b) => b.id === beat.id);
    if (now && (frame < now.from || frame >= now.to)) return Math.floor((now.from + now.to) / 2);
    return Math.min(frame, Math.max(0, frames - 1));
  };
  const items = earlier
    .map((n) => {
      const at = seenAt(n);
      return `<li><span class="n">${String(n.note)}</span><div><p>${esc(n.text)}</p><p class="did">${n.done ? "" : "<b>Not changed.</b> "}${esc(n.did)}</p>${length(n)}${place(n)}</div>${at === null ? "" : `<div class="acts"><button type="button" data-see="${String(at)}" aria-label="See note ${String(n.note)} in this draft">See ${(at / fps).toFixed(1)} s</button></div>`}</li>`;
    })
    .join("");
  return `<section class="notes earlier" aria-label="Your last notes">
      <h2>Your last notes</h2>
      <p class="note">What your agent did with each one, in this draft.</p>
      <ol>${items}</ol>
    </section>`;
}

/** Under the film, not over it: nothing in the frame is covered, and it moves a frame at a time. */
export const playerHtml = `<div class="player" hidden>
        <button type="button" class="toggle">Play</button>
        <button type="button" class="back" aria-label="One frame back">‹</button>
        <button type="button" class="on" aria-label="One frame on">›</button>
        <input type="range" min="0" step="1" value="0" aria-label="Moment of the film">
        <output></output>
        <button type="button" class="sound" aria-pressed="false">Mute</button>
        <button type="button" class="full">Full screen</button>
      </div>`;

export const notesHtml = `<section class="notes" aria-label="Your notes">
      <h2>What would you change?</h2>
      <p class="note">Pause where something is off and click what you would change, or drag it where you want it. Draw a box around several things to pick them together. Your agent changes the film and shows you a new draft.</p>
      <div class="row"><button type="button" class="add">Add a note on this moment</button></div>
      <form class="compose" hidden>
        <p class="note when"></p>
        <textarea maxlength="600" aria-label="What to change" placeholder="Hold this longer"></textarea>
        <div class="row"><button class="main keep">Save note</button><button type="button" class="cancel">Cancel</button><button type="button" class="many" aria-pressed="false">Pick several</button><button type="button" class="back" hidden>Put it back</button></div>
      </form>
      <ol></ol>
      <div class="row"><button type="button" class="main send" disabled>Send to your agent</button><button type="button" class="none">I wouldn't change anything</button></div>
      <p class="said" role="status"></p>
      <div class="copy" hidden><textarea readonly aria-label="Your notes, to paste in the chat"></textarea><div class="row"><button type="button">Copy</button></div></div>
    </section>`;

export const notesScript = (i: {
  stamp: string;
  fps: number;
  frames: number;
  width: number;
  height: number;
  layers: Layers;
}) => `
  (() => {
    const STAMP = ${JSON.stringify(i.stamp)}, FPS = ${String(i.fps)}, LAST = ${String(Math.max(0, i.frames - 1))}, W = ${String(i.width)}, H = ${String(i.height)};
    // Names come from the film: no "<" of theirs may end this script.
    const LAYERS = ${JSON.stringify(i.layers).replaceAll("<", "\\u003c")};
    const box = document.querySelector(".notes:not(.earlier)"), stage = document.querySelector(".stage");
    const film = stage.querySelector("video"), aim = stage.querySelector(".aim");
    const $ = (s) => box.querySelector(s);
    const add = $(".add"), compose = $(".compose"), when = $(".when"), text = $(".compose textarea");
    const list = $("ol"), send = $(".send"), none = $(".none"), said = $(".said"), copy = $(".copy");
    const key = "mgv-notes-" + STAMP;
    let notes = [], open = null, busy = false;
    // A reload doesn't lose what was written on this draft.
    try { notes = JSON.parse(sessionStorage.getItem(key)) || []; } catch {}
    const say = (t, bad) => { said.textContent = t; said.className = bad ? "said bad" : "said"; };
    const secs = (f) => (f / FPS).toFixed(1) + " s";
    const el = (tag, cls, t) => { const e = document.createElement(tag); if (cls) e.className = cls; if (t !== undefined) e.textContent = t; return e; };

    // ── The player: ours, so nothing covers the frame and it can move one frame at a time.
    const player = document.querySelector(".player"), $p = (s) => player.querySelector(s);
    const toggle = $p(".toggle"), range = $p("input"), clock = $p("output"), sound = $p(".sound"), full = $p(".full");
    film.controls = false; player.hidden = false; range.max = String(LAST);
    full.hidden = !film.requestFullscreen;
    const frameNow = () => Math.min(LAST, Math.max(0, Math.floor(film.currentTime * FPS + 0.01)));
    const go = (f) => { film.pause(); film.currentTime = (Math.min(LAST, Math.max(0, f)) + 0.5) / FPS; };
    const tick = () => {
      const f = frameNow();
      range.value = String(f); range.setAttribute("aria-valuetext", secs(f));
      clock.textContent = secs(f) + " / " + secs(LAST + 1);
      if (!film.paused) requestAnimationFrame(tick);
    };
    const playing = () => {
      toggle.textContent = film.paused ? "Play" : "Pause";
      aim.classList.toggle("playing", !film.paused);
      // On a whole frame: what is marked is what is seen.
      if (film.paused && !film.ended) go(frameNow());
      hover(null); tick();
    };
    const play = () => { if (open) return; if (film.paused) film.play().catch(() => {}); else film.pause(); };
    toggle.onclick = play;
    $p(".back").onclick = () => go(frameNow() - 1);
    $p(".on").onclick = () => go(frameNow() + 1);
    range.oninput = () => go(Number(range.value));
    sound.onclick = () => { film.muted = !film.muted; sound.textContent = film.muted ? "Unmute" : "Mute"; sound.setAttribute("aria-pressed", String(film.muted)); };
    full.onclick = () => film.requestFullscreen().catch(() => {});
    document.addEventListener("fullscreenchange", () => { film.controls = document.fullscreenElement === film; });
    document.addEventListener("keydown", (e) => {
      if (e.key !== " " || (e.target !== document.body && e.target !== range)) return;
      e.preventDefault(); play();
    });
    film.addEventListener("play", playing); film.addEventListener("pause", playing);

    // ── What is on the frame: marked under the pointer, picked with a click.
    const layersAt = (f) => { const v = LAYERS.at[f]; return (typeof v === "number" ? LAYERS.at[v] : v) || []; };
    const named = (l) => {
      const [kind, name] = LAYERS.names[l[0]];
      if (kind === "words") return name;
      if (kind === "media") return /\\.(mp4|webm|mov)$/i.test(name) ? "Video" : "Picture";
      if (kind === "component") { const k = name.split(/[-/.]/)[0]; return k.charAt(0).toUpperCase() + k.slice(1); }
      if (name === "svg" || name === "canvas") return "Drawing";
      if (name.startsWith("with ")) return "Box " + name;
      return Math.min(l[3], l[4]) <= 12 ? "Line" : "Shape";
    };
    /** What is under a place of the frame, from the top down. Thin things take a finger's room. */
    const under = (f, x, y) => {
      const least = 16 * W / aim.clientWidth;
      return layersAt(f).map((l, k) => ({ l, k })).filter(({ l: [, bx, by, bw, bh] }) => {
        const px = Math.max(0, (least - bw) / 2), py = Math.max(0, (least - bh) / 2);
        return x >= bx - px && x <= bx + bw + px && y >= by - py && y <= by + bh + py;
      }).reverse();
    };
    const ICONS = {
      words: '<path d="M3 4.5V3h10v1.5M8 3v10M6 13h4"/>',
      Picture: '<rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="m2.5 11 3-3 2.5 2.5 2-2 3.5 3.5"/>',
      Video: '<rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="M6.8 5.800v4.400L10.3 8z"/>',
      Line: '<path d="M2.5 13.500l11-11"/>',
      many: '<path d="m8 2 6 3.2-6 3.2-6-3.200z"/><path d="m2.5 8.5 5.5 3 5.5-3M2.5 11.300l5.5 3 5.5-3"/>',
      shape: '<rect x="2.5" y="2.5" width="11" height="11" rx="2.5"/>',
    };
    const iconOf = (l) => LAYERS.names[l[0]][0] === "words" ? ICONS.words : ICONS[named(l)] || ICONS.shape;
    const lay = (e, b, r) => {
      e.style.left = b.x / W * 100 + "%"; e.style.top = b.y / H * 100 + "%"; e.style.width = b.w / W * 100 + "%"; e.style.height = b.h / H * 100 + "%";
      e.style.setProperty("--r", (r || 0) * aim.clientWidth / W + "px");
    };
    const tag = (icon, says) => { const t = el("div", "tag"); t.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true">' + icon + "</svg>"; t.append(el("b", "", says)); return t; };
    /** Its tag goes over it, or under when there is no room, or in it. */
    const seat = (e, b) => {
      const k = aim.clientWidth / W, over = b.y * k > 44, room = (H - b.y - b.h) * k > 44;
      e.classList.toggle("below", !over && room); e.classList.toggle("within", !over && !room); e.classList.toggle("end", b.x > W * 0.6);
    };
    const plain = ([, x, y, w, h]) => ({ x, y, w, h });
    const over = el("div", "ring over"); over.dataset.off = ""; stage.append(over);
    let hovered = null;
    const hover = (l) => {
      if (l === hovered) return;
      hovered = l;
      if (!l) { over.dataset.off = ""; return; }
      lay(over, plain(l), l[5]); seat(over, plain(l)); over.replaceChildren(tag(iconOf(l), named(l)));
      // The first one appears in place; from one to the next it glides.
      over.getBoundingClientRect(); delete over.dataset.off;
    };
    const placeOf = (e) => {
      const r = aim.getBoundingClientRect();
      const part = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
      return { x: part((e.clientX - r.left) / r.width), y: part((e.clientY - r.top) / r.height) };
    };
    // ── What a note is about: the things picked, each maybe moved.
    const boxOf = (n, { layer, move }) => { const b = plain(layersAt(n.frame)[layer]); return move ? { ...b, x: b.x + move.dx, y: b.y + move.dy } : b; };
    const around = (boxes) => {
      const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y));
      return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
    };
    const within = (a, b) => a.x >= b.x - 2 && a.y >= b.y - 2 && a.x + a.w <= b.x + b.w + 2 && a.y + a.h <= b.y + b.h + 2;
    /** The one of the picked things that is at a place, the top one first. */
    const heldAt = (p) => {
      const x = p.x * W, y = p.y * H, m = 8 * W / aim.clientWidth;
      return open && [...open.picks].sort((a, b) => b.layer - a.layer).find((q) => { const b = boxOf(open, q); return x >= b.x - m && x <= b.x + b.w + m && y >= b.y - m && y <= b.y + b.h + m; });
    };
    const moved = (n) => n.picks.some((q) => q.move);
    const way = ({ dx, dy }) => [dx ? Math.abs(dx) + " px " + (dx > 0 ? "right" : "left") : "", dy ? Math.abs(dy) + " px " + (dy > 0 ? "down" : "up") : ""].filter(Boolean).join(" and ");
    const arrows = ({ dx, dy }) => [dx ? (dx > 0 ? "→ " : "← ") + Math.abs(dx) : "", dy ? (dy > 0 ? "↓ " : "↑ ") + Math.abs(dy) : ""].filter(Boolean).join("  ");
    /** How far they went, when they all went the same way. */
    const together = (n) => { const m = n.picks[0] && n.picks[0].move; return m && n.picks.every((q) => q.move && q.move.dx === m.dx && q.move.dy === m.dy) ? m : null; };
    const names = (n) => {
      const all = n.picks.map((q) => named(layersAt(n.frame)[q.layer]));
      return all.length > 3 ? all.slice(0, 2).join(", ") + " and " + (all.length - 2) + " more" : all.length > 1 ? all.slice(0, -1).join(", ") + " and " + all[all.length - 1] : all[0];
    };
    const went = (n) => { const m = together(n); return m ? way(m) : n.picks.filter((q) => q.move).length + " of them moved"; };

    aim.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch" || !film.paused || busy || drag) return;
      const p = placeOf(e), f = open ? open.frame : frameNow(), top = under(f, p.x * W, p.y * H)[0], held = heldAt(p);
      aim.classList.toggle("can", Boolean(top || held) && !adds(e));
      hover(top && !(open && open.picks.some((q) => q.layer === top.k)) && !(held && held.move) ? top.l : null);
    });
    aim.addEventListener("pointerleave", () => hover(null));

    // ── Dragging: a copy of what is on the frame follows the pointer. The film isn't changed
    // here: the note says how far, and the agent moves the real thing. From an empty place, or
    // with Shift, it draws a box instead, and picks what is in it.
    let drag = null, dropped = false, many = false;
    const adds = (e) => many || e.shiftKey || e.metaKey || e.ctrlKey;
    const cuts = new Map();
    /** What is in a box of the frame shown now, cut out of it; words lose the ground behind them. */
    const cut = (n, { layer }) => {
      const id = n.frame + ":" + layer;
      if (cuts.has(id)) return cuts.get(id);
      if (film.seeking || film.readyState < 2 || frameNow() !== n.frame) return null;
      const [name, x, y, w, h] = layersAt(n.frame)[layer], k = film.videoWidth / W, c = el("canvas", "ghost");
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      const g = c.getContext("2d", { willReadFrequently: true });
      let ground = "rgb(127 127 127)";
      const rgb = (p) => "rgb(" + p.join(" ") + ")";
      // Opened as a file, the page may not read the film's pixels: then the copy keeps its ground.
      try {
        // What is just outside its corner is what it leaves behind.
        g.drawImage(film, Math.max(0, x * k - 4), Math.max(0, y * k - 4), 1, 1, 0, 0, 1, 1);
        ground = rgb([...g.getImageData(0, 0, 1, 1).data].slice(0, 3));
      } catch {}
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(film, x * k, y * k, w * k, h * k, 0, 0, c.width, c.height);
      try {
        const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
        const at = (px, py) => { const i = (py * c.width + px) * 4; return [a[i], a[i + 1], a[i + 2]]; };
        const far = (p, q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2]));
        const [one, ...rest] = [at(0, 0), at(c.width - 1, 0), at(0, c.height - 1), at(c.width - 1, c.height - 1)];
        if (LAYERS.names[name][0] === "words" && rest.every((q) => far(one, q) < 24)) {
          ground = rgb(one);
          for (let i = 0; i < a.length; i += 4) a[i + 3] = Math.min(255, Math.max(0, far(one, [a[i], a[i + 1], a[i + 2]]) - 8) * 5);
          g.putImageData(d, 0, 0);
        }
      } catch {}
      const made = { c, ground };
      cuts.set(id, made);
      return made;
    };
    /** Everything moved on this frame, where it was moved to. */
    const ghosts = () => {
      stage.querySelectorAll(".veil, .ghost").forEach((g) => g.remove());
      const now = open ? open.frame : frameNow();
      if (!film.paused) return;
      const all = notes.filter((n, k) => !(open && open.at === k)).concat(open || []).filter((n) => n.frame === now);
      const made = all.flatMap((n) => [...n.picks].filter((q) => q.move).sort((a, b) => a.layer - b.layer).map((q) => ({ n, q, m: cut(n, q) }))).filter(({ m }) => m);
      const round = ({ n, q }) => layersAt(n.frame)[q.layer][5];
      for (const t of made) { const v = el("div", "veil"); v.style.backgroundColor = t.m.ground; lay(v, boxOf(t.n, { layer: t.q.layer }), round(t)); stage.append(v); }
      for (const t of made) { lay(t.m.c, boxOf(t.n, t.q), round(t)); stage.append(t.m.c); }
    };
    /** Lines worth stopping at: the frame's middle, where it was, and the sides of what is around. */
    const stops = (n) => {
      const mine = new Set(n.picks.map((q) => q.layer)), home = around(n.picks.map((q) => boxOf(n, { layer: q.layer })));
      // What they moved already counts where they put it.
      const put = (k) => { for (const [i, o] of notes.entries()) { const q = i !== n.at && o.frame === n.frame && o.picks.find((q) => q.layer === k); if (q) return boxOf(o, q); } return boxOf(n, { layer: k }); };
      const others = layersAt(n.frame).map((l, k) => k).filter((k) => !mine.has(k) && !n.picks.some((q) => within(boxOf(n, { layer: k }), boxOf(n, { layer: q.layer })))).map(put).concat(home);
      return {
        x: [W / 2, ...others.flatMap((b) => [b.x, b.x + b.w / 2, b.x + b.w])],
        y: [H / 2, ...others.flatMap((b) => [b.y, b.y + b.h / 2, b.y + b.h])],
      };
    };
    const snap = (from, size, delta, lines, near) => {
      if (Math.abs(delta) <= near) return { delta: 0, line: null };
      let best = { delta: Math.round(delta), line: null }, least = near;
      for (const line of lines) for (const side of [0, size / 2, size]) {
        const off = line - (from + delta + side);
        if (Math.abs(off) < least) { least = Math.abs(off); best = { delta: Math.round(delta + off), line }; }
      }
      return best;
    };
    const guide = (cls, v, of) => { if (v === null) return; const g = el("div", "guide " + cls); g.style[cls === "v" ? "left" : "top"] = v / of * 100 + "%"; stage.append(g); };
    const unguide = () => stage.querySelectorAll(".guide, .lasso").forEach((g) => g.remove());
    /** Moves all that is picked, from where it was in "was". The middle of it stays on the frame. */
    const shift = (was, dx, dy) => {
      const b = around(was.map((q) => boxOf(open, q))), stay = (v, from, size, end) => Math.round(Math.min(end - from - size / 2, Math.max(-from - size / 2, v)));
      const x = stay(dx, b.x, b.w, W), y = stay(dy, b.y, b.h, H);
      open.picks = was.map(({ layer, move }) => {
        const to = { dx: x + (move ? move.dx : 0), dy: y + (move ? move.dy : 0) };
        return to.dx || to.dy ? { layer, move: to } : { layer };
      });
      tell(); pins();
    };
    /** What a box holds at least half of; the parts of a line, or of a component, go with it. */
    const inside = (f, r) => {
      const all = layersAt(f).map((l, k) => ({ k, kind: LAYERS.names[l[0]][0], b: plain(l) }));
      const got = all.filter(({ b }) => {
        const w = Math.min(b.x + b.w, r.x + r.w) - Math.max(b.x, r.x), h = Math.min(b.y + b.h, r.y + r.h) - Math.max(b.y, r.y);
        return w > 0 && h > 0 && w * h >= b.w * b.h / 2;
      });
      return got.filter((a) => !got.some((o) => o !== a && within(a.b, o.b) && (o.kind === "component" || (o.kind === "words" && a.kind === "words")))).map(({ k }) => k);
    };
    /** Keeps the note being written, to go on with another. */
    const keep = (t) => {
      const n = { frame: open.frame, point: open.point, picks: open.picks, text: t };
      if (open.at === null) notes.push(n); else notes[open.at] = n;
      const at = open.at === null ? notes.length : open.at + 1;
      open = null;
      return at;
    };
    /** What they moved is a note of its own once they go on to something else. */
    const settle = () => { if (!open || !moved(open)) return; const at = keep(text.value.trim() || MOVED); draw(); say("Note " + at + " saved."); };
    const MOVED = "Move it here.";
    aim.addEventListener("pointerdown", (e) => {
      dropped = false;
      if (e.button !== 0 || !e.isPrimary || busy || !film.paused || drag) return;
      const p = placeOf(e), f = open ? open.frame : frameNow(), add = adds(e), held = !(e.shiftKey || e.metaKey || e.ctrlKey) && heldAt(p);
      // A finger scrolls the page, until it has picked something.
      if (e.pointerType === "touch" && !held && !many) return;
      if (!open && notes.length >= 30) return;
      const top = add || held ? null : under(f, p.x * W, p.y * H)[0];
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, p, add, box: !held && !top, k: top && top.k, on: false };
    });
    aim.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const cx = e.clientX - drag.x, cy = e.clientY - drag.y;
      if (!drag.on) {
        if (Math.hypot(cx, cy) < 5) return;
        if (drag.k !== null || (drag.box && !drag.add)) settle();
        drag.fresh = !open;
        if (!open) { if (notes.length >= 30) { drag = null; return; } start(null, true); }
        if (typeof drag.k === "number") { open.picks = [{ layer: drag.k }]; open.point = drag.p; open.behind = false; }
        drag.on = true; drag.was = drag.box && !drag.add ? [] : open.picks;
        if (!drag.box) drag.stops = stops(open);
        aim.setPointerCapture(e.pointerId); if (drag.box) stage.classList.add("drawing"); else aim.classList.add("held"); hover(null);
      }
      const k = W / aim.clientWidth;
      unguide();
      if (drag.box) {
        const q = placeOf(e), r = { x: Math.min(drag.p.x, q.x) * W, y: Math.min(drag.p.y, q.y) * H, w: Math.abs(q.x - drag.p.x) * W, h: Math.abs(q.y - drag.p.y) * H };
        const had = new Set(drag.was.map((o) => o.layer));
        open.picks = drag.was.concat(inside(open.frame, r).filter((n) => !had.has(n)).map((layer) => ({ layer })));
        open.behind = false; tell(); pins();
        const box = el("div", "lasso"); lay(box, r); stage.append(box);
        return;
      }
      const b = around(drag.was.map((o) => boxOf(open, o))), near = e.altKey ? 0 : 6 * k;
      const x = snap(b.x, b.w, cx * k, drag.stops.x, near), y = snap(b.y, b.h, cy * k, drag.stops.y, near);
      shift(drag.was, x.delta, y.delta);
      guide("v", x.line, W); guide("h", y.line, H);
    });
    const drop = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null; aim.classList.remove("held"); stage.classList.remove("drawing"); unguide();
      if (!d.on) return;
      if (e.type === "pointercancel") { open.picks = d.was; tell(); pins(); } else dropped = true;
      // A box around nothing picks nothing.
      if (!open.picks.length && d.fresh) { open = null; draw(); return; }
      if (d.box) { const b = open.picks.length && around(open.picks.map((o) => boxOf(open, o))), part = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000; open.point = b ? { x: part(b.x / W), y: part(b.y / H) } : null; tell(); pins(); }
      if (e.pointerType !== "touch") text.focus({ preventScroll: true });
    };
    aim.addEventListener("pointerup", drop); aim.addEventListener("pointercancel", drop);
    // The same with the keyboard, a pixel at a time.
    aim.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && open) return stop();
      const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!by || !open || !open.picks.length || busy) return;
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      shift(open.picks, by[0] * step, by[1] * step);
    });
    $(".back").onclick = () => { open.picks = open.picks.map(({ layer }) => ({ layer })); tell(); pins(); text.focus({ preventScroll: true }); };
    const several = (on) => { many = on; $(".many").setAttribute("aria-pressed", String(on)); if (open) { tell(); pins(); } };
    $(".many").onclick = () => several(!many);

    // The marks stay the same ones while what they are on does: only a new one comes in.
    const rings = new Map();
    let corners = null;
    const marks = () => {
      const picks = open ? open.picks : [], on = new Set(picks.map((q) => q.layer));
      for (const [k, r] of rings) if (!on.has(k)) { r.remove(); rings.delete(k); }
      for (const q of picks) {
        const r = rings.get(q.layer) || el("div", "ring on");
        if (!r.parentElement) rings.set(q.layer, r);
        r.classList.toggle("of", picks.length > 1); r.classList.toggle("went", Boolean(q.move));
        lay(r, boxOf(open, q), layersAt(open.frame)[q.layer][5]); stage.append(r);
      }
      if (!picks.length) { if (corners) corners.remove(); corners = null; return; }
      const b = around(picks.map((q) => boxOf(open, q))), l = layersAt(open.frame)[picks[0].layer], m = together(open);
      if (!corners) { corners = el("div", "corners"); corners.append(el("i"), el("i"), el("i"), el("i")); }
      const t = corners.querySelector(".tag"); if (t) t.remove();
      corners.append(tag(picks.length > 1 ? ICONS.many : iconOf(l), m ? arrows(m) : picks.length > 1 ? picks.length + " things" : named(l)));
      // On a thin line the corners don't meet.
      corners.style.setProperty("--c", Math.max(6, Math.min(13, Math.min(b.w, b.h) * aim.clientWidth / W / 2 + 6)) + "px");
      lay(corners, b); seat(corners, b); if (corners.parentElement !== stage || corners.nextSibling) stage.append(corners);
    };
    const pins = () => {
      stage.querySelectorAll(".pin").forEach((p) => p.remove());
      const now = film.currentTime * FPS;
      const put = (n, label) => {
        if (!n.point) return;
        const p = el("span", "pin", label), m = together(n) || { dx: 0, dy: 0 };
        p.style.left = n.point.x * 100 + m.dx / W * 100 + "%"; p.style.top = n.point.y * 100 + m.dy / H * 100 + "%";
        stage.append(p);
      };
      ghosts(); marks();
      const some = open && open.picks.length;
      aim.classList.toggle("picked", Boolean(some) || many);
      if (some) { aim.tabIndex = 0; aim.setAttribute("role", "group"); aim.setAttribute("aria-label", names(open) + ". The arrow keys move " + (some > 1 ? "them." : "it.")); }
      else { aim.removeAttribute("tabindex"); aim.removeAttribute("role"); aim.removeAttribute("aria-label"); }
      if (open) { if (!some) put(open, String(open.at === null ? notes.length + 1 : open.at + 1)); }
      else notes.forEach((n, k) => { if (Math.abs(n.frame - now) <= FPS / 2) put(n, String(k + 1)); });
    };
    const draw = () => {
      try { sessionStorage.setItem(key, JSON.stringify(notes)); } catch {}
      list.replaceChildren(...notes.map((n, k) => {
        const li = el("li"), acts = el("div", "acts");
        const act = (label, name, run) => { const b = el("button", "", label); b.type = "button"; b.setAttribute("aria-label", name + " note " + (k + 1)); b.onclick = run; acts.append(b); };
        act(secs(n.frame), "Show", () => { go(n.frame); stage.scrollIntoView({ block: "nearest" }); });
        act("Edit", "Edit", () => start(k));
        act("Delete", "Delete", () => { notes.splice(k, 1); say(""); draw(); add.focus(); });
        const words = el("div");
        if (n.picks.length) words.append(el("p", "on", names(n) + (moved(n) ? ", " + went(n) : "")));
        words.append(el("p", "", n.text));
        li.append(el("span", "n", String(k + 1)), words, acts);
        return li;
      }));
      add.disabled = open !== null || notes.length >= 30;
      send.disabled = busy || open !== null || notes.length === 0;
      none.hidden = notes.length > 0; none.disabled = busy || open !== null;
      list.querySelectorAll("button").forEach((b) => { b.disabled = busy || open !== null; });
      compose.hidden = open === null;
      player.querySelectorAll("button, input").forEach((b) => { b.disabled = open !== null; });
      add.parentElement.hidden = send.parentElement.hidden = open !== null;
      pins();
    };
    const tell = () => {
      const n = open.picks.length, it = n > 1 ? "them" : "it";
      $(".back").hidden = !moved(open); $(".back").textContent = "Put " + it + " back";
      text.placeholder = moved(open) ? "Anything else about " + it + "? You can leave this empty" : n > 1 ? "Make these bigger" : "Hold this longer";
      when.textContent = "At " + secs(open.frame) + (moved(open)
        ? ", " + names(open) + ": " + went(open) + "."
        : n
        ? ", on " + names(open) + ". Drag " + it + " to move " + it + "." + (many ? " Click others to add them." : open.behind ? " Click it again for what is behind it, or others with Shift to add them." : " Click others with Shift to add them.")
        : many ? ". Click each thing, or draw a box around them."
        : open.point ? ", where you clicked." : ". Click something in the film, or leave it for the whole moment.");
    };
    const start = (at, quiet) => {
      film.pause();
      open = at === null
        ? { at, frame: frameNow(), point: null, picks: [] }
        : { ...notes[at], at };
      go(open.frame);
      text.value = at === null ? "" : notes[at].text;
      say(""); copy.hidden = true;
      draw(); tell(); if (!quiet) text.focus({ preventScroll: true });
    };
    const stop = () => { open = null; several(false); draw(); add.focus({ preventScroll: true }); };
    add.onclick = () => start(null);
    $(".cancel").onclick = stop;
    compose.addEventListener("keydown", (e) => {
      if (e.key === "Escape") stop();
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) compose.requestSubmit();
    });
    aim.onclick = (e) => {
      if (dropped) { dropped = false; return; }
      if (busy) return;
      if (!film.paused) { film.pause(); return; }
      const p = placeOf(e), held = heldAt(p), add = adds(e);
      if (!add) {
        // On the copy they moved: it stays theirs.
        if (held && held.move) return;
        const was = open; settle();
        // Away from it, on nothing: that was all.
        if (was && !open && !under(was.frame, p.x * W, p.y * H).length) return;
      }
      if (!open) { if (notes.length >= 30) return; start(null); }
      const here = under(open.frame, p.x * W, p.y * H);
      if (add) {
        if (held) open.picks = open.picks.filter((q) => q !== held);
        else if (here[0]) open.picks = open.picks.concat({ layer: here[0].k });
        open.point = open.picks.length ? open.point || p : null; open.behind = false;
      } else {
        // Again in the same place: what is behind.
        const again = open.picks.length === 1 ? here.findIndex((h) => h.k === open.picks[0].layer) : -1;
        const next = here[again >= 0 && open.point && Math.hypot(p.x - open.point.x, (p.y - open.point.y) * H / W) < 0.01 ? (again + 1) % here.length : 0];
        open.point = p; open.picks = next ? [{ layer: next.k }] : []; open.behind = here.length > 1;
      }
      hover(null); tell(); pins(); text.focus({ preventScroll: true });
    };
    compose.addEventListener("submit", (e) => {
      e.preventDefault();
      const t = text.value.trim() || (moved(open) ? MOVED : "");
      if (!t) { say("Write what you would change.", true); text.focus(); return; }
      keep(t);
      say(""); stop();
    });
    film.addEventListener("timeupdate", pins);
    film.addEventListener("seeked", () => { pins(); tick(); });

    document.querySelectorAll("[data-see]").forEach((b) => {
      b.onclick = () => { go(Number(b.dataset.see)); stage.scrollIntoView({ block: "nearest" }); };
    });

    const offer = (body) => {
      copy.hidden = false;
      const t = copy.querySelector("textarea");
      t.value = body.notes.length
        ? "Change the draft:\\n" + body.notes.map((n, k) => (k + 1) + ". At " + secs(n.frame) + " (frame " + n.frame + ")" + n.picks.map((q) => ", on " + named(layersAt(n.frame)[q.layer]) + (q.move ? " moved " + way(q.move) : "")).join("") + (n.point ? ", " + Math.round(n.point.x * 100) + "% from the left and " + Math.round(n.point.y * 100) + "% from the top" : "") + ": " + n.text).join("\\n")
        : "I wouldn't change anything in the draft.";
      copy.querySelector("button").onclick = async () => {
        t.select();
        try { await navigator.clipboard.writeText(t.value); say("Copied. Paste it to your agent in the chat."); } catch { say("Select the text and copy it."); }
      };
      say("This page can't reach your agent now. Copy your notes and paste them in the chat.");
    };
    const post = async (body) => {
      if (!location.protocol.startsWith("http")) return offer(body);
      busy = true; draw(); say("Sending…");
      try {
        const r = await fetch("choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const answer = await r.json().catch(() => null);
        if (r.ok && answer && answer.ok) { copy.hidden = true; say(body.notes.length ? "Sent. Your agent changes the film and opens a new draft." : "Sent. Tell your agent when you want the final video."); }
        else say(answer && answer.errors ? answer.errors.map((x) => x.message).join(" ") : "Your agent didn't take it. Try again.", true);
      } catch { offer(body); }
      finally { busy = false; draw(); }
    };
    send.onclick = () => post({ stamp: STAMP, notes: notes.map(({ picks, ...n }) => (picks.length ? { ...n, picks } : n)) });
    none.onclick = () => post({ stamp: STAMP, notes: [] });
    draw(); tick();
  })();`;
