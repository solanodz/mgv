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
import { baseCss, copyFaces, esc, readBlock } from "./page.js";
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
export async function proposalSheet({
  serveUrl,
  name,
  outDir,
  beats,
  step = "motion",
  message = "",
  read,
  extra = {},
  onProgress,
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
      madeIn: seconds,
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
  madeIn: number;
  /** Whether our faces sit next to the page, in fonts/. */
  faces: boolean;
  /** Every beat of the story, with its ways next to each other. */
  beats: { id: string; role: string; shows: string; ways: (Shown & { motion?: string[] })[] }[];
  /** What is picked: how each beat moves (the default), or how the film ends. */
  step?: "motion" | "ending";
  read?: { label: string; text: string }[];
};

const plural = (n: number, one: string, many = `${one}s`) => `${String(n)} ${n === 1 ? one : many}`;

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
  const time = (s: Shown) => `${s.seconds.toFixed(1)} s sketch`;

  // One group for each beat, holding the ways it could move: the choice is between those.
  const beats = i.beats
    .map(
      (
        b,
        n,
      ) => `<section class="group" id="${esc(b.id)}" aria-label="Beat ${String(n + 1)}: ${esc(b.shows)}">
        <header><h3>${ending ? esc(b.role) : `${String(n + 1)} · ${esc(b.role)}`}</h3><h2>${esc(b.shows)}</h2><p class="note">${plural(b.ways.length, b.role === "ending" ? "ending" : "way")}: pick one.</p></header>
        <div class="cards">${b.ways
          .map(
            (w) => `<article class="component${tall(w) ? " tall" : ""}" id="${esc(w.id)}">
          <div class="clip">${clip(w, `${w.title}: the sketch`)}</div>
          <h2>${esc(w.title)}</h2>
          <p class="idea">${esc(w.idea)}</p>
          ${found(w)}
          ${ask ? `<label class="pick"><input type="radio" name="b:${esc(b.id)}" value="${esc(w.id)}" data-title="${esc(w.title)}" aria-label="${esc(`${b.shows}: ${w.title}`)}"><span>This way</span></label>` : ""}
          <p class="time">${time(w)}</p>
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

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(i.name)}: proposal</title>
<style>
  ${baseCss(i.faces)}
  video, img, .empty { display: block; width: 100%; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; }
  .kind, h3 { font: 400 12px/1.4 var(--mono); letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
  .component h2 { margin-top: 8px; }
  .group > header h2 { font-size: 24px; text-wrap: balance; }
  .idea { margin-top: 12px; font-size: 17px; line-height: 1.45; text-wrap: pretty; }
  .why { margin-top: 10px; color: var(--muted); text-wrap: pretty; }
  .sub { margin-top: 28px; }
  .lines { margin: 12px 0 0; padding: 0; list-style: none; display: grid; gap: 8px; }
  .lines li { padding-left: 16px; position: relative; text-wrap: pretty; }
  .lines li::before { content: ""; position: absolute; left: 0; top: 0.72em; width: 6px; height: 1px; background: var(--muted); }
  .time { margin-top: 20px; } .time + details { margin-top: 4px; }
  .found { margin: 12px 0 0; padding: 0; list-style: none; color: var(--danger); font: 400 12px/1.5 var(--mono); display: grid; gap: 4px; }
  .components { margin-top: 72px; }
  .components > .note { margin-top: 8px; }
  .group { margin-top: 56px; padding-top: 24px; border-top: 1px solid var(--border); }
  .group > header { display: grid; gap: 6px; }
  .group > header h3 { color: var(--text); }
  .cards { margin-top: 20px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px 32px; align-items: start; }
  .cards:has(> :nth-child(3)) { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 40px 24px; }
  .component { scroll-margin-top: 16px; }
  .component .clip { margin-bottom: 16px; } .component.tall .clip { max-width: 280px; }
  .component h2 { font-size: 20px; } .component .idea { font-size: 15px; margin-top: 8px; color: var(--muted); }
  @media (max-width: 820px) {
    main { padding: 40px 20px 80px; } h1 { font-size: 34px; }
    .read dl { grid-template-columns: minmax(0, 1fr); gap: 2px; } .read dd { margin-bottom: 10px; }
    .cards, .cards:has(> :nth-child(3)) { grid-template-columns: minmax(0, 1fr); }
  }
  .pick { margin-top: 20px; display: inline-flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 16px 0 12px; border: 1px solid var(--border); border-radius: 999px; cursor: pointer; font: 500 14px/1 var(--sans); transition: border-color 160ms ease, background-color 160ms ease, transform 160ms ease; }
  .pick input { appearance: none; margin: 0; width: 16px; height: 16px; border: 1px solid var(--muted); border-radius: 50%; display: grid; place-content: center; }
  .pick input::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--text); transform: scale(0); transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
  .pick input:checked::before { transform: scale(1); }
  .pick:has(input:checked) { border-color: var(--text); background: var(--surface); }
  .pick:has(input:focus-visible) { outline: 1px solid var(--text); outline-offset: 3px; }
  .pick:active { transform: scale(0.97); }
  @media (hover: hover) { .pick:hover { border-color: var(--muted); } }
  .component:has(.pick input:checked) .clip video { border-color: var(--text); }
  .ask { margin-top: 72px; padding-top: 32px; border-top: 1px solid var(--border); scroll-margin-top: 16px; }
  .ask textarea { display: block; width: 100%; max-width: 70ch; min-height: 112px; margin-top: 16px; padding: 12px 14px; resize: vertical; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 10px; font: 400 16px/1.5 var(--sans); }
  .ask textarea:focus-visible { outline: 1px solid var(--text); outline-offset: 2px; }
  .bar { position: sticky; bottom: 16px; z-index: 2; margin-top: 40px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 20px; padding: 12px 12px 12px 20px; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; box-shadow: 0 12px 40px rgb(0 0 0 / 0.45); }
  .bar .sum { font: 400 13px/1.5 var(--mono); color: var(--muted); min-width: 0; }
  .bar .sum b { color: var(--text); font-weight: 400; }
  .bar button { min-height: 44px; padding: 0 20px; border: 0; border-radius: 999px; background: var(--text); color: var(--bg); font: 500 15px/1 var(--sans); cursor: pointer; transition: transform 160ms ease, opacity 160ms ease; }
  .bar button:active { transform: scale(0.97); }
  .bar button:disabled { opacity: 0.4; cursor: default; transform: none; }
  .bar button:focus-visible { outline: 1px solid var(--text); outline-offset: 3px; }
  .say { min-width: 0; flex: 1 1 280px; }
  .said { margin-top: 2px; font: 400 13px/1.5 var(--sans); color: var(--text); }
  .said:empty { display: none; }
  .said.bad { color: var(--danger); }
  .copy { margin-top: 12px; display: grid; gap: 10px; max-width: 70ch; } .copy[hidden] { display: none; }
  .copy textarea { min-height: 72px; margin: 0; font: 400 13px/1.5 var(--mono); }
  .copy button { justify-self: start; min-height: 44px; padding: 0 18px; border: 1px solid var(--border); border-radius: 999px; background: none; color: var(--text); font: 500 14px/1 var(--sans); cursor: pointer; }
  @media (prefers-reduced-motion: reduce) { .pick, .pick input::before, .bar button { transition: none; } }
</style></head><body><main>
  ${ask ? '<form id="choice" novalidate>' : ""}
  <header>
    <h1>${esc(i.name)}</h1>
    ${i.message ? `<p class="concept">${esc(i.message)}</p>` : ""}
    <p class="meta">${count}, each a sketch of a few seconds in draft quality. Made in ${i.madeIn.toFixed(1)} s.</p>
    <p class="status${problems > 0 ? " bad" : ""}">${
      problems > 0
        ? `${plural(problems, "finding")} to fix before these are shown.`
        : ending
          ? i.beats.length > 1
            ? "How your film goes from beat to beat, and how it ends. Pick one way for each handoff, the ending, and what you would change, then send it to your agent."
            : "How your film ends. Pick the ending and what you would change, then send it to your agent: it closes the story you kept."
          : "Your story, beat by beat. Pick how each beat moves and what you would change, then send it to your agent: the film is the ways you pick, one after another."
    }</p>
  </header>
  <section class="components">${beats}</section>
  ${
    ask
      ? `<section class="ask" id="send">
    <h2>Anything you would change?</h2>
    <p class="note">Optional. In your words: ${ending ? "a line to say, how long it holds, what it lands on." : "a beat to slow down, a line to say, something to show more."}</p>
    <textarea name="changes" maxlength="600" aria-label="What you would change"></textarea>
    <div class="copy" hidden><textarea readonly aria-label="Your choice, to paste in the chat"></textarea><button type="button">Copy</button></div>
  </section>
  <div class="bar"><div class="say"><p class="sum" aria-live="polite">${ending ? "Pick one in every row to send your choice." : "Pick a way for every beat to send your choice."}</p><p class="said" role="status"></p></div><button type="submit" disabled>Send to your agent</button></div>
  </form>`
      : ""
  }
  ${readBlock("Read in the page: what these answer", i.read)}
</main>
<script>
  // Each sketch plays while it is on screen and starts over at its end. With reduced motion
  // asked for, nothing plays by itself.
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clips = [...document.querySelectorAll("video")];
  if (still) for (const v of clips) v.controls = true;
  else {
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) e.target.play().catch(() => {});
        else e.target.pause();
      }
    }, { threshold: 0.4 });
    for (const v of clips) seen.observe(v);
  }

  // The choice goes back to the agent that proposed: this page is served by its tool, on this
  // computer. Opened as a file, or once that tool has stopped, it becomes words to paste instead.
  const form = document.getElementById("choice");
  if (form) {
    const bar = form.querySelector(".bar");
    const sum = bar.querySelector(".sum");
    const send = bar.querySelector("button");
    const said = form.querySelector(".said");
    const copy = form.querySelector(".copy");
    const groups = [...form.querySelectorAll(".group")];
    const picked = () => {
      const ways = groups.map((g) => g.querySelector('input[type="radio"]:checked')).filter(Boolean);
      return { ways, all: ways.length === groups.length, changes: form.elements.changes.value.trim() };
    };
    const show = () => {
      const p = picked();
      send.disabled = !p.all;
      sum.textContent = "";
      const b = document.createElement("b");
      b.textContent = \`\${String(p.ways.length)} of \${String(groups.length)}\`;
      sum.append(b, ${JSON.stringify(ending ? " picked" : " beats picked")});
      if (!p.all) sum.append(${JSON.stringify(ending ? ": pick one in every row to send your choice." : ": pick a way for every beat to send your choice.")});
    };
    form.addEventListener("change", show);
    show();
    const inWords = (p) =>
      [
        \`${ending ? "Picked" : "Ways"}: \${p.ways.map((k) => \`\${k.value} (\${k.dataset.title})\`).join(", ")}.\`,
        p.changes ? \`Change: \${p.changes}\` : "",
      ].filter(Boolean).join(" ");
    const offer = (p) => {
      copy.hidden = false;
      const text = copy.querySelector("textarea");
      text.value = inWords(p);
      copy.querySelector("button").onclick = async () => {
        text.select();
        try { await navigator.clipboard.writeText(text.value); said.textContent = "Copied. Paste it to your agent in the chat."; } catch { said.textContent = "Select the text and copy it."; }
      };
      said.className = "said";
      said.textContent = "This page can't reach your agent now. Copy your choice and paste it in the chat.";
      copy.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const p = picked();
      if (!p.all) return;
      if (!location.protocol.startsWith("http")) return offer(p);
      send.disabled = true;
      said.className = "said";
      said.textContent = "Sending…";
      try {
        const r = await fetch("choice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ways: p.ways.map((k) => k.value),
            ...(p.changes ? { changes: p.changes } : {}),
          }),
        });
        const answer = await r.json().catch(() => null);
        if (r.ok && answer && answer.ok) {
          copy.hidden = true;
          said.textContent = "Sent. Your agent has your choice and goes on from here. Change anything and send again if you change your mind.";
        } else {
          said.className = "said bad";
          said.textContent = answer && answer.errors ? answer.errors.map((x) => x.message).join(" ") : "Your agent didn't take it. Try again.";
        }
      } catch {
        offer(p);
      } finally {
        show();
      }
    });
  }
</script>
</body></html>`;
}
