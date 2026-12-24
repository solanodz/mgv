// Tells who and what is in a video apart from what is behind them, so a film can put something
// between the two or move them at different depths. ffmpeg (the renderer's own) reads and writes
// the videos, and a cutter tells them apart a frame at a time: native/cutout.swift on a Mac, with
// the models macOS has built in, and cutter.ts anywhere else, with two that are downloaded once.
// No frame leaves the machine.
import { spawn, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { release } from "node:os";
import { join } from "node:path";
import type { Readable, Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import { RenderInternals } from "@remotion/renderer";
import { stoppable } from "./cancel.js";
import { readyModels } from "./models.js";

/** The film's rate: every layer is written at it, so they stay in step. */
const FPS = 30;
/** The longest side of what is written: a film's frame has no more to show. */
const LONGEST = 1920;
/** The longest video taken apart, in seconds: a film plays stretches, not a whole talk. */
export const LONGEST_VIDEO = 180;
/** How many subjects are told apart at most, the pointed at first, then the most seen. */
const MOST = 4;

/** [x, y, w, h], as parts of the frame from its top left. */
export type PartBox = [number, number, number, number];

export type VideoFacts = {
  width: number;
  height: number;
  seconds: number;
  sound: boolean;
  /** Its colors go past what a film shows (a phone's HDR), and are brought in. */
  hdr: boolean;
};

export type Cut = {
  id: string;
  kind: "person" | "thing";
  /** The subject alone, over nothing: a video with transparency. */
  file: string;
  /** All the room it takes up as it moves. */
  reach: PartBox;
  /** How much of the video it is on screen for, 0 to 1. */
  onScreen: number;
};

export type CutVideo = {
  width: number;
  height: number;
  seconds: number;
  /** The video without them: what was behind is filled in from around it. */
  back: string;
  subjects: Cut[];
};

type Subject = {
  kind: "person" | "thing";
  box: PartBox;
  reach?: PartBox;
  seen?: number;
  at?: PartBox;
};

type Ff = ChildProcess & { stdin: Writable; stdout: Readable; stderr: Readable };

export function ff(bin: "ffmpeg" | "ffprobe", args: string[]): Ff {
  const child = RenderInternals.callFf({
    bin,
    args,
    indent: false,
    logLevel: "error",
    binariesDirectory: null,
    cancelSignal: undefined,
    options: { buffer: false, reject: false },
  }) as unknown as Ff & Promise<unknown>;
  // It is a promise too, which fails when the process is stopped halfway: `follow` tells of that,
  // and nobody waits for this one.
  child.catch(() => undefined);
  return child;
}

/** Reads all a stream says, keeping only its end when it says too much. */
async function said(stream: Readable): Promise<string> {
  let text = "";
  for await (const chunk of stream) text = (text + String(chunk)).slice(-200_000);
  return text;
}

type Running = { child: ChildProcess; done: Promise<string> };

/** Follows a process to its end: resolves with what it said on stderr, fails when it fails. */
export function follow(child: ChildProcess, what: string): Running {
  const heard = child.stderr ? said(child.stderr) : Promise.resolve("");
  const done = new Promise<string>((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (code) => {
      void heard.then((text) => {
        if (code === 0) resolve(text);
        else reject(new Error(`${what} failed. ${text.trim().slice(-600)}`));
      });
    });
  });
  // Whoever awaits it hears of a failure; until then it must not end the process.
  done.catch(() => undefined);
  // A pipe closed by the other end is that end's own error to give.
  child.stdin?.on("error", () => undefined);
  return { child, done };
}

export async function videoFacts(file: string): Promise<VideoFacts> {
  const child = ff("ffprobe", [
    "-v",
    "error",
    "-show_streams",
    "-show_format",
    "-of",
    "json",
    file,
  ]);
  const running = follow(child, "Reading the video");
  const text = await said(child.stdout);
  await running.done;
  const r = JSON.parse(text) as {
    streams?: {
      codec_type?: string;
      width?: number;
      height?: number;
      duration?: string;
      color_transfer?: string;
      side_data_list?: { rotation?: number }[];
    }[];
    format?: { duration?: string };
  };
  const v = r.streams?.find((s) => s.codec_type === "video");
  if (!v?.width || !v.height) throw new Error("There is no picture in that file.");
  const turned = (v.side_data_list ?? []).some((d) => Math.abs(d.rotation ?? 0) % 180 === 90);
  return {
    width: turned ? v.height : v.width,
    height: turned ? v.width : v.height,
    seconds: Number(r.format?.duration ?? v.duration ?? 0),
    sound: r.streams?.some((s) => s.codec_type === "audio") ?? false,
    hdr: v.color_transfer === "arib-std-b67" || v.color_transfer === "smpte2084",
  };
}

/** The size its layers are written at: whole, even, and no larger than a film shows. */
export function sizeFor(width: number, height: number): { width: number; height: number } {
  const k = Math.min(1, LONGEST / Math.max(width, height));
  const even = (n: number) => Math.max(2, Math.round((n * k) / 2) * 2);
  return { width: even(width), height: even(height) };
}

/** Brings a video's frames to a size and to the colors a film has. */
const toFilm = (v: VideoFacts, size: { width: number; height: number }) =>
  [
    ...(v.hdr
      ? [
          "zscale=t=linear:npl=100",
          "format=gbrpf32le",
          "zscale=p=bt709",
          "tonemap=hable:desat=0",
          "zscale=t=bt709:m=bt709:r=tv",
        ]
      : []),
    `scale=${String(size.width)}:${String(size.height)}`,
  ].join(",");

const BT709 = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];
const MP4 = ["-c:v", "libx264", "-preset", "fast", "-crf", "16", "-pix_fmt", "yuv420p"];

/**
 * A person's own video, as a film can play it: upright, in a film's colors, at its rate and in a
 * format the browser reads, with its sound. Phones record none of the four that way.
 */
export function takeVideo(from: string, to: string, signal?: AbortSignal): Promise<VideoFacts> {
  return stoppable(signal, () => take(from, to, signal));
}

/** A program stops with what it was started for. */
const killOn = (child: ChildProcess, signal?: AbortSignal) => {
  const stop = () => child.kill("SIGKILL");
  if (signal?.aborted) stop();
  signal?.addEventListener("abort", stop, { once: true });
  child.once("close", () => signal?.removeEventListener("abort", stop));
};

async function take(from: string, to: string, signal?: AbortSignal): Promise<VideoFacts> {
  const facts = await videoFacts(from);
  const size = sizeFor(facts.width, facts.height);
  const child = ff("ffmpeg", [
    "-v",
    "error",
    "-y",
    "-i",
    from,
    "-map",
    "0:v:0",
    "-map",
    "0:a:0?",
    "-vf",
    `${toFilm(facts, size)}${facts.hdr ? "" : ",scale=out_color_matrix=bt709:out_range=tv"},format=yuv420p`,
    "-r",
    String(FPS),
    "-fps_mode",
    "cfr",
    ...MP4,
    ...BT709,
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-map_metadata",
    "-1",
    "-movflags",
    "+faststart",
    to,
  ]);
  child.stdout.resume();
  killOn(child, signal);
  await follow(child, "Taking the video in").done;
  return { ...facts, ...size, hdr: false };
}

/** One frame of a video as a picture. */
export async function posterOf(file: string, at: number, to: string): Promise<void> {
  const child = ff("ffmpeg", [
    "-v",
    "error",
    "-y",
    "-ss",
    at.toFixed(2),
    "-i",
    file,
    "-frames:v",
    "1",
    to,
  ]);
  child.stdout.resume();
  await follow(child, "Picturing the video").done;
}

/** A video's frames as raw RGBA on stdout, `rate` a second. */
const frames = (
  file: string,
  facts: VideoFacts,
  size: { width: number; height: number },
  rate: number,
) =>
  ff("ffmpeg", [
    "-v",
    "error",
    "-i",
    file,
    "-map",
    "0:v:0",
    "-vf",
    toFilm(facts, size),
    "-r",
    String(rate),
    "-fps_mode",
    "cfr",
    // The renderer's ffmpeg has no rawvideo format; pictures one after another are the same.
    "-f",
    "image2pipe",
    "-c:v",
    "rawvideo",
    "-pix_fmt",
    "rgba",
    "-",
  ]);

/** The arguments that read raw RGBA frames from stdin. */
const fromFrames = (size: { width: number; height: number }) => [
  "-f",
  "image2pipe",
  "-c:v",
  "rawvideo",
  "-frame_size",
  String(size.width * size.height * 4),
  "-video_size",
  `${String(size.width)}x${String(size.height)}`,
  "-pixel_format",
  "rgba",
  "-framerate",
  String(FPS),
  "-i",
  "-",
];

/**
 * The subjects kept, the pointed at first: at most four, without the specks a single look saw.
 */
export function kept(found: Subject[], looks: number, pointed: PartBox[]): Subject[] {
  const size = (s: Subject) => s.box[2] * s.box[3] * (s.seen ?? 1);
  const seen = found
    .filter((s) => looks < 6 || (s.seen ?? 0) > 1)
    .sort((a, b) => Number(b.kind === "person") - Number(a.kind === "person") || size(b) - size(a));
  return [
    ...pointed.map((at): Subject => ({ kind: "thing", box: at, at })),
    ...seen.map(({ kind, box }) => ({ kind, box })),
  ].slice(0, MOST);
}

/** person-1, person-2, thing-1…: in the order they are given. */
export function named(subjects: { kind: Subject["kind"] }[]): string[] {
  const n = { person: 0, thing: 0 };
  return subjects.map((s) => `${s.kind}-${String(++n[s.kind])}`);
}

/**
 * Hands each stretch of a stream of frames to whom it belongs: frames of `size` bytes come one
 * for each of `to`, in turn, over and over. Waits for whoever is slower.
 */
export async function deal(
  from: AsyncIterable<Buffer>,
  size: number,
  to: ((bytes: Buffer) => Promise<void> | void)[],
  onRound: (round: number) => void = () => undefined,
): Promise<number> {
  let at = 0;
  for await (let chunk of from) {
    while (chunk.length > 0) {
      const turn = Math.floor(at / size);
      const n = Math.min(chunk.length, size - (at % size));
      await to[turn % to.length]?.(chunk.subarray(0, n));
      chunk = chunk.subarray(n);
      at += n;
      if (at % (size * to.length) === 0) onRound(at / (size * to.length));
    }
  }
  return at / (size * to.length);
}

/** Writes to a process, waiting while it is behind, and stops waiting if it ends. */
const feeder = (r: Running) => (bytes: Buffer) => {
  const stdin = r.child.stdin;
  if (!stdin || stdin.destroyed) return r.done.then(() => undefined);
  if (stdin.write(bytes)) return;
  return Promise.race([
    new Promise<void>((resolve) => stdin.once("drain", resolve)),
    r.done.then(() => undefined),
  ]);
};

/** The program that tells them apart, and what it takes before its command. */
export type Cutter = { command: string; args: string[] };

export type CutOptions = {
  cutter: Cutter;
  file: string;
  /** Where the layers go; what it held is replaced once they are all made. */
  outDir: string;
  /** Things to look for that don't stand out on their own, each inside a box. */
  pointed?: PartBox[];
  onProgress?: (part: number) => void;
  signal?: AbortSignal | undefined;
};

/** Takes a video apart into its back and each subject; null when nothing in it stands out. */
export function cutVideo(o: CutOptions): Promise<CutVideo | null> {
  return stoppable(o.signal, () => cut(o));
}

async function cut(o: CutOptions): Promise<CutVideo | null> {
  const facts = await videoFacts(o.file);
  if (facts.seconds > LONGEST_VIDEO)
    throw new Error(
      `The video lasts ${String(Math.round(facts.seconds))} seconds, and at most ${String(LONGEST_VIDEO)} are taken apart: give a shorter cut of it.`,
    );
  const size = sizeFor(facts.width, facts.height);
  const [w, h] = [String(size.width), String(size.height)];
  const running: Running[] = [];
  const start = (child: ChildProcess, what: string) => {
    const r = follow(child, what);
    running.push(r);
    killOn(child, o.signal);
    return r;
  };
  const making = `${o.outDir}.making`;
  try {
    // First a few looks across it: who and what there is. Close enough together that someone
    // walking is still the same person in the next one.
    const looks = Math.max(1, Math.min(60, Math.ceil(facts.seconds * 2)));
    const some = frames(o.file, facts, size, looks / Math.max(facts.seconds, 0.5));
    const finder = spawn(o.cutter.command, [...o.cutter.args, "find", w, h], { stdio: "pipe" });
    const reading = start(some, "Reading the video");
    const finding = start(finder, "Looking for who is in the video");
    some.stdout.pipe(finder.stdin);
    const found = JSON.parse((await said(finder.stdout)) || "[]") as Subject[];
    await Promise.all([finding.done, reading.done]);
    const subjects = kept(found, looks, o.pointed ?? []);
    if (!subjects.length) return null;

    rmSync(making, { recursive: true, force: true });
    mkdirSync(making, { recursive: true });
    const ids = named(subjects);
    const all = frames(o.file, facts, size, FPS);
    const cutter = spawn(
      o.cutter.command,
      [...o.cutter.args, "cut", w, h, JSON.stringify(subjects)],
      {
        stdio: "pipe",
      },
    );
    const source = start(all, "Reading the video");
    const cutting = start(cutter, "Taking the video apart");
    all.stdout.pipe(cutter.stdin);
    const writer = (args: string[], file: string) => {
      const child = ff("ffmpeg", [
        "-v",
        "error",
        "-y",
        ...fromFrames(size),
        ...args,
        join(making, file),
      ]);
      child.stdout.resume();
      return start(child, `Writing ${file}`);
    };
    const matrix = "scale=out_color_matrix=bt709:out_range=tv";
    const writers = [
      // The back carries the video's sound: it is the layer that plays whenever they are apart.
      writer(
        [
          ...["-i", o.file, "-map", "0:v:0", "-map", "1:a:0?"],
          ...["-vf", `${matrix},format=yuv420p`, ...MP4, ...BT709],
          ...["-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart"],
        ],
        "back.mp4",
      ),
      ...ids.map((id) =>
        writer(
          [
            ...["-vf", `${matrix},format=yuva420p`, "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p"],
            ...["-crf", "20", "-b:v", "0", "-deadline", "realtime", "-cpu-used", "5"],
            // A key frame a second: the renderer looks for a frame, and lands near it.
            ...["-row-mt", "1", "-g", String(FPS), ...BT709],
          ],
          `${id}.webm`,
        ),
      ),
    ];
    const total = Math.max(1, Math.round(facts.seconds * FPS));
    const count = await deal(
      cutter.stdout as AsyncIterable<Buffer>,
      size.width * size.height * 4,
      writers.map(feeder),
      (n) => o.onProgress?.(Math.min(1, n / total)),
    );
    for (const wr of writers) wr.child.stdin?.end();
    const [told] = await Promise.all([cutting.done, source.done, ...writers.map((wr) => wr.done)]);
    const story = JSON.parse(told.slice(told.lastIndexOf("[{"))) as Subject[];
    const cuts = story.flatMap((s, i): Cut[] => {
      const id = ids[i] ?? "";
      if (s.reach && s.seen)
        return [
          {
            id,
            kind: s.kind,
            file: `${id}.webm`,
            reach: s.reach.map((n) => Math.round(n * 1000) / 1000) as PartBox,
            onScreen: Math.round((s.seen / count) * 100) / 100,
          },
        ];
      // Looked for all along and never there: a layer of nothing.
      rmSync(join(making, `${id}.webm`), { force: true });
      return [];
    });
    if (!cuts.length) return null;
    rmSync(o.outDir, { recursive: true, force: true });
    renameSync(making, o.outDir);
    return {
      ...size,
      seconds: Math.round((count / FPS) * 100) / 100,
      back: "back.mp4",
      subjects: cuts,
    };
  } finally {
    for (const r of running) if (r.child.exitCode === null) r.child.kill("SIGKILL");
    rmSync(making, { recursive: true, force: true });
  }
}

/** Whether the system has models of its own that tell things apart: they do it better. */
export function hasVision(platform = process.platform, version = release()): boolean {
  // Darwin 23 is macOS 14, the first whose Vision tells things apart, not only people.
  return platform === "darwin" && Number(version.split(".")[0]) >= 23;
}

/** Set to "models", a Mac uses what Windows and Linux do: to try it, or if its own falls short. */
const wantsModels = () => (process.env.CUTSIDE_CUTTER ?? process.env.MGV_CUTTER) === "models";

/** The cutter for any machine: a program for Node with models of its own, downloaded once. */
export async function portableCutter(
  models: string,
  log?: (line: string) => void,
): Promise<Cutter> {
  // Next to this file here, and next to cli.js in the package.
  const program = fileURLToPath(new URL("./cutter.js", import.meta.url));
  if (!existsSync(program))
    throw new Error("This build of Cutside came without the program that takes videos apart.");
  return { command: process.execPath, args: [program, await readyModels(models, log)] };
}

/** The Mac's cutter compiled from its source, once per version of it; null where it can't be. */
export async function compiledCutter(source: string, into: string): Promise<Cutter | null> {
  if (!hasVision() || wantsModels()) return null;
  const hash = createHash("sha256").update(readFileSync(source)).digest("hex").slice(0, 10);
  const out = join(into, `cutout-${hash}`);
  if (existsSync(out)) return { command: out, args: [] };
  mkdirSync(into, { recursive: true });
  const making = `${out}.${String(process.pid)}`;
  const swiftc = spawn("swiftc", ["-Ounchecked", "-o", making, source], {
    stdio: ["ignore", "ignore", "pipe"],
  });
  try {
    await follow(swiftc, "Compiling native/cutout.swift").done;
  } catch (e) {
    // A Mac without Xcode's tools does as any other machine.
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
  renameSync(making, out);
  return { command: out, args: [] };
}

/** The Mac's cutter as the package ships it, put where it may run: npm drops that permission. */
export function shippedCutter(shipped: string, into: string): Cutter | null {
  if (!hasVision() || wantsModels() || !existsSync(shipped)) return null;
  const out = join(into, "cutout");
  if (!existsSync(out)) {
    mkdirSync(into, { recursive: true });
    copyFileSync(shipped, out);
  }
  chmodSync(out, 0o755);
  return { command: out, args: [] };
}
