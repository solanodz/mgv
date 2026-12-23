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
import { freePort } from "./port.js";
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
      const composition = await selectComposition({
        port: await freePort(),
        serveUrl,
        id: "Film",
        inputProps,
        chromiumOptions,
        puppeteerInstance: browser,
      });
      const own: Still[] = [];
      for (const { frame, label, kind } of p.frames) {
        const seen: { report: InspectReport | null } = { report: null };
        const image = `${p.id}-${String(frame).padStart(4, "0")}.png`;
        await renderStill({
          port: await freePort(),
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
        });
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
        <header><h3>${ending ? esc(b.role) : `${String(n + 1)} · ${esc(b.role)}`}</h3><h2>${esc(b.shows)}</h2><p class="note">${plural(b.ways.length, b.role === "ending" ? "ending" : "way")}: pick one.</p></header>
        <div class="cards">${b.ways
          .map(
            (
              w,
            ) => `<article class="card option whole component${tall(w) ? " tall" : ""}" id="${esc(w.id)}">
          <div class="well clip">${clip(w, `${w.title}: the sketch`)}</div>
          <h2>${esc(w.title)}</h2>
          ${ask ? pickHtml(`<input type="radio" name="b:${esc(b.id)}" value="${esc(w.id)}" data-title="${esc(w.title)}"${w.poster ? ` data-image="${esc(w.poster)}"` : ""} aria-label="${esc(`${b.shows}: ${w.title}`)}">`) : ""}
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
            : "Every beat of your story, already moving. Pick one in every row: the film is the ways you pick, one after another."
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
      sent: "Sent. Your agent goes on from what you picked.",
      picks: () => groups.map((g) => { const w = wayOf(g), beat = g.querySelector("header h2").textContent; return w ? { title: w.dataset.title, about: beat, image: w.dataset.image } : { title: "Pick one", about: beat, open: true }; }),
      state: () => { const n = picked().ways.length; return { ready: n === groups.length, sum: n + " of " + groups.length + " picked" }; },
      body: () => { const p = picked(); return { ways: p.ways.map((k) => k.value), ...(p.changes ? { changes: p.changes } : {}) }; },
      words: (b) => ["${ending ? "Picked" : "Ways"}: " + picked().ways.map((k) => k.value + " (" + k.dataset.title + ")").join(", ") + ".", b.changes ? "Change: " + b.changes : ""].filter(Boolean).join(" "),
    };
    // What is listed at the side goes to its row on the table.
    list.addEventListener("click", (e) => {
      const li = e.target.closest("li");
      if (li) groups[[...list.children].indexOf(li)].scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });`;
