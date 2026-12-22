// The notes on the Look page: the person pauses the draft, points at what they would change, says
// it and sends it to the agent. Without a server behind the page, the notes are copied instead.
import { esc } from "./page.js";

export const notesCss = `
  .stage { position: relative; }
  .aim { position: absolute; inset: 0; padding: 0; border: 0; border-radius: 10px; background: none; cursor: crosshair; outline: 1px solid var(--text); outline-offset: 3px; }
  .aim[hidden], .compose[hidden], .copy[hidden], .notes .row[hidden], .notes button[hidden] { display: none; }
  .pin { position: absolute; z-index: 1; width: 26px; height: 26px; margin: -13px 0 0 -13px; display: grid; place-items: center; border: 2px solid var(--bg); border-radius: 999px; background: var(--text); color: var(--bg); font: 500 12px/1 var(--sans); pointer-events: none; }
  .notes { margin-top: 28px; max-width: 70ch; }
  .notes .note { margin-top: 6px; }
  .notes button { min-height: 44px; padding: 0 18px; border: 1px solid var(--border); border-radius: 999px; background: none; color: var(--text); font: 500 14px/1 var(--sans); cursor: pointer; transition: transform 160ms ease, border-color 160ms ease; }
  .notes button:active { transform: scale(0.97); }
  .notes button:focus-visible, .notes textarea:focus-visible { outline: 1px solid var(--text); outline-offset: 3px; }
  .notes button:disabled { opacity: 0.4; cursor: default; transform: none; }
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
  .notes .said { margin-top: 12px; font-size: 14px; } .notes .said:empty { display: none; } .notes .said.bad { color: var(--danger); }
  @media (max-width: 560px) { .notes li { grid-template-columns: 26px minmax(0, 1fr); } .notes li .acts { grid-column: 2; margin-left: -10px; } }
  @media (prefers-reduced-motion: reduce) { .notes button { transition: none; } }`;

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
      return `<li><span class="n">${String(n.note)}</span><div><p>${esc(n.text)}</p><p class="did">${n.done ? "" : "<b>Not changed.</b> "}${esc(n.did)}</p>${length(n)}</div>${at === null ? "" : `<div class="acts"><button type="button" data-see="${String(at)}" aria-label="See note ${String(n.note)} in this draft">See ${(at / fps).toFixed(1)} s</button></div>`}</li>`;
    })
    .join("");
  return `<section class="notes earlier" aria-label="Your last notes">
      <h2>Your last notes</h2>
      <p class="note">What your agent did with each one, in this draft.</p>
      <ol>${items}</ol>
    </section>`;
}

export const notesHtml = `<section class="notes" aria-label="Your notes">
      <h2>What would you change?</h2>
      <p class="note">Pause where something is off, add a note and point at it. Your agent changes the film and shows you a new draft.</p>
      <div class="row"><button type="button" class="add">Add a note here</button></div>
      <form class="compose" hidden>
        <p class="note when"></p>
        <textarea maxlength="600" aria-label="What to change" placeholder="Hold this longer"></textarea>
        <div class="row"><button class="main keep">Save note</button><button type="button" class="cancel">Cancel</button></div>
      </form>
      <ol></ol>
      <div class="row"><button type="button" class="main send" disabled>Send to your agent</button><button type="button" class="none">I wouldn't change anything</button></div>
      <p class="said" role="status"></p>
      <div class="copy" hidden><textarea readonly aria-label="Your notes, to paste in the chat"></textarea><div class="row"><button type="button">Copy</button></div></div>
    </section>`;

export const notesScript = (i: { stamp: string; fps: number; frames: number }) => `
  (() => {
    const STAMP = ${JSON.stringify(i.stamp)}, FPS = ${String(i.fps)}, LAST = ${String(Math.max(0, i.frames - 1))};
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

    const pins = () => {
      stage.querySelectorAll(".pin").forEach((p) => p.remove());
      const now = film.currentTime * FPS;
      const put = (n, label) => {
        if (!n.point) return;
        const p = el("span", "pin", label);
        p.style.left = n.point.x * 100 + "%"; p.style.top = n.point.y * 100 + "%";
        stage.append(p);
      };
      if (open) put(open, String(open.at === null ? notes.length + 1 : open.at + 1));
      else notes.forEach((n, k) => { if (Math.abs(n.frame - now) <= FPS / 2) put(n, String(k + 1)); });
    };
    const draw = () => {
      try { sessionStorage.setItem(key, JSON.stringify(notes)); } catch {}
      list.replaceChildren(...notes.map((n, k) => {
        const li = el("li"), acts = el("div", "acts");
        const act = (label, name, run) => { const b = el("button", "", label); b.type = "button"; b.setAttribute("aria-label", name + " note " + (k + 1)); b.onclick = run; acts.append(b); };
        act(secs(n.frame), "Show", () => { film.pause(); film.currentTime = (n.frame + 0.5) / FPS; stage.scrollIntoView({ block: "nearest" }); });
        act("Edit", "Edit", () => start(k));
        act("Delete", "Delete", () => { notes.splice(k, 1); say(""); draw(); add.focus(); });
        li.append(el("span", "n", String(k + 1)), el("p", "", n.text), acts);
        return li;
      }));
      add.disabled = open !== null || notes.length >= 30;
      send.disabled = busy || open !== null || notes.length === 0;
      none.hidden = notes.length > 0; none.disabled = busy || open !== null;
      list.querySelectorAll("button").forEach((b) => { b.disabled = busy || open !== null; });
      compose.hidden = aim.hidden = open === null;
      add.parentElement.hidden = send.parentElement.hidden = open !== null;
      pins();
    };
    const tell = () => { when.textContent = "At " + secs(open.frame) + (open.point ? ". Click again to move the point." : ". Click the film to point at something, or leave it for the whole moment."); };
    const start = (at) => {
      film.pause();
      open = at === null
        ? { at, frame: Math.min(LAST, Math.floor(film.currentTime * FPS + 0.01)), point: null }
        : { at, frame: notes[at].frame, point: notes[at].point };
      if (at !== null) film.currentTime = (open.frame + 0.5) / FPS;
      text.value = at === null ? "" : notes[at].text;
      say(""); copy.hidden = true;
      draw(); tell(); text.focus({ preventScroll: true });
    };
    const stop = () => { open = null; draw(); add.focus({ preventScroll: true }); };
    add.onclick = () => start(null);
    $(".cancel").onclick = stop;
    compose.addEventListener("keydown", (e) => {
      if (e.key === "Escape") stop();
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) compose.requestSubmit();
    });
    aim.onclick = (e) => {
      const r = aim.getBoundingClientRect();
      const part = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
      open.point = { x: part((e.clientX - r.left) / r.width), y: part((e.clientY - r.top) / r.height) };
      tell(); pins(); text.focus({ preventScroll: true });
    };
    compose.addEventListener("submit", (e) => {
      e.preventDefault();
      const t = text.value.trim();
      if (!t) { say("Write what you would change.", true); text.focus(); return; }
      const n = { frame: open.frame, point: open.point, text: t };
      if (open.at === null) notes.push(n); else notes[open.at] = n;
      say(""); stop();
    });
    film.addEventListener("timeupdate", pins);
    film.addEventListener("seeked", pins);

    document.querySelectorAll("[data-see]").forEach((b) => {
      b.onclick = () => { film.pause(); film.currentTime = (Number(b.dataset.see) + 0.5) / FPS; stage.scrollIntoView({ block: "nearest" }); };
    });

    const offer = (body) => {
      copy.hidden = false;
      const t = copy.querySelector("textarea");
      t.value = body.notes.length
        ? "Change the draft:\\n" + body.notes.map((n, k) => (k + 1) + ". At " + secs(n.frame) + " (frame " + n.frame + ")" + (n.point ? ", " + Math.round(n.point.x * 100) + "% from the left and " + Math.round(n.point.y * 100) + "% from the top" : "") + ": " + n.text).join("\\n")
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
    send.onclick = () => post({ stamp: STAMP, notes });
    none.onclick = () => post({ stamp: STAMP, notes: [] });
    draw();
  })();`;
