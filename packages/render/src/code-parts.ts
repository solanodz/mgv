// The pieces of a draft's frame the Look page moves, drawn when the person picks something: the
// draft itself is one flat picture, where words behind someone carry their hair with them.
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import { mkdirSync, renameSync } from "node:fs";
import { dirname } from "node:path";
import type { CodeSheetOptions } from "./code-sheet.js";
import { layersOn, type Layers } from "./layers.js";
import { onPort } from "./port.js";
import { chromiumOptions, SCALE, type PointedAt } from "./sheet.js";
import { DRAFT_SCALE } from "./video.js";

/** Kept equal to the host's. */
const PART_LOG = "__part__";
/** Browsers aren't left open behind a page no one is using. */
const IDLE = 60_000;
/** Pieces drawn at once. */
const HANDS = 3;

export type PartName = {
  frame: number;
  taken: number[];
  show: "alone" | "without" | "over";
  of?: number;
};

/** "120-3.7-over3.png": frame 120, things 3 and 7 taken, what is over 3. Null for any other. */
export function partOf(file: string): PartName | null {
  const m = /^(\d{1,6})-(\d{1,2}(?:\.\d{1,2}){0,7})-(alone|without|over)(\d{1,2})?\.png$/.exec(
    file,
  );
  if (!m?.[1] || !m[2]) return null;
  const taken = m[2].split(".").map(Number);
  const show = m[3] as PartName["show"];
  const of = m[4] === undefined ? undefined : Number(m[4]);
  if ((show === "without") !== (of === undefined)) return null;
  if (of !== undefined && !taken.includes(of)) return null;
  return { frame: Number(m[1]), taken, show, ...(of === undefined ? {} : { of }) };
}

/** Whether the film still has, in the same places, what the draft had. */
export const sameThings = (
  then: (PointedAt | undefined)[],
  now: (Pick<PointedAt, "kind" | "name" | "box"> | null)[],
): boolean =>
  then.length === now.length &&
  then.every((a, i) => {
    const b = now[i];
    return (
      !!a &&
      !!b &&
      a.kind === b.kind &&
      a.name === b.name &&
      (["x", "y", "w", "h"] as const).every((k) => Math.abs(a.box[k] - b.box[k]) <= 3)
    );
  });

export type PartMaker = {
  /** Draws a piece to a PNG, transparent where there is nothing; false when the draft has no such. */
  draw: (part: PartName, out: string) => Promise<boolean>;
  close: () => Promise<void>;
};

export function partMaker({
  serveUrl,
  props,
  layers,
}: {
  serveUrl: string;
  props: CodeSheetOptions["props"];
  layers: Layers;
}): PartMaker {
  const open = async () => {
    const browser = await openBrowser("chrome", { chromiumOptions, forceDeviceScaleFactor: SCALE });
    try {
      const composition = await onPort((port) =>
        selectComposition({
          port,
          serveUrl,
          id: "Code",
          inputProps: props,
          chromiumOptions,
          puppeteerInstance: browser,
        }),
      );
      return { browser, composition };
    } catch (e) {
      await browser.close({ silent: true });
      throw e;
    }
  };
  let ready: ReturnType<typeof open> | null = null;
  let idle: NodeJS.Timeout | undefined;
  let busy = 0;
  const queue: (() => void)[] = [];
  const drawing = new Map<string, Promise<boolean>>();

  const close = async () => {
    clearTimeout(idle);
    const was = ready;
    ready = null;
    await was?.then(
      ({ browser }) => browser.close({ silent: true }),
      () => undefined,
    );
  };
  const make = async (part: PartName, out: string) => {
    const on = layersOn(layers, part.frame);
    const asked = part.taken.map((i) => on[i]);
    if (asked.some((a) => !a)) return false;
    if (busy >= HANDS) await new Promise<void>((go) => queue.push(go));
    busy++;
    clearTimeout(idle);
    try {
      ready ??= open();
      const { browser, composition } = await ready.catch((e: unknown) => {
        ready = null;
        throw e;
      });
      const { frame, ...asks } = part;
      const inputProps = { ...props, part: asks };
      const found: { things: Parameters<typeof sameThings>[1] } = { things: [] };
      mkdirSync(dirname(out), { recursive: true });
      const making = out.replace(/\.png$/, `.${String(process.pid)}.making.png`);
      await onPort((port) =>
        renderStill({
          port,
          composition: { ...composition, props: { ...composition.props, ...inputProps } },
          serveUrl,
          inputProps,
          frame,
          output: making,
          imageFormat: "png",
          scale: DRAFT_SCALE,
          chromiumOptions,
          puppeteerInstance: browser,
          onBrowserLog: (log) => {
            if (log.text.startsWith(PART_LOG))
              found.things = (JSON.parse(log.text.slice(PART_LOG.length)) as typeof found).things;
          },
        }),
      );
      if (!sameThings(asked, found.things)) return false;
      renameSync(making, out);
      return true;
    } finally {
      busy--;
      queue.shift()?.();
      if (busy === 0) {
        idle = setTimeout(() => void close(), IDLE);
        idle.unref();
      }
    }
  };
  return {
    draw: (part, out) => {
      const now = drawing.get(out) ?? make(part, out).finally(() => drawing.delete(out));
      drawing.set(out, now);
      return now;
    },
    close,
  };
}
