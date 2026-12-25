/* eslint-disable @typescript-eslint/no-non-null-assertion -- every index here is worked out
   from the size of what it goes into, and a check for each would run millions of times a frame. */
// Tells who and what is in a video apart from what is behind them, on any machine: Windows, Linux,
// and a Mac without the models of native/cutout.swift. It runs as a program of its own and speaks
// as that one does, so cutout.ts drives either:
//
//   cutter <models> find <width> <height>             frames in; one line of JSON: who was seen
//   cutter <models> cut <width> <height> <subjects>   frames in; for each, the back and every
//                                                     subject out, and on stderr, at the end,
//                                                     what each one did
//
// Two models share the work. MODNet finds people and draws their edges, hair and all, but takes
// everyone for one and fills the gap between an arm and a side. EdgeTAM tells what is inside a
// box, person or thing, but coarsely. Everything runs on the processor, through WebAssembly.
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker } from "node:worker_threads";
import * as ort from "onnxruntime-web";
import {
  alike,
  alone,
  asMask,
  both,
  boxOf,
  brightness,
  infront,
  leveled,
  narrower,
  overlap,
  pieces,
  resized,
  shared,
  soft,
  steadied,
  whole,
  voted,
  wider,
  without,
  type Box,
  type Mask,
  type Size,
} from "./masks.js";

type Subject = { kind: "person" | "thing"; box: Box; reach?: Box; seen?: number; at?: Box };

/** The longest side of the picture the models are shown and the masks are worked out at. */
const LOOK = 960;
/** Smaller than this part of the frame it is a speck, not a subject. */
const SPECK = 0.004;
/** Under this two boxes a frame apart aren't the same subject. */
const SAME = 0.2;
/** Frames read ahead and looked at backwards, so everyone is known from the first one. */
const AHEAD = 8;

// ── The models ───────────────────────────────────────────────────────────────

type Embedding = ort.InferenceSession.ReturnType;
type Models = {
  matte: (rgb: Float32Array, size: Size) => Promise<Mask>;
  embed: (rgb: Float32Array, size: Size) => Promise<Embedding>;
  inside: (seen: Embedding, box: Box, points: Point[], size: Size) => Promise<Inside[]>;
};
type Point = [number, number];
/** One reading of what a box holds, and how much it can be trusted, 0 to 1. */
type Inside = { mask: Mask; trust: number };

/** Colors as the models take them: one channel after another, around zero. */
function planes(rgb: Float32Array, mean: number[], spread: number[]): Float32Array {
  const n = rgb.length / 3;
  const out = new Float32Array(rgb.length);
  for (let c = 0; c < 3; c++)
    for (let p = 0; p < n; p++) out[c * n + p] = (rgb[p * 3 + c]! / 255 - mean[c]!) / spread[c]!;
  return out;
}

async function loadModels(dir: string): Promise<Models> {
  // More than four go slower: the rest are a machine's slow cores, and the painters need some.
  ort.env.wasm.numThreads = Math.min(4, availableParallelism());
  const read = (file: string) => new Uint8Array(readFileSync(join(dir, file)));
  const open = (file: string, apart = false) =>
    ort.InferenceSession.create(read(file), {
      executionProviders: ["wasm"],
      ...(apart ? { externalData: [{ path: `${file}_data`, data: read(`${file}_data`) }] } : {}),
    });
  const [modnet, encoder, decoder] = [
    await open("modnet.onnx"),
    await open("vision_encoder.onnx", true),
    await open("prompt_encoder_mask_decoder.onnx", true),
  ];
  const tensor = (data: Float32Array, dims: number[]) => new ort.Tensor("float32", data, dims);
  return {
    async matte(rgb, size) {
      const k = 256 / Math.min(size.w, size.h);
      const to = {
        w: Math.max(32, Math.round((size.w * k) / 32) * 32),
        h: Math.max(32, Math.round((size.h * k) / 32) * 32),
      };
      const half = [0.5, 0.5, 0.5];
      const input = planes(resized(rgb, size, to, 3), half, half);
      const out = await modnet.run({
        [modnet.inputNames[0]!]: tensor(input, [1, 3, to.h, to.w]),
      });
      const alpha = out[modnet.outputNames[0]!]!.data as Float32Array;
      return asMask(resized(alpha, to, size).map((v) => v * 255));
    },
    embed(rgb, size) {
      const to = { w: 1024, h: 1024 };
      const input = planes(resized(rgb, size, to, 3), [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]);
      return encoder.run({ pixel_values: tensor(input, [1, 3, to.h, to.w]) });
    },
    async inside(seen, box, points, size) {
      const corners = [box[0], box[1], box[0] + box[2], box[1] + box[3]].map((n) => n * 1024);
      const out = await decoder.run({
        ...seen,
        input_boxes: tensor(Float32Array.from(corners), [1, 1, 4]),
        input_points: tensor(Float32Array.from(points.flat().map((n) => n * 1024)), [
          1,
          1,
          points.length,
          2,
        ]),
        input_labels: new ort.Tensor("int64", new BigInt64Array(points.length).fill(1n), [
          1,
          1,
          points.length,
        ]),
      });
      const masks = out.pred_masks!;
      const [ways = 0, h = 0, w = 0] = masks.dims.slice(2);
      const all = masks.data as Float32Array;
      // The model says how sure it is, but it is also sure of the desk under a laptop. One whose
      // edge stays put when it is asked for a little more or less is the one that is right.
      const steady = (from: number) => {
        let [firm, loose] = [0, 0];
        for (let p = from; p < from + w * h; p++) {
          if (all[p]! > 1) firm++;
          if (all[p]! > -1) loose++;
        }
        return firm / Math.max(1, loose);
      };
      return Array.from(out.iou_scores!.data as Float32Array, (sure, i) => ({
        trust: sure * steady(i * w * h),
        mask: asMask(
          resized(all.subarray(i * w * h, (i + 1) * w * h), { w, h }, size).map(
            (v) => 255 / (1 + Math.exp(-1.5 * v)),
          ),
        ),
      })).slice(0, ways);
    },
  };
}

const surest = (ways: Inside[]) => ways.reduce((a, b) => (b.trust > a.trust ? b : a));

// ── Who and what is on a frame ───────────────────────────────────────────────

/** A frame as the models see it, and what they said of it. */
type Seen = {
  light: Mask;
  matte: Mask;
  people: { mask: Mask; box: Box }[];
  embedding: () => Promise<Embedding>;
};

async function see(models: Models, frame: Uint8Array, full: Size, size: Size): Promise<Seen> {
  const rgb = resized(frame, full, size, 3, 4);
  const matte = await models.matte(rgb, size);
  let embedding: Promise<Embedding> | undefined;
  return {
    light: brightness(rgb, size),
    matte,
    people: pieces(matte, size, SPECK),
    // Only a frame with someone or something to tell apart needs it.
    embedding: () => (embedding ??= models.embed(rgb, size)),
  };
}

/** Someone's or something's mask, steady through the frames it has been followed for. */
type Followed = { known: Mask | null; light: Mask | null };

function keepSteady(it: Followed, fresh: Mask, seen: Seen, size: Size): Mask {
  const now = soft(fresh, size, 2);
  it.known = it.known && it.light ? steadied(it.known, now, it.light, seen.light) : now;
  it.light = seen.light;
  return leveled(it.known, 0.35, 0.65);
}

const insideOf = async (models: Models, seen: Seen, box: Box, size: Size) =>
  surest(await models.inside(await seen.embedding(), box, [], size));

/**
 * Whether a piece of the first model's is somebody. It was made for people, and sees some in a
 * button or a drawing when there is nobody; the second model then finds another shape there, or
 * none it can stand by. With people the two say nearly the same.
 */
const isSomebody = (piece: Mask, told: Inside) =>
  told.trust > 0.5 && overlap(piece, told.mask) > 0.75;

/** A person on a frame: whose from one model, the edge from the other where the two are close. */
async function person(
  models: Models,
  seen: Seen,
  box: Box,
  piece: Mask | null,
  it: Followed,
  size: Size,
  told?: Inside,
): Promise<Mask | null> {
  const found = (told ?? (await insideOf(models, seen, box, size))).mask;
  // Now and then the second model goes for a shirt or a face: then the first one's word is kept.
  const agree = !piece || shared(piece, found) > 0.6;
  // The gap between an arm and a side is a hole too: only specks are filled.
  const body = keepSteady(it, whole(agree ? found : piece, size, 1000), seen, size);
  const near = soft(wider(body, size, 5), size, 1);
  const core = soft(narrower(body, size, 4), size, 1);
  const mask = seen.matte.map((v, p) => Math.max(Math.min(v, near[p]!), core[p]!));
  const at = boxOf(mask, size);
  return at && at.area > SPECK / 2 ? mask : null;
}

/** Each subject's own among what a frame shows: the closest pairs first, each used once. */
export function matched(last: (Box | null)[], found: Box[]): (number | null)[] {
  const pairs = last.flatMap((box, s) =>
    box ? found.map((f, i) => ({ s, i, score: alike(box, f) })).filter((p) => p.score > SAME) : [],
  );
  const out = last.map((): number | null => null);
  const used = new Set<number>();
  for (const p of pairs.sort((a, b) => b.score - a.score)) {
    if (out[p.s] !== null || used.has(p.i)) continue;
    out[p.s] = p.i;
    used.add(p.i);
  }
  return out;
}

// ── A thing pointed at ───────────────────────────────────────────────────────

/**
 * Where in the box the thing may be touched, besides the box itself. Something plain is told by
 * its box alone; a screen with a reflection takes a few points to be told whole.
 */
const TOUCHES: Point[][] = [
  [],
  [[0.5, 0.5]],
  [
    [0.5, 0.3],
    [0.5, 0.65],
  ],
  [
    [0.3, 0.5],
    [0.7, 0.5],
  ],
  [
    [0.35, 0.35],
    [0.65, 0.35],
    [0.35, 0.65],
    [0.65, 0.65],
  ],
  [
    [0.35, 0.6],
    [0.65, 0.6],
    [0.55, 0.2],
  ],
];
/** How many ways of asking are kept: what two of them say is what it is. */
const VOTES = 3;

const inBox = (box: Box, points: Point[]): Point[] =>
  points.map(([x, y]) => [box[0] + box[2] * x, box[1] + box[3] * y]);

type Thing = Followed & {
  region: Box;
  /** The points that told it best, as parts of the region, each with which of the readings. */
  asked: { touch: Point[]; way: number }[];
  /** The region's middle against the thing's own. */
  off: Point | null;
  /** How bright each place was when nobody was last in front of it. */
  clear: Mask | null;
};

/** Finds the ways of asking that tell the thing in a box best. */
async function pointAt(models: Models, seen: Seen, at: Box, size: Size): Promise<Thing> {
  const seenAll = await seen.embedding();
  const tried: { touch: Point[]; way: number; trust: number }[] = [];
  for (const touch of TOUCHES) {
    const ways = await models.inside(seenAll, at, inBox(at, touch), size);
    const all = ways.map(({ mask, trust }, way) => {
      const where = boxOf(whole(mask, size), size);
      // The box is about as large as the thing: a key of the keyboard, or the whole desk, isn't it.
      return { touch, way, trust: where && alike(where.box, at) > 0.25 ? trust : trust / 10 };
    });
    tried.push(all.reduce((a, b) => (b.trust > a.trust ? b : a)));
  }
  const asked = tried.sort((a, b) => b.trust - a.trust).slice(0, VOTES);
  return { region: at, asked, off: null, known: null, light: null, clear: null };
}

/** Where a thing is on the next frame, or null when it isn't there. */
async function thing(
  models: Models,
  seen: Seen,
  it: Thing,
  people: Mask[],
  size: Size,
): Promise<Mask | null> {
  const embedding = await seen.embedding();
  const looks: Mask[] = [];
  for (const { touch, way } of it.asked)
    looks.push(
      (await models.inside(embedding, it.region, inBox(it.region, touch), size))[way]!.mask,
    );
  const steady = keepSteady(it, whole(voted(looks), size), seen, size);
  const { mask, clear } = infront(steady, people, seen.light, it.clear);
  it.clear = clear;
  const at = boxOf(mask, size);
  if (!at || at.area < SPECK / 4) {
    it.known = null;
    it.clear = null;
    return null;
  }
  // Where it is looked for goes along with it, unhurried: a jump is another reading here.
  const middle = (b: Box): Point => [b[0] + b[2] / 2, b[1] + b[3] / 2];
  const [mine, here] = [middle(at.box), middle(it.region)];
  if (it.off) {
    const [dx, dy] = [mine[0] + it.off[0] - here[0], mine[1] + it.off[1] - here[1]];
    if (Math.hypot(dx, dy) > 0.01) {
      const [x, y, w, h] = it.region;
      it.region = [
        Math.min(Math.max(0, x + dx / 2), 1 - w),
        Math.min(Math.max(0, y + dy / 2), 1 - h),
        w,
        h,
      ];
    }
  } else it.off = [here[0] - mine[0], here[1] - mine[1]];
  return mask;
}

// ── The commands ─────────────────────────────────────────────────────────────

async function* framesOf(size: Size): AsyncGenerator<Uint8Array> {
  const bytes = size.w * size.h * 4;
  const fresh = () => new Uint8Array(new SharedArrayBuffer(bytes));
  let frame = fresh();
  let got = 0;
  for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
    for (let at = 0; at < chunk.length;) {
      const n = Math.min(chunk.length - at, bytes - got);
      frame.set(chunk.subarray(at, at + n), got);
      at += n;
      got += n;
      if (got === bytes) {
        yield frame;
        frame = fresh();
        got = 0;
      }
    }
  }
}

async function find(models: Models, full: Size, size: Size): Promise<Subject[]> {
  const subjects: (Subject & { reach: Box; seen: number })[] = [];
  const last: Box[] = [];
  for await (const frame of framesOf(full)) {
    const seen = await see(models, frame, full, size);
    const bodies: { mask: Mask; box: Box; area: number }[] = [];
    for (const piece of seen.people) {
      // A hand apart from the body is still theirs.
      if (bodies.some((b) => shared(piece.mask, b.mask) > 0.5)) continue;
      const alone = { known: null, light: null };
      const told = await insideOf(models, seen, piece.box, size);
      if (!isSomebody(piece.mask, told)) continue;
      const mask = await person(models, seen, piece.box, piece.mask, alone, size, told);
      const at = mask && boxOf(mask, size);
      if (!mask || !at || at.area < SPECK) continue;
      // Someone seen in two halves is one person: the fuller look at them stays.
      const same = bodies.findIndex(
        (b) => shared(b.mask, mask) > 0.5 || shared(mask, b.mask) > 0.5,
      );
      if (same < 0) bodies.push({ mask, ...at });
      else if (at.area > (bodies[same]?.area ?? 0)) bodies[same] = { mask, ...at };
    }
    const found = bodies.map((b) => b.box);
    const mine = matched(last, found);
    mine.forEach((f, s) => {
      const [one, box] = [subjects[s], f === null ? undefined : found[f]];
      if (!one || !box) return;
      last[s] = box;
      one.reach = both(one.reach, box);
      one.seen++;
    });
    found.forEach((box, f) => {
      if (mine.includes(f)) return;
      subjects.push({ kind: "person", box, reach: box, seen: 1 });
      last.push(box);
    });
  }
  return subjects;
}

/** What each subject's place is on every frame, one after another. */
class Cutting {
  private last: (Box | null)[];
  private people: Followed[];
  private things: (Thing | null)[];
  constructor(
    private models: Models,
    private subjects: Subject[],
    private size: Size,
  ) {
    this.last = subjects.map((s) => (s.kind === "person" ? s.box : null));
    this.people = subjects.map(() => ({ known: null, light: null }));
    this.things = subjects.map(() => null);
  }

  /** Everyone's place at the start of the video, before the frames are gone through backwards. */
  async begin(first: Seen): Promise<void> {
    for (const [s, one] of this.subjects.entries())
      if (one.at) this.things[s] = await pointAt(this.models, first, one.at, this.size);
  }

  /** Back at the start: what is known stays, and things are where they were pointed at. */
  restart(): void {
    for (const [s, one] of this.subjects.entries()) {
      const it = this.things[s];
      if (one.at && it) it.region = one.at;
    }
  }

  async next(seen: Seen): Promise<(Mask | null)[]> {
    const { subjects, size, models, last } = this;
    const mine = matched(
      last,
      seen.people.map((p) => p.box),
    );
    const out = subjects.map((): Mask | null => null);
    for (const [s, one] of subjects.entries()) {
      const box = last[s];
      if (one.kind !== "person" || !box) continue;
      const own = mine[s] ?? null;
      // Two people who touch are one piece: each is then looked for where they last were.
      const piece = own === null ? null : seen.people[own]!;
      const sharing =
        piece && last.some((b, i) => b && i !== s && mine[i] === null && alike(b, piece.box) > 0.1);
      if (!piece && !seen.people.some((p) => alike(p.box, box) > 0.05)) {
        this.people[s] = { known: null, light: null };
        continue;
      }
      const alone = piece && !sharing;
      const mask = await person(
        models,
        seen,
        alone ? piece.box : box,
        alone ? piece.mask : null,
        this.people[s]!,
        size,
      );
      const at = mask && boxOf(mask, size);
      if (!mask || !at) continue;
      last[s] = at.box;
      out[s] = mask;
    }
    for (const [s] of subjects.entries()) {
      const it = this.things[s];
      if (!it) continue;
      const others = out.filter((m, i): m is Mask => m !== null && subjects[i]!.kind === "person");
      const mask = await thing(models, seen, it, others, size);
      out[s] = mask;
      // What was pointed at is there once: it isn't somebody's too.
      if (mask)
        for (const [i, one] of subjects.entries())
          if (one.kind === "person" && out[i])
            out[i] = out[i].map((v, p) => Math.min(v, 255 - mask[p]!));
    }
    return out;
  }

  /**
   * MODNet was made for people, and takes what stands out for one when there is nobody. What the
   * agent pointed at is what the agent says it is.
   */
  async drop(first: Seen): Promise<void> {
    for (const it of this.things) {
      if (!it) continue;
      const mask = await thing(this.models, first, { ...it }, [], this.size);
      if (!mask) continue;
      for (const [s, one] of this.subjects.entries()) {
        const piece = one.kind === "person" && seenAt(first, one.box);
        if (piece && shared(piece.mask, mask) > 0.6 && shared(mask, piece.mask) > 0.6)
          this.last[s] = null;
      }
    }
  }
}

const seenAt = (seen: Seen, box: Box) => {
  const [i] = matched(
    [box],
    seen.people.map((p) => p.box),
  );
  return i === null || i === undefined ? undefined : seen.people[i];
};

type Job = {
  frame: Uint8Array;
  full: Size;
  size: Size;
  /** What to leave out, or the subject to keep; null is a layer with nobody in it. */
  hole?: Mask;
  mask?: Mask | null;
};

/** One layer of a frame, at its full size. */
function layer({ frame, full, size, hole, mask }: Job): Uint8Array {
  if (hole) return without(frame, asMask(resized(hole, size, full)), full);
  if (mask) return alone(frame, asMask(resized(mask, size, full)), full);
  return new Uint8Array(frame.length);
}

/** Workers that make the layers while the models look at the next frames. */
function painters(count: number) {
  const waiting: { job: Job; done: (b: Uint8Array) => void; fail: (e: Error) => void }[] = [];
  const free: Worker[] = [];
  const busy = new Map<Worker, (typeof waiting)[number]>();
  const go = () => {
    while (free.length && waiting.length) {
      const [w, one] = [free.pop()!, waiting.shift()!];
      busy.set(w, one);
      w.postMessage(one.job);
    }
  };
  const all = Array.from({ length: count }, () => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: "painter" });
    w.on("message", (b: Uint8Array) => {
      busy.get(w)?.done(b);
      busy.delete(w);
      free.push(w);
      go();
    });
    w.on("error", (e) => {
      const why = e instanceof Error ? e : new Error(String(e));
      for (const one of [busy.get(w), ...waiting.splice(0)]) one?.fail(why);
    });
    free.push(w);
    return w;
  });
  return {
    paint: (job: Job) =>
      new Promise<Uint8Array>((done, fail) => {
        waiting.push({ job, done, fail });
        go();
      }),
    stop: () => Promise.all(all.map((w) => w.terminate())),
  };
}

const put = (bytes: Uint8Array) =>
  new Promise<void>((resolve, reject) => {
    process.stdout.write(bytes, (e) => {
      if (e) reject(e);
      else resolve();
    });
  });

async function cut(
  models: Models,
  full: Size,
  size: Size,
  subjects: Subject[],
): Promise<Subject[]> {
  const story = subjects.map(({ kind, box }): Subject & { seen: number } => ({
    kind,
    box,
    seen: 0,
  }));
  const cutting = new Cutting(models, subjects, size);
  const team = painters(Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2))));
  // Frames are told apart in order and painted at once, a few ahead of the one being written.
  let written: Promise<void> = Promise.resolve();
  const behind: Promise<void>[] = [];
  const one = async (frame: Uint8Array, seen: Seen) => {
    const masks = await cutting.next(seen);
    const taken = new Uint8Array(size.w * size.h);
    for (const [s, mask] of masks.entries()) {
      const at = mask && boxOf(mask, size);
      if (!mask || !at) continue;
      const it = story[s]!;
      it.seen++;
      it.reach = it.reach ? both(it.reach, at.box) : at.box;
      for (let p = 0; p < taken.length; p++) taken[p] = Math.max(taken[p]!, mask[p]!);
    }
    // A margin around them goes too: their shadow and the blur of their edge.
    const hole = wider(taken, size, Math.max(3, Math.round(size.w / 120)));
    const layers = [
      team.paint({ frame, full, size, hole }),
      ...masks.map((mask) => team.paint({ frame, full, size, mask })),
    ];
    // Whoever writes them hears of a failure.
    for (const l of layers) l.catch(() => undefined);
    const before = written;
    written = (async () => {
      await before;
      for (const l of layers) await put(await l);
    })();
    written.catch(() => undefined);
    behind.push(written);
    if (behind.length > 3) await behind.shift();
  };
  const ahead: { frame: Uint8Array; seen: Seen }[] = [];
  const begin = async () => {
    const first = ahead[0];
    if (!first) return;
    await cutting.begin(first.seen);
    await cutting.drop(first.seen);
    for (const { seen } of ahead.toReversed()) await cutting.next(seen);
    cutting.restart();
    for (const { frame, seen } of ahead.splice(0)) await one(frame, seen);
  };
  try {
    let begun = false;
    for await (const frame of framesOf(full)) {
      const seen = await see(models, frame, full, size);
      if (begun) await one(frame, seen);
      else if (ahead.push({ frame, seen }) === AHEAD) {
        await begin();
        begun = true;
      }
    }
    if (!begun) await begin();
    await written;
  } finally {
    await team.stop();
  }
  return story;
}

async function main([dir = "", command, w, h, given]: string[]): Promise<void> {
  const full = { w: Number(w), h: Number(h) };
  if (!(full.w > 1 && full.h > 1) || (command !== "find" && command !== "cut"))
    throw new Error("cutter <models> find|cut <width> <height> [subjects]");
  const k = Math.min(1, LOOK / Math.max(full.w, full.h));
  const size = { w: Math.round(full.w * k), h: Math.round(full.h * k) };
  const models = await loadModels(dir);
  if (command === "find") {
    process.stdout.write(`${JSON.stringify(await find(models, full, size))}\n`);
    return;
  }
  const story = await cut(models, full, size, JSON.parse(given ?? "[]") as Subject[]);
  process.stderr.write(JSON.stringify(story));
}

if (isMainThread)
  main(process.argv.slice(2)).then(
    // The models' own threads would keep it open.
    () => {
      process.stdout.write("", () => process.stderr.write("", () => process.exit(0)));
    },
    (e: unknown) => {
      process.stderr.write(e instanceof Error ? e.message : String(e), () => process.exit(1));
    },
  );
else
  parentPort?.on("message", (job: Job) => {
    const out = layer(job);
    parentPort?.postMessage(out, [out.buffer as ArrayBuffer]);
  });
