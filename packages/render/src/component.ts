/**
 * A component read for writing its motion, and the scripts written for it checked by running
 * them: both in a headless page that holds the component's HTML copy the way the film does (its
 * body's contents in one root element).
 */
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { MOTION_SCRIPTS } from "@repo/video";
import type { Page } from "puppeteer-core";
import { launch } from "./reader.js";

/** One element of the component, as a script finds and moves it. */
export type ComponentPart = {
  /** Depth in the tree, 0 for the root's children. */
  depth: number;
  tag: string;
  /** Where it is in the component's own pixels: x, y, width, height. */
  box: [number, number, number, number];
  /** Its own words (text directly inside it), if any. */
  text?: string;
  /** What the copy says about it that a script can use. */
  notes?: string[];
};

export type ComponentReading = {
  size: { width: number; height: number };
  parts: ComponentPart[];
  /** Parts left out past the limit. */
  more: number;
};

const LIMIT = 260;

async function open(html: string): Promise<{ page: Page; close: () => Promise<void> }> {
  const browser = await launch();
  const page = await browser.newPage();
  await page.setViewport({ width: 2400, height: 1800 });
  await page.goto(pathToFileURL(resolve(html)).href, {
    waitUntil: "networkidle0",
    timeout: 30_000,
  });
  await page.evaluate(async () => {
    await document.fonts.ready;
    // The film mounts the body's contents in one element: the script's root.
    const root = document.createElement("div");
    root.id = "ax-root";
    root.style.width = "max-content";
    while (document.body.firstChild) root.appendChild(document.body.firstChild);
    document.body.appendChild(root);
  });
  return { page, close: () => browser.close() };
}

/** Reads a component's tree: each part's box, words and what is already built to move. */
export async function readComponent(html: string): Promise<ComponentReading> {
  const { page, close } = await open(html);
  try {
    return await page.evaluate((limit: number) => {
      const root = document.getElementById("ax-root") as HTMLElement;
      const o = root.getBoundingClientRect();
      const parts: {
        depth: number;
        tag: string;
        box: [number, number, number, number];
        text?: string;
        notes?: string[];
      }[] = [];
      let more = 0;
      const walk = (el: Element, depth: number) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        if (cs.display === "none" || (r.width === 0 && r.height === 0)) return;
        const own = [...el.childNodes]
          .filter((n) => n.nodeType === 3)
          .map((n) => (n as Text).data.trim())
          .filter(Boolean)
          .join(" ")
          .slice(0, 80);
        const notes: string[] = [];
        if (Number(cs.opacity) < 0.05) notes.push("hidden (opacity 0)");
        else if (Number(cs.opacity) < 1) notes.push(`opacity ${cs.opacity}`);
        if (cs.visibility === "hidden") notes.push("hidden");
        if (cs.transform !== "none") notes.push(`transform ${cs.transform}`);
        if (cs.position === "absolute" || cs.position === "fixed") notes.push("placed absolutely");
        if ((cs.overflow === "hidden" || cs.overflow === "clip") && el.tagName !== "svg")
          notes.push("clips its inside");
        if (el.hasAttribute("pathLength"))
          notes.push(
            `pathLength ${el.getAttribute("pathLength") ?? ""}: drawable with stroke-dashoffset`,
          );
        if (el.tagName === "use") notes.push(`uses ${el.getAttribute("href") ?? ""}`);
        if (cs.animationName !== "none") notes.push(`the page animates it (${cs.animationName})`);
        // Two children in one place: states the page stacks, one shown at a time.
        const kids = [...el.children].map((c) => c.getBoundingClientRect());
        for (let i = 0; i < kids.length; i++) {
          for (let j = i + 1; j < kids.length; j++) {
            const a = kids[i];
            const b = kids[j];
            if (
              a &&
              b &&
              a.width > 0 &&
              b.width > 0 &&
              Math.abs(a.left - b.left) < 4 &&
              Math.abs(a.top - b.top) < 6 &&
              !notes.includes("children stacked in one place: states")
            )
              notes.push("children stacked in one place: states");
          }
        }
        if (depth >= 0) {
          if (parts.length < limit) {
            parts.push({
              depth,
              tag: el.tagName.toLowerCase(),
              box: [
                Math.round(r.left - o.left),
                Math.round(r.top - o.top),
                Math.round(r.width),
                Math.round(r.height),
              ],
              ...(own ? { text: own } : {}),
              ...(notes.length ? { notes } : {}),
            });
          } else more++;
        }
        // Inside an icon nothing is worth listing but what can be drawn or swapped.
        if (el.tagName === "svg") {
          for (const p of el.querySelectorAll("[pathLength], use")) walk(p, depth + 1);
          return;
        }
        for (const c of el.children) walk(c, depth + 1);
      };
      for (const c of root.children) walk(c, 0);
      return { size: { width: Math.round(o.width), height: Math.round(o.height) }, parts, more };
    }, LIMIT);
  } finally {
    await close();
  }
}

export type ScriptAct = { at: number; duration: number; code: string; what: string };

/** A script's problems, found by running it: by the act's index among the scripts given. */
export type ScriptFinding = { index: number; message: string };

const norm = (s: string) =>
  s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Runs a component's scripts on frames through each one (its start, a quarter, half, three
 * quarters, its end) and says what's wrong: a frame that throws, words the page doesn't say
 * (figures on their way to the page's are fine), a script that shows nothing, a frame that comes
 * out differently when rendered again.
 */
export async function auditScripts(
  html: string,
  scripts: ScriptAct[],
  pageText: string,
): Promise<ScriptFinding[]> {
  if (scripts.length === 0) return [];
  const said = norm(pageText);
  // A figure on its way to one the page says: every run of digits, with its separators, is one 0.
  const figure = (s: string) => s.replace(/\d[\d,]*/g, "0");
  const saidFigures = figure(said);
  const { page, close } = await open(html);
  const findings: ScriptFinding[] = [];
  const unsaid = new Set<string>();
  const found = (index: number, message: string) => {
    if (!findings.some((x) => x.index === index && x.message === message))
      findings.push({ index, message });
  };
  try {
    await page.addScriptTag({ content: `window.__ax = (${MOTION_SCRIPTS})();` });
    const box = await page.evaluate(() => {
      const r = (document.getElementById("ax-root") as HTMLElement).getBoundingClientRect();
      return { x: r.left, y: r.top, width: Math.max(1, r.width), height: Math.max(1, r.height) };
    });
    const frame = async (f: number, only: number) => {
      const out = await page.evaluate(
        (f: number, list: { at: number; duration: number; code: string }[]) => {
          const w = window as unknown as {
            __ax: {
              run: (
                root: HTMLElement,
                s: typeof list,
                f: number,
              ) => { index: number; message: string }[];
            };
          };
          const root = document.getElementById("ax-root") as HTMLElement;
          const errors = w.__ax.run(root, list, f);
          // The page's own animations (a loader turning, a mark pulsing) run on the clock: each
          // is set to this frame's time, so a frame looks the same however often it is shown.
          for (const a of document.getAnimations()) {
            a.pause();
            a.currentTime = (f / 30) * 1000;
          }
          // The words it shows: text in elements that can be seen.
          const shown: string[] = [];
          const seen = (el: Element | null): boolean => {
            for (let e = el; e && e !== root.parentElement; e = e.parentElement) {
              const cs = getComputedStyle(e);
              if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.05)
                return false;
            }
            return true;
          };
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            const text = (n as Text).data.trim();
            if (!text) continue;
            const el = n.parentElement;
            if (!el || !seen(el)) continue;
            const r = el.getBoundingClientRect();
            if (r.width < 1 || r.height < 1) continue;
            shown.push(text);
          }
          return { errors, shown };
        },
        f,
        // Each script alone: what's wrong is said of the one that does it.
        scripts
          .filter((_, i) => i === only)
          .map(({ at, duration, code }) => ({ at, duration, code })),
      );
      // What the frame set is painted before it is looked at: pictures decoded (a pointer drawn
      // as a background image too), then two frames for the browser to paint them.
      await page.evaluate(async () => {
        const root = document.getElementById("ax-root") as HTMLElement;
        const urls = new Set<string>();
        for (const el of root.querySelectorAll("*")) {
          for (const m of getComputedStyle(el).backgroundImage.matchAll(/url\("?([^")]+)"?\)/g))
            if (m[1]) urls.add(m[1]);
        }
        await Promise.all([
          ...[...root.querySelectorAll("img")].map((i) => i.decode().catch(() => undefined)),
          ...[...urls].map((u) => {
            const i = new Image();
            i.src = u;
            return i.decode().catch(() => undefined);
          }),
        ]);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      });
      const png = await page.screenshot({ type: "png", clip: box });
      return { ...out, look: createHash("sha1").update(png).digest("hex") };
    };
    for (const [index, s] of scripts.entries()) {
      const points = [0, 0.25, 0.5, 0.75, 1].map((k) => s.at + Math.round(k * s.duration));
      const looks: string[] = [];
      for (const f of points) {
        const r = await frame(f, index);
        for (const e of r.errors) found(index, `fails on frame ${String(f)}: ${e.message}`);
        for (const words of r.shown) {
          const w = norm(words);
          if (said.includes(w) || saidFigures.includes(figure(w))) continue;
          if (unsaid.has(`${String(index)}:${w}`)) continue;
          unsaid.add(`${String(index)}:${w}`);
          found(
            index,
            `shows "${words.slice(0, 60)}" on frame ${String(f)}, which the page doesn't say: a script moves the page's words, it doesn't write new ones.`,
          );
        }
        looks.push(r.look);
      }
      if (new Set(looks).size === 1) {
        found(
          index,
          `shows nothing: frames ${String(points[0])} to ${String(points[4])} look the same. Check that what it looks for is there ($.text finds the smallest element holding the words) and that it moves something visible.`,
        );
      }
      const mid = points[2] ?? s.at;
      const again = await frame(mid, index);
      if (again.look !== looks[2]) {
        found(
          index,
          `frame ${String(mid)} comes out differently when rendered again: set everything from t and f, and don't keep anything between frames.`,
        );
      }
    }
  } finally {
    await close();
  }
  return findings;
}
