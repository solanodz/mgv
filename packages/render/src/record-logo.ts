import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, posix } from "node:path";
import { RenderInternals } from "@remotion/renderer";
import type { Page } from "puppeteer-core";

/** Frames a second the mark is sampled and recorded at: the film's own rate. */
const FPS = 30;
/** How long the mark is watched for a loop, at most. */
const WATCH_MS = 8000;
/** The recorded mark's side, in pixels. */
const SIDE = 512;

/**
 * Records the page's logo while it moves, when it does: an svg whose drawing changes over time
 * (cells lighting up, a gradient turning). It is sampled as the page draws it, the shortest
 * stretch that loops is kept, and each drawing is rendered on the page's ground into
 * videos/logo.mp4, which loops seamlessly. A mark that holds still records nothing (null).
 */
export async function recordLogo(page: Page, out: string): Promise<string | null> {
  const { samples, ground } = await page.evaluate(async (ms: number) => {
    const el = document.querySelector("[data-ax-logo]");
    if (!(el instanceof SVGSVGElement))
      return { samples: [] as { t: number; d: string }[], ground: "" };
    // The drawing as it is now, with the paint the page's CSS gives it.
    const draw = () => {
      const copy = el.cloneNode(true) as SVGSVGElement;
      const paint = (src: Element, dst: Element) => {
        const c = getComputedStyle(src);
        dst.removeAttribute("class");
        if (src !== el) {
          (dst as SVGElement).style.fill = c.fill;
          (dst as SVGElement).style.stroke = c.stroke;
          (dst as SVGElement).style.opacity = c.opacity;
        }
        [...src.children].forEach((k, i) => {
          const o = dst.children[i];
          if (o) paint(k, o);
        });
      };
      paint(el, copy);
      copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      copy.setAttribute("width", "100%");
      copy.setAttribute("height", "100%");
      copy.style.color = getComputedStyle(el).color;
      return copy.outerHTML;
    };
    let bg = "";
    for (let n: Element | null = document.body; n && !bg; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      if (c && c !== "rgba(0, 0, 0, 0)" && c !== "transparent") bg = c;
    }
    // Each drawing with the page's own time, read on its animation frames: a page's clock can
    // stall in a browser without a screen, so time comes from the page, not from the count.
    const out: { t: number; d: string }[] = [];
    const start = performance.now();
    await new Promise<void>((done) => {
      const tick = (now: number) => {
        const d = draw();
        if (out.at(-1)?.d !== d) out.push({ t: now - start, d });
        if (now - start < ms) requestAnimationFrame(tick);
        else done();
      };
      requestAnimationFrame(tick);
    });
    return { samples: out, ground: bg || "rgb(0, 0, 0)" };
  }, WATCH_MS);
  if (new Set(samples.map((s) => s.d)).size < 2) return null;
  // The drawing shown at a moment: the last one drawn before it.
  const at = (t: number) => {
    let d = samples[0]?.d ?? "";
    for (const s of samples) {
      if (s.t > t) break;
      d = s.d;
    }
    return d;
  };
  const frames = Array.from({ length: Math.floor((WATCH_MS / 1000) * FPS) }, (_, i) =>
    at((i * 1000) / FPS),
  );

  // The stretch after which the drawing comes round again, so the video loops on it. Samples
  // land a little off the page's own frames, so the turn is the offset where the drawings agree
  // most with the first second, not exactly.
  const window = FPS;
  // Measured from the first change: a mark can hold still a moment before its clock starts.
  const from = Math.max(0, frames.findIndex((d, i) => i > 0 && d !== frames[i - 1]) - 1);
  const moving = frames.slice(from);
  // How far apart two drawings are: the share of their parts (cells, paths) that differ. A
  // drawing sampled a frame off its twin differs in a few parts, not all of them.
  const parts = moving.map((d) => d.split("<").slice(1));
  const apart = (x: number, y: number) => {
    const a = parts[x] ?? [];
    const b = parts[y] ?? [];
    let n = 0;
    for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) n++;
    return n / Math.max(1, a.length, b.length);
  };
  // The turn: the offset, a second or more, where the drawings agree most with the first second.
  let period = moving.length;
  let best = Infinity;
  for (let k = FPS; k + window <= moving.length; k++) {
    let sum = 0;
    for (let i = 0; i < window; i++) sum += apart(k + i, i);
    if (sum / window < best - 0.005) {
      best = sum / window;
      period = k;
    }
  }
  if (best > 0.12) period = moving.length;
  frames.splice(0, from);

  const dir = join(out, "videos", "logo-frames");
  mkdirSync(dir, { recursive: true });
  const shot = await page.browser().newPage();
  try {
    await shot.setViewport({ width: SIDE, height: SIDE });
    for (let i = 0; i < period; i++) {
      await shot.setContent(
        `<html><body style="margin:0;background:${ground};width:${String(SIDE)}px;height:${String(SIDE)}px;display:grid;place-items:center">` +
          `<div style="width:80%;height:80%">${frames[i] ?? ""}</div></body></html>`,
      );
      await shot.screenshot({ path: join(dir, `${String(i).padStart(4, "0")}.png`) });
    }
  } finally {
    await shot.close();
  }
  const file = posix.join("videos", "logo.mp4");
  await RenderInternals.callFf({
    bin: "ffmpeg",
    args: [
      "-y",
      "-framerate",
      String(FPS),
      "-i",
      join(dir, "%04d.png"),
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "12",
      join(out, file),
    ],
    indent: false,
    logLevel: "error",
    binariesDirectory: null,
    cancelSignal: undefined,
  });
  rmSync(dir, { recursive: true, force: true });
  writeFileSync(
    join(out, "videos", "logo.json"),
    JSON.stringify({ seconds: period / FPS, ground }) + "\n",
  );
  return file;
}
