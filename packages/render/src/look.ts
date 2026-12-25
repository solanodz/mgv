// The Look page: the film playing in draft quality, each scene and each handoff looping next
// to what it does in words, and the frames that were measured. One file a person opens.
import type { LintFinding, SceneTold } from "@repo/schema";
import { fitsApps } from "@repo/tokens";
import type { Layers } from "./layers.js";
import { answeredHtml, notesCss, notesScript, toolHtml, type AnsweredNote } from "./notes.js";
import { stepsCss } from "./choice.js";
import { baseCss, esc, readBlock } from "./page.js";
import { stripCss, stripHtml, stripScenes } from "./scenes-strip.js";
import type { Still } from "./sheet.js";
import { publishCss, publishHtml, publishScript } from "./publish.js";
import { toolCss } from "./tool-css.js";
import { liveCss } from "./live.js";
import { versusCss, versusHtml, versusKey, versusScript, type Versus } from "./versus.js";

export type LookInput = {
  name: string;
  /** The film's idea, when it has one. */
  concept: string;
  /** One line of what was made: scenes, where from. */
  summary: string;
  /** Seconds the page took to make. */
  madeIn: number;
  width: number;
  height: number;
  fps: number;
  frames: number;
  stills: Still[];
  lint: LintFinding[];
  /** The film scene by scene. Empty for a storyboard: its frames are shown alone. */
  scenes: SceneTold[];
  /** The draft video next to the page, when there is one. */
  draft: { file: string; width: number; height: number } | null;
  /** Which draft this is: with it, a clean draft takes the person's notes. */
  stamp?: string;
  /** What each frame of the draft is made of: what a note can be about. */
  layers?: Layers;
  /** The person's notes on the draft before this one, and what was done with each. */
  earlier?: AnsweredNote[];
  /** Whether a video in it has captions the person can correct. */
  captions?: boolean;
  /** Where they said they will publish it, by id; left out when it can't be said here. */
  apps?: string[];
  /** The draft they saw before this one, and what changed since. */
  versus?: Versus;
  /** Why there is no draft, said to the person. */
  noDraft: string;
  /** Whether our faces sit next to the page, in fonts/. */
  faces: boolean;
  /** What was read in the page before the film was written: what to look at the film against. */
  read?: { label: string; text: string }[];
};

/** The shapes a film is made in. */
const SHAPES = [
  { shape: "16:9", name: "Wide", ratio: 16 / 9 },
  { shape: "9:16", name: "Vertical", ratio: 9 / 16 },
  { shape: "1:1", name: "Square", ratio: 1 },
];
/** The others a film can be asked for in, once it is made. */
const otherShapes = (width: number, height: number) =>
  SHAPES.filter((s) => Math.abs(s.ratio - width / height) > 0.05);

/** Frames around a handoff shown with it, so it reads from rest to rest. */
const AROUND = 12;

export function lookPage(i: LookInput): string {
  const secs = (frame: number) => (frame / i.fps).toFixed(1);
  const span = (from: number, to: number) => `${secs(from)} to ${secs(to)} s`;
  const ratio = `${String(i.width)} / ${String(i.height)}`;
  const tall = i.height > i.width;
  const geometric = i.stills.flatMap((s) =>
    (s.report?.findings ?? []).map((f) => ({ frame: s.frame, ...f })),
  );
  const unmeasured = i.stills.filter((s) => s.report === null).length;
  const problems = geometric.length + unmeasured + i.lint.filter((f) => !f.waived).length;

  const stamp = i.draft && problems === 0 ? i.stamp : undefined;

  const figure = (s: Still) => {
    const fails = s.report?.findings ?? [];
    const notes = [
      ...fails.map((f) => esc(f.message)),
      ...(s.report?.underCamera.length
        ? [`Under the camera, not measured: ${esc(s.report.underCamera.join(", "))}`]
        : []),
      ...(s.report ? [] : ["Not measured: the inspector didn't report."]),
    ];
    return `<figure class="${fails.length > 0 || !s.report ? "fail" : ""}"><img loading="lazy" src="${s.image}" alt="Frame ${String(s.frame)}: ${esc(s.label)}"><figcaption>${esc(s.label)} <small>frame ${String(s.frame)}${notes.map((n) => `<br>${n}`).join("")}</small></figcaption></figure>`;
  };
  /** A stretch of the draft that loops; without a draft, the still that stands for it. */
  const clip = (from: number, to: number, stand: Still | undefined, label: string) =>
    i.draft
      ? `<video muted playsinline preload="metadata" src="${i.draft.file}#t=${secs(from)}" data-from="${(from / i.fps).toFixed(3)}" data-to="${(to / i.fps).toFixed(3)}" aria-label="${esc(label)}"></video>`
      : stand
        ? `<img loading="lazy" src="${stand.image}" alt="${esc(label)}">`
        : `<div class="empty"></div>`;

  const frames = (list: Still[]) => {
    if (list.length === 0) return "";
    const failing = list.some((s) => !s.report || s.report.findings.length > 0);
    return `<details${failing ? " open" : ""}><summary>${String(list.length)} frame${list.length === 1 ? "" : "s"} measured</summary><div class="grid">${list.map(figure).join("")}</div></details>`;
  };

  const ownOf = (s: SceneTold) =>
    i.stills.filter(
      (st) => st.kind !== "cut" && st.frame >= s.from && st.frame < (s.handoff?.from ?? i.frames),
    );
  /** The frame that stands for a scene. */
  const restOf = (s: SceneTold) => {
    const own = ownOf(s);
    return own.find((st) => st.label.endsWith("at rest")) ?? own[0];
  };
  const told = i.scenes
    .map((s) => {
      const own = ownOf(s);
      const h = s.handoff;
      const cuts = h
        ? i.stills.filter((st) => st.kind === "cut" && st.frame >= h.from && st.frame <= h.to)
        : [];
      const rest = restOf(s);
      const scene = `<article class="scene">
        <div class="clip">${clip(s.from, s.to, rest, `Scene ${s.id}`)}</div>
        <div class="told">
          <h2>${esc(s.id)}</h2>
          <p class="time">${span(s.from, s.to)}</p>
          <ul>${s.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
          ${frames(own)}
        </div>
      </article>`;
      const handoff = h
        ? `<article class="handoff">
        <div class="clip">${clip(Math.max(0, h.from - AROUND), Math.min(i.frames, h.to + AROUND), cuts[0], `Handoff: ${h.kind}`)}</div>
        <div class="told">
          <h3>${esc(h.kind)}</h3>
          <p class="time">${span(h.from, h.to)}</p>
          <p>${esc(h.line)}</p>
        </div>
      </article>`
        : "";
      return scene + handoff;
    })
    .join("");

  const lintItem = (f: LintFinding) =>
    `<li class="${f.waived ? "waived" : f.severity}"><b>${f.waived ? "waived" : f.severity} ${esc(f.rule)}</b> <code>${esc(f.path)}</code> ${esc(f.message)} <span>${esc(f.waived ?? f.fix)}</span></li>`;
  const findings =
    i.lint.length + geometric.length > 0
      ? `<ul class="findings">${i.lint.map(lintItem).join("")}${geometric
          .map(
            (g) =>
              `<li class="geo"><b>${esc(g.rule)}</b> <code>frame ${String(g.frame)}</code> ${esc(g.message)}</li>`,
          )
          .join("")}</ul>`
      : "";

  // A film often opens on an empty frame: until it plays, it shows its first scene at rest.
  const poster = i.stills.find((s) => s.kind !== "cut" && s.label.endsWith("at rest"));
  const video = i.draft
    ? `<video controls playsinline preload="metadata"${poster ? ` poster="${poster.image}"` : ""} src="${i.draft.file}"></video>`
    : "";
  const film = stamp
    ? ""
    : i.draft
      ? `<section class="film">
      ${video}
      <p class="note">Draft quality, ${String(i.draft.width)} by ${String(i.draft.height)}, to watch it move and ask for changes. The final video is rendered in full quality only when you ask for it.</p>
    </section>`
      : `<section class="film"><p class="note">${esc(i.noDraft)}</p></section>`;

  const strip = stripScenes(
    i.scenes.map((s) => ({ ...s, image: restOf(s)?.image })),
    i.frames,
  );
  const earlier = i.earlier ?? [];
  const publish = i.apps && fitsApps(i.width, i.height) ? i.apps : null;
  const tool = stamp
    ? toolHtml({
        publish: publish ? publishHtml() : null,
        name: i.name,
        secs: secs(i.frames),
        film: video,
        strip: stripHtml(strip, { fps: i.fps, frames: i.frames }),
        captions: i.captions === true,
        answers: earlier.length,
        shapes: otherShapes(i.width, i.height),
        ...(i.versus && i.draft
          ? {
              number: i.versus.n + 1,
              versus: {
                key: versusKey(i.versus),
                sheet: versusHtml(i.versus, { file: i.draft.file, beats: i.scenes }),
              },
            }
          : {}),
        answered: answeredHtml(earlier, { fps: i.fps, frames: i.frames, beats: i.scenes }),
      })
    : "";

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(i.name)}: look</title>
<style>
  ${baseCss(i.faces)}
  video, img { display: block; width: 100%; aspect-ratio: ${ratio}; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; }
  .empty { aspect-ratio: ${ratio}; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; }
  .film { margin-top: 48px; } .film video { ${tall ? "max-width: 420px;" : ""} }
  .findings { list-style: none; padding: 0; margin: 32px 0 0; display: grid; gap: 6px; }
  .findings span { color: var(--muted); } .findings .error b, .findings .geo b { color: var(--danger); } .findings .waived { color: var(--muted); }
  .scenes { margin-top: 72px; border-top: 1px solid var(--border); }
  .scene { display: grid; grid-template-columns: ${tall ? "minmax(0, 260px)" : "minmax(0, 1.35fr)"} minmax(0, 1fr); gap: 32px; padding: 40px 0 24px; }
  .handoff { display: grid; grid-template-columns: ${tall ? "minmax(0, 120px)" : "minmax(0, 240px)"} minmax(0, 1fr); gap: 24px; align-items: center; padding: 0 0 40px ${tall ? "0" : "48px"}; border-bottom: 1px solid var(--border); }
  .scene:last-child { border-bottom: 1px solid var(--border); padding-bottom: 40px; }
  .told .time { margin-top: 6px; }
  .told ul { margin: 16px 0 0; padding: 0; list-style: none; display: grid; gap: 8px; }
  .told li { padding-left: 16px; position: relative; text-wrap: pretty; }
  .told li::before { content: ""; position: absolute; left: 0; top: 0.72em; width: 6px; height: 1px; background: var(--muted); }
  .handoff p:not(.time) { margin-top: 6px; color: var(--muted); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(${tall ? "120px" : "180px"}, 1fr)); gap: 16px; margin-top: 16px; }
  .plain .grid { grid-template-columns: repeat(auto-fill, minmax(${tall ? "220px" : "340px"}, 1fr)); gap: 24px; margin-top: 48px; }
  figure { margin: 0; } figure.fail img { border-color: var(--danger); }
  figcaption { margin-top: 8px; font-size: 13px; line-height: 1.4; } figcaption small { display: block; }
  @media (max-width: 820px) {
    main { padding: 40px 20px 80px; } h1 { font-size: 34px; }
    .read dl { grid-template-columns: minmax(0, 1fr); gap: 2px; } .read dd { margin-bottom: 10px; }
    .scene { grid-template-columns: minmax(0, 1fr); gap: 20px; }${tall ? " .scene .clip { max-width: 240px; }" : ""}
    .handoff { grid-template-columns: minmax(0, 132px) minmax(0, 1fr); gap: 16px; padding-left: 0; }
  }
  ${stamp ? `:root { --ratio: ${String(i.width / i.height)}; }${notesCss}${toolCss}${liveCss}${stepsCss}${stripCss}${publish ? publishCss : ""}${i.versus ? versusCss : ""}` : ""}
</style></head><body>${tool}<main${stamp ? ' class="rest" hidden' : ""}>
  <header>
    <h1>${esc(i.name)}</h1>
    ${i.concept ? `<p class="concept">${esc(i.concept)}</p>` : ""}
    <p class="meta">${esc(i.summary)}. ${secs(i.frames)} s. Made in ${i.madeIn.toFixed(1)} s.</p>
    <p class="status${problems > 0 ? " bad" : ""}">${
      problems > 0
        ? `${String(problems)} finding${problems === 1 ? "" : "s"} to fix before it can be approved.`
        : `${String(i.stills.length)} frames measured, no findings.`
    }</p>
  </header>
  ${film}
  ${readBlock("What it stands on, from before the film was written", i.read)}
  ${findings}
  ${
    i.scenes.length > 0
      ? `<section class="scenes">${told}</section>`
      : `<section class="plain"><div class="grid">${i.stills.map(figure).join("")}</div></section>`
  }
</main>
<script>
  // Each clip is a stretch of the one draft: it plays while it is on screen and starts over at
  // its end. With reduced motion asked for, nothing plays by itself.
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clips = [...document.querySelectorAll("video[data-from]")];
  const playing = new Set();
  for (const v of clips) {
    const from = Number(v.dataset.from);
    v.addEventListener("loadedmetadata", () => { v.currentTime = from; });
    if (still) v.controls = true;
  }
  if (!still) {
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) { playing.add(e.target); e.target.play().catch(() => {}); }
        else { playing.delete(e.target); e.target.pause(); }
      }
    }, { threshold: 0.4 });
    for (const v of clips) seen.observe(v);
    const loop = () => {
      for (const v of playing) {
        const from = Number(v.dataset.from), to = Number(v.dataset.to);
        if (v.currentTime >= to || v.currentTime < from - 0.2 || v.ended) { v.currentTime = from; v.play().catch(() => {}); }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  ${
    stamp
      ? notesScript({
          stamp,
          fps: i.fps,
          frames: i.frames,
          width: i.width,
          height: i.height,
          layers: i.layers ?? { names: [], at: [] },
          scenes: strip,
          publish: publish
            ? publishScript({ name: i.name, apps: publish, width: i.width, height: i.height })
            : "",
          versus: i.versus
            ? versusScript(
                i.versus,
                i.scenes.map(({ id, from, to }) => ({ id, from, to })),
              )
            : "",
          stops: i.scenes.flatMap((s) => (s.handoff ? [s.handoff.from, s.handoff.to] : [])),
        })
      : ""
  }
</script>
</body></html>`;
}
