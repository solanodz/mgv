// Reads a reference into what a video needs from it, with the browser Remotion already uses.
//
// The look is measured, not guessed: the background is what covers most of the first screens,
// the ink is the color most of the body text is set in, the accent is the most colorful button,
// the faces are what the title and the paragraphs are set in. Every piece of content says where
// on the page it was found, so a claim in the video can point back at it.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { ensureBrowser } from "@remotion/renderer";
import puppeteer, { type Browser } from "puppeteer-core";
import { PlainError } from "./plain-error.js";
import { assertPublicUrl, guardPage, publicFetch } from "./public-url.js";

/** The command a person runs once, before an agent uses the tool. */
let setupCommand = "npx -y cutside setup";

let mayDownload = true;

/**
 * Whether a tool call may download the browser itself. An agent's call can't: the download is
 * about 140 MB and outlasts what clients wait for a tool, so the person installs it beforehand.
 */
export function allowBrowserDownload(allowed: boolean, setup = setupCommand) {
  mayDownload = allowed;
  setupCommand = setup;
}

const notInstalled = () =>
  `The browser the tool renders with isn't installed. Ask the person to run "${setupCommand}" once in a terminal, then try again.`;

/**
 * Whether a folder holds the browser whole. Remotion writes VERSION last, once everything is
 * unpacked: a download that was cut short leaves the folder, and no VERSION in it.
 */
export function browserIn(folder: string): boolean {
  if (!existsSync(folder)) return false;
  return (
    existsSync(join(folder, "VERSION")) ||
    readdirSync(folder).some((v) => existsSync(join(folder, v, "VERSION")))
  );
}

/**
 * Whether Remotion's browser is on disk, where Remotion looks for it: node_modules/.remotion
 * by the nearest package.json up from the working folder.
 */
function browserOnDisk(): boolean {
  let dir = process.cwd();
  while (!existsSync(join(dir, "package.json"))) {
    const up = dirname(dir);
    if (up === dir) return browserIn(join(process.cwd(), ".remotion", "chrome-headless-shell"));
    dir = up;
  }
  return browserIn(join(dir, "node_modules", ".remotion", "chrome-headless-shell"));
}

/** Remotion's headless browser, downloaded if missing and allowed, with its progress. */
export async function installBrowser(
  onProgress?: (percent: number) => void,
): Promise<{ type: string; path?: string }> {
  // Checked before asking Remotion: an error thrown inside its download isn't caught by the
  // caller and takes the whole server down.
  if (!mayDownload && !browserOnDisk()) throw new PlainError(notInstalled());
  return ensureBrowser({
    onBrowserDownload: () => ({
      version: null,
      onProgress: ({ percent }: { percent: number }) => onProgress?.(percent),
    }),
  });
}

/**
 * With `graphics` it draws with the computer's graphics, for pages that move in 3D: without them
 * each frame of one takes most of a second. Only for those: a picture taller than what the
 * graphics can hold at once (16384 px) never comes back.
 */
export async function launch({ graphics = false } = {}): Promise<Browser> {
  const status = await installBrowser();
  if (
    !status.path ||
    (status.type !== "local-puppeteer-browser" && status.type !== "user-defined-path")
  ) {
    throw new Error("No browser to read the page with.");
  }
  return puppeteer.launch({
    executablePath: status.path,
    headless: "shell",
    args: [
      "--no-sandbox",
      ...(graphics && process.platform === "darwin"
        ? ["--enable-gpu", "--use-gl=angle", "--use-angle=metal"]
        : graphics && process.platform === "win32"
          ? ["--enable-gpu", "--use-gl=angle", "--use-angle=d3d11"]
          : []),
    ],
  });
}

/** Everything measured inside the page. Runs in the browser: no imports, no closures. */
export function measure() {
  type RGBA = { r: number; g: number; b: number; a: number };
  // Any CSS color (rgb, lab, oklch, color(), …) as sRGB: the browser paints it on one pixel.
  const pixel = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const parsed = new Map<string, RGBA | null>();
  const parse = (c: string): RGBA | null => {
    if (!c || c === "transparent" || c === "none") return null;
    const known = parsed.get(c);
    if (known !== undefined) return known;
    let out: RGBA | null = null;
    const m = /^rgba?\(([^)]+)\)$/.exec(c);
    if (m?.[1]) {
      const [r = 0, g = 0, b = 0, a = 1] = m[1]
        .split(/[ ,/]+/)
        .filter(Boolean)
        .map(Number);
      out = { r, g, b, a };
    } else if (pixel) {
      pixel.clearRect(0, 0, 1, 1);
      pixel.fillStyle = "#000";
      pixel.fillStyle = c;
      pixel.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0, a = 0] = pixel.getImageData(0, 0, 1, 1).data;
      out = { r, g, b, a: Math.round((a / 255) * 100) / 100 };
    }
    parsed.set(c, out);
    return out;
  };
  const hex = (c: RGBA) =>
    "#" + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  const sat = (c: RGBA) => {
    const [mx, mn] = [Math.max(c.r, c.g, c.b) / 255, Math.min(c.r, c.g, c.b) / 255];
    const l = (mx + mn) / 2;
    return mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1));
  };
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && Number(s.opacity) > 0.05;
  };
  // innerText keeps the spaces a line break makes; footnote marks are left out.
  const text = (el: Element | null | undefined) => {
    if (!el) return "";
    const copy = el.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("sup").forEach((n) => {
      n.remove();
    });
    const raw = el instanceof HTMLElement && el.innerText ? el.innerText : el.textContent;
    return (el.querySelector("sup") ? copy.textContent : raw).replace(/\s+/g, " ").trim();
  };
  // Cookie and consent banners are not the brand.
  const banner = (el: Element) =>
    el.closest(
      "[id*=cookie i], [class*=cookie i], [id*=consent i], [class*=consent i], [aria-label*=cookie i], [aria-label*=consent i]",
    ) !== null || /^(accept|reject|decline|allow|manage)\b/i.test(text(el));
  const vh = innerHeight;
  const vw = innerWidth;

  // Background: the opaque color under a grid of points, over the first three screens.
  const bgVotes = new Map<string, number>();
  for (let screen = 0; screen < 3; screen++) {
    scrollTo(0, screen * vh);
    for (let x = 0.05; x < 1; x += 0.1)
      for (let y = 0.05; y < 1; y += 0.1) {
        let el: Element | null = document.elementFromPoint(x * vw, y * vh);
        let found = "";
        while (el) {
          const c = parse(getComputedStyle(el).backgroundColor);
          if (c && c.a > 0.9) {
            found = hex(c);
            break;
          }
          el = el.parentElement;
        }
        found ||= "#ffffff";
        bgVotes.set(found, (bgVotes.get(found) ?? 0) + 1);
      }
  }
  scrollTo(0, 0);
  const bg = [...bgVotes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "#ffffff";

  // Ink: the color of most body text, by characters.
  const inkVotes = new Map<string, number>();
  const textFaces = new Map<string, number>();
  for (const el of document.querySelectorAll("p, li, dd, td, blockquote")) {
    if (!visible(el)) continue;
    const s = getComputedStyle(el);
    if (parseFloat(s.fontSize) > 24) continue;
    const n = text(el).length;
    const c = parse(s.color);
    if (c && c.a > 0.5) inkVotes.set(hex(c), (inkVotes.get(hex(c)) ?? 0) + n);
    textFaces.set(s.fontFamily, (textFaces.get(s.fontFamily) ?? 0) + n);
  }
  // Title ink: the color most title characters are set in (a title may color one word).
  const headingInkVotes = new Map<string, number>();
  for (const h of document.querySelectorAll("h1, h2, h3")) {
    if (!visible(h)) continue;
    const walker = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const n = (t.textContent ?? "").trim().length;
      const c = t.parentElement ? parse(getComputedStyle(t.parentElement).color) : null;
      if (n > 0 && c && c.a > 0.5)
        headingInkVotes.set(hex(c), (headingInkVotes.get(hex(c)) ?? 0) + n);
    }
  }
  const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1])[0]?.[0];
  const h1 = [...document.querySelectorAll("h1")].find(visible) ?? null;
  const headingEl =
    h1 ??
    [...document.querySelectorAll("h2, h3, [class*=title], [class*=heading]")]
      .filter(visible)
      .sort(
        (a, b) =>
          parseFloat(getComputedStyle(b).fontSize) - parseFloat(getComputedStyle(a).fontSize),
      )[0] ??
    null;
  const headingStyle = headingEl ? getComputedStyle(headingEl) : null;
  const ink =
    top(inkVotes) ??
    (headingStyle ? hex(parse(headingStyle.color) ?? { r: 0, g: 0, b: 0, a: 1 }) : "#111111");

  // Buttons in the first two screens: the accent, the button radius, the calls to action.
  const header = document.querySelector("header, nav, [role=banner]");
  const buttons = [...document.querySelectorAll("a, button, [role=button]")].filter((el) => {
    if (!visible(el)) return false;
    const r = el.getBoundingClientRect();
    const t = text(el);
    return (
      r.top < 2 * vh &&
      r.height >= 28 &&
      r.height <= 80 &&
      t.length >= 2 &&
      t.length <= 32 &&
      !banner(el)
    );
  });
  const filled = buttons
    .map((el) => {
      const c = parse(getComputedStyle(el).backgroundColor);
      const r = el.getBoundingClientRect();
      return c && c.a > 0.9 && hex(c) !== bg
        ? { el, c, area: r.width * r.height, top: r.top }
        : null;
    })
    .filter((x) => x !== null);
  const colorful = filled.filter((f) => sat(f.c) > 0.3);
  const pick = (list: typeof filled) =>
    list.sort((a, b) => b.area * (a.top < vh ? 2 : 1) - a.area * (b.top < vh ? 2 : 1))[0];
  const accentFrom = pick(colorful) ?? pick(filled);
  let accent = accentFrom
    ? { color: hex(accentFrom.c), from: `button "${text(accentFrom.el)}"` }
    : null;
  if (!accent) {
    const link = [...document.querySelectorAll("a")]
      .filter(visible)
      .map((a) => parse(getComputedStyle(a).color))
      .find((c) => c && sat(c) > 0.35);
    accent = link
      ? { color: hex(link), from: "link color" }
      : { color: ink, from: "no colored button: the ink" };
  }
  const radiusOf = (el: Element) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  const median = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const btn = accentFrom?.el ?? filled[0]?.el;
  const buttonRadius = btn ? radiusOf(btn) : null;
  const pill = btn ? radiusOf(btn) >= btn.getBoundingClientRect().height / 2 - 1 : false;

  // Cards: boxes with their own ground or a border, a card's size.
  const cards = [...document.querySelectorAll("div, article, section, li, a")].filter((el) => {
    if (!visible(el)) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 180 || r.width > 900 || r.height < 100 || r.height > 800) return false;
    const s = getComputedStyle(el);
    const c = parse(s.backgroundColor);
    return (c && c.a > 0.5 && hex(c) !== bg) || parseFloat(s.borderTopWidth) >= 1;
  });
  const cardRadius = cards.length > 0 ? median(cards.map(radiusOf)) : null;

  // Logo: the largest drawing or image in a link home (however its href is written), else the
  // largest at the top of the header; an icon in a button or a menu chevron is never it.
  const home = (el: Element) => {
    const a = el.closest("a");
    if (!a) return false;
    try {
      const u = new URL(a.href, location.href);
      return u.origin === location.origin && (u.pathname === "/" || u.pathname === "");
    } catch {
      return false;
    }
  };
  const logoEl =
    [...document.querySelectorAll("header svg, header img, nav svg, nav img, a svg, a img")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return (
          visible(el) &&
          !el.parentElement?.closest("svg") &&
          !el.closest("button") &&
          r.width >= 24 &&
          r.top < 200
        );
      })
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { el, score: (home(el) ? 1e6 : 0) + r.width * r.height };
      })
      .sort((a, b) => b.score - a.score)[0]?.el ?? null;
  let logo: { kind: "svg"; markup: string } | { kind: "img"; src: string } | null = null;
  // Marked so the extraction can come back for it: a mark that moves is recorded.
  logoEl?.setAttribute("data-ax-logo", "");
  if (logoEl instanceof SVGSVGElement) {
    const copy = logoEl.cloneNode(true) as SVGSVGElement;
    const r = logoEl.getBoundingClientRect();
    copy.setAttribute("width", String(Math.round(r.width)));
    copy.setAttribute("height", String(Math.round(r.height)));
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.style.color = getComputedStyle(logoEl).color;
    // Paint set by the page's CSS (fill: currentColor on a class) travels with the drawing.
    const paint = (src: Element, out: Element) => {
      const c = getComputedStyle(src);
      out.removeAttribute("class");
      if (src !== logoEl) {
        (out as SVGElement).style.fill = c.fill;
        (out as SVGElement).style.stroke = c.stroke;
      }
      [...src.children].forEach((k, i) => {
        const o = out.children[i];
        if (o) paint(k, o);
      });
    };
    paint(logoEl, copy);
    logo = { kind: "svg", markup: copy.outerHTML };
  } else if (logoEl instanceof HTMLImageElement) {
    logo = { kind: "img", src: logoEl.currentSrc || logoEl.src };
  }

  // Content, each piece with where it was found.
  const meta = (sel: string) => document.querySelector(sel)?.getAttribute("content") ?? null;
  // The first paragraph below an element and close to it.
  const after = (el: Element, sel: string, within = 3) => {
    const bottom = el.getBoundingClientRect().bottom;
    let box: Element | null = el.parentElement;
    for (let i = 0; i < within && box; i++, box = box.parentElement) {
      const hit = [...box.querySelectorAll(sel)].find((p) => {
        const top = p.getBoundingClientRect().top;
        return (
          visible(p) && !banner(p) && text(p).length > 20 && top >= bottom - 4 && top - bottom < 320
        );
      });
      if (hit) return text(hit);
    }
    return null;
  };
  const bodySize = parseFloat(getComputedStyle(document.body).fontSize) || 16;
  const ctas = [
    ...new Set(
      buttons
        .filter((b) => !header?.contains(b) && b.getBoundingClientRect().top < vh)
        .map((b) => text(b)),
    ),
  ].slice(0, 4);
  const sections = [...document.querySelectorAll("h2")]
    .filter(visible)
    .slice(0, 10)
    .map((h, i) => {
      let box: Element | null = h.parentElement;
      for (let k = 0; k < 2 && box && box.querySelectorAll("li").length === 0; k++)
        box = box.parentElement;
      // A box that holds another section's title has climbed too far.
      if (box && box.querySelectorAll("h2").length > 1) box = h.parentElement;
      const top = h.getBoundingClientRect().bottom;
      const items = box
        ? [...box.querySelectorAll("li, h3")]
            .filter(visible)
            .filter((li) => li.closest("nav, footer, header, [role=navigation]") === null)
            .filter((li) => {
              const y = li.getBoundingClientRect().top;
              return y >= top - 4 && y - top < 900;
            })
            .map((li) => text(li))
            .filter((t) => t.length > 2 && t.length < 120)
            .slice(0, 6)
        : [];
      return {
        heading: text(h),
        text: after(h, "p"),
        items,
        where: `section ${String(i + 1)}, h2 "${text(h).slice(0, 40)}"`,
      };
    });
  const figures = [...document.querySelectorAll("body *")]
    .filter((el) => {
      if (el.children.length > 0 || !visible(el)) return false;
      const t = text(el);
      // A figure reads as one: two digits at least, or one with a unit.
      return (
        t.length <= 12 &&
        /^[^a-z\d]{0,2}\d[\d.,]*\s*(%|\+|x|k|m|b|ms|s)?$/i.test(t) &&
        (/\d\D*\d/.test(t) || /[%+xkmbs]$/i.test(t)) &&
        el.tagName !== "SUP" &&
        parseFloat(getComputedStyle(el).fontSize) >= bodySize * 1.6
      );
    })
    .slice(0, 8)
    .map((el) => {
      let label: string | null = null;
      for (
        let box = el.parentElement, k = 0;
        box && k < 3 && !label;
        box = box.parentElement, k++
      ) {
        const t = text(box).replace(text(el), "").trim();
        if (t.length > 2 && t.length < 80 && /[a-z]{3}/i.test(t)) label = t;
      }
      return { value: text(el), label, where: `figure "${text(el)}"` };
    })
    .filter((f) => f.label !== null);
  // Quotes: blockquotes, and blocks of text that open with a quote mark. Each with who said
  // it, read from its card (the name, then the role) and the face beside it: the person's
  // photo, or their company's logo.
  const said = (el: Element) =>
    [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim());
  const quoteEls: Element[] = [];
  // The innermost box that holds the words: an outer one also holds who said them.
  for (const el of document.querySelectorAll("blockquote, h2, h3, h4, p, div, span, q, figure")) {
    if (!visible(el)) continue;
    const t = text(el);
    const opens = el.tagName === "BLOCKQUOTE" || el.tagName === "Q" || /^[“"«]/.test(t);
    if (!opens || t.length < 40 || t.length > 700) continue;
    if (quoteEls.some((q) => el.contains(q))) continue;
    const outer = quoteEls.findIndex((q) => q.contains(el));
    if (outer >= 0) {
      const o = quoteEls[outer];
      // Only the words, not just a piece of them: most of the outer box's text.
      if (o && t.length >= 0.6 * text(o).length) quoteEls[outer] = el;
      continue;
    }
    if (quoteEls.length >= 6) break;
    quoteEls.push(el);
  }
  const quotes = quoteEls.map((q, i) => {
    const words = text(q.tagName === "BLOCKQUOTE" ? (q.querySelector("p") ?? q) : q);
    // Who said it: the first short lines that follow the words, before the next quote.
    const after: Element[] = [];
    const all = [...document.querySelectorAll("body *")];
    const next = quoteEls.find(
      (o) => o !== q && Boolean(q.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_FOLLOWING),
    );
    for (const e of all.slice(all.indexOf(q) + 1)) {
      if (e === next || after.length >= 2) break;
      if (q.contains(e) || !said(e) || !visible(e)) continue;
      // Close under or beside the words: a line far down the page is someone else's.
      const qr = q.getBoundingClientRect();
      if (e.getBoundingClientRect().top - qr.bottom > 320) break;
      const t = text(e);
      if (t.length < 2 || t.length > 120 || /^[“"«”]/.test(t)) continue;
      if (after.some((a) => a.contains(e))) continue;
      after.push(e);
    }
    let lines = after.map((e) => text(e));
    // A name with its role nested in it ("Jeff Wang <span>CEO</span>") is two lines.
    const own = after[0]
      ? [...after[0].childNodes]
          .filter((n) => n.nodeType === 3)
          .map((n) => (n.textContent ?? "").trim())
          .join(" ")
          .trim()
      : "";
    if (/[a-z]{2}/i.test(own) && !(lines[0] ?? "").includes(",") && own !== lines[0]) {
      lines = [own, (lines[0] ?? "").replace(own, "").trim(), ...lines.slice(1)];
    }
    // A person's or a company's name: one to four capitalized words.
    const looksLikeName = (t: string) =>
      /^\p{Lu}[\p{L}'’.&-]*( \p{Lu}[\p{L}'’.&-]*){0,3}$/u.test(t) && t !== t.toUpperCase();
    const first = lines[0] ?? "";
    if (first.includes(",")) {
      const [n = "", ...rest] = first.split(",");
      lines = [n.trim(), rest.join(",").trim()];
    }
    if (lines[0] && !looksLikeName(lines[0])) lines = [];
    // The card, for the face: the smallest box that holds the words and who said them.
    let card: Element = q;
    const by = after[0];
    for (let e = q.parentElement, k = 0; e && k < 8; e = e.parentElement, k++) {
      if (e.getBoundingClientRect().width > 1300 || quoteEls.some((o) => o !== q && e.contains(o)))
        break;
      card = e;
      if (!by || e.contains(by)) break;
    }
    const cite = text(card.querySelector("cite, figcaption") ?? q.querySelector("cite"));
    const name = lines[0] ?? (cite || null);
    const role = lines[1] ?? null;
    // The face: a photo near the card (it may sit in a column beside it), else a logo in it.
    let face: { kind: "img"; src: string } | { kind: "svg"; markup: string } | null = null;
    const fits = (r: DOMRect) =>
      r.width >= 16 && r.width <= 240 && r.height >= 16 && r.height <= 240;
    for (let e: Element | null = card, k = 0; e && k < 4 && !face; e = e.parentElement, k++) {
      if (k > 0 && quoteEls.some((o) => o !== q && e.contains(o))) break;
      const img = [...e.querySelectorAll("img")].find(
        (i) => fits(i.getBoundingClientRect()) && Boolean(i.currentSrc),
      );
      if (img) face = { kind: "img", src: img.currentSrc };
    }
    if (!face) {
      const svg = [...card.querySelectorAll("svg")].find((v) => {
        const r = v.getBoundingClientRect();
        return r.width >= 40 && r.height >= 12 && r.height <= 120 && !q.contains(v);
      });
      if (svg) face = { kind: "svg", markup: svg.outerHTML };
    }
    return {
      text: words,
      by: [name, role].filter(Boolean).join(", ") || null,
      name,
      role,
      face,
      where: `quote ${String(i + 1)}`,
    };
  });

  return {
    title: document.title,
    lang: document.documentElement.lang || null,
    look: {
      bg,
      ink,
      headingInk: top(headingInkVotes) ?? null,
      accent,
      heading: headingStyle
        ? {
            family: headingStyle.fontFamily,
            weight: Number(headingStyle.fontWeight) || 400,
            where: headingEl === h1 ? "h1" : "largest heading",
          }
        : null,
      text: top(textFaces) ?? getComputedStyle(document.body).fontFamily,
      radius: { card: cardRadius, button: buttonRadius, pill },
      logo,
    },
    content: {
      description: meta("meta[name=description]") ?? meta("meta[property='og:description']"),
      ogImage: meta("meta[property='og:image']"),
      hero: {
        headline: h1 ? text(h1) : null,
        subheadline: h1 ? after(h1, "p") : null,
        ctas,
        where: "first screen",
      },
      sections,
      figures,
      quotes,
    },
    sectionTops: [...document.querySelectorAll("h2")]
      .filter(visible)
      .slice(0, 4)
      .map((h) => h.getBoundingClientRect().top + scrollY),
  };
}

/** A screenshot of a local page, full length. */
export async function screenshot(html: string, out: string): Promise<void> {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });

    await page.goto(pathToFileURL(html).href, { waitUntil: "networkidle0" });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: out, fullPage: true });
  } finally {
    await browser.close();
  }
}

/** Reads `url` into `out`: reference.json, screenshots and the logo. Returns the JSON's path. */
export async function readPage(input: string, out: string): Promise<string> {
  await assertPublicUrl(input);
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await guardPage(page);
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });

    mkdirSync(out, { recursive: true });
    await page.goto(input, { waitUntil: "load", timeout: 45_000 });
    // Pages that keep a connection open never go idle: wait a while, not forever.
    await page.waitForNetworkIdle({ idleTime: 500, timeout: 8000 }).catch(() => undefined);
    // Scroll once to the end so pages that reveal on scroll show everything, then settle.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) {
        scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
      scrollTo(0, 0);
      await document.fonts.ready;
    });
    await new Promise((r) => setTimeout(r, 1200));
    const m = await page.evaluate(measure);
    const images: { file: string; what: string }[] = [];
    await page.screenshot({ path: join(out, "screen-hero.png") });
    images.push({ file: join(out, "screen-hero.png"), what: "first screen" });
    for (const [i, y] of m.sectionTops.entries()) {
      await page.evaluate((top) => {
        scrollTo(0, Math.max(0, top - 80));
      }, y);
      await new Promise((r) => setTimeout(r, 400));
      const file = join(out, `screen-section-${String(i + 1)}.png`);
      await page.screenshot({ path: file });
      images.push({ file, what: m.content.sections[i]?.where ?? `section ${String(i + 1)}` });
    }
    let logo: string | null = null;
    if (m.look.logo?.kind === "svg") {
      logo = join(out, "logo.svg");
      writeFileSync(logo, m.look.logo.markup);
    } else if (m.look.logo?.kind === "img") {
      const res = await publicFetch(m.look.logo.src).catch(() => null);
      if (res?.ok) {
        const ext =
          /\.(svg|png|jpe?g|webp)(\?|$)/i.exec(m.look.logo.src)?.[1]?.toLowerCase() ?? "png";
        logo = join(out, `logo.${ext}`);
        writeFileSync(logo, Buffer.from(await res.arrayBuffer()));
      }
    }
    const rest: Omit<typeof m, "sectionTops"> & { sectionTops?: unknown } = { ...m };
    delete rest.sectionTops;
    const reference = {
      url: input,
      read: new Date().toISOString(),
      ...rest,
      look: { ...rest.look, logo },
      images,
    };
    writeFileSync(join(out, "reference.json"), JSON.stringify(reference, null, 2) + "\n");
    return join(out, "reference.json");
  } finally {
    await browser.close();
  }
}
