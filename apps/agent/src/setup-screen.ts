// What a person sees while the browser installs: the mgv mark, its cells lighting up from the
// bottom as the download advances. In a pipe, in CI or in a narrow window it is plain lines.
import type { WriteStream } from "node:tty";
import { LOGO_GRID, LOGO_REST, logoLayers } from "@repo/tokens";

/** The published package, for the next steps; absent when this runs from the repo. */
export type Installed = { version: string; package: string };

export type SetupScreen = {
  progress: (fraction: number) => void;
  done: (browser: string) => Promise<void>;
  fail: (why: string) => void;
};

const FRAME_MS = 33;
/** One turn of the light. */
const TURN_MS = 800;
/** The least the mark takes to fill, so it is seen when there is nothing to download. */
const FILL_MS = 300;
/** The light's way back to where it rests. */
const SETTLE_MS = 300;
const CELLS = LOGO_GRID * LOGO_GRID;
/** With the words beside the mark; a narrower window gets them under it. */
const WIDE_COLUMNS = 72;
/** A narrower window than this would wrap the words and break the redraw. */
const MIN_COLUMNS = 46;

/** The order the cells light in: from the bottom, scattered. It never changes. */
const ORDER = Array.from({ length: CELLS }, (_, i) => {
  const row = Math.floor(i / LOGO_GRID);
  const scatter = ((i * 7919 + 13) % 101) / 101;
  return { i, at: LOGO_GRID - row + scatter * 2.2 };
}).sort((a, b) => a.at - b.at);
const RANK = new Map(ORDER.map(({ i }, rank) => [i, rank]));

/** Page blue, rules red, person green, at the depth the terminal has. Readable on both grounds. */
const INKS: Record<number, readonly [string, string, string]> = {
  24: ["38;2;84;160;235", "38;2;236;98;120", "38;2;52;190;110"],
  8: ["38;5;75", "38;5;204", "38;5;78"],
  4: ["94", "91", "92"],
};

const sgr = (codes: string, s: string) => `\x1b[${codes}m${s}\x1b[0m`;

export type Frame = {
  /** How much of the mark is lit, 0..1. */
  lit: number;
  /** Where the light comes from, in radians. */
  angle: number;
  /** The terminal's color depth, in bits: 1, 4, 8 or 24. */
  depth: number;
  /** Whether the words go beside the mark, or under it. */
  wide?: boolean;
  version?: string | undefined;
  status: string;
  detail: string;
};

/**
 * The mark with its words, one string per line. A terminal's character is twice as tall as wide,
 * so a square is three columns by a line and a half, with half a line and one column between.
 */
export function frame(state: Frame): string[] {
  const { lit, angle, depth, wide = true, version, status, detail } = state;
  const inks = INKS[depth];
  const dim = (s: string) => (inks && s ? sgr("2", s) : s);
  const on = Math.round(lit * CELLS);
  const mark: string[] = [];
  const layers = logoLayers(angle);
  for (let y = 0; y < LOGO_GRID; y++) {
    const top: string[] = [];
    const bottom: string[] = [];
    for (let x = 0; x < LOGO_GRID; x++) {
      const i = y * LOGO_GRID + x;
      const ink = inks?.[layers[i] ?? 0];
      if ((RANK.get(i) ?? 0) >= on) {
        top.push(dim(" . "));
        bottom.push("   ");
      } else if (ink) {
        // Filled backgrounds, not block characters: those leave a seam between lines in some
        // terminals. The lower half is the terminal's own ground, drawn over the ink.
        top.push(sgr(`7;${ink}`, "   "));
        bottom.push(sgr(`7;${ink}`, "▄▄▄"));
      } else {
        top.push("███");
        bottom.push("▀▀▀");
      }
    }
    mark.push(top.join(" "), bottom.join(" "));
  }
  const name = (inks ? sgr("1", "mgv") : "mgv") + (version ? dim(`  ${version}`) : "");
  const line = dim("Motion graphics films from your own page.");
  if (!wide) return [...mark, "", name, line, "", status, dim(detail)].map((l) => `  ${l}`);
  const words = new Map([
    [0, name],
    [1, line],
    [9, status],
    [10, dim(detail)],
  ]);
  return mark.map((cells, row) => `  ${cells}     ${words.get(row) ?? ""}`);
}

/** What to do next. Each command is alone on its line, so it copies whole. */
export function nextSteps(pkg: string, depth: number): string[] {
  const dim = (s: string) => (depth > 1 ? sgr("2", s) : s);
  return [
    "",
    dim("  Add it to Claude Code"),
    `  claude mcp add mgv -- npx -y ${pkg}`,
    "",
    dim("  Then ask for your film"),
    "  Use mgv to make a film from https://your-site.com",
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

const easeOut = (t: number) => 1 - (1 - t) ** 3;

export function setupScreen(out: WriteStream, installed?: Installed): SetupScreen {
  const wide = out.columns >= WIDE_COLUMNS;
  // A frame taller than the window can't be drawn over itself.
  const fits = out.columns >= MIN_COLUMNS && out.rows > LOGO_GRID * 2 + (wide ? 2 : 8);
  if (!out.isTTY || process.env.CI || process.env.TERM === "dumb" || !fits) return plain(out);

  const depth = out.getColorDepth();
  const start = performance.now();
  const angleNow = () => LOGO_REST + ((performance.now() - start) / TURN_MS) * Math.PI * 2;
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
  const draw = (angle: number, said = words()) => {
    const lines = frame({ lit, angle, depth, wide, version: installed?.version, ...said });
    const next = lines.map((l) => `${l}\x1b[K\n`).join("");
    if (next === last) return;
    out.write((last ? `\x1b[${String(lines.length)}A` : "") + next);
    last = next;
  };
  const tick = () => {
    const most = FRAME_MS / FILL_MS;
    lit += Math.min(most, target - lit);
    draw(angleNow());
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
      // The light goes on around to where it rests, slowing down.
      const turn = Math.PI * 2;
      const from = angleNow();
      const rest = LOGO_REST + Math.ceil((from - LOGO_REST) / turn + 0.25) * turn;
      const began = performance.now();
      for (let t = 0; t < 1; await wait()) {
        t = Math.min(1, (performance.now() - began) / SETTLE_MS);
        draw(from + (rest - from) * easeOut(t), said);
      }
      lit = 1;
      draw(LOGO_REST, { status: "Ready", detail: "The browser is installed." });
      if (installed) out.write(nextSteps(installed.package, depth).join("\n") + "\n");
      else out.write("\n");
      stop();
    },
    fail(why) {
      draw(angleNow(), { status: "The browser could not be installed", detail: "" });
      stop();
      console.error(`\n  ${why}\n  Check your connection and run setup again.\n`);
    },
  };
}
