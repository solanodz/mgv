// Extraction: everything a landing page is made of, so a video can be built from the page itself
// rather than from our components. Writes a folder:
//   dna.json         every measure below, with paths to the files
//   screens/         the first screen and each section band, at 2x
//   components/      the page's own components: a PNG and standalone HTML each (computed styles inlined)
//   fonts/           the page's own font files, for the families it uses
//   images/ svgs/ videos/  the media it shows
// The board (board.ts) draws it all on one page.
import { createHash } from "node:crypto";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { extname, join, posix } from "node:path";
import type { ElementHandle, HTTPResponse, Page } from "puppeteer-core";
import {
  hoverStyles,
  inkOnGrounds,
  inventory,
  revealStates,
  runningAnimations,
  snapshot,
} from "./extract-page.js";
import { groundOf, likeness } from "./fidelity.js";
import { goOn } from "./cancel.js";
import { covered, weightRange } from "./font-axes.js";
import { PlainError } from "./plain-error.js";
import { assertPublicUrl, guardPage, publicFetch } from "./public-url.js";
import { launch, measure } from "./reader.js";
import { recordLogo } from "./record-logo.js";
import { recordMoving, type MovingClip } from "./record-moving.js";
import { readingFolder, takeReading } from "./swap.js";

/** The longest an extraction may take, start to end. */
const EXTRACT_DEADLINE = 8 * 60_000;
/** Past this, no more components are captured: what was read is worth more than all of it, late. */
const COMPONENTS_WITHIN = 4 * 60_000;

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const hash = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 10);
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

type Anim = Awaited<ReturnType<typeof runningAnimations>>[number];
type Inventory = ReturnType<typeof inventory>;

/** Pulls `@name { ... }` blocks out of CSS text, braces balanced. */
function blocks(css: string, at: RegExp): { head: string; body: string }[] {
  const out: { head: string; body: string }[] = [];
  for (const m of css.matchAll(at)) {
    const start = css.indexOf("{", m.index);
    if (start < 0) continue;
    let depth = 0;
    let i = start;
    for (; i < css.length; i++) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}" && --depth === 0) break;
    }
    out.push({ head: css.slice(m.index, start).trim(), body: css.slice(start + 1, i).trim() });
  }
  return out;
}

async function download(
  url: string,
  file: string,
  referer: string,
  maxBytes = 12_000_000,
): Promise<boolean> {
  try {
    const res = await publicFetch(url, { headers: { "User-Agent": UA, Referer: referer } });
    if (!res?.ok) return false;
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > maxBytes) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > maxBytes) return false;
    writeFileSync(file, buf);
    return true;
  } catch {
    return false;
  }
}

/** An address as the page wrote it, whole; null when it isn't one, and that file is left out. */
export const addressOf = (raw: string, base: string): string | null => {
  try {
    return new URL(raw, base).href;
  } catch {
    return null;
  }
};

const extOf = (url: string, fallback: string) => {
  const e = extname(new URL(addressOf(url, "http://x/") ?? "http://x/").pathname)
    .toLowerCase()
    .replace(".", "");
  return /^(png|jpe?g|webp|avif|gif|svg|mp4|webm|mov|woff2?|ttf|otf)$/.test(e) ? e : fallback;
};

async function scrollThrough(page: Page, onStep: () => Promise<void>) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 450) {
    await page.evaluate((top) => {
      scrollTo(0, top);
    }, y);
    await wait(260);
    await onStep();
  }
  await wait(600);
}

/**
 * Scrolls to `y` and waits for the page to get there: smooth-scrolling pages animate the
 * scroll, and a bar's state read before it lands belongs to the previous position.
 */
async function settleAt(page: Page, y: number): Promise<void> {
  await page.evaluate(async (to) => {
    scrollTo(0, to);
    let last = -1;
    let still = 0;
    for (let i = 0; i < 40 && still < 4; i++) {
      await new Promise((r) => setTimeout(r, 75));
      still = scrollY === last ? still + 1 : 0;
      last = scrollY;
    }
  }, y);
  // Then whatever the bar does on arriving (slide, fade, turn solid) plays out.
  await new Promise((r) => setTimeout(r, 600));
}

/** In the page: how much text a bar shows, and whether something solid covers it. */
function barState(id: string): { text: number; solid: boolean } {
  const el = document.querySelector(`[data-ax-id="${id}"]`);
  if (!el) return { text: 0, solid: false };
  const seen = (e: Element) => {
    let o = 1;
    for (let x: Element | null = e; x; x = x.parentElement)
      o *= parseFloat(getComputedStyle(x).opacity);
    return o > 0.1 && getComputedStyle(e).visibility !== "hidden";
  };
  let text = 0;
  for (const e of el.querySelectorAll("*")) {
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())) continue;
    const r = e.getBoundingClientRect();
    // Only on screen: a bar that slid away when the page scrolled shows nothing.
    if (r.width >= 1 && r.height >= 1 && r.bottom > 0 && r.top < innerHeight && seen(e)) text++;
  }
  const box = el.getBoundingClientRect();
  const solid = [el, ...el.querySelectorAll("*")].some((e) => {
    const r = e.getBoundingClientRect();
    if (r.width * r.height < box.width * box.height * 0.8) return false;
    const bg = getComputedStyle(e).backgroundColor;
    if (bg === "transparent") return false;
    const alpha =
      /\/\s*([\d.]+%?)\s*\)$/.exec(bg)?.[1] ??
      /^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/.exec(bg)?.[1] ??
      "1";
    const a = alpha.endsWith("%") ? parseFloat(alpha) / 100 : parseFloat(alpha);
    return a > 0.9;
  });
  return { text, solid };
}

/** In the page: its words, without the ones a cookie notice lays over it. */
function pageWords(): string {
  const notices = [
    ...document.querySelectorAll<HTMLElement>(
      "[id*=cookie i], [class*=cookie i], [id*=consent i], [class*=consent i], [aria-label*=cookie i], [aria-label*=consent i]",
    ),
  ].filter((e) => {
    // Only what is laid over the page: a section that sells cookies is the page.
    if (e === document.body || e === document.documentElement || e.innerText.length > 2500)
      return false;
    for (let x: Element | null = e; x && x !== document.body; x = x.parentElement)
      if (/fixed|sticky/.test(getComputedStyle(x).position)) return true;
    return e.getAttribute("role") === "dialog";
  });
  const was = notices.map((e) => e.style.display);
  for (const e of notices) e.style.setProperty("display", "none", "important");
  const text = document.body.innerText;
  notices.forEach((e, i) => {
    e.style.display = was[i] ?? "";
  });
  return text;
}

/** What may be wrong with a page that opened: it is read all the same, and the person is told. */
export function doubts(p: {
  asked: string;
  landed: string;
  password: boolean;
  words: string;
}): string[] {
  const place = (u: string) => {
    const { hostname, pathname, search } = new URL(u);
    return `${hostname.replace(/^www\./, "")}${pathname.replace(/\/$/, "")}${search}`;
  };
  const letters = p.words.replace(/\s+/g, "").length;
  return [
    ...(place(p.asked) !== place(p.landed)
      ? [`It opened ${p.landed}, not the address that was asked for.`]
      : []),
    ...(p.password ? ["It asks for a password: this may be a login, not the page."] : []),
    ...(letters < 80
      ? [
          letters === 0
            ? "It shows no words at all."
            : `It shows very few words: "${p.words.replace(/\s+/g, " ").trim()}".`,
        ]
      : []),
  ];
}

export type ExtractOptions = {
  signal?: AbortSignal | undefined;
  /** What else is made in the folder before it takes the place of the last reading. */
  finish?: (dna: Dna, dir: string) => Promise<unknown>;
};

/**
 * Reads a page into `dest`. What was read there before stays until the new reading is whole: a
 * page that doesn't open, or stops halfway, changes nothing.
 */
export async function extract(
  url: string,
  dest: string,
  log: (line: string) => void = () => undefined,
  { signal, finish }: ExtractOptions = {},
): Promise<Dna> {
  await assertPublicUrl(url);
  const out = readingFolder(dest);
  try {
    const dna = await readInto(url, out, log, signal);
    await finish?.(dna, out);
    goOn(signal);
    takeReading(out, dest);
    log(`Wrote ${join(dest, "dna.json")}`);
    return dna;
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

async function readInto(
  url: string,
  out: string,
  log: (line: string) => void,
  signal?: AbortSignal,
) {
  goOn(signal);
  const browser = await launch({ graphics: true });
  // A page that never settles (a script in a loop, a request that never answers) can't hold the
  // extraction, nor leave a browser running: past the deadline the browser is closed under it,
  // and what was waiting on it fails with the reason.
  const deadlineState = { late: false };
  const deadline = setTimeout(() => {
    deadlineState.late = true;
    browser.process()?.kill("SIGKILL");
  }, EXTRACT_DEADLINE);
  const stop = () => browser.process()?.kill("SIGKILL");
  signal?.addEventListener("abort", stop, { once: true });
  try {
    goOn(signal);
    const page = await browser.newPage();
    await guardPage(page);
    // An alert() holds the page until someone answers it, and no one is there to.
    page.on("dialog", (d) => {
      void d.dismiss().catch(() => undefined);
    });
    await page.setUserAgent({ userAgent: UA });
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
    const css: { url: string; text: string }[] = [];
    page.on("response", (r: HTTPResponse) => {
      if (r.request().resourceType() === "stylesheet")
        r.text()
          .then((text) => css.push({ url: r.url(), text }))
          .catch(() => undefined);
    });

    log(`Opening ${url}`);
    // What the address itself answers with: a PDF never becomes a page, and only fails to open.
    const answered = { type: "" };
    page.on("response", (r: HTTPResponse) => {
      if (r.request().isNavigationRequest() && r.frame() === page.mainFrame())
        answered.type = (r.headers()["content-type"] ?? "").split(";")[0]?.trim() ?? "";
    });
    const refuseType = () => {
      if (answered.type && !/^(text\/html|application\/xhtml\+xml)$/i.test(answered.type))
        throw new PlainError(
          `${url} is not a web page: it answered with ${answered.type}. Ask the person for the address of the page itself.`,
        );
    };
    const response = await page
      .goto(url, { waitUntil: "load", timeout: 60_000 })
      .catch((e: unknown) => {
        refuseType();
        throw e;
      });
    // An error page reads like any other: refuse it rather than make a film of a 404.
    const status = response?.status() ?? 200;
    if (status >= 400) {
      throw new PlainError(`${url} answered ${String(status)}: there is no page there to extract.`);
    }
    refuseType();
    // Entrance animations run now: catch them before they end.
    const anims: Anim[] = [...(await page.evaluate(runningAnimations))];
    await page.waitForNetworkIdle({ idleTime: 500, timeout: 8000 }).catch(() => undefined);
    anims.push(...(await page.evaluate(runningAnimations)));
    await page.screenshot({ path: join(out, "screens", "first-screen.png") });

    // Reveals: where things below the fold sit before and after they scroll into view.
    log("Scrolling for reveals and motion");
    const before = await page.evaluate(revealStates);
    await scrollThrough(page, async () => {
      anims.push(...(await page.evaluate(runningAnimations)));
    });
    const after = await page.evaluate(revealStates);
    await page.evaluate(() => {
      scrollTo(0, 0);
    });
    await wait(800);

    log("Measuring tokens, type, media and components");
    const content = await page.evaluate(measure);
    const inv: Inventory = await page.evaluate(inventory);
    // Which ink the page sets on which ground, read from what is under each text.
    const inks = await page.evaluate(inkOnGrounds);
    // Every word the page shows, after its reveals: what a film may say.
    const words = await page.evaluate(pageWords);
    writeFileSync(join(out, "text.txt"), words);
    const warnings = doubts({
      asked: url,
      landed: page.url(),
      password: await page.evaluate(() =>
        [...document.querySelectorAll("input[type=password]")].some(
          (e) => e.getBoundingClientRect().width > 0,
        ),
      ),
      words,
    });
    for (const w of warnings) log(w);
    const styleTags = await page.evaluate(() =>
      [...document.querySelectorAll("style")].map((s) => s.textContent),
    );
    for (const t of styleTags) if (t) css.push({ url, text: t });

    // ── Motion ──
    const seen = new Set<string>();
    const motion = anims.filter((a) => {
      const k = `${a.type}|${a.name}|${a.target}|${String(a.duration)}`;
      if (seen.has(k) || a.duration === 0) return false;
      seen.add(k);
      return true;
    });
    const vh = 900;
    const afterMap = new Map(after.map((a) => [a.key, a]));
    const revealCounts = new Map<string, number>();
    for (const b of before) {
      const a = afterMap.get(b.key);
      if (!a || b.top < vh) continue;
      if (
        b.opacity === a.opacity &&
        b.transform === a.transform &&
        b.filter === a.filter &&
        b.clip === a.clip
      )
        continue;
      const k = JSON.stringify({
        from: { opacity: b.opacity, transform: b.transform, filter: b.filter, clip: b.clip },
        to: { opacity: a.opacity, transform: a.transform, filter: a.filter, clip: a.clip },
      });
      revealCounts.set(k, (revealCounts.get(k) ?? 0) + 1);
    }
    const reveals = [...revealCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([k, n]) => ({ ...(JSON.parse(k) as object), count: n }));
    const allCss = css.map((c) => c.text).join("\n");
    const keyframes = blocks(allCss, /@(?:-webkit-)?keyframes\s+[\w-]+/g)
      .filter((b, i, arr) => arr.findIndex((x) => x.head === b.head) === i)
      .slice(0, 50)
      .map((b) => ({
        name: b.head.replace(/@(-webkit-)?keyframes\s+/, ""),
        css: b.body.slice(0, 1200),
      }));
    const count = (re: RegExp) => {
      const m = new Map<string, number>();
      for (const x of allCss.matchAll(re)) m.set(x[0], (m.get(x[0]) ?? 0) + 1);
      return [...m.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12)
        .map(([v, n]) => ({ value: v, count: n }));
    };
    const easings = count(
      /cubic-bezier\([^)]+\)|steps\([^)]+\)|\b(ease-in-out|ease-out|ease-in|linear)\b/g,
    );
    const durations = count(
      /(?<=(?:transition|animation)(?:-duration)?:[^;{}]*?)\b\d*\.?\d+m?s\b/g,
    );

    // ── Fonts: the files behind the families the page sets text in ──
    log("Downloading the page's fonts");
    const used = new Set(inv.type.map((t) => t.family).filter((f): f is string => !!f));
    // Icon fonts draw words as pictures ("arrow_outward"): their families count as well as the
    // ones the measured type uses, or a copied button shows the word.
    for (const f of await page.evaluate(() => {
      const out = new Set<string>();
      for (const el of document.querySelectorAll("body *")) {
        // Text of its own, or drawn by ::before or ::after (where icon fonts often put it).
        const drawn = ["::before", "::after"].some((w) =>
          /^["']./.test(getComputedStyle(el, w).content),
        );
        if (!drawn && ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim()))
          continue;
        const first = getComputedStyle(el)
          .fontFamily.split(",")[0]
          ?.trim()
          .replace(/^["']|["']$/g, "");
        if (first) out.add(first);
      }
      return [...out];
    }))
      used.add(f);
    const faces: {
      family: string;
      weight: string;
      style: string;
      file: string;
      source: string;
      unicodeRange?: string;
    }[] = [];
    // What the page writes with: a family split by script ships one file per subset, and only the
    // ones with letters of this page matter. Latin always comes: the film's own marks are in it.
    const letters = new Set(
      Array.from(words, (c) => c.codePointAt(0) ?? 0).filter((c) => c > 0x20),
    );
    const found: {
      family: string;
      weight: string;
      style: string;
      source: string;
      range?: string;
      latin: boolean;
      uses: number;
    }[] = [];
    for (const c of css) {
      for (const b of blocks(c.text, /@font-face/g)) {
        const family = /font-family:\s*["']?([^"';]+)["']?/.exec(b.body)?.[1]?.trim();
        if (!family || !used.has(family)) continue;
        const said = /unicode-range:\s*([^;]+)/.exec(b.body)?.[1]?.trim();
        const range = said && /^[u+0-9a-f?,\s-]+$/i.test(said) ? said : undefined;
        const latin = !range || covered(range, [0x61]) > 0;
        const uses = range ? covered(range, letters) : letters.size;
        if (!latin && uses === 0) continue;
        const weight = /font-weight:\s*([^;]+)/.exec(b.body)?.[1]?.trim() ?? "400";
        const style = /font-style:\s*([^;]+)/.exec(b.body)?.[1]?.trim() ?? "normal";
        const src = [
          ...b.body.matchAll(
            /url\(["']?([^"')]+)["']?\)\s*format\(["']?(woff2|woff|truetype|opentype)/g,
          ),
        ];
        const best = src.find((s) => s[2] === "woff2") ?? src[0] ?? null;
        const raw = best?.[1] ?? /url\(["']?([^"')]+)["']?\)/.exec(b.body)?.[1];
        if (!raw || raw.startsWith("data:")) continue;
        // Written wrong in the page's own styles, the browser doesn't load it either.
        const abs = addressOf(raw, c.url);
        if (!abs || found.some((f) => f.source === abs)) continue;
        found.push({
          family,
          weight,
          style,
          source: abs,
          latin,
          uses,
          ...(range ? { range } : {}),
        });
      }
    }
    // A script of thousands of letters comes in a hundred files: the ones this page uses most.
    const wanted = [
      ...found.filter((f) => f.latin).slice(0, 24),
      ...found
        .filter((f) => !f.latin)
        .sort((a, b) => b.uses - a.uses)
        .slice(0, 40),
    ];
    for (const f of wanted) {
      // Its subset is in its name, or the files of one family would write over each other.
      const subset = f.range && !f.latin ? `-${hash(f.range).slice(0, 6)}` : "";
      const file = posix.join(
        "fonts",
        `${slug(f.family) || hash(f.family)}-${slug(f.weight)}-${slug(f.style)}${subset}.${extOf(f.source, "woff2")}`,
      );
      if (!(await download(f.source, join(out, file), url))) continue;
      // A variable file covers every weight on its axis, whatever the page declared.
      const axis = weightRange(readFileSync(join(out, file)));
      faces.push({
        family: f.family,
        weight: axis ? `${String(axis[0])} ${String(axis[1])}` : f.weight,
        style: f.style,
        file,
        source: f.source,
        ...(f.range ? { unicodeRange: f.range } : {}),
      });
    }
    const fontCss = faces
      .map(
        (f) =>
          `@font-face{font-family:"${f.family}";font-weight:${f.weight};font-style:${f.style};${f.unicodeRange ? `unicode-range:${f.unicodeRange};` : ""}src:url("../${f.file}");font-display:block}`,
      )
      .join("\n");

    // ── Sections, as bands of the page ──
    log("Capturing sections");
    const screens: { file: string; top: number; height: number; heading: string }[] = [];
    const bands = inv.sections
      .filter((s, i, arr) => arr.findIndex((x) => Math.abs(x.top - s.top) < 60) === i)
      .slice(0, 14);
    for (const [i, s] of bands.entries()) {
      const h = Math.min(s.height, 1800);
      // What the extraction names is an address too: "/" on Windows as well.
      const file = posix.join("screens", `section-${String(i + 1).padStart(2, "0")}.png`);
      await page.evaluate((top) => {
        scrollTo(0, Math.max(0, top - 100));
      }, s.top);
      await wait(700);
      await page
        .screenshot({
          path: join(out, file),
          clip: { x: 0, y: s.top, width: 1440, height: h },
          captureBeyondViewport: true,
        })
        .catch(() => undefined);
      screens.push({ file, top: s.top, height: h, heading: s.heading });
    }

    // Icons drawn from a sprite (<use href="/icons.svg#id">) break once the svg leaves the page:
    // the symbol is fetched and inlined.
    const sprites = new Map<string, string>();
    const inlineUses = async (markup: string): Promise<string> => {
      let result = markup;
      for (const m of markup.matchAll(/<use[^>]*?href="([^"#]+)#([^"]+)"[^>]*>(?:<\/use>)?/g)) {
        const [tag, file, id] = m;
        if (!file || !id) continue;
        const abs = addressOf(file, url);
        if (!abs) continue;
        let sprite = sprites.get(abs);
        if (sprite === undefined) {
          const get = () =>
            publicFetch(abs, { headers: { "User-Agent": UA, Referer: url } })
              .then((r) => (r?.ok ? r.text() : ""))
              .catch(() => "");
          sprite = (await get()) || (await get());
          sprites.set(abs, sprite);
        }
        const symbol = new RegExp(
          `<symbol([^>]*id="${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*)>([\\s\\S]*?)</symbol>`,
        ).exec(sprite);
        // The symbol takes the <use>'s place inside a group that keeps its paint (a stroke-only
        // icon would turn into a black fill otherwise).
        const keep = tag
          .replace(/^<use/, "")
          .replace(/(?:xlink:)?href="[^"]*"/g, "")
          .replace(/\/?>(?:<\/use>)?$/, "");
        // The symbol's own paint (fill="none" on an outline icon) comes along too.
        const own = (symbol?.[1] ?? "").replace(/\s(id|viewBox|xmlns(:\w+)?)="[^"]*"/g, "");
        if (symbol?.[2]) result = result.replace(tag, `<g${own}${keep}>${symbol[2]}</g>`);
      }
      return result;
    };
    // ── The page's own components ──
    log(`Capturing ${String(inv.candidates.length)} components`);
    const components = [];
    /**
     * Makes a component's HTML stand alone: pictures of its canvases and videos, and its remote
     * images downloaded, all as paths next to its HTML.
     */
    const localize = async (html: string, base: string, pictures: number) => {
      for (let n = 0; n < pictures; n++) {
        const file = `${base}-pic-${String(n)}.png`;
        const el = await page.$(`[data-ax-pic="${String(n)}"]`);
        // Only the picture itself: whatever the page draws over it stays out of the shot.
        await page.evaluate((k) => {
          const style = document.createElement("style");
          style.id = "ax-pic-only";
          style.textContent = `body *{visibility:hidden!important}[data-ax-pic="${k}"]{visibility:visible!important}`;
          document.head.appendChild(style);
        }, String(n));
        const ok = el
          ? await el
              .screenshot({ path: join(out, "components", file) })
              .then(() => true)
              .catch(() => false)
          : false;
        await page.evaluate(() => document.getElementById("ax-pic-only")?.remove());
        await el?.evaluate((e) => {
          e.removeAttribute("data-ax-pic");
        });
        html = html.replace(`data-ax-pic="${String(n)}"`, ok ? `src="${file}"` : "hidden");
      }
      if (html.includes("<use")) html = await inlineUses(html);
      for (const m of [...html.matchAll(/src="(https?:[^"]+)"/g)]) {
        const remote = (m[1] ?? "").replace(/&amp;/g, "&");
        const file = `asset-${hash(remote)}.${extOf(remote, "png")}`;
        if (await download(remote, join(out, "components", file), url)) {
          html = html.replaceAll(`src="${m[1] ?? ""}"`, `src="${file}"`);
        }
      }
      // Pictures its styles draw (a mask or background of a remote icon) come along too, or the
      // film would fetch them from the page on every frame and some frames would draw nothing.
      const drawn = /url\((?:&quot;|["'])?(https?:\/\/(?:(?!&quot;|["')]).)+)(?:&quot;|["'])?\)/g;
      for (const raw of new Set([...html.matchAll(drawn)].map((m) => m[1] ?? ""))) {
        const remote = raw.replace(/&amp;/g, "&");
        const file = `asset-${hash(remote)}.${extOf(remote, "png")}`;
        if (await download(remote, join(out, "components", file), url)) {
          html = html.replaceAll(raw, file);
        }
      }
      return html;
    };
    // What the page moves on its own (a canvas it draws, a stream), recorded as it plays.
    const recorded: (MovingClip & { from: string; poster: string | null })[] = [];
    const began = performance.now();
    for (const [n, c] of inv.candidates.entries()) {
      if (performance.now() - began > COMPONENTS_WITHIN) {
        const left = inv.candidates.length - n;
        log(`The page draws slowly: ${String(left)} components are left out`);
        warnings.push(
          `The page draws slowly on this computer, so ${String(left)} of its ${String(inv.candidates.length)} components weren't captured, the ones furthest down. The film can be made with the rest.`,
        );
        break;
      }
      log(`Capturing component ${String(n + 1)} of ${String(inv.candidates.length)}`);
      const handle = await page.$(`[data-ax-id="${c.id}"]`);
      if (!handle) continue;
      const pinned = await handle.evaluate((el) => {
        for (let e: Element | null = el; e; e = e.parentElement) {
          if (/fixed|sticky/.test(getComputedStyle(e).position)) return true;
        }
        const top = el.getBoundingClientRect().top + scrollY;
        // Anything in the first screen is seen as it is on arrival.
        if (top < innerHeight * 0.6) scrollTo(0, 0);
        else el.scrollIntoView({ block: "center" });
        return false;
      });
      if (pinned) {
        // A pinned bar changes as the page scrolls: one collapses (Cloudflare's nav hides its
        // links), another turns solid. It is captured in the state that shows more of its text,
        // and on a tie the one with a solid ground, which a copy can stand on alone.
        const states: { y: number; text: number; solid: boolean }[] = [];
        // At the top, scrolled down, and scrolled back up a little (where a bar that hides on
        // the way down comes back).
        for (const y of [0, 1400, 1200]) {
          await settleAt(page, y);
          states.push({ y, ...(await page.evaluate(barState, c.id)) });
        }
        const pick = states.reduce((best, x) =>
          x.text > best.text || (x.text === best.text && x.solid && !best.solid) ? x : best,
        );
        // Coming back up is how the third state is reached: replay it.
        if (pick.y === 1200) await settleAt(page, 1400);
        await settleAt(page, pick.y);
      }
      await wait(650);
      // A component that writes itself in (a code block typed out token by token, lines that
      // fade up one by one) is captured once its text stops arriving, not on its first word.
      let shown = -1;
      for (let i = 0, still = 0; i < 24 && still < 3; i++) {
        const now = (await page.evaluate(barState, c.id)).text;
        still = now === shown ? still + 1 : 0;
        shown = now;
        await wait(250);
      }
      const base = `${c.kind}-${c.id}`;
      const png = posix.join("components", `${base}.png`);
      const shot = await handle
        .screenshot({ path: join(out, png) })
        .then(() => true)
        .catch(() => false);
      const snap =
        c.kind === "canvas" || c.kind === "video" ? null : await page.evaluate(snapshot, c.id);
      if (c.kind === "canvas") {
        const clip = await recordMoving(page, handle, out, base, log).catch((e: unknown) => {
          log(`Couldn't record ${base} as it plays: ${e instanceof Error ? e.message : String(e)}`);
          return null;
        });
        if (clip) recorded.push({ ...clip, from: base, poster: shot ? png : null });
      }
      let html: string | null = null;
      if (snap) {
        snap.html = await localize(snap.html, base, snap.pictures);
        if (shot)
          snap.ground = (await groundOf(page, join(out, png)).catch(() => null)) ?? snap.ground;
        html = posix.join("components", `${base}.html`);
        writeFileSync(
          join(out, html),
          `<!doctype html><html><head><meta charset="utf-8"><style>${fontCss}\nbody{margin:0;min-height:100vh;display:grid;place-items:center;background:${snap.ground};-webkit-font-smoothing:antialiased}</style></head><body><div style="width:${String(snap.width)}px">${snap.html}</div></body></html>\n`,
        );
      }
      let hover: Record<string, { from: string; to: string }> | null = null;
      if (["button", "card", "badge", "pricing"].includes(c.kind)) {
        const from = await page.evaluate(hoverStyles, c.id);
        await handle.hover().catch(() => undefined);
        await wait(500);
        const to = await page.evaluate(hoverStyles, c.id);
        await page.mouse.move(2, 2);
        if (from && to) {
          const diff = Object.entries(to).filter(([k, v]) => from[k] !== v);
          if (diff.length)
            hover = Object.fromEntries(diff.map(([k, v]) => [k, { from: from[k] ?? "", to: v }]));
        }
      }
      components.push({ ...c, png: shot ? png : null, html, nodes: snap?.nodes ?? 0, hover });
    }
    // Each copy is rendered on its own, pictured, and set beside the page's picture: one that
    // came out different is marked, with its own picture, so the agent looks before choosing.
    log("Comparing each component with its picture");
    const pairs = components.flatMap((c) =>
      c.html && c.png
        ? [{ html: c.html, png: c.png, copy: c.png.replace(/\.png$/, ".copy.png") }]
        : [],
    );
    const scores = await likeness(browser, out, pairs);
    const scored = components.map((c) => {
      const i = pairs.findIndex((p) => p.html === c.html);
      const pair = i >= 0 ? pairs[i] : undefined;
      return {
        ...c,
        likeness: i >= 0 ? (scores[i] ?? null) : null,
        copy: pair && scores[i] ? pair.copy : null,
      };
    });

    // ── Media ──
    log("Downloading images, svgs and videos");
    const images = [];
    const seenImg = new Set<string>();
    for (const img of [...inv.media.images].sort((a, b) => b.w * b.h - a.w * a.h)) {
      if (
        seenImg.has(img.src) ||
        images.length >= 40 ||
        (img.w < 24 && !img.inHeader) ||
        img.src.startsWith("data:")
      )
        continue;
      seenImg.add(img.src);
      const file = posix.join("images", `${hash(img.src)}.${extOf(img.src, "png")}`);
      if (await download(img.src, join(out, file), url)) images.push({ ...img, file });
    }
    const backgrounds = [];
    for (const src of inv.media.backgroundImages.slice(0, 20)) {
      if (src.startsWith("data:")) continue;
      const abs = addressOf(src, url);
      if (!abs) continue;
      const file = posix.join("images", `bg-${hash(abs)}.${extOf(abs, "png")}`);
      if (await download(abs, join(out, file), url)) backgrounds.push({ src: abs, file });
    }
    const svgs = [];
    for (const [i, s] of inv.media.svgs.entries()) {
      const file = join(
        "svgs",
        `${String(i + 1).padStart(2, "0")}-${String(s.w)}x${String(s.h)}.svg`,
      );
      let markup = s.markup.includes("xmlns=")
        ? s.markup
        : s.markup.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
      if (markup.includes("<use")) markup = await inlineUses(markup);
      writeFileSync(join(out, file), markup);
      svgs.push({ file, w: s.w, h: s.h, count: s.count });
    }
    const videos = [];
    for (const v of inv.media.videos.slice(0, 4)) {
      if (!v.src || v.src.startsWith("blob:")) {
        videos.push({ ...v, file: null, poster: null });
        continue;
      }
      const file = posix.join("videos", `${hash(v.src)}.${extOf(v.src, "mp4")}`);
      const ok = await download(v.src, join(out, file), url, 40_000_000);
      // A poster: what the video shows on the page, alone, so an agent can tell videos apart.
      const poster = posix.join("videos", `${hash(v.src)}.png`);
      const shot = await page
        .evaluateHandle((src) => {
          const el = [...document.querySelectorAll("video")].find(
            (e) => (e.currentSrc || e.src) === src,
          );
          el?.scrollIntoView({ block: "center" });
          if (el) el.setAttribute("data-ax-poster", "");
          const style = document.createElement("style");
          style.id = "ax-pic-only";
          style.textContent =
            "body *{visibility:hidden!important}[data-ax-poster]{visibility:visible!important}";
          document.head.appendChild(style);
          return el ?? null;
        }, v.src)
        .then(async (h) => {
          await wait(600);
          const el = h.asElement() as ElementHandle | null;
          const done = el
            ? await el
                .screenshot({ path: join(out, poster) })
                .then(() => true)
                .catch(() => false)
            : false;
          await page.evaluate(() => {
            document.getElementById("ax-pic-only")?.remove();
            document.querySelector("[data-ax-poster]")?.removeAttribute("data-ax-poster");
          });
          return done;
        })
        .catch(() => false);
      videos.push({ ...v, file: ok ? file : null, poster: shot ? poster : null });
    }
    // The canvases, as the clips they play: a film shows them moving, not as a still.
    for (const r of recorded)
      videos.push({
        src: r.from,
        w: r.w,
        h: r.h,
        natural: [r.w, r.h],
        seconds: r.seconds,
        autoplay: true,
        loop: true,
        muted: true,
        file: r.file,
        poster: r.poster,
      });
    let logo: string | null = null;
    if (content.look.logo?.kind === "svg") {
      logo = "logo.svg";
      const m = content.look.logo.markup;
      writeFileSync(
        join(out, logo),
        m.includes("xmlns=") ? m : m.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'),
      );
    } else if (content.look.logo?.kind === "img") {
      const file = `logo.${extOf(content.look.logo.src, "png")}`;
      if (await download(content.look.logo.src, join(out, file), url)) logo = file;
    }
    // A mark the page animates (a light turning over it, cells changing) is recorded as it moves.
    const logoMotion = logo === "logo.svg" ? await recordLogo(page, out).catch(() => null) : null;

    // Each quote's face, the person's photo or their company's logo, as a file of its own.
    const quotes = [];
    for (const [i, q] of content.content.quotes.entries()) {
      let face: string | null = null;
      if (q.face?.kind === "img") {
        const file = posix.join("images", `quote-${String(i + 1)}.${extOf(q.face.src, "png")}`);
        if (await download(q.face.src, join(out, file), url)) face = file;
      } else if (q.face?.kind === "svg") {
        face = posix.join("svgs", `quote-${String(i + 1)}.svg`);
        const m = q.face.markup.includes("<use") ? await inlineUses(q.face.markup) : q.face.markup;
        writeFileSync(
          join(out, face),
          m.includes("xmlns=") ? m : m.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'),
        );
      }
      quotes.push({ ...q, face });
    }
    const measured = { content: { ...content.content, quotes }, look: content.look };
    const dna = {
      url,
      read: new Date().toISOString(),
      /** What may be wrong with the page: a login, another address, hardly any words. */
      warnings,
      title: inv.title,
      lang: inv.lang,
      content: measured.content,
      measured: { ...measured.look, logo },
      colors: { ...inv.colors, pairs: inks },
      type: inv.type,
      radii: inv.radii,
      shadows: inv.shadows,
      effects: inv.effects,
      sections: inv.sections,
      libs: inv.libs,
      motion: {
        running: motion.slice(0, 60),
        reveals,
        transitions: inv.transitions,
        hovers: components
          .filter((c) => c.hover)
          .map((c) => ({ component: `${c.kind}-${c.id}`, hover: c.hover })),
        keyframes,
        easings,
        durations,
      },
      fonts: faces,
      components: scored,
      media: { images, backgrounds, svgs, videos, logoMotion },
      screens,
      pageHeight: inv.pageHeight,
    };
    writeFileSync(join(out, "dna.json"), JSON.stringify(dna, null, 2) + "\n");
    return dna;
  } catch (e) {
    goOn(signal);
    if (deadlineState.late)
      throw new PlainError(
        `The page took longer than ${String(EXTRACT_DEADLINE / 60_000)} minutes to read, and was stopped. It draws too slowly on this computer to be read whole. Ask the person for a simpler page of the same site, like its product or pricing page.`,
        { cause: e },
      );
    throw e;
  } finally {
    clearTimeout(deadline);
    signal?.removeEventListener("abort", stop);
    await browser.close().catch(() => undefined);
  }
}

export type Dna = Awaited<ReturnType<typeof readInto>>;
