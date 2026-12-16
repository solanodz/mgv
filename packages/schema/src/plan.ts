import {
  backgroundKey,
  components,
  CUT_TIMING,
  cutTiming,
  itemDuration,
  resolveCut,
  shotStarts,
  focusPoint,
  type CameraMove,
  type CursorMove,
  type ComponentName,
  type ResolvedCut,
  type Scene,
  type TimelineItem,
} from "./scene.js";

/**
 * Each item's own exit when its shot ends with a `content` cut.
 * - `reverse`: the enter animation reversed and compressed (the title leaves word by word).
 * - `soft`: fades out with a little blur and rises slightly.
 * Items not listed use `soft`.
 */
export const EXIT_KIND: Partial<Record<ComponentName, "reverse" | "soft">> = {
  TitleReveal: "reverse",
  Subtitle: "reverse",
  Highlight: "reverse",
  FeatureList: "reverse",
  Badge: "reverse",
  Quote: "reverse",
  CTA: "reverse",
  Timeline: "reverse",
  TaskList: "reverse",
  ToggleList: "reverse",
  AvatarStack: "reverse",
  Rating: "reverse",
};

export type ItemExit = { start: number; frames: number; kind: "reverse" | "soft" };

export type PlannedItem = {
  item: TimelineItem;
  /** Start frame relative to its container (the video or the shot). */
  from: number;
  duration: number;
  /** Own exit, in frames relative to the item. `null`: the shot's cut handles it. */
  exit: ItemExit | null;
  /** `timeline` layers: they use `transitionIn` and `transitionOut`. */
  legacy: boolean;
};

export type PlannedShot = {
  index: number;
  start: number;
  duration: number;
  /** How it enters (null on the first) and how it exits (null on the last). */
  cutIn: { kind: ResolvedCut; frames: number } | null;
  cutOut: { kind: ResolvedCut; frames: number } | null;
  /** The shot's own theme, when it differs from the scene's. */
  theme?: "dark" | "light";
  /** Backgrounds (`fill`): they stay still even when the camera moves. */
  backdrop: PlannedItem[];
  /** Everything else: what the camera moves. */
  stage: PlannedItem[];
  camera: CameraMove[];
  cursor: CursorMove[];
  /** Where the cursor starts, in fractions of the frame: where the previous shot left it. */
  cursorStart: readonly [number, number] | null;
  /** The next shot continues the cursor: this one hides it when the cut starts. */
  cursorHandoff: boolean;
};

export type ScenePlan = { layers: PlannedItem[]; shots: PlannedShot[] };

const EXIT_FRAMES = CUT_TIMING.content.frames;

/** Where a shot's cursor ends, if it ends at a fixed point on screen. */
function cursorEnd(shot: Scene["shots"][number] | undefined): readonly [number, number] | null {
  const last = shot?.cursor.at(-1);
  return last?.focus ? focusPoint(last.focus) : null;
}

/**
 * Turns the scene into what has to be drawn: global layers and shots with absolute times,
 * resolved cuts and each item's exit. Pure: the render uses it and the tests check it.
 * If two consecutive shots share the same background and the cut is `content`, that background
 * is drawn once from start to end (it keeps moving without restarting).
 */
export function planScene(scene: Scene): ScenePlan {
  const layers: PlannedItem[] = scene.timeline.map((item) => ({
    item,
    from: item.from,
    duration: itemDuration(item),
    exit: null,
    legacy: true,
  }));
  const starts = shotStarts(scene.shots);
  const cuts = scene.shots.map((shot, i) => {
    const prev = scene.shots[i - 1];
    return prev ? resolveCut(prev, shot) : null;
  });

  // Runs of consecutive shots that share a background with `content` cuts.
  const shared = new Set<number>();
  for (let i = 0; i < scene.shots.length;) {
    let j = i;
    const shot = scene.shots[i];
    if (!shot) break;
    const key = backgroundKey(shot);
    while (
      key !== "[]" &&
      !shot.theme &&
      j + 1 < scene.shots.length &&
      cuts[j + 1] === "content" &&
      backgroundKey(scene.shots[j + 1] ?? { items: [] }) === key
    ) {
      j++;
    }
    if (j > i) {
      const first = starts[i] ?? 0;
      const last = scene.shots[j];
      const end = (starts[j] ?? 0) + (last?.duration ?? 0);
      for (const item of shot.items.filter((it) => components[it.component].layout === "fill")) {
        layers.push({ item, from: first, duration: end - first, exit: null, legacy: false });
      }
      for (let k = i; k <= j; k++) shared.add(k);
    }
    i = j + 1;
  }

  const shots: PlannedShot[] = scene.shots.map((shot, i) => {
    const prev = scene.shots[i - 1];
    const next = scene.shots[i + 1];
    const timeIn = prev ? cutTiming(prev, shot) : null;
    const timeOut = next ? cutTiming(shot, next) : null;
    const cutIn = timeIn ? { kind: timeIn.kind, frames: timeIn.frames } : null;
    const cutOut = timeOut ? { kind: timeOut.kind, frames: timeOut.frames } : null;
    const backdrop: PlannedItem[] = [];
    const stage: PlannedItem[] = [];
    for (const item of shot.items) {
      const fill = components[item.component].layout === "fill";
      if (fill && shared.has(i)) continue;
      const duration = item.duration ?? shot.duration - item.from;
      const toEnd = item.from + duration >= shot.duration;
      // Exits on its own if it ends before the shot or if the shot leaves with a `content` cut.
      // In the last shot, whatever reaches the end stays: the video closes on that frame.
      const ownExit = !fill && (!toEnd || cutOut?.kind === "content");
      const frames = Math.min(EXIT_FRAMES, Math.floor(duration / 3));
      const planned: PlannedItem = {
        item,
        from: item.from,
        duration,
        exit: ownExit
          ? {
              start: duration - frames,
              frames,
              kind: EXIT_KIND[item.component] ?? "soft",
            }
          : null,
        legacy: false,
      };
      (fill ? backdrop : stage).push(planned);
    }
    return {
      index: i,
      start: starts[i] ?? 0,
      duration: shot.duration,
      cutIn,
      cutOut,
      backdrop,
      stage,
      ...(shot.theme && { theme: shot.theme }),
      camera: shot.camera,
      cursor: shot.cursor,
      cursorStart: cursorEnd(scene.shots[i - 1]),
      cursorHandoff: shot.cursor.length > 0 && (scene.shots[i + 1]?.cursor.length ?? 0) > 0,
    };
  });

  return { layers, shots };
}
