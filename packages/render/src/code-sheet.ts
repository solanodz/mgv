// The Look page of a film written as code: stills from each of its beats, measured by the
// host's inspector, and once they are clean the film as a draft. The same page a film written
// as JSON gets; only the frames are chosen from the beats the code exports.
import { randomBytes } from "node:crypto";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, join } from "node:path";
import {
  EVERY,
  heldFindings,
  lookFile,
  looksOf,
  nearest,
  playCode,
  strip,
  type HeldFinding,
} from "./code-play.js";
import { cancelOf, goOn, stoppable } from "./cancel.js";
import { lookPage } from "./look.js";
import {
  inPlace,
  landed,
  packLayers,
  readLayers,
  shapeOf,
  wayOf,
  type Change,
  type Layers,
} from "./layers.js";
import type { AnsweredNote } from "./notes.js";
import { copyFaces } from "./page.js";
import { onPort } from "./port.js";
import {
  chromiumOptions,
  INSPECT_LOG,
  SCALE,
  type InspectReport,
  type PointedAt,
  type Still,
} from "./sheet.js";
import { proposalPage, type Proposal } from "./proposal.js";
import { DRAFT_SCALE, renderVideo } from "./video.js";
import { changedScenes, type DraftBefore, type Versus } from "./versus.js";

export type CodeBeat = { id: string; from: number; to: number };

export type CodeSheetOptions = {
  serveUrl: string;
  /** The host's props: the compiled module's path and what its frames may show. */
  props: {
    code: string;
    allowed: { base: string; fonts: string[]; buttons: string[] };
    /** Where the person will publish it, by id. */
    apps?: string[];
    /** The person's track, under the bundle's public folder. */
    music?: string;
    /** Who narrates it, there too. */
    voice?: string;
  };
  name: string;
  outDir: string;
  draft?: boolean;
  onDraftProgress?: (progress: number) => void;
  read?: { label: string; text: string }[];
  /** What happens in each beat, in words, by its id: shown next to it as it plays. */
  told?: Record<string, string[]>;
  /** The person's notes on the draft before, and what was done with each. */
  earlier?: AnsweredNote[];
  /** Whether the person can go from it to the captions of its videos. */
  captions?: boolean;
  /** The draft they saw before this one: kept next to it, to see what changed. */
  before?: DraftBefore;
  signal?: AbortSignal | undefined;
};

/** What one look at the film showed. */
export type Look = { frame: number; seen: { words: string; media: string[]; lines?: string[] } };

export type CodeSheet = {
  html: string;
  dir: string;
  stills: Still[];
  draft: string | null;
  /** Which draft this is, new every time: what the person's notes are about. */
  stamp: string;
  /** What each frame of the draft is made of. */
  layers: Layers;
  /** How many frames the film has. */
  frames: number;
  beats: CodeBeat[];
  /** The beats with no frame left. */
  emptied: string[];
  seconds: number;
  /** What holds wrong as the film plays, with the stretch it holds for. */
  findings: HeldFinding[];
  /** Looks whose measurements never came back. */
  unmeasured: number;
  looks: Look[];
  /** The whole film as rows of small frames, one picture. */
  film: string;
  /** Each handoff, frame by frame, one picture. Null for a film of one beat. */
  handoffs: string | null;
  /** What the person dragged on the draft before, and where it is in this one. */
  moves?: string[];
  /** The scenes that aren't as they were on the draft before: measured. */
  changed?: string[];
};

/** The frames to look at: each beat once it has settled, and each handoff on its way. */
export function codeFrames(
  beats: CodeBeat[],
  total: number,
  fps: number,
): { frame: number; label: string; kind: string }[] {
  const parts = Math.max(1, Math.round(total / (fps * 2)));
  const list: CodeBeat[] =
    beats.length > 0
      ? beats
      : Array.from({ length: parts }, (_, i) => ({
          id: `${String(i * 2)}s`,
          from: Math.round((i * total) / parts),
          to: Math.round(((i + 1) * total) / parts),
        }));
  const frames: { frame: number; label: string; kind: string }[] = [];
  list.forEach((b, i) => {
    const length = b.to - b.from;
    // Settled, and once more before it hands on: two looks at what the beat holds.
    frames.push({ frame: Math.round(b.from + length * 0.55), label: b.id, kind: "hold" });
    if (length > fps * 2)
      frames.push({
        frame: Math.round(b.to - fps * 0.4),
        label: `${b.id}, before it hands on`,
        kind: "hold",
      });
    const next = list[i + 1];
    if (next) frames.push({ frame: b.to, label: `${b.id} into ${next.id}`, kind: "cut" });
  });
  return frames
    .map((f) => ({ ...f, frame: Math.min(Math.max(0, f.frame), total - 1) }))
    .sort((a, b) => a.frame - b.frame)
    .filter((f, i, all) => i === 0 || f.frame !== all[i - 1]?.frame);
}

export function codeSheet(o: CodeSheetOptions): Promise<CodeSheet> {
  return stoppable(o.signal, () => sheet(o));
}

async function sheet({
  serveUrl,
  props,
  name,
  outDir,
  draft = false,
  onDraftProgress,
  read,
  told = {},
  earlier = [],
  captions = false,
  before,
  signal,
}: CodeSheetOptions): Promise<CodeSheet> {
  const started = performance.now();
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const browser = await openBrowser("chrome", { chromiumOptions, forceDeviceScaleFactor: SCALE });
  const stills: Still[] = [];
  let size: { width: number; height: number; fps: number };
  let total: number;
  let beats: CodeBeat[];
  let emptied: string[];
  const inputProps = { ...props, inspect: true };
  let findings: HeldFinding[];
  let looks: Look[];
  let unmeasured: number;
  let filmStrip: string;
  let handoffs: string | null = null;
  try {
    const composition = await onPort((port) =>
      selectComposition({
        port,
        serveUrl,
        id: "Code",
        inputProps,
        chromiumOptions,
        puppeteerInstance: browser,
      }),
    );
    const all = (composition.props as { beats?: CodeBeat[] }).beats ?? [];
    beats = all.filter((b) => b.to > b.from);
    emptied = all.filter((b) => b.to <= b.from).map((b) => b.id);
    size = { width: composition.width, height: composition.height, fps: composition.fps };
    total = composition.durationInFrames;

    // Played through first: what holds wrong, wherever it is.
    const dir = join(outDir, "looks");
    const around = beats.slice(0, -1).map((b) => ({ at: b.to, frames: aroundOf(b.to, total) }));
    const frames = [...new Set([...looksOf(total), ...around.flatMap((a) => a.frames)])].sort(
      (a, b) => a - b,
    );
    const played = await playCode({
      composition,
      serveUrl,
      inputProps,
      browser,
      frames,
      dir,
      signal,
    });
    // Judged at an even pace: around a handoff two looks are too near to tell holding from moving.
    const paced = new Set(looksOf(total));
    findings = heldFindings(played.reports.filter((r) => paced.has(r.frame)));
    unmeasured = played.missed;
    looks = played.reports.flatMap((r) => (r.seen ? [{ frame: r.frame, seen: r.seen }] : []));
    filmStrip = await strip(
      (beats.length ? beats : [{ id: name, from: 0, to: total }]).map((b) => ({
        title: `${b.id}, ${(b.from / size.fps).toFixed(1)} to ${(b.to / size.fps).toFixed(1)} s`,
        frames: spread(b.from, b.to, 12).map((f) => nearest(frames, f)),
      })),
      { dir, fps: size.fps, out: join(outDir, "film.png"), columns: 6 },
    );
    if (around.length)
      handoffs = await strip(
        around.map((a, i) => ({
          title: `${beats[i]?.id ?? ""} into ${beats[i + 1]?.id ?? ""}, at frame ${String(a.at)}`,
          frames: a.frames,
        })),
        { dir, fps: size.fps, out: join(outDir, "handoffs.png"), columns: 6 },
      );

    // Then the frames to look at large: each beat settled, each handoff, and each finding.
    const large = [
      ...codeFrames(beats, total, size.fps),
      ...findings.slice(0, 12).map((f) => ({
        frame: f.at,
        label: `${beats.find((b) => f.at >= b.from && f.at < b.to)?.id ?? "film"}: ${f.rule}`,
        kind: "hold",
      })),
    ]
      .sort((a, b) => a.frame - b.frame)
      .filter((f, i, all) => i === 0 || f.frame !== all[i - 1]?.frame);
    const outline = findings.map((f) => `${f.rule}:${f.item}`);
    for (const { frame, label, kind } of large) {
      goOn(signal);
      const seen: { report: InspectReport | null } = { report: null };
      const image = `frame-${String(frame).padStart(4, "0")}.png`;
      await onPort((port) =>
        renderStill({
          port,
          composition: { ...composition, props: { ...composition.props, outline } },
          serveUrl,
          inputProps: { ...inputProps, outline },
          frame,
          output: join(outDir, image),
          scale: SCALE,
          chromiumOptions,
          puppeteerInstance: browser,
          ...cancelOf(signal),
          onBrowserLog: (log) => {
            if (log.text.startsWith(INSPECT_LOG))
              seen.report = JSON.parse(log.text.slice(INSPECT_LOG.length)) as InspectReport;
          },
        }),
      );
      stills.push({
        frame,
        label,
        kind,
        image,
        report: seen.report && {
          ...seen.report,
          findings: seen.report.findings.filter((f) => outline.includes(`${f.rule}:${f.item}`)),
        },
      });
    }
  } finally {
    await browser.close({ silent: true });
  }

  // Drafted with or without findings: whoever fixes them watches the film to tell what is wrong.
  const film = draft ? "draft.mp4" : null;
  const made = new Map<number, PointedAt[]>();
  if (film)
    await renderVideo({
      serveUrl,
      input: { ...props, layers: true },
      composition: "Code",
      out: join(outDir, film),
      draft: true,
      signal,
      onLog: (text) => {
        readLayers(text, made);
      },
      ...(onDraftProgress && { onProgress: onDraftProgress }),
    });
  const layers = packLayers(made, total);
  writeFileSync(join(outDir, "layers.json"), JSON.stringify(layers));
  // What they dragged on the draft before: measured in this one, whatever the answer says.
  const answered = earlier.map((n) =>
    n.moved && film
      ? {
          ...n,
          landed: landed(
            layers,
            n.moved,
            beats.find((b) => b.id === n.beat?.id),
            size,
          ),
        }
      : n,
  );
  const moves = answered.flatMap((n) =>
    (n.moved?.things ?? []).flatMap(({ picked, change }, i) => {
      const at = n.landed?.[i];
      if (at === undefined) return [];
      const now = at
        ? inPlace(change, at)
          ? change.resize || change.rotate
            ? "it is as they left it"
            : "it is there"
          : `it is now ${wayOf(at)}`
        : "nothing by that name is there to measure";
      return [`note ${String(n.note)}, ${picked.name}: asked for ${wayOf(change)}, ${now}`];
    }),
  );
  let versus: Versus | undefined;
  if (film && before) {
    const own = "before.mp4";
    try {
      const changes = await changedScenes(before, { file: join(outDir, film), beats, ...size });
      copyFileSync(before.file, join(outDir, own));
      versus = { ...before, file: own, changes };
    } catch {
      // Only the comparison is missed: the draft is whole without it.
    }
  }
  const faces = copyFaces(serveUrl, outDir);
  const stamp = randomBytes(8).toString("hex");
  const seconds = (performance.now() - started) / 1000;
  writeFileSync(
    join(outDir, "report.json"),
    JSON.stringify(
      {
        film: name,
        width: size.width,
        height: size.height,
        seconds,
        lasts: total / size.fps,
        stills,
        beats,
        draft: film,
        findings,
        looks,
      },
      null,
      2,
    ),
  );
  writeFileSync(
    join(outDir, "index.html"),
    lookPage({
      name,
      concept: "",
      summary: `${String(beats.length)} beats, written as code`,
      madeIn: seconds,
      ...size,
      frames: total,
      stills,
      lint: [],
      scenes: beats.map((b, index) => {
        const next = beats[index + 1];
        const half = Math.round(size.fps / 2);
        return {
          id: b.id,
          index,
          from: b.from,
          to: b.to,
          lines: told[b.id] ?? [],
          handoff: next
            ? {
                kind: "Handoff",
                from: Math.max(b.from, b.to - half),
                to: Math.min(next.to, b.to + half),
                line: `${b.id} into ${next.id}`,
              }
            : null,
        };
      }),
      draft: film
        ? {
            file: film,
            width: Math.round(size.width * DRAFT_SCALE),
            height: Math.round(size.height * DRAFT_SCALE),
          }
        : null,
      stamp,
      layers,
      earlier: answered,
      ...(versus ? { versus } : {}),
      captions,
      apps: props.apps ?? [],
      noDraft: draft ? "No draft video." : "Frames only: no draft video was asked for.",
      faces,
      ...(read?.length ? { read } : {}),
    }),
  );
  return {
    html: join(outDir, "index.html"),
    dir: outDir,
    stills,
    draft: film ? join(outDir, film) : null,
    stamp,
    layers,
    frames: total,
    beats,
    emptied,
    seconds,
    findings,
    unmeasured: unmeasured + stills.filter((s) => s.report === null).length,
    looks,
    film: filmStrip,
    handoffs,
    ...(moves.length ? { moves } : {}),
    ...(versus
      ? {
          changed: Object.entries(versus.changes).flatMap(([id, is]) =>
            is === "same" ? [] : [id],
          ),
        }
      : {}),
  };
}

/** Twelve frames from just before a handoff to once the next beat has settled. */
const aroundOf = (at: number, total: number) =>
  [...new Set(Array.from({ length: 12 }, (_, i) => at - 20 + i * 5))].filter(
    (f) => f >= 0 && f < total,
  );

/** `n` frames evenly over a stretch. */
const spread = (from: number, to: number, n: number) => {
  const count = Math.min(n, Math.max(1, Math.floor((to - from) / EVERY)));
  return Array.from({ length: count }, (_, i) =>
    Math.round(from + ((to - 1 - from) * i) / Math.max(1, count - 1)),
  );
};

// ── Sketches: the ways each beat could move, written as code ───────────────────

export type CodeWayAsked = {
  id: string;
  title: string;
  /** What moves in it, in plain words: what sets it apart from the beat's other ways. */
  moves: string[];
  /** The host's props for its compiled module. */
  props: CodeSheetOptions["props"];
  /** Names everything its pictures depend on: a sketch with the same key isn't played again. */
  key?: string;
};
export type CodeBeatAsked = { id: string; role: string; shows: string; ways: CodeWayAsked[] };

export type CodeSketchesOptions = {
  serveUrl: string;
  name: string;
  outDir: string;
  /** Where each sketch is kept as it was played, by its key, for the next time. */
  keepDir?: string;
  beats: CodeBeatAsked[];
  message?: string;
  read?: { label: string; text: string }[];
  onProgress?: (done: number, of: number) => void;
  /** How many have been checked, before any plays on the page. */
  onChecked?: (done: number, of: number) => void;
  /** Leaves the clips for `codeClips`: the page is there first, and plays each as it is made. */
  clipsLater?: boolean;
  signal?: AbortSignal | undefined;
};

/** A sketch whose own code failed as it played, by the name of the way it is. */
export class SketchError extends Error {
  override name = "SketchError";
  constructor(
    readonly sketch: string,
    cause: unknown,
  ) {
    super(cause instanceof Error ? cause.message : String(cause), { cause });
  }
}

export type CodeSketchesMade = Omit<Proposal, "sketches"> & {
  sketches: (Proposal["sketches"][number] & {
    findings: HeldFinding[];
    unmeasured: number;
    looks: Look[];
    /** The sketch as rows of small frames, one picture. */
    strip: string;
  })[];
};

/** One code film played as a single picture of frames with their times, unmeasured. */
export async function codeStrip({
  serveUrl,
  props,
  title,
  out,
  dir,
  count = 18,
  signal,
}: {
  serveUrl: string;
  props: CodeSheetOptions["props"];
  title: string;
  out: string;
  dir: string;
  count?: number;
  signal?: AbortSignal | undefined;
}): Promise<string> {
  const browser = await openBrowser("chrome", { chromiumOptions, forceDeviceScaleFactor: SCALE });
  try {
    const composition = await onPort((port) =>
      selectComposition({
        port,
        serveUrl,
        id: "Code",
        inputProps: props,
        chromiumOptions,
        puppeteerInstance: browser,
      }),
    );
    const frames = [...new Set(spread(0, composition.durationInFrames, count))];
    await playCode({
      composition,
      serveUrl,
      inputProps: props,
      browser,
      frames,
      dir,
      signal,
    });
    return await strip([{ title, frames }], { dir, fps: composition.fps, out, columns: 6 });
  } finally {
    await browser.close({ silent: true });
  }
}

export type NoteAsked = {
  note: number;
  frame: number;
  point: { x: number; y: number } | null;
  /** The stretch of the film it is about, when it is about one. */
  span?: { from: number; to: number };
  /** What they picked, each with what they did to it. */
  picked?: (PointedAt & Change)[];
};
export type NoteShown = {
  note: number;
  /** Its frame, with every note on that frame marked by its number. */
  picture: string;
  /** Frames of its stretch, from its first to its last. */
  across?: { frame: number; picture: string }[];
  /** What is where they pointed, the most specific first; empty with nothing clear there. */
  on: PointedAt[];
};

/** How many frames show a stretch: enough to see what happens in it. */
const ACROSS = 6;
const acrossOf = ({ span }: NoteAsked) =>
  span
    ? [
        ...new Set(
          Array.from({ length: ACROSS }, (_, i) =>
            Math.round(span.from + ((span.to - 1 - span.from) * i) / (ACROSS - 1)),
          ),
        ),
      ]
    : [];

/** The exact frame of each of the person's notes, marked, and what they pointed at in it. */
export async function codeNotes({
  serveUrl,
  props,
  notes,
  outDir,
}: {
  serveUrl: string;
  props: CodeSheetOptions["props"];
  notes: NoteAsked[];
  outDir: string;
}): Promise<NoteShown[]> {
  rmSync(outDir, { recursive: true, force: true });
  const browser = await openBrowser("chrome", { chromiumOptions, forceDeviceScaleFactor: SCALE });
  try {
    const inputProps = {
      ...props,
      inspect: true,
      marks: notes.flatMap((n) =>
        n.point
          ? [
              {
                frame: n.frame,
                ...n.point,
                label: String(n.note),
                ...(n.picked
                  ? {
                      things: n.picked.map((p) => ({
                        ...shapeOf(p),
                        ...(p.move || p.resize || p.rotate ? { to: shapeOf(p, p) } : {}),
                      })),
                    }
                  : {}),
              },
            ]
          : [],
      ),
    };
    const composition = await onPort((port) =>
      selectComposition({
        port,
        serveUrl,
        id: "Code",
        inputProps,
        chromiumOptions,
        puppeteerInstance: browser,
      }),
    );
    const { reports } = await playCode({
      composition,
      serveUrl,
      inputProps,
      browser,
      frames: [...new Set(notes.flatMap((n) => [n.frame, ...acrossOf(n)]))].sort((a, b) => a - b),
      dir: outDir,
      longest: 1280,
    });
    const pointed = new Map(
      reports.flatMap((r) => (r.pointed ?? []).map((p) => [p.label, p.parts] as const)),
    );
    return notes.map((n) => ({
      note: n.note,
      picture: join(outDir, lookFile(n.frame)),
      ...(n.span
        ? {
            across: acrossOf(n).map((frame) => ({
              frame,
              picture: join(outDir, lookFile(frame)),
            })),
          }
        : {}),
      on: n.picked ?? pointed.get(String(n.note)) ?? [],
    }));
  } finally {
    await browser.close({ silent: true });
  }
}

type Played = { findings: HeldFinding[]; unmeasured: number; looks: Look[]; strip: string };
type Size = { width: number; height: number; seconds: number };
/** A sketch as it was played, in its own folder, with its pictures next to it. */
type Kept = { stills: Still[]; size: Size; played: Played };
const KEPT = "played.json";
/** Keeps a clip with the sketch it was made from, there only once it is whole. */
function keepClip(clip: string, keep: string) {
  if (!existsSync(join(keep, KEPT))) return;
  const to = join(keep, basename(clip));
  copyFileSync(clip, `${to}.part`);
  renameSync(`${to}.part`, to);
}

/**
 * Renders each sketch's frames, measured, and once none has a finding each sketch as a clip;
 * writes the page the person picks from, one way per beat.
 */
export function codeSketches(o: CodeSketchesOptions): Promise<CodeSketchesMade> {
  return stoppable(o.signal, () => sketches(o));
}

async function sketches({
  serveUrl,
  name,
  outDir,
  keepDir,
  beats,
  message = "",
  read,
  onProgress,
  onChecked,
  clipsLater = false,
  signal,
}: CodeSketchesOptions): Promise<CodeSketchesMade> {
  const started = performance.now();
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const ways = beats.flatMap((b) => b.ways);
  const stills = new Map<string, Still[]>();
  const played = new Map<string, Played>();
  const sizes = new Map<string, Size>();
  const kept = (w: CodeWayAsked) => (keepDir && w.key ? join(keepDir, w.key) : null);
  if (keepDir) {
    // Only the sketches still asked for stay kept.
    mkdirSync(keepDir, { recursive: true });
    const keys = new Set(ways.map((w) => w.key));
    for (const f of readdirSync(keepDir))
      if (!keys.has(f)) rmSync(join(keepDir, f), { recursive: true, force: true });
  }
  const browser = await openBrowser("chrome", { chromiumOptions, forceDeviceScaleFactor: SCALE });
  let playing = "";
  try {
    for (const w of ways) {
      goOn(signal);
      playing = w.id;
      const keep = kept(w);
      if (keep && existsSync(join(keep, KEPT))) {
        const was = JSON.parse(readFileSync(join(keep, KEPT), "utf8")) as Kept;
        for (const s of was.stills) copyFileSync(join(keep, s.image), join(outDir, s.image));
        const strip = join(outDir, `${w.id}-strip.png`);
        copyFileSync(join(keep, `${w.id}-strip.png`), strip);
        cpSync(join(keep, "looks"), join(outDir, "looks", w.id), { recursive: true });
        stills.set(w.id, was.stills);
        sizes.set(w.id, was.size);
        played.set(w.id, { ...was.played, strip });
        onChecked?.(stills.size, ways.length);
        continue;
      }
      const inputProps = { ...w.props, inspect: true };
      const composition = await onPort((port) =>
        selectComposition({
          port,
          serveUrl,
          id: "Code",
          inputProps,
          chromiumOptions,
          puppeteerInstance: browser,
        }),
      );
      sizes.set(w.id, {
        width: composition.width,
        height: composition.height,
        seconds: composition.durationInFrames / composition.fps,
      });
      const beats = ((composition.props as { beats?: CodeBeat[] }).beats ?? []).filter(
        (b) => b.to > b.from,
      );
      const dir = join(outDir, "looks", w.id);
      const frames = looksOf(composition.durationInFrames);
      const run = await playCode({
        composition,
        serveUrl,
        inputProps,
        browser,
        frames,
        dir,
        signal,
      });
      const found = heldFindings(run.reports);
      const outline = found.map((f) => `${f.rule}:${f.item}`);
      played.set(w.id, {
        findings: found,
        unmeasured: run.missed,
        looks: run.reports.flatMap((r) => (r.seen ? [{ frame: r.frame, seen: r.seen }] : [])),
        strip: await strip(
          [
            {
              title: `${w.id}: ${w.title}`,
              frames: spread(0, composition.durationInFrames, 18).map((f) => nearest(frames, f)),
            },
          ],
          { dir, fps: composition.fps, out: join(outDir, `${w.id}-strip.png`), columns: 6 },
        ),
      });
      const own: Still[] = [];
      for (const { frame, label, kind } of codeFrames(
        beats,
        composition.durationInFrames,
        composition.fps,
      ).filter((f) => f.kind !== "cut")) {
        const seen: { report: InspectReport | null } = { report: null };
        const image = `${w.id}-${String(frame).padStart(4, "0")}.png`;
        await onPort((port) =>
          renderStill({
            port,
            composition: { ...composition, props: { ...composition.props, outline } },
            serveUrl,
            inputProps: { ...inputProps, outline },
            frame,
            output: join(outDir, image),
            scale: SCALE,
            chromiumOptions,
            puppeteerInstance: browser,
            ...cancelOf(signal),
            onBrowserLog: (log) => {
              if (log.text.startsWith(INSPECT_LOG))
                seen.report = JSON.parse(log.text.slice(INSPECT_LOG.length)) as InspectReport;
            },
          }),
        );
        own.push({
          frame,
          label,
          kind,
          image,
          report: seen.report && {
            ...seen.report,
            findings: seen.report.findings.filter((f) => outline.includes(`${f.rule}:${f.item}`)),
          },
        });
      }
      stills.set(w.id, own);
      const size = sizes.get(w.id);
      const measured = played.get(w.id);
      // One whose measurements didn't all come back is played again.
      if (keep && size && measured?.unmeasured === 0 && own.every((s) => s.report)) {
        rmSync(keep, { recursive: true, force: true });
        mkdirSync(keep, { recursive: true });
        for (const s of own) copyFileSync(join(outDir, s.image), join(keep, s.image));
        copyFileSync(measured.strip, join(keep, `${w.id}-strip.png`));
        cpSync(dir, join(keep, "looks"), { recursive: true });
        // Last: a sketch is kept once all of it is.
        writeFileSync(
          join(keep, KEPT),
          JSON.stringify({ stills: own, size, played: measured } satisfies Kept),
        );
      }
      onChecked?.(stills.size, ways.length);
    }
  } catch (e) {
    // Which of them it was: the agent wrote a dozen.
    throw playing ? new SketchError(playing, e) : e;
  } finally {
    await browser.close({ silent: true });
  }

  const clean = [...played.values()].every((p) => p.findings.length === 0 && p.unmeasured === 0);
  const clips = new Map<string, string>();
  if (clean && clipsLater) {
    // The clip of a sketch that didn't change is there from the start.
    for (const w of ways) {
      const file = `${w.id}.mp4`;
      const from = join(kept(w) ?? "", file);
      if (!kept(w) || !existsSync(from)) continue;
      copyFileSync(from, join(outDir, file));
      clips.set(w.id, file);
    }
    writeClips(outDir, {
      ways: ways.map(({ id, props, key }) => ({ id, props, ...(key ? { key } : {}) })),
      done: [...clips.keys()],
      failed: [],
    });
  } else if (clean) {
    let done = 0;
    for (const w of ways) {
      const file = `${w.id}.mp4`;
      const keep = kept(w);
      if (keep && existsSync(join(keep, file))) copyFileSync(join(keep, file), join(outDir, file));
      else {
        await renderVideo({
          serveUrl,
          input: w.props,
          composition: "Code",
          out: join(outDir, file),
          draft: true,
          signal,
        }).catch((e: unknown) => {
          throw new SketchError(w.id, e);
        });
        if (keep) keepClip(join(outDir, file), keep);
      }
      clips.set(w.id, file);
      onProgress?.(++done, ways.length);
    }
  }

  const faces = copyFaces(serveUrl, outDir);
  const seconds = (performance.now() - started) / 1000;
  writeFileSync(
    join(outDir, "index.html"),
    proposalPage({
      name,
      message,
      faces,
      beats: beats.map((b) => ({
        id: b.id,
        role: b.role,
        shows: b.shows,
        ways: b.ways.map((w) => {
          const own = stills.get(w.id) ?? [];
          const size = sizes.get(w.id) ?? { width: 1920, height: 1080, seconds: 0 };
          return {
            id: w.id,
            title: w.title,
            idea: w.moves.map((m) => (/[.!?…]$/.test(m.trim()) ? m : `${m}.`)).join(" "),
            style: "motion graphics",
            structure: "",
            ...size,
            scenes: [],
            clip: clips.get(w.id) ?? null,
            ...(clean && clipsLater && !clips.has(w.id) ? { coming: true } : {}),
            poster: own[0]?.image ?? null,
            findings: (played.get(w.id)?.findings ?? []).map((f) => `${f.item} ${f.message}`),
            motion: w.moves,
          };
        }),
      })),
      ...(read?.length ? { read } : {}),
    }),
  );
  return {
    html: join(outDir, "index.html"),
    dir: outDir,
    seconds,
    sketches: ways.map((w) => ({
      id: w.id,
      stills: stills.get(w.id) ?? [],
      clip: clips.has(w.id) ? join(outDir, `${w.id}.mp4`) : null,
      ...(played.get(w.id) ?? { findings: [], unmeasured: 1, looks: [], strip: "" }),
    })),
  };
}

// ── The clips of sketches already checked, made while the person looks at them ─

/** Which clips of a page are made: next to it, so that it can ask, and another run can go on. */
type Clips = {
  ways: { id: string; props: CodeSheetOptions["props"]; key?: string }[];
  done: string[];
  failed: string[];
};
const clipsFile = (dir: string) => join(dir, "clips.json");
const writeClips = (dir: string, c: Clips) => {
  // Whole or not at all: the page reads it while it is written.
  const part = `${clipsFile(dir)}.part`;
  writeFileSync(part, JSON.stringify(c));
  renameSync(part, clipsFile(dir));
};

/** Whether the page in `dir` still waits for clips. */
export function clipsLeft(dir: string): boolean {
  try {
    const c = JSON.parse(readFileSync(clipsFile(dir), "utf8")) as Clips;
    return c.done.length + c.failed.length < c.ways.length;
  } catch {
    return false;
  }
}

/** Makes the clips a page of sketches still waits for, in its order, each there once it is whole. */
export async function codeClips({
  serveUrl,
  dir,
  keepDir,
  onProgress,
  signal,
}: {
  serveUrl: string;
  dir: string;
  /** Where each sketch is kept, for its clip to be there the next time. */
  keepDir?: string;
  onProgress?: (done: number, of: number) => void;
  signal: AbortSignal;
}): Promise<void> {
  if (!clipsLeft(dir)) return;
  const c = JSON.parse(readFileSync(clipsFile(dir), "utf8")) as Clips;
  for (const w of c.ways) {
    if (signal.aborted) return;
    if (c.done.includes(w.id) || c.failed.includes(w.id)) continue;
    const part = join(dir, `${w.id}.part.mp4`);
    try {
      await renderVideo({
        serveUrl,
        input: w.props,
        composition: "Code",
        out: part,
        draft: true,
        signal,
      });
      const clip = join(dir, `${w.id}.mp4`);
      renameSync(part, clip);
      c.done.push(w.id);
      if (keepDir && w.key) keepClip(clip, join(keepDir, w.key));
    } catch {
      // Stopped, it is left for the next run. Failed, the page offers the sketch by its frame.
      if ((signal as { aborted: boolean }).aborted) return;
      c.failed.push(w.id);
    }
    writeClips(dir, c);
    onProgress?.(c.done.length + c.failed.length, c.ways.length);
  }
}
