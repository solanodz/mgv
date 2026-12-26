// A film written as code, played through and measured every few frames. A still says what one
// frame holds; a film's flaws are between them. What is only passing (a word leaving the frame, a
// highlight halfway across a line) is the motion itself: a flaw is what holds.
import { renderFrames, type openBrowser, type selectComposition } from "@remotion/renderer";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cancelOf } from "./cancel.js";
import { screenshot } from "./reader.js";
import { onPort } from "./port.js";
import { chromiumOptions, INSPECT_LOG, type InspectFinding, type InspectReport } from "./sheet.js";

type Browser = Awaited<ReturnType<typeof openBrowser>>;
type Composition = Awaited<ReturnType<typeof selectComposition>>;

/** Frames between two looks: near enough that two in a row are a fifth of a second. */
export const EVERY = 6;

export type HeldFinding = InspectFinding & {
  /** The first frame it holds at, the last, and the one in the middle to look at it on. */
  from: number;
  to: number;
  at: number;
};

/** Pixels something may drift between two looks and still be holding: a slow camera, not an exit. */
const STILL = 8;
/** These are judged only on what holds: passing, they are how things move. */
const HOLDS = new Set(["cut", "ink", "behind", "safe"]);

const near = (a: InspectFinding, b: InspectFinding) =>
  !a.box ||
  !b.box ||
  (Math.abs(a.box.x - b.box.x) <= STILL &&
    Math.abs(a.box.y - b.box.y) <= STILL &&
    Math.abs(a.box.x + a.box.w - b.box.x - b.box.w) <= STILL &&
    Math.abs(a.box.y + a.box.h - b.box.y - b.box.h) <= STILL);

/**
 * The findings worth a fix, once each with the stretch they hold for: seen in two looks in a row,
 * and for a cut or an ink, without moving between them.
 */
export function heldFindings(reports: InspectReport[]): HeldFinding[] {
  const inOrder = [...reports].sort((a, b) => a.frame - b.frame);
  const held = new Map<string, HeldFinding>();
  // Faces, buttons and pictures that aren't the page's are wrong however briefly they show.
  const alone = new Set(["font", "button", "material"]);
  inOrder.forEach((r, i) => {
    const before = inOrder[i - 1];
    for (const f of r.findings) {
      const key = `${f.rule}:${f.item}`;
      const prior = before?.findings.find((b) => b.rule === f.rule && b.item === f.item);
      const holds = prior !== undefined && (!HOLDS.has(f.rule) || near(prior, f));
      if (!holds && !alone.has(f.rule)) continue;
      const was = held.get(key);
      if (was) was.to = r.frame;
      else
        held.set(key, {
          ...f,
          from: holds ? (before?.frame ?? r.frame) : r.frame,
          to: r.frame,
          at: r.frame,
        });
    }
  });
  return [...held.values()].map((f) => {
    const between = inOrder.filter(
      (r) =>
        r.frame >= f.from &&
        r.frame <= f.to &&
        r.findings.some((x) => x.rule === f.rule && x.item === f.item),
    );
    return { ...f, at: between[Math.floor(between.length / 2)]?.frame ?? f.at };
  });
}

/** Every look of a film: every few frames, and its last. */
export const looksOf = (total: number, every = EVERY) => {
  const frames: number[] = [];
  for (let f = 0; f < total; f += every) frames.push(f);
  if (frames.at(-1) !== total - 1) frames.push(total - 1);
  return frames;
};

/** Plays a code film and gives what the inspector said of each look, and its small pictures. */
export async function playCode({
  composition,
  serveUrl,
  inputProps,
  browser,
  frames,
  dir,
  longest = 480,
  signal,
}: {
  composition: Composition;
  serveUrl: string;
  inputProps: Record<string, unknown>;
  browser: Browser;
  frames: number[];
  /** Where each look is written, as look-0042.jpg. */
  dir: string;
  /** The longest side of each picture, in pixels. */
  longest?: number;
  signal?: AbortSignal | undefined;
}): Promise<{ reports: InspectReport[]; missed: number }> {
  mkdirSync(dir, { recursive: true });
  const reports = new Map<number, InspectReport>();
  // Nothing outlined: these pictures are to see the film, not its findings.
  const props = { ...composition.props, ...inputProps, outline: [] };
  await onPort((port) =>
    renderFrames({
      port,
      composition: { ...composition, props },
      inputProps: props,
      serveUrl,
      frames,
      outputDir: null,
      imageFormat: "jpeg",
      jpegQuality: 75,
      scale: longest / Math.max(composition.width, composition.height),
      muted: true,
      chromiumOptions,
      puppeteerInstance: browser,
      ...cancelOf(signal),
      onStart: () => undefined,
      onFrameUpdate: () => undefined,
      onFrameBuffer: (buffer, frame) => {
        writeFileSync(join(dir, lookFile(frame)), buffer);
      },
      onBrowserLog: (log) => {
        if (!log.text.startsWith(INSPECT_LOG)) return;
        const r = JSON.parse(log.text.slice(INSPECT_LOG.length)) as InspectReport;
        reports.set(r.frame, r);
      },
    }),
  );
  return {
    reports: [...reports.values()].sort((a, b) => a.frame - b.frame),
    missed: frames.filter((f) => !reports.has(f)).length,
  };
}

export const lookFile = (frame: number) => `look-${String(frame).padStart(4, "0")}.jpg`;

/** The frame looked at nearest to one asked for. */
export const nearest = (frames: number[], frame: number) =>
  frames.reduce((a, b) => (Math.abs(b - frame) < Math.abs(a - frame) ? b : a), frames[0] ?? 0);

const esc = (t: string) =>
  t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

/** Rows of looks on one picture, each with its time: how a film moves, for who can't play it. */
export async function strip(
  rows: { title: string; frames: number[] }[],
  { dir, fps, out, columns }: { dir: string; fps: number; out: string; columns: number },
): Promise<string> {
  const html = join(dir, "strip.html");
  writeFileSync(
    html,
    `<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:16px;background:#111;color:#eee;font:14px system-ui}
h2{font-size:15px;margin:12px 0 8px}div{display:grid;grid-template-columns:repeat(${String(columns)},1fr);gap:6px}
figure{margin:0}img{display:block;width:100%;outline:1px solid #555}figcaption{color:#999;font-size:12px;margin-top:2px}
</style>${rows
      .map(
        (r) =>
          `<h2>${esc(r.title)}</h2><div>${r.frames
            .map(
              (f) =>
                `<figure><img src="${lookFile(f)}"><figcaption>${(f / fps).toFixed(1)} s, frame ${String(f)}</figcaption></figure>`,
            )
            .join("")}</div>`,
      )
      .join("")}`,
  );
  await screenshot(html, out);
  return out;
}
