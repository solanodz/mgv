// What a person sees while the browser installs: the Cutside mark, filling in from the colon to the
// play button as the download advances. In a pipe, in CI or in a narrow window it is plain lines.
import type { WriteStream } from "node:tty";
import { MARK, MARK_BOX, MARK_ROUND } from "@repo/tokens";

/** The published package, for the next steps; absent when this runs from the repo. */
export type Installed = { version: string; package: string };

export type SetupScreen = {
  progress: (fraction: number) => void;
  done: (browser: string) => Promise<void>;
  fail: (why: string) => void;
};

const FRAME_MS = 33;
/** One pass of the glint over the mark. */
const PASS_MS = 1100;
/** The least the mark takes to fill, so it is seen when there is nothing to download. */
const FILL_MS = 300;
/** The mark's size in characters. Each is two pixels tall, so its pixels are square. */
const COLUMNS = 25;
const LINES = 8;
/** With the words beside the mark; a narrower window gets them under it. */
const WIDE_COLUMNS = 72;
/** A narrower window than this would wrap the words and break the redraw. */
const MIN_COLUMNS = 46;

type Cell = { x: number; y: number; top: boolean; bottom: boolean; at: number };

/** How far a point is from a segment. */
function distance(px: number, py: number, a: readonly number[], b: readonly number[]): number {
  const [ax = 0, ay = 0] = a;
  const [bx = 0, by = 0] = b;
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/** Whether the mark has ink at a point of its own drawing. */
function inked(px: number, py: number): boolean {
  return MARK.some(({ points }) => {
    const edges = points.map((a, i) => [a, points[(i + 1) % points.length] ?? a] as const);
    const crossed = edges.filter(
      ([a, b]) =>
        a[1] > py !== b[1] > py && px < ((b[0] - a[0]) * (py - a[1])) / (b[1] - a[1]) + a[0],
    );
    return crossed.length % 2 === 1 || edges.some(([a, b]) => distance(px, py, a, b) <= MARK_ROUND);
  });
}

/** Whether at least half of a pixel is ink. */
function pixel(x: number, y: number): boolean {
  const [left, top, width, height] = MARK_BOX;
  const steps = 6;
  let ink = 0;
  for (let i = 0; i < steps * steps; i++) {
    const u = (x + ((i % steps) + 0.5) / steps) / COLUMNS;
    const v = (y + (Math.floor(i / steps) + 0.5) / steps) / (LINES * 2);
    if (inked(left + u * width, top + v * height)) ink++;
  }
  return ink * 2 >= steps * steps;
}

/** The characters with ink, in the order they fill: along the lean of the slashes. */
const CELLS: Cell[] = [];
for (let y = 0; y < LINES; y++) {
  for (let x = 0; x < COLUMNS; x++) {
    const top = pixel(x, y * 2);
    const bottom = pixel(x, y * 2 + 1);
    if (top || bottom) CELLS.push({ x, y, top, bottom, at: x + y * 0.43 });
  }
}
CELLS.sort((a, b) => a.at - b.at);
const FIRST = CELLS[0]?.at ?? 0;
const REACH = (CELLS.at(-1)?.at ?? 1) - FIRST;

const sgr = (codes: string, s: string) => `\x1b[${codes}m${s}\x1b[0m`;

export type Frame = {
  /** How much of the mark is filled, 0..1. */
  lit: number;
  /** Where the glint is on its way across, 0..1; at rest there is none. */
  glint?: number | undefined;
  /** The terminal's color depth, in bits: 1, 4, 8 or 24. */
  depth: number;
  /** Whether the words go beside the mark, or under it. */
  wide?: boolean;
  version?: string | undefined;
  status: string;
  detail: string;
};

/** One character of the mark, in the terminal's own ink. */
function character({ top, bottom }: Cell, color: boolean, dim: boolean): string {
  if (!color) return top && bottom ? "█" : top ? "▀" : "▄";
  // Filled backgrounds, not block characters: those leave a seam between lines in some
  // terminals. The empty half is the terminal's own ground, drawn over the ink.
  return sgr(dim ? "2;7" : "7", top && bottom ? " " : top ? "▄" : "▀");
}

/** The mark with its words, one string per line. */
export function frame(state: Frame): string[] {
  const { lit, glint, depth, wide = true, version, status, detail } = state;
  const color = depth > 1;
  const dim = (s: string) => (color && s ? sgr("2", s) : s);
  const on = Math.round(lit * CELLS.length);
  const mark = Array.from({ length: LINES }, () => Array.from({ length: COLUMNS }, () => " "));
  CELLS.forEach((cell, i) => {
    // It comes in from before the mark and leaves past it.
    const shines =
      glint !== undefined && Math.abs((cell.at - FIRST) / REACH - (glint * 1.4 - 0.2)) < 0.1;
    const row = mark[cell.y];
    if (!row) return;
    if (i < on) row[cell.x] = character(cell, color, shines);
    else row[cell.x] = shines ? "·" : dim("·");
  });
  const rows = mark.map((row) => row.join(""));
  const name = (color ? sgr("1", "cutside") : "cutside") + (version ? dim(`  ${version}`) : "");
  const line = dim("Motion graphics films from your own page.");
  if (!wide) return [...rows, "", name, line, "", status, dim(detail)].map((l) => `  ${l}`);
  const words = new Map([
    [0, name],
    [1, line],
    [6, status],
    [7, dim(detail)],
  ]);
  return rows.map((cells, row) => `  ${cells}    ${words.get(row) ?? ""}`);
}

/** What to do next. Each command is alone on its line, so it copies whole. */
export function nextSteps(pkg: string, depth: number): string[] {
  const dim = (s: string) => (depth > 1 ? sgr("2", s) : s);
  return [
    "",
    dim("  Add it to Claude Code"),
    `  claude mcp add cutside -- npx -y ${pkg}`,
    "",
    dim("  Then ask for your film"),
    "  Use Cutside to make a film from https://your-site.com",
    "",
    dim(`  Cursor or Codex: npmjs.com/package/${pkg}`),
    "",
  ];
}

function plain(out: NodeJS.WritableStream): SetupScreen {
  const say = (s: string) => out.write(`${s}\n`);
  let shown = -1;
  say("Installing the browser the tool renders with (about 140 MB, once)…");
  return {
    progress(fraction) {
      const step = Math.floor(fraction * 10);
      if (step <= shown) return;
      shown = step;
      say(`${String(step * 10)}%`);
    },
    done(browser) {
      say(`Ready. Add the tool to your agent and give it a landing page.\nBrowser: ${browser}`);
      return Promise.resolve();
    },
    fail(why) {
      console.error(`The browser could not be installed. ${why}`);
    },
  };
}

export function setupScreen(out: WriteStream, installed?: Installed): SetupScreen {
  const wide = out.columns >= WIDE_COLUMNS;
  // A frame taller than the window can't be drawn over itself.
  const fits = out.columns >= MIN_COLUMNS && out.rows > LINES + (wide ? 2 : 8);
  if (!out.isTTY || process.env.CI || process.env.TERM === "dumb" || !fits) return plain(out);

  const depth = out.getColorDepth();
  const start = performance.now();
  const glintNow = () => ((performance.now() - start) % PASS_MS) / PASS_MS;
  let target = 0;
  let lit = 0;
  let downloading = false;
  let last = "";

  const words = () => {
    if (!downloading) return { status: "Looking for the browser films are made with", detail: "" };
    if (target >= 1) return { status: "Unpacking the browser", detail: "Almost there" };
    return {
      status: "Getting the browser films are made with",
      detail: `${String(Math.floor(target * 100)).padStart(2)}%  of about 140 MB, only this once`,
    };
  };
  const draw = (glint: number | undefined, said = words()) => {
    const lines = frame({ lit, glint, depth, wide, version: installed?.version, ...said });
    const next = lines.map((l) => `${l}\x1b[K\n`).join("");
    if (next === last) return;
    out.write((last ? `\x1b[${String(lines.length)}A` : "") + next);
    last = next;
  };
  const tick = () => {
    const most = FRAME_MS / FILL_MS;
    lit += Math.min(most, target - lit);
    draw(glintNow());
  };
  // The downloader logs where it downloads from: a line of its own would push the frame down.
  const loud = { ...console };
  const mute = () => undefined;
  Object.assign(console, { log: mute, info: mute, debug: mute, warn: mute });
  // However it ends, the person gets their cursor back.
  const showCursor = () => out.write("\x1b[?25h");
  const interrupted = () => process.exit(130);
  process.once("exit", showCursor);
  process.once("SIGINT", interrupted);
  out.write("\x1b[?25l\n");
  tick();
  const timer = setInterval(tick, FRAME_MS);

  const stop = () => {
    clearInterval(timer);
    Object.assign(console, loud);
    process.off("SIGINT", interrupted);
    process.off("exit", showCursor);
    showCursor();
  };
  const wait = () => new Promise((resolve) => setTimeout(resolve, FRAME_MS));

  return {
    progress(fraction) {
      downloading = true;
      target = Math.max(target, Math.min(1, fraction));
    },
    async done() {
      const said = words();
      target = 1;
      while (lit < 0.999) await wait();
      clearInterval(timer);
      // The glint finishes its way across before the mark rests.
      for (let last = 0, now = glintNow(); now >= last; last = now, now = glintNow()) {
        draw(now, said);
        await wait();
      }
      lit = 1;
      draw(undefined, { status: "Ready", detail: "The browser is installed." });
      if (installed) out.write(nextSteps(installed.package, depth).join("\n") + "\n");
      else out.write("\n");
      stop();
    },
    fail(why) {
      draw(glintNow(), { status: "The browser could not be installed", detail: "" });
      stop();
      console.error(`\n  ${why}\n  Check your connection and run setup again.\n`);
    },
  };
}
