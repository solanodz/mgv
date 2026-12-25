// The notes on the Look page: the person pauses the draft, points at what they would change, says
// it and sends it to the agent. Without a server behind the page, the notes are copied instead.
import { stepsHtml, stepsScript } from "./choice.js";
import { inPlace, wayOf, type Change, type Layers, type Moved } from "./layers.js";
import { liveScript } from "./live.js";
import { esc } from "./page.js";
import { stripScript, type StripScene } from "./scenes-strip.js";

/** What is drawn over the frame. The page around it is in tool-css. */
export const notesCss = `
  .stage { position: relative; }
  .aim { position: absolute; inset: 0; border-radius: 10px; cursor: crosshair; touch-action: manipulation; -webkit-tap-highlight-color: transparent; } .aim.playing { cursor: pointer; } .aim.can { cursor: grab; } .aim.held { cursor: grabbing; } .aim.picked { touch-action: none; }
  .aim:focus-visible { outline: 1px solid var(--text); outline-offset: 3px; }
  .veil, .ghost { position: absolute; pointer-events: none; } .ghost { filter: drop-shadow(0 6px 16px rgb(0 0 0 / 0.22)); border-radius: var(--r, 0); }
  .veil { border-radius: calc(var(--r, 0px) + 3px); } .veil::after { content: ""; position: absolute; inset: -2px; border-radius: inherit; border: 1.5px dashed rgb(26 109 255 / 0.55); background: repeating-linear-gradient(135deg, rgb(26 109 255 / 0.16) 0 1.5px, transparent 1.5px 8px); }
  /* The frame without what is being changed, each thing by itself on it, and nothing of a thing where something passes in front. */
  .lifted, .lifted > *, .copies { position: absolute; inset: 0; width: 100%; height: 100%; } .lifted, .copies { overflow: hidden; border-radius: 10px; pointer-events: none; } .lifted img { background: none; border: 0; border-radius: 0; }
  .was { position: absolute; pointer-events: none; border-radius: calc(var(--r, 0px) + 3px); outline: 1.5px dashed rgb(26 109 255 / 0.7); outline-offset: 2px; }
  .guide { position: absolute; z-index: 1; background: #ff3d71; box-shadow: 0 0 0 0.5px rgb(255 255 255 / 0.5); pointer-events: none; } .guide.v { top: 0; bottom: 0; width: 1px; } .guide.h { left: 0; right: 0; height: 1px; }
  /* One color, kept for what is picked: it reads on light and dark films, and a white hairline parts it from a film of its own hue. */
  .stage { --pick: #1a6dff; --glide: 140ms cubic-bezier(0.23, 1, 0.32, 1); }
  .ring, .corners { position: absolute; z-index: 1; pointer-events: none; }
  .ring::before { content: ""; position: absolute; inset: calc(var(--iy, 0px) - 3px) calc(var(--ix, 0px) - 3px); transform: rotate(var(--a, 0deg)); border-radius: calc(var(--r, 0px) + 4px); box-shadow: 0 0 0 1.5px var(--pick), 0 0 0 2.5px rgb(255 255 255 / 0.6), inset 0 0 0 1px rgb(255 255 255 / 0.35); }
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
  .ring.over .tag { left: -4px; bottom: calc(100% + 9px); background: #1c1c19; }
  .below > .tag { bottom: auto; top: calc(100% + 15px); } .ring.over.below > .tag { bottom: auto; top: calc(100% + 9px); }
  .within > .tag, .ring.over.within > .tag { bottom: auto; top: 6px; left: 6px; }
  .end > .tag { left: auto; right: -9px; } .ring.over.end > .tag { left: auto; right: -4px; }
  .corners, .flag { z-index: 3; } .flag { position: absolute; pointer-events: none; } .drawing .corners > * { opacity: 0; }
  .corners > * { pointer-events: auto; touch-action: none; } .corners > ::after { content: ""; position: absolute; inset: -10px; }
  /* A corner is easy to catch from outside: what is in it stays free to drag. */
  .corners i:nth-child(1)::after { inset: -14px 0 0 -14px; } .corners i:nth-child(2)::after { inset: -14px -14px 0 0; } .corners i:nth-child(3)::after { inset: 0 -14px -14px 0; } .corners i:nth-child(4)::after { inset: 0 0 -14px -14px; }
  .corners .side { position: absolute; width: 6px; height: 18px; margin: -9px -3px; border-radius: 3px; background: #fff; box-shadow: 0 0 0 1.5px var(--pick), 0 1px 4px rgb(0 0 0 / 0.3); } .corners .side.flat { width: 18px; height: 6px; margin: -3px -9px; } .corners .side::after { inset: -8px; }
  .corners .knob { position: absolute; width: 22px; height: 22px; margin: -11px; padding: 0; display: grid; place-items: center; border-radius: 50%; background: #fff; color: var(--pick); box-shadow: 0 0 0 1.5px var(--pick), 0 2px 8px rgb(0 0 0 / 0.28); cursor: grab; }
  .corners .knob svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  @media (max-width: 640px) { .tag { height: 22px; padding: 0 7px 0 5px; border-radius: 7px; font-size: 11px; } .tag svg { width: 11px; height: 11px; } }
  /* Someone cut out of a video is picked by their shape, not the box around it. */
  .ring.shaped::before { display: none; } .ring > svg.contour { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .contour path { fill: none; stroke-linejoin: round; vector-effect: non-scaling-stroke; } .contour path:first-child { stroke: rgb(255 255 255 / 0.65); stroke-width: 4.5px; } .contour path:last-child { stroke: var(--pick); stroke-width: 2px; }
  .ring.on .contour path:last-child { fill: rgb(26 109 255 / 0.1); fill-rule: evenodd; } .ring.on.went .contour path:last-child { fill: none; }
  .lasso { position: absolute; z-index: 2; border-radius: 5px; background: rgb(26 109 255 / 0.1); box-shadow: 0 0 0 1.5px var(--pick), 0 0 0 2.5px rgb(255 255 255 / 0.6); pointer-events: none; }
  .pin { position: absolute; z-index: 1; width: 28px; height: 28px; margin: -28px 0 0 0; display: grid; place-items: center; border-radius: 999px 999px 999px 5px; background: var(--pick); color: #fff; box-shadow: 0 0 0 2px #fff, 0 4px 14px rgb(0 0 0 / 0.3); font: 600 12px/1 var(--sans); pointer-events: none; }
  @media (prefers-reduced-motion: reduce) { .ring.over, .corners i { transition: none; } }`;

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
  /** The stretch it was about on that draft, and how long each beat under it was. */
  span?: { from: number; to: number };
  over?: { id: string; frames: number }[];
  /** What they moved, resized or turned, when they did. */
  moved?: Moved;
  /** How each is now against how it was, measured in this draft; null when it isn't found. */
  landed?: (Change | null)[];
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
  const length = ({ beat, over }: AnsweredNote) =>
    (over ?? (beat ? [beat] : []))
      .map((was) => {
        const now = beats.find((b) => b.id === was.id);
        return now && now.to - now.from !== was.frames
          ? `<p class="time">${esc(was.id)}: ${secs(was.frames)} s before, ${secs(now.to - now.from)} s now</p>`
          : "";
      })
      .join("");
  /** Measured too: how what they changed is now. */
  const place = ({ moved, landed, done }: AnsweredNote) => {
    if (!moved || !landed || !done) return "";
    const { things } = moved;
    const only = things.every((t) => !t.change.resize && !t.change.rotate);
    const off = things.flatMap(({ picked, change }, i) => {
      const now = landed[i];
      if (now && inPlace(change, now)) return [];
      const called = {
        words: picked.name,
        media: "the picture",
        component: picked.name,
        drawing: "the shape",
        cutout: picked.name.includes("person-") ? "the person" : "the object",
      };
      const it = things.length > 1 ? called[picked.kind] : "it";
      const asked = `You ${only ? "moved" : "wanted"} ${it} ${wayOf(change)}`;
      return [
        !now
          ? `${asked}. It couldn't be measured in this draft`
          : only
            ? `${asked}. Now it is ${wayOf(now)} from where it was`
            : `${asked}. Now it is ${wayOf(now)}, against how it was`,
      ];
    });
    const ways = new Set(things.map((t) => wayOf(t.change)));
    const all = `Now ${only ? "where you put" : "as you left"} ${things.length > 1 ? "them" : "it"}${ways.size === 1 ? `, ${[...ways].join("")}` : ""}`;
    const some = things.length - off.length;
    const said = off.length
      ? [
          ...(some
            ? [
                `${String(some)} of ${String(things.length)} are ${only ? "where you put" : "as you left"} them`,
              ]
            : []),
          ...off,
        ]
      : [all];
    return said.map((t) => `<p class="time">${esc(t)}</p>`).join("");
  };
  /** The agent's frame, unless it falls outside the beat the note is about: then its middle. */
  const seenAt = ({ frame, beat, over }: AnsweredNote) => {
    if (frame === undefined) return null;
    // About several beats, any of them can be where it is seen.
    if (over && over.length > 1) return Math.min(frame, Math.max(0, frames - 1));
    const now = beat && beats.find((b) => b.id === beat.id);
    if (now && (frame < now.from || frame >= now.to)) return Math.floor((now.from + now.to) / 2);
    return Math.min(frame, Math.max(0, frames - 1));
  };
  const items = earlier
    .map((n) => {
      const at = seenAt(n);
      return `<li class="card${n.done ? "" : " kept"}"><p class="text">${esc(n.text)}</p><div class="well answer"><p class="did">${n.done ? CHECK : DASH}<span>${n.done ? "" : "<b>Not changed.</b> "}${esc(n.did)}</span></p>${length(n)}${place(n)}${at === null ? "" : `<div class="feet"><button type="button" class="key small" data-see="${String(at)}" aria-label="See note ${String(n.note)} in this draft">See ${(at / fps).toFixed(1)} s</button><button type="button" class="key small bare" data-again="${String(at)}" aria-label="Write again about note ${String(n.note)}">Ask again</button></div>`}</div></li>`;
    })
    .join("");
  return `<div class="last"><p class="lead">What your agent did with your last notes</p><ol>${items}</ol></div>`;
}

/** Our icons, drawn on a grid of 16. */
const icon = (d: string) => `<svg viewBox="0 0 16 16" aria-hidden="true">${d}</svg>`;
const CROSS = icon('<path d="M4 4l8 8M12 4l-8 8"/>');
const CHECK = icon('<path d="M3.5 8.5l3 3 6-7"/>');
const DASH = icon('<path d="M4 8h8"/>');

/** Under the film, not over it: nothing in the frame is covered, and it moves a frame at a time. */
const playerHtml = (
  strip: string,
) => `<section class="player card" aria-label="Player and scenes" hidden><div class="controls">
      <button type="button" class="key bare only toggle" aria-label="Play">${icon('<path class="go" d="M5 3l8 5-8 5z"/><path class="halt" d="M5.500 3.500v9M10.500 3.500v9"/>')}</button>
      <button type="button" class="key bare only back" aria-label="One frame back">${icon('<path d="M10 3.500L5.500 8l4.500 4.500"/>')}</button>
      <button type="button" class="key bare only on" aria-label="One frame on">${icon('<path d="M6 3.500l4.500 4.500L6 12.500"/>')}</button>
      <output></output>
      <p class="hint"></p>
      <button type="button" class="key bare only sound" aria-pressed="false" aria-label="Mute">${icon('<path d="M2.500 6v4H5l3.500 3V3L5 6z"/><path class="wave" d="M11 5.500a3.500 3.500 0 0 1 0 5"/><path class="off" d="M11 6l3.500 4M14.500 6L11 10"/>')}</button>
      <button type="button" class="key bare only full" aria-label="Full screen">${icon('<path d="M2.500 6V2.500H6M10 2.500h3.500V6M13.500 10v3.500H10M6 13.500H2.500V10"/>')}</button>
      <button type="button" class="key add" title="Add a note on this moment (N)" aria-label="Note this moment">Note<span>&nbsp;this moment</span></button>
      </div><div class="well line"><div class="track"><input type="range" min="0" step="1" value="0" aria-label="Moment of the film"><div class="dots"></div></div>${strip}</div>
    </section>`;

/** Written next to what it is about, or in the panel when it is about a stretch of the film. */
const composeHtml = `<form class="compose card" hidden novalidate aria-label="Note">
    <div class="head"><span class="num"></span><p class="who"><b class="when"></b> <span class="did"></span></p><button type="button" class="key small only bare cancel" title="Close (Esc)" aria-label="Close without saving">${CROSS}</button></div>
    <textarea class="well" rows="2" maxlength="600" aria-label="What to change"></textarea>
    <div class="feet">
      <div class="shape" hidden><label title="Size">${icon('<path d="M9.500 2.500h4v4M6.500 13.500h-4v-4M13.500 2.500l-4.500 4.500M2.500 13.500l4.500-4.500"/>')}<input type="number" class="size" aria-label="Size, in percent" min="1" max="2000" step="5" inputmode="decimal"><i>%</i></label><label title="Turn">${icon('<path d="M13 8a5 5 0 1 1-1.6-3.7M13 2v3.2H9.8"/>')}<input type="number" class="turn" aria-label="Turn, in degrees" min="-180" max="180" step="1"><i>°</i></label></div>
      <button type="button" class="key only bare many" aria-pressed="false" title="Pick several" aria-label="Pick several">${icon('<rect x="2.500" y="2.500" width="7" height="7" rx="1.500"/><path d="M12 6.500h1.500v7h-7V12"/>')}</button>
      <button type="button" class="key only bare back" hidden>${icon('<path d="M5.500 3L2.500 6l3 3M2.500 6H9.500a3.500 3.500 0 0 1 0 7H6"/>')}</button>
      <button type="button" class="key bare drop" hidden>${icon('<path d="M3 4.500h10M6.500 4.500V3h3v1.500M4.500 4.500l.5 8.500h6l.5-8.500"/>')}<span>Remove</span></button>
      <button class="key main keep">Save <kbd>↵</kbd></button>
    </div>
  </form>`;

/** The draft and its notes, in one screen: the film and its scenes, and the notes at its side. */
export function toolHtml(i: {
  name: string;
  secs: string;
  film: string;
  strip: string;
  /** Whether there are captions to correct. */
  captions: boolean;
  /** Where it will be published: its control and what it opens; null when it can't be said. */
  publish: { button: string; panel: string } | null;
  /** How many notes the last draft had, and what was done with each. */
  answers: number;
  answered: string;
  /** Which of the drafts they saw this is; left out for the first. */
  number?: number;
  /** The draft before: the key that opens it, and what it opens. */
  versus?: { key: string; sheet: string };
  /** The other shapes the final video can be asked for in. */
  shapes: { shape: string; name: string }[];
}): string {
  return `<div class="tool none-yet">
  <header class="bar"><h1>${esc(i.name)}</h1><p>Draft${i.number ? ` ${String(i.number)}` : ""}, ${i.secs} s</p>${stepsHtml("Draft")}${i.captions ? `<a class="key caps" href="captions" hidden>Captions</a>` : ""}${i.publish?.button ?? ""}${i.versus?.key ?? ""}<button type="button" class="key see-rest">Scene by scene</button></header>
  <section class="work" aria-label="The draft"><div class="stage">${i.film}<div class="aim"></div></div></section>
  ${playerHtml(i.strip)}
  <aside class="notes" aria-label="Notes">
    <div class="stack"><ol class="mine"></ol>${i.answers ? i.answered : `<div class="card blank"><b>What would you change?</b>Stop the film and click it. A card opens next to it, and you say it in your words. A whole scene is one click below.</div>`}</div>
    <div class="foot card${i.answers ? " answered" : ""}"><div class="head"><span class="face" aria-hidden="true">${"<i></i>".repeat(9)}</span><p class="who"><b>Your agent</b> <span class="doing"></span></p></div><p class="said" role="status"></p>
      <div class="copy" hidden><textarea readonly aria-label="Your notes, to paste in the chat"></textarea><button type="button" class="key">Copy</button></div>
      <div class="feet"><button type="button" class="key none">Make the final video</button><button type="button" class="key main send" disabled>Send</button></div>
      <div class="final" role="group" aria-label="The final video" hidden><p>Make the final video from this draft, in full quality?</p><div class="claims" hidden><p>It says this, and neither you nor your page did. By approving, you say it is right:</p><ul class="well"></ul></div><div class="feet"><button type="button" class="key bare not-yet">Not yet</button><button type="button" class="key main yes">Approve and make it</button></div></div></div>
  </aside>
  ${composeHtml}
  ${i.captions ? `<dialog class="capsheet" aria-label="Captions"><header><h2>Captions</h2><button type="button" class="key only shut" aria-label="Close" title="Close">${CROSS}</button></header><iframe title="Captions"></iframe></dialog>` : ""}
  <dialog class="capsheet finalsheet" aria-label="The final video"><header><h2>The final video</h2><a class="key" href="final.mp4" download="${esc(i.name)}.mp4">Save a copy</a><button type="button" class="key only shut" aria-label="Close" title="Close">${CROSS}</button></header><video controls playsinline preload="none"></video>${i.shapes.length ? `<div class="also"><p><b>Need it in another shape?</b> <span>Every scene is set again for it, and you see that draft first.</span></p>${i.shapes.map((s) => `<button type="button" class="key" data-shape="${s.shape}"><i style="aspect-ratio: ${s.shape.replace(":", " / ")}"></i>${s.name} <span>${s.shape}</span></button>`).join("")}</div>` : ""}</dialog>
  ${i.versus?.sheet ?? ""}
  ${i.publish?.panel ?? ""}
</div>`;
}

export const notesScript = (i: {
  stamp: string;
  fps: number;
  frames: number;
  width: number;
  height: number;
  layers: Layers;
  scenes: StripScene[];
  /** Frames where something begins or ends, besides the scenes: a stretch catches on them. */
  stops: number[];
  /** What runs where it will be published, when that can be said. */
  publish: string;
  /** What runs the table where it is against the draft before, when there is one. */
  versus?: string;
}) => `
  (() => {${liveScript}${stepsScript}
    const STAMP = ${JSON.stringify(i.stamp)}, FPS = ${String(i.fps)}, LAST = ${String(Math.max(0, i.frames - 1))}, W = ${String(i.width)}, H = ${String(i.height)};
    // Names come from the film: no "<" of theirs may end this script.
    const LAYERS = ${JSON.stringify(i.layers).replaceAll("<", "\\u003c")};
    const tool = document.querySelector(".tool"), panel = tool.querySelector(".notes"), stage = document.querySelector(".stage");
    const film = stage.querySelector("video"), aim = stage.querySelector(".aim");
    const pop = tool.querySelector(".compose"), $ = (s) => pop.querySelector(s) || tool.querySelector(s);
    const add = $(".add"), compose = $(".compose"), when = $(".when"), text = pop.querySelector("textarea"), hint = tool.querySelector(".hint");
    const list = tool.querySelector(".mine"), send = $(".send"), none = $(".none"), said = $(".said"), copy = $(".copy");
    // Only the agent's server has the captions' page.
    const caps = tool.querySelector(".caps"), sheet = tool.querySelector(".capsheet:not(.finalsheet)");
    if (caps && location.protocol.startsWith("http")) {
      const frame = sheet.querySelector("iframe");
      const shut = () => { try { frame.contentDocument.querySelector("video").pause(); } catch {} sheet.close(); home(); };
      caps.hidden = false;
      caps.onclick = (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        // What was typed there stays while it is closed: it is loaded once.
        e.preventDefault(); film.pause(); if (!frame.src) frame.src = caps.href; sheet.showModal(); home();
      };
      sheet.querySelector(".shut").onclick = shut;
      sheet.addEventListener("cancel", (e) => { e.preventDefault(); shut(); });
      sheet.addEventListener("click", (e) => { if (e.target === sheet) shut(); });
      // The film's own keys are not for what is in front of it.
      sheet.addEventListener("keydown", (e) => e.stopPropagation());
      addEventListener("message", (e) => {
        if (e.source !== frame.contentWindow || e.origin !== location.origin) return;
        if (e.data === "cutside:close") shut();
        if (e.data === "cutside:sent") { shut(); if (unsent().length) say("Captions sent. Send your notes too when you are done."); else { sentAs = asIs(); agent.sent(true); draw(); } }
      });
    }
    const key = "cutside-notes-" + STAMP;
    let notes = [], open = null, busy = false, flying = null, sentAs = null, made = false;
    // Where it will be published, when they changed it: null until then.
    let newApps = () => null, appsTaken = () => {};
    // A reload doesn't lose what was written on this draft.
    try { notes = JSON.parse(sessionStorage.getItem(key)) || []; } catch {}
    // What was sent isn't lost with this page: only the rest goes on to the next draft.
    let sent = new Set();
    try { sent = new Set(JSON.parse(sessionStorage.getItem(key + "-sent")) || []); } catch {}
    const unsent = () => notes.filter((n) => !sent.has(JSON.stringify(n)));
    /** All that would be sent, to know when nothing changed since. */
    const asIs = () => JSON.stringify([notes, newApps()]);
    const say = (t, bad) => { said.textContent = t; said.className = bad ? "said bad" : "said"; };
    const secs = (f) => (f / FPS).toFixed(1) + " s";
    const el = (tag, cls, t) => { const e = document.createElement(tag); if (cls) e.className = cls; if (t !== undefined) e.textContent = t; return e; };

    // ── The player: ours, so nothing covers the frame and it can move one frame at a time.
    const player = tool.querySelector(".player"), $p = (s) => player.querySelector(s);
    const toggle = $p(".toggle"), range = $p("input"), clock = $p("output"), sound = $p(".sound"), full = $p(".full");
    film.controls = false; player.hidden = false; range.max = String(LAST);
    full.hidden = !film.requestFullscreen;
    const frameNow = () => Math.min(LAST, Math.max(0, Math.floor(film.currentTime * FPS + 0.01)));
    const go = (f) => { film.pause(); film.currentTime = (Math.min(LAST, Math.max(0, f)) + 0.5) / FPS; };
    const tick = () => {
      const f = frameNow();
      range.value = String(f); range.setAttribute("aria-valuetext", secs(f));
      clock.textContent = secs(f) + " / " + secs(LAST + 1);
      needle.style.left = (f + 0.5) / (LAST + 1) * 100 + "%";
      if (film.paused) return;
      // Being written about, a stretch plays over and over.
      if (open && open.span && (f >= open.span.to - 1 || f < open.span.from)) film.currentTime = (open.span.from + 0.5) / FPS;
      else if (!(open && open.span) && !film.seeking) {
        const on = goesOn(f);
        if (on === null) { const s = stays(); film.pause(); go(s[s.length - 1].to - 1); return; }
        if (on !== f) film.currentTime = (on + 0.5) / FPS;
      }
      requestAnimationFrame(tick);
    };
    const playing = () => {
      toggle.dataset.on = String(!film.paused); toggle.setAttribute("aria-label", film.paused ? "Play" : "Pause"); idle();
      aim.classList.toggle("playing", !film.paused);
      // On a whole frame: what is marked is what is seen.
      if (film.paused && !film.ended) go(frameNow());
      if (film.ended && open && open.span) { film.currentTime = (open.span.from + 0.5) / FPS; film.play().catch(() => {}); return; }
      hover(null); tick();
    };
    // The frame it rests on when it opens. Played from there, untouched, it starts at its beginning.
    let rested = -1;
    const play = () => { away(); if (!film.paused) return film.pause();
      if (rested >= 0) { if (!open && frameNow() === rested) film.currentTime = 0; rested = -1; }
      // At the end of what is left, from its start: the film's own end may have been taken out.
      const s = stays(); if (goesOn(Math.min(LAST, frameNow() + 1)) === null) film.currentTime = (s[0].from + 0.5) / FPS;
      film.play().catch(() => {}); };
    toggle.onclick = play;
    $p(".back").onclick = () => { away(); go(frameNow() - 1); };
    $p(".on").onclick = () => { away(); go(frameNow() + 1); };
    range.oninput = () => { const to = Number(range.value); away(); go(to); };
    sound.onclick = () => { film.muted = !film.muted; sound.dataset.off = String(film.muted); sound.setAttribute("aria-pressed", String(film.muted)); };
    full.onclick = () => film.requestFullscreen().catch(() => {});
    document.addEventListener("fullscreenchange", () => { film.controls = document.fullscreenElement === film; });
    document.addEventListener("keydown", (e) => {
      const free = e.target === document.body || e.target === range;
      if (free && !e.metaKey && !e.ctrlKey && e.key.toLowerCase() === "n") { e.preventDefault(); if (!open) start(null); return; }
      if (e.key === "Escape" && open) return stop();
      if (e.key !== " " || !free) return;
      e.preventDefault(); play();
    });
    film.addEventListener("play", playing); film.addEventListener("pause", playing);

    /** The frame in front of them: a note about a thing stays on its own. */
    const shownAt = () => open && !open.span ? open.frame : frameNow();

    // ── What is on the frame: marked under the pointer, picked with a click.
    const layersAt = (f) => { const v = LAYERS.at[f]; return (typeof v === "number" ? LAYERS.at[v] : v) || []; };
    const named = (l) => {
      const [kind, name] = LAYERS.names[l[0]];
      if (kind === "words") return name;
      if (kind === "media") return /\\.(mp4|webm|mov)$/i.test(name) ? "Video" : "Picture";
      if (kind === "cutout") {
        const [, what, n] = /(person|thing)-(\\d+)/.exec(name) || [], called = what === "person" ? "Person" : "Object";
        // Numbered only when the film has more than one.
        return LAYERS.names.some(([k, other]) => k === "cutout" && other !== name && other.includes(what + "-")) ? called + " " + n : called;
      }
      if (kind === "component") { const k = name.split(/[-/.]/)[0]; return k.charAt(0).toUpperCase() + k.slice(1); }
      if (name === "svg" || name === "canvas") return "Drawing";
      if (name.startsWith("with ")) return "Box " + name;
      return Math.min(l[3], l[4]) <= 12 ? "Line" : "Shape";
    };
    /** The shape of a thing that isn't its box: lines from 0 to 1000 across it. */
    const shapeAt = (f, k) => { const v = LAYERS.at[f], all = LAYERS.outlines && LAYERS.outlines[typeof v === "number" ? v : f]; return all && all[k]; };
    /** Whether a place across a thing, 0 to 1000, is in its shape: how many of its sides are to the right. */
    const inShape = (lines, x, y) => {
      let on = false;
      for (const l of lines) for (let i = 0, j = l.length - 2; i < l.length; j = i, i += 2)
        if ((l[i + 1] > y) !== (l[j + 1] > y) && x < (l[j] - l[i]) * (y - l[i + 1]) / (l[j + 1] - l[i + 1]) + l[i]) on = !on;
      return on;
    };
    /** Whether a place of the frame is on a thing's own shape, however it was turned. */
    const onShape = (f, k, s, x, y) => {
      const lines = shapeAt(f, k);
      if (!lines) return true;
      const at = spin(x - s.cx, y - s.cy, -s.turn);
      return inShape(lines, (at.x / s.w + 0.5) * 1000, (at.y / s.h + 0.5) * 1000);
    };
    /** Draws a ring as the shape of what it is on. */
    const contour = (e, f, k) => {
      const lines = shapeAt(f, k), id = lines ? f + ":" + k : "";
      if ((e.dataset.shape || "") === id) return;
      e.dataset.shape = id; e.classList.toggle("shaped", Boolean(lines));
      e.querySelector("svg.contour")?.remove();
      if (!lines) return;
      const d = lines.map((l) => "M" + l.join(" ") + "Z").join("");
      e.insertAdjacentHTML("afterbegin", '<svg class="contour" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '"/><path d="' + d + '"/></svg>');
    };
    /** The same shape to clip with. Each line goes back to the first point, so one polygon holds them all. */
    const clipTo = (lines) => {
      const at = (l, i) => l[i] / 10 + "% " + l[i + 1] / 10 + "%", home = at(lines[0], 0);
      return "polygon(evenodd, " + lines.map((l) => [...Array(l.length / 2).keys()].map((i) => at(l, i * 2)).concat(at(l, 0), home).join(", ")).join(", ") + ")";
    };
    /** What is under a place of the frame, from the top down. Thin things take a finger's room. */
    const under = (f, x, y) => {
      const least = 16 * W / aim.clientWidth;
      const film = layersAt(f);
      // What they changed is drawn over the film.
      const all = layersNow(f).map((l, k) => ({ l, k })).sort((a, b) => (a.l !== film[a.k]) - (b.l !== film[b.k]));
      return all.filter(({ l: [, bx, by, bw, bh] }) => {
        const px = Math.max(0, (least - bw) / 2), py = Math.max(0, (least - bh) / 2);
        return x >= bx - px && x <= bx + bw + px && y >= by - py && y <= by + bh + py;
      }).filter(({ l, k }) => onShape(f, k, baseOf(l), x, y)).reverse();
    };
    const ICONS = {
      words: '<path d="M3 4.5V3h10v1.5M8 3v10M6 13h4"/>',
      Picture: '<rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="m2.5 11 3-3 2.5 2.5 2-2 3.5 3.5"/>',
      Video: '<rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="M6.8 5.800v4.400L10.3 8z"/>',
      Line: '<path d="M2.5 13.500l11-11"/>',
      Person: '<circle cx="8" cy="5" r="2.8"/><path d="M2.8 13.800c.4-3 2.500-4.600 5.200-4.600s4.800 1.600 5.200 4.600"/>',
      Object: '<path d="m8 1.800 5.500 3v6.400L8 14.200l-5.500-3V4.800zM2.700 4.900 8 7.900l5.300-3M8 7.900v6.200"/>',
      many: '<path d="m8 2 6 3.2-6 3.2-6-3.200z"/><path d="m2.5 8.5 5.5 3 5.5-3M2.5 11.300l5.5 3 5.5-3"/>',
      shape: '<rect x="2.5" y="2.5" width="11" height="11" rx="2.5"/>',
    };
    const iconOf = (l) => LAYERS.names[l[0]][0] === "words" ? ICONS.words : ICONS[named(l).split(" ")[0]] || ICONS.shape;
    const lay = (e, b, r, turn) => {
      e.style.transform = turn ? "rotate(" + turn + "deg)" : "";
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
    const hover = (l, k) => {
      if (l === hovered) return;
      hovered = l;
      if (!l) { over.dataset.off = ""; return; }
      const s = baseOf(l), px = aim.clientWidth / W;
      over.style.setProperty("--ix", (l[3] - s.w) / 2 * px + "px"); over.style.setProperty("--iy", (l[4] - s.h) / 2 * px + "px"); over.style.setProperty("--a", s.turn + "deg");
      lay(over, plain(l), l[5]); seat(over, plain(l)); over.replaceChildren(tag(iconOf(l), named(l))); delete over.dataset.shape; contour(over, shownAt(), k);
      // The first one appears in place; from one to the next it glides.
      over.getBoundingClientRect(); delete over.dataset.off;
    };
    const placeOf = (e) => {
      const r = aim.getBoundingClientRect();
      const part = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
      return { x: part((e.clientX - r.left) / r.width), y: part((e.clientY - r.top) / r.height) };
    };
    // ── What a note is about: the things picked, each maybe moved, resized or turned.
    const RAD = Math.PI / 180;
    const spin = (x, y, a) => ({ x: x * Math.cos(a * RAD) - y * Math.sin(a * RAD), y: x * Math.sin(a * RAD) + y * Math.cos(a * RAD) });
    const degrees = (a) => Math.round((a - 360 * Math.round(a / 360)) * 10) / 10;
    /** A thing by its middle, its size as if it were straight, and how far it is turned. */
    const baseOf = ([, x, y, w, h, r, turn, sw, sh]) => ({ cx: x + w / 2, cy: y + h / 2, w: turn && sw ? sw : w, h: turn && sh ? sh : h, turn: turn && sw ? turn : 0, r: r || 0 });
    const shapeOf = (n, { layer, move, resize, rotate }) => {
      const b = baseOf(layersAt(n.frame)[layer]), { x, y } = resize || { x: 1, y: 1 };
      return { cx: b.cx + (move ? move.dx : 0), cy: b.cy + (move ? move.dy : 0), w: b.w * x, h: b.h * y, turn: degrees(b.turn + (rotate || 0)), r: b.r * Math.min(x, y) };
    };
    const straight = ({ cx, cy, w, h }) => ({ x: cx - w / 2, y: cy - h / 2, w, h });
    /** The room it takes up. */
    const roomOf = ({ cx, cy, w, h, turn }) => {
      const c = Math.abs(Math.cos(turn * RAD)), s = Math.abs(Math.sin(turn * RAD));
      return straight({ cx, cy, w: w * c + h * s, h: w * s + h * c });
    };
    const boxOf = (n, q) => roomOf(shapeOf(n, q));
    /** How a saved note left a thing of a frame: a thing is in one place, whatever note put it there. */
    const before = (f, layer) => {
      for (const [k, n] of notes.entries()) if (n.frame === f && !(open && open.at === k)) { const q = n.picks.find((q) => q.layer === layer && changed(q)); if (q) return q; }
      return null;
    };
    /** Picks a thing as it was left. */
    const take = (layer) => ({ ...(before(open.frame, layer) || { layer }) });
    /** Added to what they already moved, a thing goes with it: one group is moved once. */
    const joined = (was, picks) => {
      const way = was[0] && was[0].move, one = way && was.every((q) => q.move && q.move.dx === way.dx && q.move.dy === way.dy && !q.resize && !q.rotate);
      return one ? picks.map((q) => was.some((o) => o.layer === q.layer) || changed(q) ? q : { ...q, move: { ...way } }) : picks;
    };
    /** What is on a frame, each where it is now: in the film, or where they left it. */
    const layersNow = (f) => layersAt(f).map((l, k) => {
      const q = (open && open.frame === f && open.picks.find((q) => q.layer === k)) || before(f, k);
      if (!q || !changed(q)) return l;
      const s = shapeOf({ frame: f }, q), b = roomOf(s);
      return [l[0], b.x, b.y, b.w, b.h, s.r, s.turn, s.w, s.h];
    });
    const around = (boxes) => {
      const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y));
      return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
    };
    const within = (a, b) => a.x >= b.x - 2 && a.y >= b.y - 2 && a.x + a.w <= b.x + b.w + 2 && a.y + a.h <= b.y + b.h + 2;
    /** The one of the picked things that is at a place, the top one first. */
    const heldAt = (p) => {
      const x = p.x * W, y = p.y * H, m = 8 * W / aim.clientWidth;
      return open && [...open.picks].sort((a, b) => b.layer - a.layer).find((q) => {
        const s = shapeOf(open, q), at = spin(x - s.cx, y - s.cy, -s.turn);
        return Math.abs(at.x) <= s.w / 2 + m && Math.abs(at.y) <= s.h / 2 + m && onShape(open.frame, q.layer, s, x, y);
      });
    };
    const changed = (q) => Boolean(q.move || q.resize || q.rotate);
    const moved = (n) => n.picks.some(changed);
    const part = (v) => Math.round(v * 100) + "%";
    const even = (z) => Math.abs(z.x - z.y) < 0.005;
    const way = ({ dx, dy }) => [dx ? Math.abs(dx) + " px " + (dx > 0 ? "right" : "left") : "", dy ? Math.abs(dy) + " px " + (dy > 0 ? "down" : "up") : ""].filter(Boolean).join(" and ");
    /** What was done to a thing, in words. */
    const saying = ({ move, resize, rotate }) => [
      move ? way(move) : "",
      resize ? (even(resize) ? part(resize.x) + " of its size" : [resize.x !== 1 ? part(resize.x) + " as wide" : "", resize.y !== 1 ? part(resize.y) + " as tall" : ""].filter(Boolean).join(", ")) : "",
      rotate ? "turned " + Math.abs(rotate) + "° to the " + (rotate < 0 ? "left" : "right") : "",
    ].filter(Boolean).join(", ");
    /** The same, short enough to follow the pointer. */
    const brief = ({ move, resize, rotate }) => [
      move && move.dx ? (move.dx > 0 ? "→ " : "← ") + Math.abs(move.dx) : "", move && move.dy ? (move.dy > 0 ? "↓ " : "↑ ") + Math.abs(move.dy) : "",
      resize ? (even(resize) ? part(resize.x) : [resize.x !== 1 ? "↔ " + part(resize.x) : "", resize.y !== 1 ? "↕ " + part(resize.y) : ""].filter(Boolean).join("  ")) : "",
      rotate ? (rotate < 0 ? "↺ " : "↻ ") + Math.abs(rotate) + "°" : "",
    ].filter(Boolean).join("  ");
    /** What was done to all of them alike. */
    const together = (n) => {
      const [one, ...rest] = n.picks, all = {};
      if (one) for (const k of ["move", "resize", "rotate"]) if (one[k] && rest.every((q) => JSON.stringify(q[k]) === JSON.stringify(one[k]))) all[k] = one[k];
      return all;
    };
    const names = (n) => {
      const all = n.picks.map((q) => named(layersAt(n.frame)[q.layer]));
      return all.length > 3 ? all.slice(0, 2).join(", ") + " and " + (all.length - 2) + " more" : all.length > 1 ? all.slice(0, -1).join(", ") + " and " + all[all.length - 1] : all[0];
    };
    const went = (n) => {
      const c = together(n), it = n.picks.length > 1 ? "their" : "its";
      return saying(c).replace("its size", it + " size") || n.picks.filter(changed).length + " of them changed";
    };

    aim.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch" || !film.paused || busy || drag) return;
      const p = placeOf(e), f = shownAt(), top = under(f, p.x * W, p.y * H)[0], held = heldAt(p);
      aim.classList.toggle("can", Boolean(top || held) && !adds(e));
      hover(top && !(open && open.picks.some((q) => q.layer === top.k)) && !(held && changed(held)) ? top.l : null, top && top.k);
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
      const b = baseOf(layersAt(n.frame)[layer]);
      if (b.turn) {
        c.width = Math.max(1, Math.round(b.w * k)); c.height = Math.max(1, Math.round(b.h * k));
        g.translate(c.width / 2, c.height / 2); g.rotate(-b.turn * RAD);
        g.drawImage(film, -b.cx * k, -b.cy * k); g.resetTransform();
      } else
      g.drawImage(film, x * k, y * k, w * k, h * k, 0, 0, c.width, c.height);
      try {
        const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
        const at = (px, py) => { const i = (py * c.width + px) * 4; return [a[i], a[i + 1], a[i + 2]]; };
        const far = (p, q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2]));
        const corners = [at(0, 0), at(c.width - 1, 0), at(0, c.height - 1), at(c.width - 1, c.height - 1)];
        // One corner may have a letter in it, its own or of the next line.
        const one = corners.find((p) => corners.filter((q) => far(p, q) < 24).length >= 3);
        if (LAYERS.names[name][0] === "words" && one) {
          ground = rgb(one);
          for (let i = 0; i < a.length; i += 4) a[i + 3] = Math.min(255, Math.max(0, far(one, [a[i], a[i + 1], a[i + 2]]) - 8) * 5);
          g.putImageData(d, 0, 0);
          // Where two lines share room, it is of the smaller one: its letters reach nearer its edge.
          const mine = { x, y, w, h };
          if (!b.turn) for (const l of layersAt(n.frame)) {
            const o = plain(l);
            if (LAYERS.names[l[0]][0] === "words" && o.h < h && !within(o, mine) && !within(mine, o)) g.clearRect((o.x - x) * k, (o.y - y) * k, o.w * k, o.h * k);
          }
        }
      } catch {}
      const lines = shapeAt(n.frame, layer);
      if (lines) c.style.clipPath = clipTo(lines);
      const made = { c, ground, clip: c.style.clipPath };
      cuts.set(id, made);
      return made;
    };
    // Served by Cutside, the page asks it to draw the frame's things by themselves: null while they come,
    // false when they can't. Opened as a file, a piece cut out of the draft's picture stands in for them.
    const drawn = new Map();
    const piece = (id) => {
      if (!location.protocol.startsWith("http") || !STAMP) return false;
      if (!drawn.has(id)) {
        drawn.set(id, null);
        fetch("parts/" + STAMP + "/" + id + ".png").then((r) => (r.ok ? r.blob() : Promise.reject())).then(async (b) => {
          const img = new Image(); img.src = URL.createObjectURL(b); await img.decode();
          drawn.set(id, img);
        }).catch(() => drawn.set(id, false)).finally(() => { if (!busy) pins(); });
      }
      return drawn.get(id);
    };
    const lifted = el("div", "lifted");
    /** The frame with its changed things lifted off it; false when its pieces can't be had. */
    const lift = (all, now) => {
      const mine = new Set(open ? open.picks.map((q) => q.layer) : []);
      const taken = all.flatMap((n) => n.picks.filter((q) => n === open || (changed(q) && !mine.has(q.layer))).map((q) => ({ n, q }))).sort((a, b) => a.q.layer - b.q.layer);
      // Someone cut out of a video has their own shape already, and the ground behind them is the film's to fill.
      if (!taken.length || taken.length > 8 || taken.some(({ q }) => q.layer > 99 || LAYERS.names[layersAt(now)[q.layer][0]][0] === "cutout")) return false;
      const id = now + "-" + taken.map(({ q }) => q.layer).join(".") + "-", ground = piece(id + "without");
      const things = taken.map(({ n, q }) => ({ n, q, alone: piece(id + "alone" + q.layer), over: piece(id + "over" + q.layer) }));
      const pieces = [ground, ...things.flatMap((t) => [t.alone, t.over])];
      if (pieces.includes(false)) return false;
      if (!taken.some(({ q }) => changed(q))) return true;
      // While they come only the outline moves, over what was already lifted: never a piece of the picture.
      if (pieces.includes(null)) { if (lifted.dataset.frame === String(now)) stage.append(lifted); return true; }
      lifted.dataset.frame = now;
      lifted.replaceChildren(ground, ...things.map(({ n, q, alone, over }) => {
        const b = baseOf(layersAt(now)[q.layer]), { x, y } = q.resize || { x: 1, y: 1 }, m = q.move || { dx: 0, dy: 0 };
        alone.style.transformOrigin = b.cx / W * 100 + "% " + b.cy / H * 100 + "%";
        alone.style.transform = "translate(" + m.dx / W * 100 + "%, " + m.dy / H * 100 + "%) rotate(" + (b.turn + (q.rotate || 0)) + "deg) scale(" + x + ", " + y + ") rotate(" + -b.turn + "deg)";
        const behind = el("div");
        behind.style.mask = "url(" + over.src + ") 0 0 / 100% 100% no-repeat exclude, linear-gradient(#000 0 0)";
        behind.append(alone); alone.style.width = alone.style.height = "100%";
        return behind;
      }));
      stage.append(lifted);
      for (const { n, q } of taken) if (changed(q)) { const e = el("div", "was"), s = shapeOf(n, { layer: q.layer }); lay(e, straight(s), s.r, s.turn); stage.append(e); }
      return true;
    };
    // The copies are cut at the frame's edge, as the film will be.
    const copies = el("div", "copies");
    /** Everything changed on this frame, as it was left. */
    const ghosts = () => {
      lifted.remove(); copies.remove(); copies.replaceChildren(); stage.querySelectorAll(".was").forEach((g) => g.remove());
      const now = shownAt();
      if (!film.paused) return;
      const all = notes.filter((n, k) => !(open && open.at === k)).concat(open || []).filter((n) => n.frame === now);
      if (lift(all, now)) return;
      const mine = new Set(open ? open.picks.map((q) => q.layer) : []);
      const made = all.flatMap((n) => [...n.picks].filter((q) => changed(q) && (n === open || !mine.has(q.layer))).sort((a, b) => a.layer - b.layer).map((q) => ({ n, q, m: cut(n, q) }))).filter(({ m }) => m);
      const put = (e, s) => { lay(e, straight(s), s.r, s.turn); copies.append(e); };
      if (made.length) stage.append(copies);
      for (const t of made) { const v = el("div", "veil"); v.style.backgroundColor = t.m.ground; v.style.clipPath = t.m.clip; put(v, shapeOf(t.n, { layer: t.q.layer })); }
      for (const t of made) put(t.m.c, shapeOf(t.n, t.q));
    };
    /** Lines worth stopping at: the frame's middle, where it was, and the sides of what is around. */
    const stops = (n) => {
      const mine = new Set(n.picks.map((q) => q.layer)), home = around(n.picks.map((q) => boxOf(n, { layer: q.layer })));
      // What they moved already counts where they put it.
      const put = (k) => boxOf(n, before(n.frame, k) || { layer: k });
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
    /** Only what was really done to it. */
    const tidy = ({ layer, move, resize, rotate }) => {
      const q = { layer }, round = (v) => Math.round(v * 1000) / 1000;
      if (move && (Math.round(move.dx) || Math.round(move.dy))) q.move = { dx: Math.round(move.dx), dy: Math.round(move.dy) };
      if (resize && (round(resize.x) !== 1 || round(resize.y) !== 1)) q.resize = { x: round(resize.x), y: round(resize.y) };
      if (rotate && degrees(rotate)) q.rotate = degrees(rotate);
      return q;
    };
    /** What is picked, taken as one: a thing turned with it, or the room that several take up. */
    const wholeOf = (picks) => {
      if (picks.length === 1) return shapeOf(open, picks[0]);
      const b = around(picks.map((q) => boxOf(open, q)));
      return { cx: b.x + b.w / 2, cy: b.y + b.h / 2, w: b.w, h: b.h, turn: 0, r: 0 };
    };
    /** Each thing with its middle put where "to" says, "by" what is done to the thing itself. */
    const remake = (was, to, by) => {
      open.picks = was.map((q) => {
        const s = shapeOf(open, q), b = shapeOf(open, { layer: q.layer }), c = to(s);
        return tidy({ ...q, move: { dx: c.x - b.cx, dy: c.y - b.cy }, ...by(q) });
      });
      tell(); pins();
    };
    const resizeAll = (was, from, kx, ky) => {
      const k = kx === 1 ? ky : kx;
      remake(was, (s) => ({ x: from.x + (s.cx - from.x) * k, y: from.y + (s.cy - from.y) * k }), (q) => { const z = q.resize || { x: 1, y: 1 }; return { resize: { x: z.x * kx, y: z.y * ky } }; });
    };
    const turnAll = (was, o, by) => remake(was, (s) => { const v = spin(s.cx - o.cx, s.cy - o.cy, by); return { x: o.cx + v.x, y: o.cy + v.y }; }, (q) => ({ rotate: (q.rotate || 0) + by }));
    /** Pulls a corner or a side, the one across from it staying, or turns it about its middle. */
    const reshape = (e) => {
      const r = aim.getBoundingClientRect(), k = W / r.width, o = drag.whole, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
      const x0 = (drag.x - r.left) * k, y0 = (drag.y - r.top) * k;
      if (drag.grip === "turn") {
        let to = o.turn + (Math.atan2(y - o.cy, x - o.cx) - Math.atan2(y0 - o.cy, x0 - o.cx)) / RAD;
        const near = Math.round(to / 15) * 15;
        to = !e.altKey && Math.abs(to - near) < 3 ? near : Math.round(to);
        return turnAll(drag.was, o, degrees(to - o.turn));
      }
      const [gx, gy] = drag.grip.split(",").map(Number), out = spin(gx * o.w / 2, gy * o.h / 2, o.turn);
      const from = { x: o.cx - out.x, y: o.cy - out.y }, d = { x: gx * o.w, y: gy * o.h };
      const v = spin(o.cx + out.x + x - x0 - from.x, o.cy + out.y + y - y0 - from.y, -o.turn), long = Math.hypot(d.x, d.y);
      const least = Math.min(1, 8 / Math.min(...[Math.abs(d.x), Math.abs(d.y)].filter(Boolean)));
      const size = drag.was.flatMap((q) => (q.resize ? [q.resize.x, q.resize.y] : [1]));
      let by = Math.min(20 / Math.max(...size), Math.max(least, 0.02 / Math.min(...size), (v.x * d.x + v.y * d.y) / long / long));
      if (!e.altKey && Math.abs(by - 1) * long < 4 * k) by = 1;
      resizeAll(drag.was, from, gx ? by : 1, gy ? by : 1);
    };
    /** Moves all that is picked, from where it was in "was". The middle of it stays on the frame. */
    const shift = (was, dx, dy) => {
      const b = around(was.map((q) => boxOf(open, q))), stay = (v, from, size, end) => Math.round(Math.min(end - from - size / 2, Math.max(-from - size / 2, v)));
      const x = stay(dx, b.x, b.w, W), y = stay(dy, b.y, b.h, H);
      open.picks = was.map((q) => tidy({ ...q, move: { dx: x + (q.move ? q.move.dx : 0), dy: y + (q.move ? q.move.dy : 0) } }));
      tell(); pins();
    };
    /** What a box holds at least half of; the parts of a line, or of a component, go with it. */
    const inside = (f, r) => {
      const all = layersNow(f).map((l, k) => ({ k, kind: LAYERS.names[l[0]][0], b: plain(l) }));
      const got = all.filter(({ b }) => {
        const w = Math.min(b.x + b.w, r.x + r.w) - Math.max(b.x, r.x), h = Math.min(b.y + b.h, r.y + r.h) - Math.max(b.y, r.y);
        return w > 0 && h > 0 && w * h >= b.w * b.h / 2;
      });
      return got.filter((a) => !got.some((o) => o !== a && within(a.b, o.b) && (o.kind === "component" || (o.kind === "words" && a.kind === "words")))).map(({ k }) => k);
    };
    /** Whether something is no longer as it was when they picked it. */
    const touched = (n) => n.at !== null ? moved(n) : n.picks.some((q) => JSON.stringify(q) !== JSON.stringify(before(n.frame, q.layer) || { layer: q.layer }));
    /** Keeps the note being written, to go on with another; without words, only if it changes something. */
    const keep = (t) => {
      const { at, frame, point, picks, span } = open, n = { frame, point, picks, text: t, ...(span ? { span } : {}) };
      if (at === null) notes.push(n); else notes[at] = n;
      // What this one says of a thing takes the place of what others said: one left with nothing to say goes.
      const mine = new Set(picks.map((q) => q.layer));
      notes = notes.map((o) => o === n || o.frame !== frame || !o.picks.some((q) => mine.has(q.layer) && changed(q)) ? o
        : { ...o, picks: SAYS.includes(o.text) ? o.picks.filter((q) => !mine.has(q.layer)) : o.picks.map((q) => mine.has(q.layer) ? { layer: q.layer } : q) })
        .filter((o) => o === n ? t : o.picks.length || !SAYS.includes(o.text));
      open = null;
      return notes.indexOf(n) + 1;
    };
    /** What they moved is a note of its own once they go on to something else. */
    const settle = () => {
      if (!open || !(touched(open) || (moved(open) && text.value.trim()))) return;
      const at = keep(text.value.trim() || meant(open)); draw(); say(at ? "Note " + at + " saved." : "Put back.");
    };
    const SAYS = ["Make it like this.", "Move it here."];
    /** What a change says by itself. */
    const meant = (n) => !moved(n) ? "" : n.picks.some((q) => q.resize || q.rotate) ? SAYS[0] : SAYS[1];
    aim.addEventListener("pointerdown", (e) => {
      dropped = false;
      if (e.button !== 0 || !e.isPrimary || busy || !film.paused || drag) return;
      const p = placeOf(e), f = shownAt(), add = adds(e), held = !(e.shiftKey || e.metaKey || e.ctrlKey) && heldAt(p);
      // A finger scrolls the page, until it has picked something.
      if (e.pointerType === "touch" && !held && !many) return;
      if (!open && notes.length >= 30) return;
      const top = add || held ? null : under(f, p.x * W, p.y * H)[0];
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, p, add, box: !held && !top, k: top && top.k, on: false };
    });
    stage.addEventListener("pointerdown", (e) => {
      const g = e.target.closest("[data-grip]");
      if (!g || e.button !== 0 || !e.isPrimary || busy || drag || !open || !open.picks.length) return;
      e.preventDefault(); dropped = false;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, grip: g.dataset.grip, on: true, was: open.picks, whole: wholeOf(open.picks) };
      aim.style.cursor = drag.grip === "turn" ? "grabbing" : g.style.cursor;
      aim.setPointerCapture(e.pointerId); hover(null);
    });
    aim.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.grip) return reshape(e);
      const cx = e.clientX - drag.x, cy = e.clientY - drag.y;
      if (!drag.on) {
        if (Math.hypot(cx, cy) < 5) return;
        if (open && open.span) leave(); else if (drag.k !== null || (drag.box && !drag.add)) settle();
        drag.fresh = !open;
        if (!open) { if (notes.length >= 30) { drag = null; return; } start(null, true); }
        if (typeof drag.k === "number") { open.picks = [take(drag.k)]; open.point = drag.p; open.behind = false; }
        drag.on = true; drag.was = drag.box && !drag.add ? [] : open.picks;
        if (!drag.box) drag.stops = stops(open);
        aim.setPointerCapture(e.pointerId); if (drag.box) stage.classList.add("drawing"); else aim.classList.add("held"); hover(null);
      }
      const k = W / aim.clientWidth;
      unguide();
      if (drag.box) {
        const q = placeOf(e), r = { x: Math.min(drag.p.x, q.x) * W, y: Math.min(drag.p.y, q.y) * H, w: Math.abs(q.x - drag.p.x) * W, h: Math.abs(q.y - drag.p.y) * H };
        const had = new Set(drag.was.map((o) => o.layer));
        open.picks = drag.was.concat(inside(open.frame, r).filter((n) => !had.has(n)).map(take));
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
      drag = null; if (open) marks(); aim.classList.remove("held"); stage.classList.remove("drawing"); aim.style.cursor = ""; unguide();
      place(); if (!d.on) return;
      if (e.type === "pointercancel") { open.picks = d.was; tell(); pins(); } else dropped = true;
      // A box around nothing picks nothing.
      if (!open.picks.length && d.fresh) { open = null; draw(); return; }
      // Only once the box is let go: what it holds stays put while it is drawn.
      if (d.box) { open.picks = joined(d.was, open.picks); const b = open.picks.length && around(open.picks.map((o) => boxOf(open, o))), part = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000; open.point = b ? { x: part(b.x / W), y: part(b.y / H) } : null; tell(); pins(); }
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
    // By numbers: of its own size, and turned from straight. About its middle.
    const size = $(".size"), turn = $(".turn");
    /** A number they all share; null when they don't. */
    const shared = (of) => { const all = open.picks.map(of); return all.every((v) => v !== null && Math.abs(v - all[0]) < 0.0005) ? all[0] : null; };
    const sizes = () => shared((q) => { const z = q.resize || { x: 1, y: 1 }; return even(z) ? z.x : null; });
    const turns = () => shared((q) => shapeOf(open, q).turn);
    const typed = (field, run) => { field.oninput = () => { const v = field.valueAsNumber; if (open && open.picks.length && !busy && v >= Number(field.min) && v <= Number(field.max)) run(v); }; field.onblur = () => { if (open) tell(); }; };
    typed(size, (v) => {
      const now = sizes(), o = wholeOf(open.picks);
      if (now !== null) return resizeAll(open.picks, { x: o.cx, y: o.cy }, v / 100 / now, v / 100 / now);
      remake(open.picks, (s) => ({ x: s.cx, y: s.cy }), () => ({ resize: { x: v / 100, y: v / 100 } }));
    });
    typed(turn, (v) => {
      const now = turns();
      if (now !== null) return turnAll(open.picks, wholeOf(open.picks), degrees(v - now));
      remake(open.picks, (s) => ({ x: s.cx, y: s.cy }), (q) => ({ rotate: degrees(v - shapeOf(open, { layer: q.layer }).turn) }));
    });
    const several = (on) => { many = on; $(".many").setAttribute("aria-pressed", String(on)); if (open) { tell(); pins(); } };
    $(".many").onclick = () => several(!many);

    // The marks stay the same ones while what they are on does: only a new one comes in.
    const rings = new Map();
    let corners = null, flag = null;
    const GRIPS = [[-1, -1], [1, -1], [1, 1], [-1, 1]], SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const cursorOf = ([x, y], turn) => ["ew", "nwse", "ns", "nesw"][Math.round((Math.atan2(y, x) / RAD + turn + 720) / 45) % 4] + "-resize";
    const frameAround = () => {
      corners = el("div", "corners"); flag = el("div", "flag");
      for (const g of GRIPS) { const i = el("i"); i.dataset.grip = g.join(); corners.append(i); }
      for (const [x, y] of SIDES) { const i = el("span", "side" + (y ? " flat" : "")); i.dataset.grip = x + "," + y; i.style.left = 50 + x * 50 + "%"; i.style.top = 50 + y * 50 + "%"; corners.append(i); }
      const knob = el("span", "knob"); knob.dataset.grip = "turn"; knob.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.6-3.7M13 2v3.2H9.8"/></svg>';
      corners.append(knob); stage.append(flag, corners);
    };
    const marks = () => {
      const picks = open ? open.picks : [], on = new Set(picks.map((q) => q.layer));
      for (const [k, r] of rings) if (!on.has(k)) { r.remove(); rings.delete(k); }
      for (const q of picks) {
        const r = rings.get(q.layer) || el("div", "ring on"), s = shapeOf(open, q);
        r.classList.toggle("of", picks.length > 1); r.classList.toggle("went", changed(q));
        lay(r, straight(s), s.r, s.turn); contour(r, open.frame, q.layer);
        if (!r.parentElement) { rings.set(q.layer, r); stage.append(r); }
      }
      if (!picks.length) { if (corners) { corners.remove(); flag.remove(); } corners = flag = null; return; }
      if (!corners) frameAround();
      const o = wholeOf(picks), room = roomOf(o), k = aim.clientWidth / W, l = layersAt(open.frame)[picks[0].layer], c = together(open);
      // Only what is being done follows the pointer. Left alone, a new size or turn says it all: its middle went with it.
      const doing = drag ? (!drag.grip ? { move: c.move } : drag.grip === "turn" ? { rotate: c.rotate } : { resize: c.resize }) : c.resize || c.rotate ? { ...c, move: undefined } : c;
      lay(flag, room); seat(flag, room);
      flag.replaceChildren(tag(picks.length > 1 ? ICONS.many : iconOf(l), brief(doing) || (picks.length > 1 ? picks.length + " things" : named(l))));
      lay(corners, straight(o), 0, o.turn);
      // On a thin line the corners don't meet.
      corners.style.setProperty("--c", Math.max(6, Math.min(13, Math.min(o.w, o.h) * k / 2 + 6)) + "px");
      // Only a plain shape is worth making longer one way: words and pictures would be squashed.
      const [kind, name] = LAYERS.names[l[0]], plainShape = picks.length === 1 && kind === "drawing" && name !== "svg" && name !== "canvas";
      [...corners.children].forEach((g, i) => {
        if (i < 4) g.style.cursor = cursorOf(GRIPS[i], o.turn);
        else if (i < 8) { const [x] = SIDES[i - 4]; g.hidden = !plainShape || (x ? o.w : o.h) * k < (x ? 24 : 40) || (!x && o.w * k < 60); g.style.display = g.hidden ? "none" : ""; g.style.cursor = cursorOf(SIDES[i - 4], o.turn); }
      });
      if (drag && drag.grip) return;
      // The round handle goes under it, or on the first side with room in the frame.
      const away = 30 / k, spots = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([x, y]) => ({ x, y, at: spin(x * (o.w / 2 + away), y * (o.h / 2 + away), o.turn) }));
      const fits = ({ x, y, at }) => !(y === 1 && flag.classList.contains("below") && room.w * k < 320) && !(x === 0 && y === -1 && room.w * k < 320) && o.cx + at.x > 14 / k && o.cx + at.x < W - 14 / k && o.cy + at.y > 14 / k && o.cy + at.y < H - 14 / k;
      const clear = ({ at }) => !layersNow(open.frame).some((l, j) => !on.has(j) && l[3] * l[4] < W * H * 0.4 && o.cx + at.x > l[1] - 12 / k && o.cx + at.x < l[1] + l[3] + 12 / k && o.cy + at.y > l[2] - 12 / k && o.cy + at.y < l[2] + l[4] + 12 / k);
      const { x, y } = spots.find((s) => fits(s) && clear(s)) || spots.find(fits) || { x: 0, y: 0 }, knob = corners.lastChild;
      knob.style.left = "calc(" + (50 + x * 50) + "% + " + x * 30 + "px)"; knob.style.top = "calc(" + (50 + y * 50) + "% + " + y * 30 + "px)";
    };
    const pins = () => {
      stage.querySelectorAll(".pin").forEach((p) => p.remove());
      const now = film.currentTime * FPS;
      const put = (n, label) => {
        if (!n.point) return;
        const p = el("span", "pin", label), { move: m = { dx: 0, dy: 0 } } = together(n), own = n.picks.some((q) => q.resize || q.rotate);
        const b = own && around(n.picks.map((q) => boxOf(n, q)));
        p.style.left = (b ? b.x / W : n.point.x + m.dx / W) * 100 + "%"; p.style.top = (b ? b.y / H : n.point.y + m.dy / H) * 100 + "%";
        stage.append(p);
      };
      ghosts(); marks();
      const some = open && open.picks.length;
      aim.classList.toggle("picked", Boolean(some) || many);
      if (some) { aim.tabIndex = 0; aim.setAttribute("role", "group"); aim.setAttribute("aria-label", names(open) + ". The arrow keys move " + (some > 1 ? "them." : "it.")); }
      else { aim.removeAttribute("tabindex"); aim.removeAttribute("role"); aim.removeAttribute("aria-label"); }
      if (open) { if (!some) put(open, String(open.at === null ? notes.length + 1 : open.at + 1)); }
      else notes.forEach((n, k) => { if (Math.abs(n.frame - now) <= FPS / 2) put(n, String(k + 1)); });
      place();
    };
    const draw = () => {
      try { sessionStorage.setItem(key, JSON.stringify(notes)); } catch {}
      list.replaceChildren(...notes.map((n, k) => {
        const li = el("li", "card"), b = el("button", "note"), head = el("span", "head"), who = el("span", "who"); b.type = "button"; b.setAttribute("aria-label", "Edit note " + (k + 1) + ", at " + secs(n.frame));
        li.classList.toggle("now", Boolean(open && open.at === k)); li.classList.toggle("flying", n === flying);
        if (n.remove) b.setAttribute("aria-label", "See " + spanName(n.span) + ", removed");
        who.append(el("b", "", n.span ? spanName(n.span) : n.picks.length ? names(n) : n.point ? "This spot" : "This moment"), " " + (n.span ? stretch(n.span) : secs(n.frame)));
        head.append(el("span", "num", String(k + 1)), who); b.append(head, el("span", "text", n.text)); if (moved(n)) b.append(el("span", "about", went(n)));
        b.onclick = () => { leave(); const at = notes.indexOf(n); if (at >= 0) start(at); };
        const x = el("button", "key small only bare gone"); x.type = "button"; x.title = n.remove ? "Put it back" : "Delete"; x.setAttribute("aria-label", n.remove ? "Put " + spanName(n.span) + " back" : "Delete note " + (k + 1)); x.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
        x.onclick = () => { if (open && open.at === k) open = null; else leave(); const at = notes.indexOf(n); if (at >= 0) notes.splice(at, 1); say(""); draw(); };
        li.append(b, x);
        return li;
      }));
      add.disabled = open !== null || notes.length >= 30;
      send.disabled = busy || isSent() || (notes.length === 0 && !newApps() && !writing());
      none.hidden = made || notes.length > 0 || Boolean(newApps()); none.disabled = busy || isSent() || open !== null;
      if (none.hidden || none.disabled) unask();
      compose.hidden = open === null;
      place(); idle(); count(); markCuts();
      pins();
    };
    const tell = () => {
      const n = open.picks.length, it = n > 1 ? "them" : "it";
      $(".shape").hidden = !n;
      if (n) for (const [field, v] of [[size, sizes()], [turn, turns()]]) if (document.activeElement !== field) field.value = v === null ? "" : String(field === size ? Math.round(v * 1000) / 10 : v);
      $(".back").hidden = !moved(open); $(".back").title = "Put " + it + " back"; $(".back").setAttribute("aria-label", $(".back").title);
      text.placeholder = open.span ? (wholes(open.span).length === 1 ? "Do this scene another way" : "Make all of this faster") : moved(open) ? "Anything else about " + it + "? You can leave this empty" : n > 1 ? "Make these bigger" : "Hold this longer";
      $(".num").textContent = String(open.at === null ? notes.length + 1 : open.at + 1);
      $(".many").hidden = Boolean(open.span);
      const all = open.span ? wholes(open.span) : []; $(".drop").hidden = !all.length || all.length >= stays().length;
      $(".drop").title = all.length > 1 ? "Remove these scenes from the film" : "Remove this scene from the film";
      when.textContent = open.span ? spanName(open.span) : n > 2 ? n + " things" : n ? names(open) : open.point ? "This spot" : "This moment"; $(".did").textContent = open.span ? stretch(open.span) : moved(open) ? went(open) : secs(open.frame);
      hint.textContent = open.span ? "Drag its ends to change it, or Shift+click another scene. Play repeats it." : many ? "Click each thing, or draw a box around them." : !n ? "Click something in the film to pick it, or write about " + (open.point ? "this spot." : "the whole moment.") : open.behind ? "Click it again for what is behind it. Shift+click adds others." : "Drag to move, corners resize, the round handle turns. Shift+click adds others.";
    };
    const start = (at, quiet) => {
      film.pause();
      // A scene taken out is only looked at: it is put back, not written about.
      if (at !== null && notes[at].remove) return go(notes[at].frame);
      open = at === null
        ? { at, frame: frameNow(), point: null, picks: [], span: null }
        : { ...notes[at], at };
      go(open.frame);
      text.value = at === null ? "" : notes[at].text;
      say(""); copy.hidden = true;
      draw(); tell(); if (!quiet) text.focus({ preventScroll: true });
    };
    const stop = () => { open = null; several(false); draw(); range.focus({ preventScroll: true }); };
    /** A saved card goes from where it was written to its place in the stack. */
    const fold = (at, was) => {
      const li = list.children[at - 1];
      if (!li) return;
      li.scrollIntoView({ block: "nearest" });
      if (still || small.matches || !was.width) return;
      const to = li.getBoundingClientRect(), fly = li.cloneNode(true), n = flying = notes[at - 1];
      fly.classList.add("flyer"); fly.inert = true; li.classList.add("flying");
      Object.assign(fly.style, { left: to.left + "px", top: to.top + "px", width: to.width + "px", height: to.height + "px" });
      tool.append(fly);
      const landed = () => { fly.remove(); if (flying === n) { flying = null; list.querySelector(".flying")?.classList.remove("flying"); } };
      fly.animate([{ transform: "translate(" + (was.left - to.left) + "px, " + (was.top - to.top) + "px)" }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }).finished.then(landed, landed);
    };
    /** Looking around: a note about a stretch stays open. */
    const away = () => { if (!(open && open.span)) leave(); };
    /** Going on to something else keeps what was written, and drops a note with nothing in it. */
    const leave = () => { if (!open) return; const t = text.value.trim() || (touched(open) ? meant(open) : ""); const was = pop.getBoundingClientRect(), at = t || touched(open) ? keep(t) : 0; open = null; several(false); draw(); fold(at, was); };
    add.onclick = () => start(null);
    $(".cancel").onclick = stop;
    // What was being written about them goes with them.
    $(".drop").onclick = () => { const all = wholes(open.span).map((s) => SCENES.indexOf(s)); if (open.at !== null) notes.splice(open.at, 1); open = null; cutScenes(all, true); };
    compose.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.stopPropagation(); stop(); }
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.target.matches("textarea, input")) { e.preventDefault(); compose.requestSubmit(); }
    });
    aim.onclick = (e) => {
      if (dropped) { dropped = false; return; }
      if (busy) return;
      if (!film.paused) { film.pause(); return; }
      if (open && open.span) leave();
      const p = placeOf(e), held = heldAt(p), add = adds(e);
      if (!add) {
        // On the copy they moved: it stays theirs.
        if (held && changed(held)) return;
        const was = open; if (open && text.value.trim() && (open.picks.length || open.point) && under(open.frame, p.x * W, p.y * H)[0]?.k !== open.picks[0]?.layer) leave(); else settle();
        // Away from it, on nothing: that was all.
        if (was && !open && !under(was.frame, p.x * W, p.y * H).length) return;
      }
      if (!open) { if (notes.length >= 30) return; start(null); }
      const here = under(open.frame, p.x * W, p.y * H);
      if (add) {
        if (held) open.picks = open.picks.filter((q) => q !== held);
        else if (here[0]) open.picks = joined(open.picks, open.picks.concat(take(here[0].k)));
        open.point = open.picks.length ? open.point || p : null; open.behind = false;
      } else {
        // Again in the same place: what is behind.
        const again = open.picks.length === 1 ? here.findIndex((h) => h.k === open.picks[0].layer) : -1;
        const next = here[again >= 0 && open.point && Math.hypot(p.x - open.point.x, (p.y - open.point.y) * H / W) < 0.01 ? (again + 1) % here.length : 0];
        open.point = p; open.picks = next ? [take(next.k)] : []; open.behind = here.length > 1;
      }
      hover(null); tell(); pins(); text.focus({ preventScroll: true });
    };
    compose.addEventListener("submit", (e) => {
      e.preventDefault();
      const t = text.value.trim() || meant(open);
      if (!t && !touched(open)) { text.placeholder = "Write what you would change"; pop.classList.remove("empty"); pop.offsetWidth; pop.classList.add("empty"); text.focus(); return; }
      const was = pop.getBoundingClientRect(), at = keep(t);
      say(""); stop(); fold(at, was);
    });
    film.addEventListener("timeupdate", pins);
    film.addEventListener("seeked", () => { pins(); tick(); });

    document.querySelectorAll("[data-see]").forEach((b) => {
      b.closest("li").onclick = () => { leave(); go(Number(b.dataset.see)); };
    });
    document.querySelectorAll("[data-again]").forEach((b) => {
      b.onclick = (e) => { e.stopPropagation(); if (busy) return; leave(); go(Number(b.dataset.again)); if (notes.length < 30) start(null); };
    });

    // Whether the agent stopped answering: it isn't waiting then, and the page doesn't say it is.
    let alone = false;
    const offer = (body) => {
      copy.hidden = false;
      const t = copy.querySelector("textarea");
      const goesTo = body.apps ? (body.apps.length ? "I will publish it on " + goes.getAttribute("aria-label").replace("Publish to ", "") + "." : "It isn't for any app in particular: use the whole frame.") : "";
      t.value = (goesTo && body.notes.length ? goesTo + "\\n" : goesTo) + (goesTo && !body.notes.length ? "" : body.notes.length
        ? "Change the draft:\\n" + body.notes.map((n, k) => (k + 1) + ". At " + secs(n.frame) + " (frame " + n.frame + ")" + (n.picks ?? []).map((q) => ", on " + named(layersAt(n.frame)[q.layer]) + (changed(q) ? " (" + saying(q) + ")" : "")).join("") + (n.span ? ", on " + spanName(n.span) + ", from " + stretch(n.span) : "") + (n.point ? ", " + Math.round(n.point.x * 100) + "% from the left and " + Math.round(n.point.y * 100) + "% from the top" : "") + ": " + n.text).join("\\n")
        : body.final ? "I wouldn't change anything in the draft: make the final video." : "I wouldn't change anything in the draft.");
      copy.querySelector("button").onclick = async () => {
        t.select();
        try { await navigator.clipboard.writeText(t.value); say("Copied. Paste it to your agent in the chat."); } catch { say("Select the text and copy it."); }
      };
      alone = true; count();
      say("This page can't reach your agent now. Copy your notes and paste them in the chat.");
    };
    const post = async (body) => {
      if (!location.protocol.startsWith("http")) return offer(body);
      busy = true; draw(); agent.sending(); say("");
      try {
        const r = await fetch("choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const answer = await r.json().catch(() => null);
        alone = false;
        if (r.ok && answer && answer.ok) { copy.hidden = true; sent = new Set(notes.map((n) => JSON.stringify(n))); try { sessionStorage.setItem(key + "-sent", JSON.stringify([...sent])); } catch {} if (body.apps) appsTaken(body.apps); sentAs = asIs(); agent.sent(answer.heard); }
        else say(answer && answer.errors ? answer.errors.map((x) => x.message).join(" ") : "Your agent didn't take it. Try again.", true);
        if (!r.ok) look();
      } catch { offer(body); }
      finally { busy = false; draw(); if (fresh) tellFresh(); }
    };
    send.onclick = () => (leave(), post)({ stamp: STAMP, notes: notes.map(({ picks, ...n }) => (picks.length ? { ...n, picks } : n)), ...(newApps() ? { apps: newApps() } : {}) });

    // ── The final video: asked for here, which approves this draft, and played here once it is made.
    const ask = $(".final"), claims = ask.querySelector(".claims"), feet = $(".foot > .feet");
    function unask() { if (ask.hidden) return; ask.hidden = true; feet.hidden = false; }
    const finalNow = async () => {
      const r = await fetch("draft", { cache: "no-store" }), now = r.ok ? await r.json() : null;
      return now && now.stamp === STAMP ? now.final || null : null;
    };
    none.onclick = async () => {
      if (!location.protocol.startsWith("http")) return offer({ notes: [], final: true });
      none.disabled = true;
      let final = null;
      try { final = await finalNow(); } catch { return offer({ notes: [], final: true }); }
      finally { none.disabled = false; }
      // Something else was started while it was asked.
      if (none.hidden || open) return;
      if (!final) return say("There is a newer draft, or your agent is still changing this one.", true);
      claims.hidden = !final.claims.length;
      claims.querySelector("ul").replaceChildren(...final.claims.map((c) => el("li", "", c)));
      say(""); copy.hidden = true; feet.hidden = true; ask.hidden = false; ask.querySelector(".yes").focus();
    };
    ask.querySelector(".not-yet").onclick = () => { unask(); none.focus(); };
    ask.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") { unask(); none.focus(); } });
    ask.querySelector(".yes").onclick = () => { unask(); post({ stamp: STAMP, notes: [], final: true }); };
    const finalSheet = $(".finalsheet"), finalFilm = finalSheet.querySelector("video");
    const shutFinal = () => { finalFilm.pause(); finalSheet.close(); };
    finalSheet.querySelector(".shut").onclick = shutFinal;
    finalSheet.addEventListener("cancel", (e) => { e.preventDefault(); shutFinal(); });
    finalSheet.addEventListener("keydown", (e) => e.stopPropagation());
    async function finalMade() {
      let final = null;
      try { final = await finalNow(); } catch {}
      if (!final || !final.made || $(".made")) return;
      const card = el("div", "fresh made card"), b = el("button", "key main", "Watch it");
      card.setAttribute("role", "status"); b.type = "button";
      b.onclick = () => { film.pause(); if (!finalFilm.src) finalFilm.src = "final.mp4"; finalSheet.showModal(); finalFilm.play().catch(() => {}); };
      card.append(el("b", "", "Your final video is ready"), b); if (ALSO.length) card.append(el("p", "", "You can ask for it in another shape there too."));
      panel.prepend(card); made = true; draw(); alsoNow(final.shapes);
    }
    // ── The same film in another shape: asked for next to the one that is made.
    const ALSO = [...finalSheet.querySelectorAll("[data-shape]")], also = finalSheet.querySelector(".also span");
    const alsoNow = (shapes) => { for (const b of ALSO) { const at = shapes && shapes[b.dataset.shape]; if (!at) continue; b.disabled = true; b.querySelector("span").textContent = at === "made" ? "made" : "asked for"; } };
    for (const b of ALSO) b.onclick = async () => {
      for (const o of ALSO) o.disabled = true;
      let answer = null;
      try { const r = await fetch("choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stamp: STAMP, shape: b.dataset.shape }) }); answer = await r.json().catch(() => null); } catch {}
      for (const o of ALSO) o.disabled = o.querySelector("span").textContent !== o.dataset.shape;
      if (!answer || !answer.ok) { also.textContent = answer && answer.errors ? answer.errors.map((x) => x.message).join(" ") : "This page can't reach your agent now. Ask for it in the chat."; return; }
      alsoNow({ [b.dataset.shape]: "asked" });
      also.textContent = answer.heard ? "Your agent is on it. Its draft comes up here when it is ready." : "It is asked for. Tell your agent in the chat to go on.";
      sentAs = asIs(); agent.sent(answer.heard); draw();
    };

    ${stripScript(i.scenes, i.stops)}
    // ── Where the note box goes: next to what is picked, never over it.
    const small = matchMedia("(max-width: 819px)");
    let seated = null;
    function place() {
      if (!open) { seated = null; pop.classList.remove("away", "docked"); return; }
      // A card about time is as wide as the stack it is over.
      pop.style.width = small.matches || open.picks.length || open.point ? "" : panel.offsetWidth + "px";
      if (small.matches) return;
      pop.classList.toggle("away", Boolean(drag && drag.on)); if (drag) return;
      const of = (list) => { const r = list.map((e) => e.getBoundingClientRect()).filter((r) => r.width || r.height); return r.length ? { l: Math.min(...r.map((q) => q.left)), t: Math.min(...r.map((q) => q.top)), r: Math.max(...r.map((q) => q.right)), b: Math.max(...r.map((q) => q.bottom)) } : null; };
      const w = pop.offsetWidth, h = pop.offsetHeight, G = 12, bar = tool.querySelector(".bar").getBoundingClientRect().bottom, side = panel.getBoundingClientRect();
      const wall = side.left, inPanel = Math.min(wall, innerWidth - w - G), floor = player.getBoundingClientRect().top;
      const thing = open.picks.length ? of([...stage.querySelectorAll(".ring.on, .veil, .was")]) : of([...stage.querySelectorAll(".pin")]);
      const all = open.picks.length ? of([...stage.querySelectorAll(".ring.on, .veil, .was, .corners > *, .flag .tag")]) : thing;
      const put = (x, y, from) => { pop.style.left = Math.round(x) + "px"; pop.style.top = Math.round(y) + "px"; pop.style.transformOrigin = from; };
      const hits = (x, y, o) => x < o.r + 4 && x + w > o.l - 4 && y < o.b + 4 && y + h > o.t - 4;
      pop.classList.remove("docked");
      // About time and not a place, it goes over the agent's card: nothing of the film is covered.
      if (!thing) { seated = null; pop.classList.add("docked"); return put(inPanel, Math.max(side.top, panel.querySelector(".foot").getBoundingClientRect().top - h - G), "0 100%"); }
      // It stays where it is while that works: writing a number doesn't make it jump.
      if (seated && seated.n === open.at && seated.f === open.frame && !hits(seated.x, seated.y, all) && seated.y + h <= innerHeight - G) return put(seated.x, seated.y, seated.o);
      const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
      // Best where it hides nothing else that could be picked.
      const k = aim.clientWidth / W, at0 = aim.getBoundingClientRect(), mine = new Set(open.picks.map((q) => q.layer));
      const others = layersNow(open.frame).filter((l, j) => !mine.has(j) && l[3] * l[4] < W * H * 0.4).map(([, x, y, w, h]) => ({ l: at0.left + x * k, t: at0.top + y * k, r: at0.left + (x + w) * k, b: at0.top + (y + h) * k }));
      const over = (x, y) => others.reduce((sum, q) => sum + Math.max(0, Math.min(x + w, q.r) - Math.max(x, q.l)) * Math.max(0, Math.min(y + h, q.b) - Math.max(y, q.t)), 0);
      for (const [o, low] of [[all, floor], [all, innerHeight - G], [thing, innerHeight - G]]) {
        const y = clamp(thing.t, bar + 4, Math.max(bar + 4, low - h)), xs = [(o.l + o.r) / 2 - w / 2, o.l, o.r - w].map((v) => clamp(v, G, wall - w - G));
        const spots = [[o.r + G, y, "0 24px"], [o.l - G - w, y, "100% 24px"], ...xs.map((x) => [x, o.b + G, "50% 0"]), ...xs.map((x) => [x, o.t - G - h, "50% 100%"]),
          // Beside a tall film there is room that hides nothing.
          [at0.right + G, y, "0 24px"], [at0.left - G - w, y, "100% 24px"]]
          .filter(([x, y]) => x >= G && x + w <= wall - G && y >= bar + 4 && y + h <= low && !hits(x, y, o));
        const [best] = spots.map((v) => [v, over(v[0], v[1])]).sort((a, b) => a[1] - b[1]);
        if (best) { const [x, y, from] = best[0]; seated = { n: open.at, f: open.frame, x, y, o: from }; return put(x, y, from); }
      }
      // No room by it: at the top of the stack.
      seated = null; pop.classList.add("docked"); put(inPanel, side.top, "0 0");
    }
    // On a phone the box is a sheet over the keyboard, and the film shrinks to what is left.
    const fit = () => { const v = window.visualViewport; tool.style.setProperty("--seen", (v ? v.height : innerHeight) + "px"); pop.style.setProperty("--lift", v ? Math.max(0, innerHeight - v.height - v.offsetTop) + "px" : "0px"); tool.style.setProperty("--sheet", open && small.matches ? pop.offsetHeight + "px" : "0px"); };
    if (window.visualViewport) { visualViewport.addEventListener("resize", fit); visualViewport.addEventListener("scroll", fit); }
    new ResizeObserver(() => { fit(); pins(); }).observe(stage); new ResizeObserver(() => { fit(); place(); }).observe(pop); addEventListener("resize", () => { fit(); pins(); });

    function idle() { tool.classList.toggle("writing", Boolean(open)); markSpan(); if (open) return; hint.textContent = film.paused ? "Click what you would change." : "Click the film to stop on a moment."; }
    const dots = tool.querySelector(".dots");
    function count() {
      const n = notes.length, had = isSent();
      if (!had && agent.isSent) agent.again();
      if (!had && !busy) send.textContent = n ? "Send " + n + (n > 1 ? " notes" : " note") : "Send";
      if (!had) tool.querySelector(".doing").textContent = !n && tool.querySelector(".last") ? "made this draft" : alone ? "can't be reached" : agent.now("is waiting for your notes");
      tool.querySelector(".foot").classList.toggle("answered", !n && Boolean(tool.querySelector(".last")));
      tool.classList.toggle("none-yet", !notes.length);
      dots.replaceChildren(...notes.map((n, k) => { const b = el("button", open && open.at === k ? "dot now" : "dot"); b.type = "button"; b.title = (k + 1) + ". " + n.text; b.setAttribute("aria-label", "Note " + (k + 1) + ", at " + secs(n.frame)); if (n.span) { b.classList.add("long"); b.style.left = n.span.from / (LAST + 1) * 100 + "%"; b.style.width = (n.span.to - n.span.from) / (LAST + 1) * 100 + "%"; } else b.style.left = (n.frame + 0.5) / (LAST + 1) * 100 + "%"; b.onclick = () => { leave(); const at = notes.indexOf(n); if (at >= 0) start(at); }; return b; }));
    }
    const seeRest = document.querySelector(".see-rest"), restEl = document.querySelector(".rest"); seeRest.onclick = () => { leave(); film.pause(); const on = restEl.hidden; restEl.hidden = !on; tool.classList.toggle("aside", on); seeRest.textContent = on ? "Back to the film" : "Scene by scene"; scrollTo(0, 0); home(); };

    // ── The next draft: the page goes to it, or says it is ready when they are in the middle of a note.
    const CARRY = "cutside-notes-carried";
    let fresh = null, looking = false;
    /** In front of what they are doing: over the captions, or on top of the notes. */
    function home() {
      if (!fresh) return;
      if (sheet && sheet.open) sheet.querySelector("header").after(fresh);
      else if (tool.classList.contains("aside")) tool.append(fresh);
      else panel.prepend(fresh);
      tellFresh();
    }
    function tellFresh() {
      const n = unsent().length + (open && (text.value.trim() || touched(open)) && open.at === null ? 1 : 0);
      let captions = false;
      try { captions = Object.keys(sessionStorage).some((k) => k.startsWith("cutside-captions-")); } catch {}
      fresh.querySelector("p").textContent = [n ? (n === 1 ? "The note you haven't sent goes with you." : "The " + n + " notes you haven't sent go with you.") : "", captions ? "What you changed in the captions is kept too." : "", newApps() ? "Where you publish it is kept too." : ""].filter(Boolean).join(" ");
    }
    /** What they hadn't sent, told by its scene: on the next draft the frames are others. */
    const carry = () => {
      leave();
      const list = unsent().map((n) => {
        const k = Math.max(0, SCENES.findIndex((s) => n.frame < s.to)), s = SCENES[k] || { id: "", from: 0, to: LAST + 1 };
        const about = n.picks.length ? names(n) + (moved(n) ? ", " + went(n) : "") : "";
        const whole = n.span ? wholes(n.span).map((x) => x.id) : [];
        return { scene: s.id, into: n.frame - s.from, text: about ? n.text.slice(0, Math.max(0, 597 - about.length)) + " (" + about.slice(0, 300) + ")" : n.text, point: n.picks.length ? null : n.point, ...(n.remove ? { remove: true } : {}), ...(n.span ? { whole, into2: n.span.from - s.from, long: n.span.to - n.span.from } : {}) };
      });
      try { if (list.length) sessionStorage.setItem(CARRY, JSON.stringify({ from: STAMP, list })); } catch {}
    };
    const bring = () => {
      let kept = null;
      try { kept = JSON.parse(sessionStorage.getItem(CARRY)); } catch {}
      if (!kept || kept.from === STAMP) return;
      try { sessionStorage.removeItem(CARRY); } catch {}
      let came = 0;
      for (const c of kept.list) {
        const s = SCENES.find((x) => x.id === c.scene), whole = (c.whole || []).map((id) => SCENES.find((x) => x.id === id));
        // The scene they were taking out is gone already.
        if (notes.length >= 30 || (c.remove && (!whole.length || whole.includes(undefined)))) continue;
        const inside = (v) => Math.min(LAST, Math.max(0, v)), base = s ? s.from : 0;
        let span;
        if (whole.length && !whole.includes(undefined)) span = { from: whole[0].from, to: whole[whole.length - 1].to };
        else if (c.long && s) { const from = Math.min(s.to - 1, s.from + Math.max(0, c.into2)); span = { from, to: Math.min(LAST + 1, from + c.long) }; }
        const frame = span ? Math.min(span.to - 1, Math.max(span.from, base + c.into)) : s ? Math.min(s.to - 1, base + c.into) : inside(c.into);
        notes.push({ frame, point: c.point, picks: [], text: c.text, ...(span ? { span } : {}), ...(c.remove ? { remove: true } : {}) }); came++;
      }
      if (came) say(came === 1 ? "Your note came along. Check it on this draft, then send it." : "Your " + came + " notes came along. Check them on this draft, then send them.");
    };
    const ready = (go) => {
      if (fresh) return;
      fresh = el("div", "fresh card"); fresh.setAttribute("role", "status");
      const b = el("button", "key main", "Show it"); b.type = "button"; b.onclick = go;
      fresh.append(el("b", "", "The next draft is ready"), b, el("p")); home();
    };
    function writing() { return Boolean(open && (text.value.trim() || touched(open))); }
    const agent = follow({
      tool, send, said, doing: tool.querySelector(".doing"),
      label: () => (notes.length ? "Send " + notes.length + (notes.length > 1 ? " notes" : " note") : "Send"),
      dirty: () => Boolean(unsent().length || newApps() || writing()),
      offer: ready, leave: carry, quiet: () => look(), done: () => finalMade(),
    });
    /** Sent, and nothing changed since: before a reload counts too. */
    function isSent() {
      if (agent.isSent && sentAs === null) sentAs = asIs();
      return sentAs !== null && sentAs === asIs();
    }
    /** Asked for when a draft didn't come by itself: what they sent was for one before the last. */
    async function look() {
      if (looking || fresh) return;
      looking = true;
      try {
        const r = await fetch("draft", { cache: "no-store" }), now = r.ok ? await r.json() : null;
        if (now && now.stamp && now.stamp !== STAMP) {
          ready(() => { carry(); location.reload(); });
        }
      } catch {} finally { looking = false; }
    }
    // What is being written goes with the rest: Send saves it first.
    text.addEventListener("input", () => { if (!busy && !isSent()) send.disabled = notes.length === 0 && !newApps() && !writing(); });
    text.addEventListener("input", () => { if (fresh) tellFresh(); });
    ${i.publish}
    ${i.versus ?? ""}
    // It opens inside its first scene, past what comes in and before what goes, not on the empty
    // frame a film begins with.
    if (SCENES[0]) {
      const rest = () => { if (!film.paused || frameNow() !== 0) return; rested = Math.floor(SCENES[0].from + (SCENES[0].to - SCENES[0].from) * 0.6); go(rested); };
      if (film.readyState) rest(); else film.addEventListener("loadedmetadata", rest, { once: true });
    }
    bring(); fit(); draw(); tick();
    if (location.protocol.startsWith("http")) finalMade();
    stepsOpen(() => leave());
  })();`;
