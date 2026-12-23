import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, posix } from "node:path";
import { RenderInternals } from "@remotion/renderer";
import type { ElementHandle, Page } from "puppeteer-core";

/** The film's rate: the clip is written at it, whatever rate the page painted at. */
const FPS = 30;
/** How long the element is watched playing on its own. */
const WATCH_MS = 6000;
/** How many frames a scroll through the element is recorded in: four seconds of film. */
const SCROLL_FRAMES = 120;
/** The longest that recording may take, in ms. */
const SCROLL_AT_MOST = 60_000;

/** A clip of something the page moves: a canvas drawing, a stream playing, a scroll scene. */
export type MovingClip = {
  file: string;
  seconds: number;
  w: number;
  h: number;
  /** "plays" when it moves on its own, "scroll" when the page moves it as it scrolls. */
  by: "plays" | "scroll";
};

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * Shows the element as the page draws it, every layer of it (a sky behind a grid), without the
 * controls and words the page lays over it: a film has no buttons, and says its own words.
 */
async function alone(handle: ElementHandle, on: boolean) {
  await handle
    .evaluate((el, show) => {
      document.getElementById("ax-moving-only")?.remove();
      for (const n of document.querySelectorAll("[data-ax-over]"))
        n.removeAttribute("data-ax-over");
      if (!show) return;
      const r = el.getBoundingClientRect();
      const over = (n: Element) => {
        const b = n.getBoundingClientRect();
        return b.right > r.left && b.left < r.right && b.bottom > r.top && b.top < r.bottom;
      };
      const words = (n: Element) =>
        [...n.childNodes].some((c) => c.nodeType === 3 && (c.textContent ?? "").trim() !== "");
      const area = (n: Element) => {
        const b = n.getBoundingClientRect();
        return b.width * b.height;
      };
      // A wrapper small next to the element (a form's box, a bar of links, a row of figures)
      // goes with what it holds: left on its own it is an empty shape.
      const outer = (n: Element) => {
        let top = n;
        for (let p = n.parentElement; p && p !== document.body; p = p.parentElement) {
          if (p.contains(el) || area(p) > area(el) * 0.3) break;
          top = p;
        }
        return top;
      };
      for (const n of document.body.querySelectorAll("*")) {
        if (n === el || el.contains(n)) continue;
        const inSvg = n.closest("svg") !== null;
        const control = !inSvg && n.matches("button,[role=button],input,select,textarea,a,nav");
        const said = inSvg ? n.matches("text") : words(n);
        if ((control || said) && over(n)) outer(n).setAttribute("data-ax-over", "");
      }
      const style = document.createElement("style");
      style.id = "ax-moving-only";
      style.textContent = "[data-ax-over]{visibility:hidden!important}";
      document.head.appendChild(style);
    }, on)
    .catch(() => undefined);
}

/** Writes frames, listed with how long each holds, into an mp4 at the film's rate. */
async function encode(
  dir: string,
  list: string[],
  out: string,
  file: string,
  crop: string | null,
): Promise<void> {
  writeFileSync(join(dir, "list.txt"), list.join("\n") + "\n");
  await RenderInternals.callFf({
    bin: "ffmpeg",
    args: [
      "-y",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      join(dir, "list.txt"),
      ...(crop ? ["-vf", crop] : []),
      // Remotion's ffmpeg has no fps filter: the rate is the output's, each frame held.
      "-r",
      String(FPS),
      "-fps_mode",
      "cfr",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "14",
      join(out, file),
    ],
    indent: false,
    logLevel: "error",
    binariesDirectory: null,
    cancelSignal: undefined,
  });
}

/** The element playing on its own, as the browser paints it, cropped to it. */
async function recordPlaying(
  page: Page,
  handle: ElementHandle,
  out: string,
  name: string,
  log: (line: string) => void,
): Promise<MovingClip | null> {
  await handle.evaluate((el) => {
    el.scrollIntoView({ block: "center" });
  });
  await wait(500);
  const box = await handle.boundingBox();
  const view = page.viewport();
  if (!box || !view) return null;
  // What of it is on screen: a canvas taller than the window is recorded where it shows.
  const x = Math.max(0, box.x);
  const y = Math.max(0, box.y);
  const w = Math.min(view.width, box.x + box.width) - x;
  const h = Math.min(view.height, box.y + box.height) - y;
  if (w < 40 || h < 40) return null;

  const cdp = await page.createCDPSession();
  const frames: { data: string; t: number }[] = [];
  cdp.on(
    "Page.screencastFrame",
    (f: { data: string; sessionId: number; metadata: { timestamp?: number } }) => {
      frames.push({ data: f.data, t: f.metadata.timestamp ?? performance.now() / 1000 });
      void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => undefined);
    },
  );
  // Frames in the window's own pixels, so the element's box crops them as it is.
  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: 92,
    maxWidth: view.width,
    maxHeight: view.height,
    everyNthFrame: 1,
  });
  await wait(WATCH_MS);
  await cdp.send("Page.stopScreencast").catch(() => undefined);
  await cdp.detach().catch(() => undefined);

  const first = frames[0]?.t ?? 0;
  const seconds = (frames.at(-1)?.t ?? first) - first;
  // A canvas that painted once and held still is a picture, or moves only with the scroll.
  if (frames.length < 10 || seconds < 1 || new Set(frames.map((f) => f.data)).size < 3) {
    log(
      `${name}: holds still on its own (${String(frames.length)} paints over ${seconds.toFixed(1)} s)`,
    );
    return null;
  }
  const dir = join(out, "videos", `${name}-frames`);
  mkdirSync(dir, { recursive: true });
  const file = posix.join("videos", `${name}.mp4`);
  try {
    const list: string[] = [];
    frames.forEach((f, i) => {
      const jpg = `${String(i).padStart(5, "0")}.jpg`;
      writeFileSync(join(dir, jpg), Buffer.from(f.data, "base64"));
      const next = frames[i + 1]?.t ?? f.t + 1 / FPS;
      list.push(`file '${jpg}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
    });
    const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);
    await encode(
      dir,
      list,
      out,
      file,
      `crop=${String(even(w))}:${String(even(h))}:${String(Math.round(x))}:${String(Math.round(y))}`,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return {
    file,
    seconds: Math.round(seconds * 10) / 10,
    w: Math.round(w),
    h: Math.round(h),
    by: "plays",
  };
}

/**
 * The element as the page moves it while it scrolls past (a hero whose grid opens, a scene that
 * plays with the scroll): the page is scrolled through its stretch a step a frame, and the
 * element pictured at each step.
 */
async function recordScrolled(
  page: Page,
  handle: ElementHandle,
  out: string,
  name: string,
  log: (line: string) => void,
): Promise<MovingClip | null> {
  // The stretch of scroll it plays over: the track a sticky element holds in, or its own way
  // across the window.
  const range = await handle.evaluate((el) => {
    const vh = window.innerHeight;
    const top = (n: Element) => n.getBoundingClientRect().top + window.scrollY;
    let track: Element = el;
    for (let n: Element | null = el; n && n !== document.body; n = n.parentElement)
      if (getComputedStyle(n).position === "sticky") {
        track = n.parentElement ?? n;
        break;
      }
    const t = top(track);
    const h = track.getBoundingClientRect().height;
    const max = document.documentElement.scrollHeight - vh;
    const from = Math.max(0, track === el ? t - vh * 0.6 : t);
    const to = Math.min(max, track === el ? t + h * 0.4 : t + h - vh);
    return { from, to };
  });
  if (range.to - range.from < 120) {
    log(`${name}: no stretch of scroll to record it over`);
    return null;
  }
  const dir = join(out, "videos", `${name}-frames`);
  mkdirSync(dir, { recursive: true });
  const file = posix.join("videos", `${name}.mp4`);
  const shots: Buffer[] = [];
  let size = { w: 0, h: 0 };
  const started = performance.now();
  try {
    for (let i = 0; i < SCROLL_FRAMES; i++) {
      // Each step waits for the page to draw: one that draws this slowly keeps its picture.
      if (i === 4 && ((performance.now() - started) / i) * SCROLL_FRAMES > SCROLL_AT_MOST) {
        log(`${name}: the page draws too slowly here to record it as it scrolls`);
        return null;
      }
      const y = range.from + ((range.to - range.from) * i) / (SCROLL_FRAMES - 1);
      await page.evaluate((to) => {
        window.scrollTo(0, to);
      }, y);
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
      const box = await handle.boundingBox();
      if (box) size = { w: Math.round(box.width), h: Math.round(box.height) };
      const png = await handle.screenshot({ type: "png" }).catch(() => null);
      if (png) shots.push(Buffer.from(png));
    }
    if (shots.length < SCROLL_FRAMES / 2 || new Set(shots.map((s) => s.length)).size < 6) {
      log(`${name}: doesn't change as the page scrolls either`);
      return null;
    }
    const list: string[] = [];
    shots.forEach((s, i) => {
      const png = `${String(i).padStart(5, "0")}.png`;
      writeFileSync(join(dir, png), s);
      list.push(`file '${png}'`, `duration ${(1 / FPS).toFixed(4)}`);
    });
    // Pictures of an element can differ by a pixel as it moves: all are scaled to the first.
    const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);
    await encode(dir, list, out, file, `scale=${String(even(size.w))}:${String(even(size.h))}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return {
    file,
    seconds: Math.round((shots.length / FPS) * 10) / 10,
    w: size.w,
    h: size.h,
    by: "scroll",
  };
}

/**
 * Records an element the page moves (a canvas it draws on, a video streamed without a file)
 * into videos/<name>.mp4, alone, without what the page lays over it. First as it plays on its
 * own; if it holds still, as it moves while the page scrolls past. One that moves neither way
 * records nothing (null): its picture is enough.
 */
export async function recordMoving(
  page: Page,
  handle: ElementHandle,
  out: string,
  name: string,
  log: (line: string) => void = () => undefined,
): Promise<MovingClip | null> {
  const scrollY = await page.evaluate(() => window.scrollY);
  await alone(handle, true);
  try {
    return (
      (await recordPlaying(page, handle, out, name, log)) ??
      (await recordScrolled(page, handle, out, name, log))
    );
  } finally {
    await alone(handle, false);
    await page.evaluate((y) => {
      window.scrollTo(0, y);
    }, scrollY);
  }
}
