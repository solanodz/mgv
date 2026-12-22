// How alike a component's standalone copy looks to its picture from the page, and a picture of
// the copy itself. A low score has two causes: the copy lost its layout or its paint, or the
// page's picture caught the component in another state (a demo that animates itself, a menu
// open, a zoom). Only looking tells them apart, so the copy's own picture is kept for the agent.
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Browser, Page } from "puppeteer-core";

export type Likeness = {
  /** 0 to 1: the share of what either draws that the copy draws as the picture does. */
  score: number;
  /** The copy's size against the picture's, as width and height ratios. */
  size: [number, number];
};

/** Below this, the copy and the picture differ enough to be looked at side by side. */
export const LIKE = 0.9;

/** Renders each copy where it stands and compares it with its picture. */
export async function likeness(
  browser: Browser,
  dir: string,
  items: { html: string; png: string; copy?: string }[],
): Promise<(Likeness | null)[]> {
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
    const out: (Likeness | null)[] = [];
    for (const item of items) {
      try {
        await page.goto(pathToFileURL(resolve(dir, item.html)).href, { waitUntil: "networkidle0" });
        await page.evaluate(() => document.fonts.ready);
        const root = await page.$("body > div > :first-child");
        const copy = root ? await root.screenshot({ encoding: "base64" }) : null;
        if (!copy) {
          out.push(null);
          continue;
        }
        if (item.copy) writeFileSync(join(dir, item.copy), Buffer.from(copy, "base64"));
        const picture = readFileSync(join(dir, item.png)).toString("base64");
        out.push(await page.evaluate(compare, copy, picture));
      } catch {
        out.push(null);
      }
    }
    return out;
  } finally {
    await page.close();
  }
}

/**
 * Runs in the page. Both images are softened and shrunk to the same grid of about 2400 cells
 * (never under 6 pixels a cell, so the antialiased edge of a small button's letters doesn't
 * count), then compared cell by cell. What counts is how many cells differ clearly, out of the
 * cells where either image draws something: film grain or a faint glow stays under the bar, a
 * line in the wrong color or a block out of place goes over it. The copy may sit two cells off.
 */
async function compare(copyB64: string, pictureB64: string): Promise<Likeness> {
  const load = (b64: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        resolve(img);
      };
      img.onerror = reject;
      img.src = `data:image/png;base64,${b64}`;
    });
  const [copy, picture] = await Promise.all([load(copyB64), load(pictureB64)]);
  const CELLS = 2400;
  const CLEAR = 130; // summed over r, g and b, out of 765
  const SHIFT = 2;
  const cell = Math.max(6, Math.sqrt((picture.width * picture.height) / CELLS));
  const W = Math.max(4, Math.round(picture.width / cell));
  const H = Math.max(4, Math.round(picture.height / cell));
  const pixels = (img: HTMLImageElement) => {
    // Softened at full size first, then shrunk: the copy at the picture's scale, so a copy of
    // the wrong size shows as different.
    const full = document.createElement("canvas");
    full.width = picture.width;
    full.height = picture.height;
    const f = full.getContext("2d");
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true });
    if (!f || !g) return new Uint8ClampedArray(W * H * 4);
    f.fillStyle = "#808080";
    f.fillRect(0, 0, full.width, full.height);
    f.filter = `blur(${String(cell / 2)}px)`;
    f.drawImage(img, 0, 0);
    g.imageSmoothingQuality = "high";
    g.drawImage(full, 0, 0, W, H);
    return g.getImageData(0, 0, W, H).data;
  };
  const a = pixels(copy);
  const b = pixels(picture);
  const at = (p: Uint8ClampedArray, x: number, y: number, ch: number) =>
    p[(y * W + x) * 4 + ch] ?? 0;
  // The picture's ground: the middle two of its four corners.
  const ground = [0, 1, 2].map((ch) => {
    const v = [at(b, 0, 0, ch), at(b, W - 1, 0, ch), at(b, 0, H - 1, ch), at(b, W - 1, H - 1, ch)];
    v.sort((x, y) => x - y);
    return ((v[1] ?? 0) + (v[2] ?? 0)) / 2;
  });
  let best = 0;
  for (let dy = -SHIFT; dy <= SHIFT; dy++) {
    for (let dx = -SHIFT; dx <= SHIFT; dx++) {
      let off = 0;
      let drawn = 0;
      for (let y = SHIFT; y < H - SHIFT; y++) {
        for (let x = SHIFT; x < W - SHIFT; x++) {
          let d = 0;
          let n = 0;
          for (let ch = 0; ch < 3; ch++) {
            d += Math.abs(at(a, x - dx, y - dy, ch) - at(b, x, y, ch));
            n += Math.abs(at(b, x, y, ch) - (ground[ch] ?? 0));
          }
          if (d > CLEAR) off++;
          if (d > CLEAR || n > CLEAR) drawn++;
        }
      }
      best = Math.max(best, drawn === 0 ? 1 : 1 - off / drawn);
    }
  }
  return {
    score: Math.round(best * 100) / 100,
    size: [
      Math.round((copy.width / picture.width) * 100) / 100,
      Math.round((copy.height / picture.height) * 100) / 100,
    ],
  };
}

/**
 * What a component sat on, read from its picture's corners: the page's color under it may be a
 * video or a translucent layer, which no computed color says. Null unless three corners agree.
 */
export async function groundOf(page: Page, picture: string): Promise<string | null> {
  const b64 = readFileSync(picture).toString("base64");
  return page.evaluate(async (data: string) => {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = `data:image/png;base64,${data}`;
    });
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext("2d", { willReadFrequently: true });
    if (!g || img.width < 4 || img.height < 4) return null;
    g.drawImage(img, 0, 0);
    const px = (x: number, y: number) => [...g.getImageData(x, y, 1, 1).data].slice(0, 4);
    const corners = [
      px(1, 1),
      px(img.width - 2, 1),
      px(1, img.height - 2),
      px(img.width - 2, img.height - 2),
    ];
    for (const c0 of corners) {
      const near = corners.filter((c1) => c1.every((v, i) => Math.abs(v - (c0[i] ?? 0)) <= 16));
      if (near.length >= 3 && (c0[3] ?? 0) > 250) {
        return `rgb(${String(c0[0])}, ${String(c0[1])}, ${String(c0[2])})`;
      }
    }
    return null;
  }, b64);
}
