import type { Scene } from "@repo/schema";
import { videoFormats } from "@repo/tokens";
import { useLayoutEffect, useRef, useState, type ReactElement } from "react";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/**
 * Geometric checks measured on the rendered frame, with no model: where each word of text
 * actually landed. Used for the contact sheet only (`inspect` input prop); a normal render
 * never mounts it.
 */

export type InspectRule = "safe-area" | "text-overlap" | "title-lines" | "fill";

export type InspectFinding = {
  rule: InspectRule;
  /** `TitleReveal` or `Counter "stat"`. */
  item: string;
  message: string;
  /** Box to outline on the still, in frame pixels. */
  box: Box;
};

export type InspectReport = {
  frame: number;
  findings: InspectFinding[];
  /** Items left out because the camera is zoomed on them: framing them is the camera's job. */
  underCamera: string[];
};

/** Prefix of the console line the contact-sheet script reads. */
export const INSPECT_LOG = "__inspect__";

type Box = { x: number; y: number; w: number; h: number };

/** Words per line a title may have, by format (the guide's composition table). */
export const TITLE_WORDS_PER_LINE = { "16:9": 4, "9:16": 2, "1:1": 3 } as const;
/** Pixels a word may stray past a line before it counts. */
const TOLERANCE = 2;
/** Share of its own frame a page component must cover; less and it sits small in a corner. */
const FILL = 0.6;
/** Items that draw a picture, not text: no other item's text may cover them. */
const MEDIA = new Set(["DeviceMockup"]);

const name = (el: HTMLElement) => {
  const id = el.dataset.camId;
  return id ? `${el.dataset.component ?? "?"} "${id}"` : (el.dataset.component ?? "?");
};

/** Product of opacities from `el` up to `stop`. */
function opacityUpTo(el: HTMLElement, stop: HTMLElement): number {
  let o = 1;
  for (let n: HTMLElement | null = el; n && n !== stop.parentElement; n = n.parentElement) {
    o *= Number(getComputedStyle(n).opacity);
  }
  return o;
}

/** True if the element paints its text with no color: pending text kept transparent. */
function transparentText(el: HTMLElement): boolean {
  const cs = getComputedStyle(el);
  const alpha = (c: string) => {
    if (c === "transparent") return 0;
    const m = /rgba?\(([^)]+)\)/.exec(c);
    const parts = m?.[1]?.split(/[,/\s]+/).filter(Boolean) ?? [];
    return parts.length === 4 ? Number(parts[3]) : 1;
  };
  return alpha(cs.color) === 0 || alpha(cs.getPropertyValue("-webkit-text-fill-color")) === 0;
}

/**
 * Every visible word under `wrapper`, as a box relative to `origin` in frame pixels, cut to what
 * its ancestors let through (`overflow` or `clip-path`: a rolling digit column shows one digit).
 */
function wordBoxes(wrapper: HTMLElement, origin: DOMRect, k: number, root: HTMLElement): Box[] {
  // The frame itself is no mask here: what it cuts is what this check is for.
  const frameLike = (b: Box) =>
    b.x <= 1 && b.y <= 1 && b.x + b.w >= origin.width / k - 1 && b.y + b.h >= origin.height / k - 1;
  const toBox = (r: DOMRect): Box => ({
    x: (r.left - origin.left) / k,
    y: (r.top - origin.top) / k,
    w: r.width / k,
    h: r.height / k,
  });
  const out: Box[] = [];
  const walker = document.createTreeWalker(wrapper, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    const text = node.textContent ?? "";
    if (!parent || text.trim() === "") continue;
    if (getComputedStyle(parent).visibility !== "visible" || transparentText(parent)) continue;
    // Up to the film's root, not only the item: a box around it may have faded it out (an exit)
    // or mask part of it (a box with clip), and what can't be seen can't be cut.
    if (opacityUpTo(parent, root) < 0.5) continue;
    const clips: Box[] = [];
    for (let n: HTMLElement | null = parent; n && n !== root; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.overflowX !== "visible" || cs.overflowY !== "visible" || cs.clipPath !== "none") {
        const b = toBox(n.getBoundingClientRect());
        if (n === wrapper || wrapper.contains(n) || !frameLike(b)) clips.push(b);
      }
    }
    for (const m of text.matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      const r = range.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      let b: Box | null = toBox(r);
      for (const c of clips) b = b && intersection(b, c);
      if (b && b.w >= 1 && b.h >= 1) out.push(b);
    }
  }
  return out;
}

function intersection(a: Box, b: Box): Box | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const w = Math.min(a.x + a.w, b.x + b.w) - x;
  const h = Math.min(a.y + a.h, b.y + b.h) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}

const union = (boxes: Box[]): Box => {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    w: Math.max(...boxes.map((b) => b.x + b.w)) - x,
    h: Math.max(...boxes.map((b) => b.y + b.h)) - y,
  };
};

const intersects = (a: Box, b: Box, pad: number) =>
  a.x + pad < b.x + b.w && b.x + pad < a.x + a.w && a.y + pad < b.y + b.h && b.y + pad < a.y + a.h;

/** Words grouped into lines by their vertical center. */
function lines(words: Box[]): Box[][] {
  const out: Box[][] = [];
  for (const w of [...words].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const mid = w.y + w.h / 2;
    const line = out.find((l) => {
      const first = l[0];
      return first !== undefined && Math.abs(first.y + first.h / 2 - mid) < first.h / 2;
    });
    if (line) line.push(w);
    else out.push([w]);
  }
  return out;
}

export function measureFrame(
  root: HTMLElement,
  scene: Scene,
  frame: number,
  width: number,
): InspectReport {
  const origin = root.getBoundingClientRect();
  const k = origin.width / width;
  const { safe } = videoFormats[scene.format];
  const height = origin.height / k;
  const area = {
    x: safe.x,
    y: safe.top,
    w: width - 2 * safe.x,
    h: height - safe.top - safe.bottom,
  };
  const findings: InspectFinding[] = [];
  const underCamera: string[] = [];

  const items = [...document.querySelectorAll<HTMLElement>("[data-component]")].filter(
    (el) => getComputedStyle(el).visibility === "visible",
  );
  const measured: { item: string; component: string; words: Box[] }[] = [];
  const media: { item: string; box: Box }[] = [];
  for (const el of items) {
    const item = name(el);
    // The camera scales what it frames: compare the drawn size with the laid-out size.
    const zoom = el.getBoundingClientRect().width / k / el.offsetWidth;
    if (Math.abs(zoom - 1) > 0.02) {
      underCamera.push(item);
      // Close up, text may leave the safe area, but never the frame.
      const cut = wordBoxes(el, origin, k, root).filter(
        (b) => b.x < 0 || b.y < 0 || b.x + b.w > width || b.y + b.h > height,
      );
      if (cut.length > 0) {
        findings.push({
          rule: "safe-area",
          item,
          message: `${item}: the camera is close enough to cut this text at the edge of the frame. Move its focus toward the text, or scale it less.`,
          box: union(cut),
        });
      }
      continue;
    }
    // A page component draws at the size it had on the page unless scaled: one given a bigger
    // frame sits small in its corner, with the rest of the frame empty.
    if (el.dataset.component === "Component") {
      const own = el.getBoundingClientRect();
      let right = own.x;
      let bottom = own.y;
      // Inside the two wrappers the film puts around the copy, which span the frame's width.
      const copy = el.firstElementChild?.firstElementChild ?? el;
      for (const d of copy.querySelectorAll("*")) {
        const r = d.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        right = Math.max(right, Math.min(r.right, own.right));
        bottom = Math.max(bottom, Math.min(r.bottom, own.bottom));
      }
      const drawn = ((right - own.x) * (bottom - own.y)) / (own.width * own.height || 1);
      if (own.width > 0 && own.height > 0 && drawn < FILL) {
        const w = (right - own.x) / k;
        const h = (bottom - own.y) / k;
        findings.push({
          rule: "fill",
          item,
          message: `${item} draws ${String(Math.round(w))}x${String(Math.round(h))} in a ${String(Math.round(own.width / k))}x${String(Math.round(own.height / k))} frame and leaves ${String(Math.round((1 - drawn) * 100))}% of it empty. Give it a "scale" that fills the frame, or a frame its own size.`,
          box: {
            x: (own.x - origin.x) / k,
            y: (own.y - origin.y) / k,
            w: own.width / k,
            h: own.height / k,
          },
        });
      }
    }
    if (MEDIA.has(el.dataset.component ?? "") && el.firstElementChild) {
      const r = el.firstElementChild.getBoundingClientRect();
      media.push({
        item,
        box: { x: (r.x - origin.x) / k, y: (r.y - origin.y) / k, w: r.width / k, h: r.height / k },
      });
    }
    const words = wordBoxes(el, origin, k, root);
    if (words.length === 0) continue;
    measured.push({ item, component: el.dataset.component ?? "", words });

    const outside = words.filter(
      (b) =>
        b.x < area.x - TOLERANCE ||
        b.y < area.y - TOLERANCE ||
        b.x + b.w > area.x + area.w + TOLERANCE ||
        b.y + b.h > area.y + area.h + TOLERANCE,
    );
    if (outside.length > 0) {
      const box = union(outside);
      const clipped = box.x < 0 || box.y < 0 || box.x + box.w > width || box.y + box.h > height;
      const past = Math.round(
        Math.max(
          area.x - box.x,
          box.x + box.w - (area.x + area.w),
          area.y - box.y,
          box.y + box.h - (area.y + area.h),
        ),
      );
      findings.push({
        rule: "safe-area",
        item,
        message: clipped
          ? `${item}: text runs ${String(past)}px past the safe area and is cut by the edge of the frame.`
          : `${item}: text runs ${String(past)}px past the safe area.`,
        box,
      });
    }

    if (el.dataset.component === "TitleReveal") {
      const max = TITLE_WORDS_PER_LINE[scene.format];
      const ls = lines(words);
      const widest = Math.max(...ls.map((l) => l.length));
      if (widest > max) {
        findings.push({
          rule: "title-lines",
          item,
          message: `${item}: a line has ${String(widest)} words; ${scene.format} takes ${String(max)} per line.`,
          box: union(words),
        });
      }
    }
  }

  measured.forEach((a, i) => {
    for (const b of measured.slice(i + 1)) {
      const hit = a.words.find((wa) => b.words.some((wb) => intersects(wa, wb, 4)));
      if (hit) {
        findings.push({
          rule: "text-overlap",
          item: `${a.item} and ${b.item}`,
          message: `${a.item} and ${b.item}: their text overlaps. Move one of them, or give it room for all its lines (a big size at a tight leading runs past its frame).`,
          box: union([...a.words, ...b.words]),
        });
      }
    }
  });

  for (const m of media) {
    for (const a of measured) {
      if (a.item === m.item) continue;
      const over = a.words.filter((w) => intersects(w, m.box, 4));
      if (over.length > 0) {
        findings.push({
          rule: "text-overlap",
          item: `${a.item} and ${m.item}`,
          message: `${a.item} covers ${m.item}: shorten the text so it fits on fewer lines.`,
          box: union(over),
        });
      }
    }
  }

  return { frame, findings, underCamera };
}

/**
 * Mounted on top of the scene for the contact sheet. Holds the render until fonts and layout
 * settle, measures, logs the report for the script and outlines each finding on the still.
 */
export function Inspector({ scene }: { scene: Scene }): ReactElement {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const root = useRef<HTMLDivElement>(null);
  const [report, setReport] = useState<InspectReport | null>(null);
  const [handle] = useState(() => delayRender("Measuring the frame"));

  useLayoutEffect(() => {
    let cancelled = false;
    void document.fonts.ready.then(() => {
      // Two frames: components that measure themselves settle first.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (cancelled || !root.current) return;
          const r = measureFrame(root.current, scene, frame, width);
          console.log(INSPECT_LOG + JSON.stringify(r));
          setReport(r);
        });
      });
    });
    return () => {
      cancelled = true;
    };
  }, [scene, frame, width]);

  useLayoutEffect(() => {
    if (report) continueRender(handle);
  }, [report, handle]);

  return (
    <AbsoluteFill ref={root} style={{ pointerEvents: "none" }}>
      {report?.findings.map((f, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: f.box.x - 6,
            top: f.box.y - 6,
            width: f.box.w + 12,
            height: f.box.h + 12,
            outline: "4px solid #ff3b30",
            outlineOffset: 0,
          }}
        />
      ))}
    </AbsoluteFill>
  );
}
