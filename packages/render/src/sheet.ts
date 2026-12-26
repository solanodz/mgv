// The Look page of a film: the frames a reviewer needs, chosen from the scene's plan, with
// geometric checks measured on each one; and, once they are clean, the whole film as a draft
// video, so it is watched moving before anything is approved.
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import {
  contactFrames,
  describeFilm,
  filmFrames,
  lintScene,
  validateFilm,
  validateScene,
  type LintFinding,
  type Scene,
  type SceneTold,
} from "@repo/schema";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cancelOf, stoppable } from "./cancel.js";
import { lookPage } from "./look.js";
import { copyFaces } from "./page.js";
import { onPort } from "./port.js";
import { DRAFT_SCALE, renderVideo } from "./video.js";

/** What the inspector in the bundle logs with each still (see @repo/video's Inspector). */
export const INSPECT_LOG = "__inspect__";
export type InspectFinding = {
  rule: string;
  item: string;
  message: string;
  box?: { x: number; y: number; w: number; h: number };
};
export type InspectReport = {
  frame: number;
  findings: InspectFinding[];
  underCamera: string[];
  /** What a film written as code shows on the frame (its inspector says). */
  seen?: { words: string; media: string[] };
  /** For each place a person pointed at on the frame, what is there, the most specific first. */
  pointed?: { label: string; parts: PointedAt[] }[];
};
/** Something a person pointed at, with its box in frame pixels. */
export type PointedAt = {
  kind: "words" | "media" | "component" | "drawing" | "cutout";
  name: string;
  box: { x: number; y: number; w: number; h: number };
  /** How round its corners are, in frame pixels, when they are. */
  radius?: number;
  /** How far it is turned, in degrees to the right, when it is; `box` is then what it takes up. */
  turn?: number;
  /** Its own size when it is turned, as it would be straight. */
  size?: { w: number; h: number };
  /** Its shape when it isn't its box, from 0 to 1000 across it: see the film's own Part. */
  outline?: number[][];
};

export type Still = {
  frame: number;
  label: string;
  kind: string;
  image: string;
  report: InspectReport | null;
};
export type Sheet = {
  /** The sheet to open in a browser. */
  html: string;
  dir: string;
  seconds: number;
  lint: LintFinding[];
  stills: Still[];
  /** The film as a draft video, when its frames were clean and one was asked for. */
  draft: string | null;
};

export type SheetOptions = {
  /** A Remotion bundle: a folder from `bundle()` or a URL. */
  serveUrl: string;
  /** The scene or storyboard, as written. */
  input: Record<string, unknown>;
  /** Shown as the sheet's title. */
  name: string;
  /** Emptied, then filled with the stills, report.json and index.html. */
  outDir: string;
  /** More input props for the bundle, such as runtime brands. */
  extra?: Record<string, unknown>;
  /**
   * Also render the film as a draft video, shown moving on the page. Only once the frames have
   * no findings: until then there is something to fix first, and a draft would be thrown away.
   */
  draft?: boolean;
  onDraftProgress?: (progress: number) => void;
  /** What was read in the page before the film was written, shown at the top of the page. */
  read?: { label: string; text: string }[];
  signal?: AbortSignal | undefined;
};

/** Which composition the input is for, the frames to look at and the lint's findings. */
function planOf(input: Record<string, unknown>): {
  id: "Scene" | "Film";
  frames: { frame: number; label: string; kind: string }[];
  lint: LintFinding[];
  summary: string;
  scenes: SceneTold[];
} {
  if (input.kind === "film") {
    const r = validateFilm(input);
    if (!r.ok) throw new Error("Not a valid film: validate it before making its sheet.");
    return {
      id: "Film",
      frames: filmFrames(r.film),
      lint: [],
      summary: `${String(r.film.scenes.length)} scenes from ${r.film.reference}, ${r.film.format}, ${r.film.style}`,
      scenes: describeFilm(r.film),
    };
  }
  const parsed = validateScene(input);
  if (!parsed.ok) throw new Error("Not a valid scene: validate it before making its sheet.");
  const scene: Scene = parsed.scene;
  return {
    id: "Scene",
    frames: contactFrames(scene),
    lint: lintScene(scene).findings,
    summary: `${scene.shots.length > 0 ? `${String(scene.shots.length)} shots` : `${String(scene.timeline.length)} timeline layers`}, ${scene.format}, ${scene.theme}`,
    scenes: [],
  };
}

/** Half size: enough to judge a frame, four times fewer pixels. Layout is measured at full size. */
export const SCALE = 0.5;
export const chromiumOptions = { gl: "angle" } as const;

export function contactSheet(o: SheetOptions): Promise<Sheet> {
  return stoppable(o.signal, () => make(o));
}

async function make({
  serveUrl,
  input,
  name,
  outDir,
  extra = {},
  draft = false,
  onDraftProgress,
  read,
  signal,
}: SheetOptions): Promise<Sheet> {
  const started = performance.now();
  const { id, frames, lint: findings, summary, scenes } = planOf(input);
  // What the film is about, chosen before it was written, read first when it is judged.
  const told = input.concept as { idea?: string; structure?: string } | undefined;
  const concept = told?.idea ? `${told.idea} (${told.structure ?? ""})` : "";
  const lint = { findings };
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  const browser = await openBrowser("chrome", { chromiumOptions, forceDeviceScaleFactor: SCALE });
  const inputProps = { ...input, ...extra, inspect: true };
  const stills: Still[] = [];
  let size: { width: number; height: number; fps: number };
  let total: number;
  try {
    const composition = await onPort((port) =>
      selectComposition({
        port,
        serveUrl,
        id,
        inputProps,
        chromiumOptions,
        puppeteerInstance: browser,
      }),
    );
    for (const { frame, label, kind } of frames) {
      const seen: { report: InspectReport | null } = { report: null };
      const image = `frame-${String(frame).padStart(4, "0")}.png`;
      // Mid-transition or mid-move, things cross the frame on purpose: look, don't measure.
      const cut = kind === "cut" || kind === "camera";
      await onPort((port) =>
        renderStill({
          port,
          composition,
          serveUrl,
          inputProps: cut ? { ...inputProps, inspect: false } : inputProps,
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
      const report: InspectReport | null = cut
        ? { frame, findings: [], underCamera: [] }
        : seen.report;
      stills.push({ frame, label, kind, image, report });
    }

    size = { width: composition.width, height: composition.height, fps: composition.fps };
    total = composition.durationInFrames;
  } finally {
    await browser.close({ silent: true });
  }

  const clean =
    lint.findings.every((f) => f.waived || f.severity !== "error") &&
    stills.every((s) => s.report !== null && s.report.findings.length === 0);
  const film = draft && clean ? "draft.mp4" : null;
  if (film) {
    await renderVideo({
      serveUrl,
      input,
      out: join(outDir, film),
      extra,
      draft: true,
      signal,
      ...(onDraftProgress && { onProgress: onDraftProgress }),
    });
  }
  const faces = copyFaces(serveUrl, outDir);
  const seconds = (performance.now() - started) / 1000;
  writeFileSync(
    join(outDir, "report.json"),
    JSON.stringify(
      { scene: name, seconds, lint: lint.findings, stills, scenes, draft: film },
      null,
      2,
    ),
  );
  writeFileSync(
    join(outDir, "index.html"),
    lookPage({
      name,
      concept,
      summary,
      madeIn: seconds,
      ...size,
      frames: total,
      stills,
      lint: lint.findings,
      scenes,
      draft: film
        ? {
            file: film,
            width: Math.round(size.width * DRAFT_SCALE),
            height: Math.round(size.height * DRAFT_SCALE),
          }
        : null,
      noDraft: draft
        ? "No draft video yet: it is made once the frames below have no findings."
        : "Frames only: no draft video was asked for.",
      faces,
      ...(read?.length ? { read } : {}),
    }),
  );
  return {
    html: join(outDir, "index.html"),
    dir: outDir,
    seconds,
    lint: lint.findings,
    stills,
    draft: film ? join(outDir, film) : null,
  };
}
