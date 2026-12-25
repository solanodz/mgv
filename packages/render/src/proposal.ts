// The proposal page: before a film is written, every beat of the person's story moving in two or
// three ways, every one a sketch of a few seconds, playing. One file a person opens, to pick how
// each beat moves; the film is those ways, one after another.
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import {
  describeFilm,
  filmFrames,
  filmSize,
  filmTimeline,
  validateFilm,
  type SceneTold,
} from "@repo/schema";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cancelOf, stoppable } from "./cancel.js";
import { choicePage, pickHtml } from "./choice.js";
import { copyFaces, esc } from "./page.js";
import { onPort } from "./port.js";
import { chromiumOptions, INSPECT_LOG, SCALE, type InspectReport, type Still } from "./sheet.js";
import { renderVideo } from "./video.js";

type Asked = {
  /** Names its files and its place on the page: letters, digits and dashes. */
  id: string;
  title: string;
  /** The sketch as written: a film of one or two scenes, already checked. */
  sketch: Record<string, unknown>;
};
/** One way a beat could move. */
export type WayAsked = Asked & {
  /** What moves in it: what sets it apart from the beat's other ways. */
  motion?: string[];
};
/** A beat of the person's story, and the ways it could move. */
export type BeatAsked = {
  id: string;
  /** hook, product, proof or payoff. */
  role: string;
  /** What the viewer watches, as the person kept it. */
  shows: string;
  ways: WayAsked[];
};

export type SketchMade = {
  id: string;
  /** Its scenes at rest, measured. Image paths are relative to the page. */
  stills: Still[];
  /** The sketch playing, next to the page. Null while any sketch has findings. */
  clip: string | null;
};
export type Proposal = {
  /** The page to open in a browser. */
  html: string;
  dir: string;
  seconds: number;
  sketches: SketchMade[];
};

export type ProposalOptions = {
  /** A Remotion bundle: a folder from `bundle()` or a URL. */
  serveUrl: string;
  /** The page the proposal is for, by its extraction's name. */
  name: string;
  /** Emptied, then filled with the clips, their stills and index.html. */
  outDir: string;
  beats: BeatAsked[];
  /** What is picked on the page: how each beat moves (the default), or how the film ends. */
  step?: "motion" | "ending";
  /** What the film says: the angle the person picked. */
  message?: string;
  /** What was read in the page, shown under the sketches. */
  read?: { label: string; text: string }[];
  /** More input props for the bundle. */
  extra?: Record<string, unknown>;
  onProgress?: (done: number, of: number) => void;
  signal?: AbortSignal | undefined;
};

type Planned = Asked & {
  width: number;
  height: number;
  seconds: number;
  style: string;
  structure: string;
  idea: string;
  scenes: SceneTold[];
  frames: { frame: number; label: string; kind: string }[];
};

function plan(a: Asked): Planned {
  const r = validateFilm(a.sketch, undefined, "sketch");
  if (!r.ok) throw new Error(`"${a.id}" is not a valid sketch: check it before rendering it.`);
  const film = r.film;
  return {
    ...a,
    ...filmSize(film),
    seconds: filmTimeline(film).duration / film.fps,
    style: film.style,
    structure: film.concept.structure,
    idea: film.concept.idea,
    scenes: describeFilm(film),
    // Each scene once it has settled: what a sketch is judged on before it is watched.
    frames: filmFrames(film).filter((f) => f.label.endsWith("at rest")),
  };
}

/**
 * Renders a proposal: each sketch's scenes at rest, measured like a film's, and, once none has
 * a finding, each sketch as a draft clip. Writes the page that shows them.
 */
export function proposalSheet(o: ProposalOptions): Promise<Proposal> {
  return stoppable(o.signal, () => make(o));
}

async function make({
  serveUrl,
  name,
  outDir,
  beats,
  step = "motion",
  message = "",
  read,
  extra = {},
  onProgress,
  signal,
}: ProposalOptions): Promise<Proposal> {
  const started = performance.now();
  const planned = beats.flatMap((b) => b.ways).map(plan);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  const stills = new Map<string, Still[]>();
  const browser = await openBrowser("chrome", { chromiumOptions, forceDeviceScaleFactor: SCALE });
  try {
    for (const p of planned) {
      const inputProps = { ...p.sketch, ...extra, sketch: true, inspect: true };
      const composition = await onPort((port) =>
        selectComposition({
          port,
          serveUrl,
          id: "Film",
          inputProps,
          chromiumOptions,
          puppeteerInstance: browser,
        }),
      );
      const own: Still[] = [];
      for (const { frame, label, kind } of p.frames) {
        const seen: { report: InspectReport | null } = { report: null };
        const image = `${p.id}-${String(frame).padStart(4, "0")}.png`;
        await onPort((port) =>
          renderStill({
            port,
            composition,
            serveUrl,
            inputProps,
            frame,
            output: join(outDir, image),
            scale: SCALE,
            chromiumOptions,
            puppeteerInstance: browser,
            ...cancelOf(signal),
            onBrowserLog: (log) => {
              if (log.text.startsWith(INSPECT_LOG)) {
                seen.report = JSON.parse(log.text.slice(INSPECT_LOG.length)) as InspectReport;
              }
            },
          }),
        );
        own.push({ frame, label, kind, image, report: seen.report });
      }
      stills.set(p.id, own);
    }
  } finally {
    await browser.close({ silent: true });
  }

  const clean = [...stills.values()].every((list) =>
    list.every((s) => s.report !== null && s.report.findings.length === 0),
  );
  const clips = new Map<string, string>();
  if (clean) {
    let done = 0;
    for (const p of planned) {
      const file = `${p.id}.mp4`;
      await renderVideo({
        serveUrl,
        input: p.sketch,
        out: join(outDir, file),
        extra: { ...extra, sketch: true },
        draft: true,
        signal,
      });
      clips.set(p.id, file);
      onProgress?.(++done, planned.length);
    }
  }

  const faces = copyFaces(serveUrl, outDir);
  const seconds = (performance.now() - started) / 1000;
  const shown = (a: Asked): Shown => {
    const p = planned.find((x) => x.id === a.id);
    if (!p) throw new Error(`No plan for "${a.id}".`);
    const own = stills.get(a.id) ?? [];
    return {
      id: p.id,
      title: p.title,
      idea: p.idea,
      style: p.style,
      structure: p.structure,
      width: p.width,
      height: p.height,
      seconds: p.seconds,
      scenes: p.scenes,
      clip: clips.get(p.id) ?? null,
      poster: own[0]?.image ?? null,
      findings: own.flatMap((s) =>
        s.report ? s.report.findings.map((f) => f.message) : ["Not measured."],
      ),
    };
  };
  writeFileSync(
    join(outDir, "index.html"),
    proposalPage({
      name,
      message,
      faces,
      step,
      beats: beats.map((b) => ({
        id: b.id,
        role: b.role,
        shows: b.shows,
        ways: b.ways.map((w) => ({ ...shown(w), motion: w.motion ?? [] })),
      })),
      ...(read?.length ? { read } : {}),
    }),
  );
  return {
    html: join(outDir, "index.html"),
    dir: outDir,
    seconds,
    sketches: planned.map((p) => ({
      id: p.id,
      stills: stills.get(p.id) ?? [],
      clip: clips.has(p.id) ? join(outDir, `${p.id}.mp4`) : null,
    })),
  };
}

// ── The page ──────────────────────────────────────────────────────────────────

type Shown = {
  id: string;
  title: string;
  /** What it shows happening, in one sentence. */
  idea: string;
  style: string;
  structure: string;
  width: number;
  height: number;
  seconds: number;
  /** What happens in the sketch, scene by scene. */
  scenes: SceneTold[];
  /** The clip next to the page, or null while there is none. */
  clip: string | null;
  /** A still that stands for it until it plays. */
  poster: string | null;
  /** Its clip is still being made: the page plays it once it is there. */
  coming?: boolean;
  /** What the measured frames found: shown instead of asking for a choice. */
  findings: string[];
};

export type ProposalPageInput = {
  name: string;
  message: string;
  /** Whether our faces sit next to the page, in fonts/. */
  faces: boolean;
  /** Every beat of the story, with its ways next to each other. */
  beats: { id: string; role: string; shows: string; ways: (Shown & { motion?: string[] })[] }[];
  /** What is picked: how each beat moves (the default), or how the film ends. */
  step?: "motion" | "ending";
  read?: { label: string; text: string }[];
};

const plural = (n: number, one: string, many = `${one}s`) => `${String(n)} ${n === 1 ? one : many}`;

const css = `
  .group + .group { margin-top: 32px; } .group > header { padding: 0 4px 12px; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 16px; align-items: end; }
  .group > header h3 { grid-column: 1 / -1; font: 400 13px/1.4 var(--sans); letter-spacing: 0; text-transform: none; color: var(--muted); } .group > header h3::first-letter { text-transform: uppercase; } .group > header h2 { font-size: 22px; text-wrap: balance; } .group > header .note { margin: 0; font: 400 13px/1.6 var(--sans); }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr)); gap: 12px; }
  .tool .component { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto auto 1fr; gap: 4px 10px; align-items: start; padding: 8px; scroll-margin-top: 16px; }
  .component > * { grid-column: 1 / -1; } .component .clip { display: grid; place-items: center; overflow: hidden; margin-bottom: 6px; } .component .clip :is(video, img, .empty) { display: block; width: 100%; } .component.tall .clip :is(video, img) { width: auto; max-width: 100%; height: 340px; }
  .tool .component > h2 { grid-column: 1; padding: 6px 4px 0; font-size: 17px; letter-spacing: -0.015em; } .tool .component > .pick { grid-column: 2; grid-row: 2; }
  .component .idea { padding: 0 4px; color: var(--muted); font-size: 14px; line-height: 1.45; text-wrap: pretty; } .component .time { padding: 4px 4px 2px; font: 400 13px/1.4 var(--sans); }
  .component details { position: relative; z-index: 1; margin: 0; padding: 0 4px 4px; } .component summary { font: 400 13px/1.5 var(--sans); } .component .lines { margin: 6px 0 0; padding: 0 0 0 16px; display: grid; gap: 4px; font-size: 13px; line-height: 1.45; color: var(--muted); }
  .component .clip { position: relative; } .clip .soon { position: absolute; left: 10px; bottom: 10px; display: flex; align-items: center; gap: 7px; padding: 7px 10px; border-radius: 7px; background: rgb(14 14 12 / 0.86); font-size: 12px; line-height: 1; } .clip .soon::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--you); animation: soon 1.4s ease-in-out infinite; } @keyframes soon { 50% { opacity: 0.3; } }
  .component:has(.soon) .clip :is(video, img) { opacity: 0.5; } .component .clip :is(video, img) { transition: opacity 240ms ease; }
  .tool .component:has(.soon) .pick { opacity: 0.4; cursor: default; }
  .tool .reel .screen { position: relative; display: grid; place-items: center; overflow: hidden; aspect-ratio: var(--shape); max-height: 40dvh; margin: 0 auto; } .reel .screen video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; border: 0; border-radius: 0; background: none; } .reel .screen p { padding: 12px; text-align: center; font-size: 13px; line-height: 1.4; color: var(--muted); } .reel .screen p b { display: block; color: var(--text); font-weight: 500; }
  .reel .head b { font-size: 14px; } .reel .parts { display: flex; gap: 2px; margin: 8px 0; padding: 0; list-style: none; } .reel .parts li { flex: var(--s) 1 0; min-width: 0; } .tool .reel .parts button { position: relative; display: block; width: 100%; height: 26px; border-radius: 6px; background: var(--key); overflow: hidden; } .tool .reel .parts button[data-open] { background: none; box-shadow: inset 0 0 0 1px #34342f; } .reel .parts i { position: absolute; inset: 0; background: var(--key-over); transform-origin: 0 50%; transform: scaleX(0); } .reel .parts [aria-current] i { transform: scaleX(var(--at, 0)); } .reel .parts button span { position: relative; font-size: 12px; } .reel .parts [aria-current] { box-shadow: inset 0 0 0 1px #57574f; }
  .reel .tag-line { padding: 8px 2px 0; }
  @media (max-width: 819px) { .tool .reel { grid-row: 2; } .tool .reel .parts button { height: 40px; } }
  @media (prefers-reduced-motion: reduce) { .clip .soon::before { animation: none; } }
  .found { margin: 0; padding: 4px; list-style: none; color: var(--danger); font-size: 13px; line-height: 1.45; display: grid; gap: 4px; }`;

export function proposalPage(i: ProposalPageInput): string {
  const all = i.beats.flatMap((b) => b.ways);
  const ending = i.step === "ending";
  const problems = all.reduce((n, s) => n + s.findings.length, 0);
  // The person picks on the page only once every sketch is clean: that is when it is shown.
  const ask = problems === 0;
  const tall = (s: Shown) => s.height > s.width;

  /** The sketch playing; without a clip, the still that stands for it. */
  const clip = (s: Shown, label: string) => {
    const ratio = `aspect-ratio: ${String(s.width)} / ${String(s.height)}`;
    if (s.coming)
      return `<video loop muted playsinline preload="none"${s.poster ? ` poster="${s.poster}"` : ""} style="${ratio}" aria-label="${esc(label)}"></video><span class="soon">Still being made</span>`;
    if (s.clip)
      return `<video loop muted playsinline preload="metadata"${s.poster ? ` poster="${s.poster}"` : ""} src="${s.clip}" style="${ratio}" aria-label="${esc(label)}"></video>`;
    return s.poster
      ? `<img loading="lazy" src="${s.poster}" style="${ratio}" alt="${esc(label)}">`
      : `<div class="empty" style="${ratio}"></div>`;
  };
  const found = (s: Shown) =>
    s.findings.length
      ? `<ul class="found">${s.findings.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>`
      : "";
  const sketched = (s: Shown) => {
    const lines = s.scenes.flatMap((sc) => [...sc.lines, ...(sc.handoff ? [sc.handoff.line] : [])]);
    return lines.length
      ? `<details><summary>What this sketch shows</summary><ul class="lines">${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></details>`
      : "";
  };

  // One group for each beat, holding the ways it could move: the choice is between those.
  const beats = i.beats
    .map(
      (
        b,
        n,
      ) => `<section class="group" id="${esc(b.id)}" data-role="${esc(b.role)}" aria-label="Beat ${String(n + 1)}: ${esc(b.shows)}">
        <header><h3>${ending ? esc(b.role) : `${String(n + 1)} · ${esc(b.role)}`}</h3><h2>${esc(b.shows)}</h2><p class="note">${b.ways.length === 1 ? "One way, already picked." : `${plural(b.ways.length, b.role === "ending" ? "ending" : "way")}: pick one.`}</p></header>
        <div class="cards">${b.ways
          .map(
            (
              w,
            ) => `<article class="card option whole component${tall(w) ? " tall" : ""}" id="${esc(w.id)}">
          <div class="well clip">${clip(w, `${w.title}: the sketch`)}</div>
          <h2>${esc(w.title)}</h2>
          ${ask ? pickHtml(`<input type="radio" name="b:${esc(b.id)}" value="${esc(w.id)}"${w.coming ? " disabled" : ""}${b.ways.length === 1 && !w.coming ? " checked" : ""} data-title="${esc(w.title)}" data-seconds="${w.seconds.toFixed(2)}"${w.poster ? ` data-image="${esc(w.poster)}"` : ""} aria-label="${esc(`${b.shows}: ${w.title}`)}">`) : ""}
          <p class="idea">${esc(w.idea)}</p>
          ${found(w)}
          <p class="time">${w.seconds.toFixed(1)} s</p>
          ${sketched(w)}
        </article>`,
          )
          .join("")}</div>
      </section>`,
    )
    .join("");
  const count = ending
    ? i.beats.length > 1
      ? `${plural(i.beats.length - 1, "handoff")} and ${plural(i.beats.at(-1)?.ways.length ?? 0, "ending")}`
      : plural(all.length, "ending")
    : `${plural(i.beats.length, "beat")} in ${plural(all.length, "way")}`;
  const help =
    problems > 0
      ? `<p class="bad">${plural(problems, "finding")} to fix before these are shown.</p>`
      : `<p>${
          ending
            ? i.beats.length > 1
              ? "How your film goes from beat to beat, and how it ends. Pick one way for each handoff, and the ending."
              : "How your film ends. Pick the ending: it closes the story you kept."
            : "Every beat of your story, already moving. Pick one in every row that has several: the film is the ways you pick, one after another."
        }</p>`;
  return choicePage({
    name: i.name,
    title: "how it moves",
    step: "Motion",
    meta: count,
    question: ending ? "How should it end?" : "How should it move?",
    help,
    table: beats,
    css,
    ...(i.message ? { says: i.message } : {}),
    blank: {
      title: "Pick how it moves",
      text: "Every beat is listed here with the way you picked for it.",
    },
    ...(ending || !all.some((w) => w.clip ?? w.coming)
      ? {}
      : {
          side: `<div class="card reel" style="--shape: ${String(all[0]?.width ?? 16)} / ${String(all[0]?.height ?? 9)}" hidden><div class="head"><p class="who"><b>Your film so far</b> <span class="long"></span></p></div><div class="well screen"><p></p></div><ol class="parts">${i.beats.map((b, n) => `<li style="--s: ${String(Math.max(...b.ways.map((w) => w.seconds)))}"><button type="button" data-open aria-label="${esc(b.shows)}"><i></i><span>${String(n + 1)}</span></button></li>`).join("")}</ol><div class="feet"><button type="button" class="key play">Play my picks</button></div><p class="tag-line">Here one cuts to the next. The draft joins them.</p></div>`,
        }),
    own: {
      name: "changes",
      label: "Anything you would change?",
      help: ending
        ? "Optional. A line to say, how long it holds, what it lands on."
        : "Optional. A beat to slow down, a line to say, something to show more.",
      most: 600,
    },
    read: i.read,
    script: ask ? script(ending) : null,
    faces: i.faces,
  });
}

const script = (ending: boolean) => `
    const groups = [...form.querySelectorAll(".group")], wayOf = (g) => g.querySelector('input[type="radio"]:checked');
    const picked = () => { const ways = groups.map(wayOf).filter(Boolean); return { ways, changes: form.elements.changes.value.trim() }; };
    const page = {
      picks: () => groups.map((g) => { const w = wayOf(g), beat = g.querySelector("header h2").textContent; return w ? { title: w.dataset.title, about: beat, image: w.dataset.image } : { title: g.querySelector(".soon") && !g.querySelector("input:not(:disabled)") ? "Still being made" : "Pick one", about: beat, open: true }; }),
      given: (b) => {
        for (const x of form.querySelectorAll('input[type="radio"]')) if (b.ways.includes(x.value) && !x.disabled) x.checked = true;
        if (b.changes) form.elements.changes.value = b.changes;
        page.changed();
      },
      picked: () => page.changed(), changed: () => {},
      state: () => { const n = picked().ways.length; return { ready: n === groups.length, sum: n + " of " + groups.length + " picked" }; },
      body: () => { const p = picked(); return { ways: p.ways.map((k) => k.value), ...(p.changes ? { changes: p.changes } : {}) }; },
      words: (b) => ["${ending ? "Picked" : "Ways"}: " + picked().ways.map((k) => k.value + " (" + k.dataset.title + ")").join(", ") + ".", b.changes ? "Change: " + b.changes : ""].filter(Boolean).join(" "),
    };
    // What is listed at the side goes to its row on the table.
    list.addEventListener("click", (e) => {
      const li = e.target.closest("li");
      if (li) groups[[...list.children].indexOf(li)].scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
    ${reelScript}
    ${comingScript}`;

/** The film so far: what they picked, one after another, before any of it is written. */
const reelScript = `
    const reel = form.querySelector(".reel");
    if (reel) {
      const screen = reel.querySelector(".screen"), says = screen.querySelector("p"), play = reel.querySelector(".play"), parts = [...reel.querySelectorAll(".parts button")];
      // One player for each beat, so that going from one to the next shows no empty frame.
      const players = groups.map(() => null);
      let at = 0, on = false, gap = 0;
      const clipOf = (k) => { const w = wayOf(groups[k]); return w ? w.closest(".component").querySelector("video") : null; };
      const paint = () => {
        const ways = groups.map(wayOf), v = players[at];
        reel.hidden = !ways.some(Boolean);
        parts.forEach((b, k) => { b.toggleAttribute("data-open", !ways[k]); if (k === at) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
        players.forEach((p, k) => { if (p) p.hidden = k !== at; });
        says.hidden = Boolean(v);
        const b = document.createElement("b"); b.textContent = groups[at].querySelector("header h2").textContent;
        says.replaceChildren(b, "Not picked yet");
        play.textContent = on ? "Pause" : "Play my picks";
        reel.querySelector(".long").textContent = ways.reduce((s, w) => s + (w ? Number(w.dataset.seconds) : 0), 0).toFixed(1) + " s";
      };
      const go = (k, from) => {
        players.forEach((p) => p && p.pause());
        at = k; gap = performance.now();
        const v = players[k];
        if (v) { const set = () => { v.currentTime = from === undefined ? 0 : from * v.duration; if (on) v.play().catch(() => {}); }; if (v.readyState) set(); else v.addEventListener("loadedmetadata", set, { once: true }); }
        paint();
      };
      const next = () => { if (at + 1 < groups.length) return go(at + 1); on = false; go(0, 0.6); };
      const tick = () => {
        if (!on) return;
        const v = players[at];
        if (v) parts[at].style.setProperty("--at", v.duration ? v.currentTime / v.duration : 0);
        // A beat still to pick has its moment too, so the order is felt.
        else { parts[at].style.setProperty("--at", Math.min(1, (performance.now() - gap) / 900)); if (performance.now() - gap > 900) next(); }
        requestAnimationFrame(tick);
      };
      page.changed = () => {
        groups.forEach((g, k) => {
          const from = clipOf(k), src = from && from.getAttribute("src");
          if ((players[k] ? players[k].getAttribute("src") : null) === (src || null)) return;
          if (players[k]) players[k].remove();
          players[k] = null;
          if (!src) return;
          const v = document.createElement("video");
          v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = src; v.hidden = true;
          v.addEventListener("ended", () => { if (on && k === at) next(); });
          screen.append(v); players[k] = v;
          // Picked while it plays, it goes on from that beat; at rest, it shows it.
          go(k, on ? undefined : 0.6);
        });
        paint();
      };
      play.onclick = () => {
        on = !on;
        if (!on) { players[at]?.pause(); return paint(); }
        const v = players[at];
        if (reel.dataset.played && v && !v.ended) { v.play().catch(() => {}); paint(); } else go(0);
        reel.dataset.played = "1"; tick();
      };
      parts.forEach((b, k) => { b.onclick = () => go(k, on ? undefined : 0.6); });
      paint();
    }`;

/** Sketches that are still being made when the page opens: each plays as soon as it is there. */
const comingScript = `
    const COMING = [...form.querySelectorAll(".component:has(.soon)")];
    if (COMING.length) {
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const seen = calm ? null : new IntersectionObserver((all) => { for (const e of all) e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause(); }, { threshold: 0.25 });
      const ask = async () => {
        let now = null;
        try { const r = await fetch("clips.json", { cache: "no-store" }); now = r.ok ? await r.json() : null; } catch {}
        for (const card of now ? [...COMING] : []) {
          const made = now.done.includes(card.id);
          if (!made && !now.failed.includes(card.id)) continue;
          COMING.splice(COMING.indexOf(card), 1);
          const input = card.querySelector("input");
          card.querySelector(".soon").remove(); input.disabled = false;
          // The only way of its beat needs no picking.
          if (card.parentElement.childElementCount === 1) input.checked = true;
          const v = card.querySelector("video");
          // One that couldn't be made still has its frame, and can be picked by it.
          if (made) { v.src = card.id + ".mp4"; if (seen) { seen.unobserve(v); seen.observe(v); } }
          restore(); page.changed(); show();
        }
        if (COMING.length) setTimeout(ask, 1500);
      };
      // A reload keeps what was picked, though its sketch wasn't back yet.
      const restore = () => { try { const was = JSON.parse(sessionStorage.getItem(KEEP)); for (const [name, value] of was ? was.on : []) for (const x of form.elements) if (x.name === name && x.value === value && !x.disabled && !groups.some((g) => g.contains(x) && wayOf(g))) x.checked = true; } catch {} };
      ask();
    }`;
