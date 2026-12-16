import { themeStyle } from "./theme.js";
import {
  clamp01,
  cubicBezier,
  easeInOut,
  easeOut,
  round3,
  segment,
  type Orientation,
} from "@repo/core";
import {
  CLICK_FRAMES,
  components,
  focusPoint,
  type CursorMove,
  type PlannedItem,
  type PlannedShot,
  type ResolvedCut,
  type Scene,
} from "@repo/schema";
import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type RefObject,
} from "react";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { adapters } from "./adapters.js";
import {
  cameraAt,
  cameraOffset,
  cameraTransform,
  followKey,
  layerBlur,
  motionBlur,
  type Rect,
} from "./camera.js";
import { itemProgress } from "./progress.js";
import { safeArea } from "./theme.js";
import { transitionStyle } from "./transitions.js";

const ORIENTATION: Record<Scene["format"], Orientation> = {
  "16:9": "landscape",
  "9:16": "portrait",
  "1:1": "square",
};

const JUSTIFY: Record<"center" | "top" | "bottom", CSSProperties["justifyContent"]> = {
  center: "center",
  top: "flex-start",
  bottom: "flex-end",
};

/**
 * An item at frame `frame` of its container. Outside its span it stays mounted but hidden:
 * it keeps its place (the camera can measure it before it enters) and isn't visible.
 */
export function PlacedItem({
  planned,
  scene,
  frame,
  press,
}: {
  planned: PlannedItem;
  scene: Scene;
  frame: number;
  /** Cursor click: the item presses in from its center. */
  press?: { scale: number; ox: number; oy: number } | undefined;
}): ReactElement {
  const { fps } = useVideoConfig();
  const { item, from, duration, exit, legacy } = planned;
  const meta = components[item.component];
  const adapter = adapters[item.component];
  const local = frame - from;
  const visible = local >= 0 && local < duration;
  // `pace` stretches or compresses the item's own animation (not loops or whole-item spans);
  // `seek` starts it partway, where another shot left it.
  const paced = adapter.timing.mode === "enter" ? local * item.pace + item.seek : local;
  let progress = visible ? itemProgress(paced, adapter.timing, duration, fps) : 0;

  let style: CSSProperties = {};
  if (legacy) {
    style = visible ? transitionStyle(item.transitionIn, item.transitionOut, local, duration) : {};
  } else if (exit && visible && local >= exit.start) {
    const e = easeInOut(clamp01((local - exit.start) / Math.max(1, exit.frames)));
    if (exit.kind === "reverse" && adapter.timing.mode === "enter") {
      // The enter in reverse, compressed: it leaves in the same language it arrived in.
      progress = Math.min(progress, 1 - e);
    } else {
      style = {
        opacity: round3(1 - e),
        filter: e > 0.01 ? `blur(${round3(e * 8)}px)` : "none",
        transform: `translateY(${round3(-e * 24)}px)`,
      };
    }
  }

  const common = { progress, scale: "video" as const, orientation: ORIENTATION[scene.format] };
  const content = (adapter.render as (p: unknown, c: typeof common) => ReactElement)(
    item.props,
    common,
  );
  const hidden: CSSProperties = visible ? {} : { visibility: "hidden" };

  if (meta.layout === "fill") {
    return <AbsoluteFill style={{ ...style, ...hidden }}>{content}</AbsoluteFill>;
  }
  return (
    <AbsoluteFill
      data-cam-id={item.id}
      data-component={item.component}
      style={{
        ...safeArea(scene.format),
        justifyContent: JUSTIFY[item.position ?? meta.defaultPosition],
        alignItems: "stretch",
        ...style,
        ...(press
          ? {
              transform: `scale(${String(round3(press.scale))}) ${style.transform ?? ""}`.trim(),
              transformOrigin: `${String(round3(press.ox))}px ${String(round3(press.oy))}px`,
            }
          : {}),
        ...hidden,
      }}
    >
      {content}
    </AbsoluteFill>
  );
}

/** Layout rect (without transforms) of `el` relative to `root`. */
function layoutRect(el: HTMLElement, root: HTMLElement): Rect {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== root) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

/**
 * The area `el`'s content actually takes up, in frame px: the union of its leaves, clipped
 * by clipping ancestors (a rolling counter has long, hidden digit strips).
 * Text is measured with a Range, so a full-width row with short text (a terminal)
 * counts only what's written. Letters not yet typed already take up their space.
 * Measured in screen px and divided by `root`'s scale (camera and Player included).
 */
function contentRect(el: HTMLElement, root: HTMLElement): Rect {
  const base = root.getBoundingClientRect();
  const k = root.offsetWidth > 0 ? base.width / root.offsetWidth : 1;
  const clips = new Map<Element, DOMRect | null>();
  const clipOf = (n: Element): DOMRect | null => {
    if (!clips.has(n)) {
      const o = getComputedStyle(n);
      const clipped = o.overflowX !== "visible" || o.overflowY !== "visible";
      clips.set(n, clipped ? n.getBoundingClientRect() : null);
    }
    return clips.get(n) ?? null;
  };
  const range = document.createRange();
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const add = (r: DOMRect, from: Element | null) => {
    if (r.width === 0 && r.height === 0) return;
    let [a, b, c, d] = [r.left, r.top, r.right, r.bottom];
    for (let n = from; n && n !== el.parentElement; n = n.parentElement) {
      const clip = clipOf(n);
      if (!clip) continue;
      a = Math.max(a, clip.left);
      b = Math.max(b, clip.top);
      c = Math.min(c, clip.right);
      d = Math.min(d, clip.bottom);
    }
    if (c <= a || d <= b) return;
    x0 = Math.min(x0, a);
    y0 = Math.min(y0, b);
    x1 = Math.max(x1, c);
    y1 = Math.max(y1, d);
  };
  // Text: each text node with a Range (including loose text next to an icon).
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    if (!t.textContent?.trim()) continue;
    range.selectNodeContents(t);
    add(range.getBoundingClientRect(), t.parentElement);
  }
  // Shapes without text (bars, icons, boxes): the leaves, by their box.
  for (const leaf of el.querySelectorAll<HTMLElement>("*")) {
    if (leaf.offsetWidth === 0 || leaf.textContent.trim() !== "") continue;
    if ([...leaf.children].some((c) => c instanceof HTMLElement)) continue;
    add(leaf.getBoundingClientRect(), leaf.parentElement);
  }
  if (x0 === Infinity) return layoutRect(el, root);
  return {
    x: (x0 - base.left) / k,
    y: (y0 - base.top) / k,
    w: (x1 - x0) / k,
    h: (y1 - y0) / k,
  };
}

/**
 * Measures once where each item with an `id` ended up, in camera-layer px (the height never
 * changes). On mount the frame may not have a size yet: it's measured once it does (and again
 * if it changes), and only then is the render released.
 */
function useMeasuredRects(
  root: RefObject<HTMLDivElement | null>,
  needs: boolean,
): ReadonlyMap<string, Rect> {
  const [rects, setRects] = useState<Map<string, Rect> | null>(null);
  const [handle] = useState(() => (needs ? delayRender("Measuring shot items") : null));
  useLayoutEffect(() => {
    const el = root.current;
    if (!needs || !el) return;
    let fontsReady = false;
    let released = false;
    const measure = () => {
      if (el.offsetWidth === 0) return;
      const map = new Map<string, Rect>();
      el.querySelectorAll<HTMLElement>("[data-cam-id]").forEach((wrap) => {
        const id = wrap.dataset.camId;
        const child = wrap.firstElementChild;
        if (id && child instanceof HTMLElement) {
          map.set(id, contentRect(child, el));
          // Where the item gets clicked, if it marks it (a prompt's send button).
          const hit = child.querySelector<HTMLElement>("[data-click-point]");
          if (hit) map.set(clickKey(id), contentRect(hit, el));
        }
      });
      setRects(map);
      // Release the frame only with the fonts in: text measured in a fallback font is narrower.
      if (fontsReady && !released && handle !== null) {
        released = true;
        continueRender(handle);
      }
    };
    measure();
    void document.fonts.ready.then(() => {
      fontsReady = true;
      measure();
    });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
    };
  }, [root, needs, handle]);
  return rects ?? EMPTY;
}
const EMPTY: ReadonlyMap<string, Rect> = new Map();

/** A frame where the item has fully entered and hasn't started to leave. */
function restFrame(p: PlannedItem): number {
  return p.from + (p.exit ? p.exit.start : p.duration) - 1;
}

/** Key of the click point an item marks (`data-click-point`). */
function clickKey(id: string): string {
  return `click:${id}`;
}

/**
 * What the camera tracks (`follow`), measured every frame after paint: the point the item
 * marks (`data-focus-point`) or, if it marks none, its box. If it changed, it repaints before
 * the frame goes out (a layout effect), so every frame uses its own measurement. The point
 * doesn't depend on the camera (it's measured in layer px), so the second pass changes nothing.
 */
function useFollowRects(
  root: RefObject<HTMLDivElement | null>,
  ids: readonly string[],
  frame: number,
  /** The fixed measurements: they arrive once the frame has a size, and then it measures again. */
  measured: ReadonlyMap<string, Rect>,
): ReadonlyMap<string, Rect> {
  const [rects, setRects] = useState<ReadonlyMap<string, Rect>>(EMPTY);
  const key = ids.join(",");
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || key === "" || el.offsetWidth === 0) return;
    const base = el.getBoundingClientRect();
    const k = base.width / el.offsetWidth;
    const next = new Map<string, Rect>();
    for (const id of key.split(",")) {
      const wrap = el.querySelector<HTMLElement>(`[data-cam-id="${id}"]`);
      const point = wrap?.querySelector("[data-focus-point]") ?? wrap?.firstElementChild;
      if (!point) continue;
      const r = point.getBoundingClientRect();
      next.set(followKey(id), {
        x: (r.left - base.left) / k,
        y: (r.top - base.top) / k,
        w: r.width / k,
        h: r.height / k,
      });
    }
    const same =
      next.size === rects.size &&
      [...next].every(([id, a]) => {
        const b = rects.get(id);
        return (
          b !== undefined &&
          Math.abs(a.x - b.x) < 0.01 &&
          Math.abs(a.y - b.y) < 0.01 &&
          Math.abs(a.w - b.w) < 0.01 &&
          Math.abs(a.h - b.h) < 0.01
        );
      });
    // On purpose: measure after paint and repaint before the frame goes out.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!same) setRects(next);
  }, [root, key, frame, rects, measured]);
  return rects;
}

type Press = { scale: number; ox: number; oy: number };

/** Layer the camera moves: the stage items, with motion blur while it moves. */
function CameraLayer({
  shot,
  scene,
  frame,
  rects,
  presses,
  root,
}: {
  shot: PlannedShot;
  scene: Scene;
  frame: number;
  rects: ReadonlyMap<string, Rect>;
  presses: ReadonlyMap<string, Press>;
  root: RefObject<HTMLDivElement | null>;
}): ReactElement {
  const { width, height } = useVideoConfig();
  const state = cameraAt(shot.camera, frame, width, height, rects);
  const before = cameraAt(shot.camera, frame - 1, width, height, rects);
  const blur = frame > 0 ? layerBlur(motionBlur(before, state, width, height), state.zoom) : 0;
  const moving = state.zoom !== 1 || state.fx !== width / 2 || state.fy !== height / 2;
  const style: CSSProperties = {};
  if (moving) {
    style.transform = cameraTransform(state, width, height);
    style.transformOrigin = "0 0";
  }
  if (blur > 0) style.filter = `blur(${String(blur)}px)`;
  return (
    <AbsoluteFill ref={root} style={style}>
      {shot.stage.map((p, i) => (
        <PlacedItem
          key={i}
          planned={p}
          scene={scene}
          frame={frame}
          press={p.item.id ? presses.get(p.item.id) : undefined}
        />
      ))}
    </AbsoluteFill>
  );
}

const cursorEase = cubicBezier([0.65, 0, 0.35, 1]);
/** Arrow tip inside the 24 icon: (4, 3). */
const CURSOR_SIZE = 76;
const TIP = { x: (4 / 24) * CURSOR_SIZE, y: (3 / 24) * CURSOR_SIZE };

type CursorFrame = {
  x: number;
  y: number;
  opacity: number;
  pressed: number;
  ripple: { x: number; y: number; t: number } | null;
  presses: Map<string, Press>;
};

/**
 * Where the cursor is at a frame of the shot, in screen px. It goes to items (tracking them if
 * the camera moves) or to fixed points, in an arc with ease-in-out; on arrival it can click.
 */
function cursorAt(
  shot: PlannedShot,
  frame: number,
  width: number,
  height: number,
  rects: ReadonlyMap<string, Rect>,
): CursorFrame {
  const cam = cameraOffset(cameraAt(shot.camera, frame, width, height, rects), width, height);
  const pointOf = (m: CursorMove): [number, number] => {
    const r = m.target ? (rects.get(clickKey(m.target)) ?? rects.get(m.target)) : undefined;
    if (r) return [cam.tx + (r.x + r.w / 2) * cam.z, cam.ty + (r.y + r.h / 2) * cam.z];
    const [fx, fy] = m.focus ? focusPoint(m.focus) : [0.5, 0.5];
    return [fx * width, fy * height];
  };
  const start: [number, number] = shot.cursorStart
    ? [shot.cursorStart[0] * width, shot.cursorStart[1] * height]
    : [width * 0.82, height * 1.06];
  const first = shot.cursor[0];
  let opacity = shot.cursorStart ? 1 : first ? segment(frame, first.at, first.at + 8) : 0;
  let [x, y] = start;
  let from = start;
  let pressed = 0;
  let ripple: CursorFrame["ripple"] = null;
  const presses = new Map<string, Press>();
  for (const move of shot.cursor) {
    const to = pointOf(move);
    if (frame >= move.at) {
      const t = cursorEase(clamp01((frame - move.at) / move.duration));
      const dist = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const arc = Math.sin(t * Math.PI) * -Math.min(90, dist * 0.12);
      x = from[0] + (to[0] - from[0]) * t;
      y = from[1] + (to[1] - from[1]) * t + arc;
      const arrive = move.at + move.duration;
      if (move.click && frame >= arrive) {
        const c = clamp01((frame - arrive) / CLICK_FRAMES);
        if (c < 1) {
          pressed = Math.sin(c * Math.PI);
          ripple = { x: to[0], y: to[1], t: c };
          const r = move.target ? rects.get(move.target) : undefined;
          // If the item marks where it gets clicked, it responds on its own (its button presses).
          if (r && move.target && !rects.has(clickKey(move.target))) {
            presses.set(move.target, {
              scale: 1 - pressed * 0.06,
              ox: r.x + r.w / 2,
              oy: r.y + r.h / 2,
            });
          }
        }
      }
    }
    if (move.hide) {
      const end = move.at + move.duration + (move.click ? CLICK_FRAMES : 0);
      opacity *= 1 - segment(frame, end, end + 8);
    }
    from = to;
  }
  // `from` and `to` use the item's current position: if the camera moves while the cursor
  // rests on it, the cursor goes along.
  if (shot.cursor.length === 0) opacity = 0;
  return { x, y, opacity, pressed, ripple, presses };
}

/** The on-screen cursor: it doesn't grow with the zoom and stays outside the shot's cut. */
function CursorView({ c }: { c: CursorFrame }): ReactElement | null {
  if (c.opacity <= 0) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {c.ripple ? (
        <span
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: CURSOR_SIZE * 2.4,
            height: CURSOR_SIZE * 2.4,
            boxSizing: "border-box",
            borderRadius: "50%",
            border: "3px solid var(--text)",
            transform: `translate(${round3(c.ripple.x)}px, ${round3(c.ripple.y)}px) translate(-50%, -50%) scale(${round3(0.4 + easeOut(c.ripple.t) * 0.8)})`,
            opacity: round3((1 - c.ripple.t) * 0.6 * c.opacity),
          }}
        />
      ) : null}
      <svg
        width={CURSOR_SIZE}
        height={CURSOR_SIZE}
        viewBox="0 0 24 24"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          transform: `translate(${round3(c.x - TIP.x)}px, ${round3(c.y - TIP.y)}px) scale(${round3(1 - c.pressed * 0.15)})`,
          transformOrigin: `${String(round3(TIP.x))}px ${String(round3(TIP.y))}px`,
          opacity: round3(c.opacity),
          filter: "drop-shadow(0 2px 4px rgb(0 0 0 / 0.4))",
        }}
      >
        <path
          d="M4 3l15 7.5-6.5 1.8L9.7 19z"
          fill="var(--text)"
          stroke="var(--bg)"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      </svg>
    </AbsoluteFill>
  );
}

/** Pan curve (`push`): leaves and arrives smoothly, without the UI's slow start. */
const panEase = cubicBezier([0.7, 0, 0.2, 1]);

/** Style of the whole shot during its enter or exit cut. */
function cutStyle(kind: ResolvedCut, t: number, phase: "in" | "out"): CSSProperties {
  if (phase === "out") {
    if (kind === "zoom") {
      // Goes toward the camera: grows, blurs and fades out in the second half.
      return {
        transform: `scale(${round3(1 + t * 0.14)})`,
        filter: `blur(${round3(t * 14)}px)`,
        opacity: round3(1 - segment(t, 0.35, 1)),
      };
    }
    return {};
  }
  const hidden = 1 - t;
  switch (kind) {
    case "zoom":
      // Arrives from behind: from slightly smaller and blurred to sharp.
      return {
        transform: `scale(${round3(1 - hidden * 0.08)})`,
        filter: hidden > 0.01 ? `blur(${round3(hidden * 12)}px)` : "none",
        opacity: round3(segment(t, 0, 0.6)),
      };
    case "fade":
      return { opacity: round3(t) };
    case "wipe":
      return { clipPath: `inset(0 ${round3(hidden * 100)}% 0 0)` };
    case "iris":
      return { clipPath: `circle(${round3(easeOut(t) * 75)}% at 50% 50%)` };
    default:
      return {};
  }
}

/** Pan: both shots slide together, like a traveling camera, with motion blur. */
function panStyle(raw: number, frames: number, phase: "in" | "out", width: number): CSSProperties {
  const e = panEase(raw);
  const prev = panEase(clamp01(raw - 1 / frames));
  const speed = (e - prev) * width;
  const blur = Math.min(8, Math.max(0, speed - 10) * 0.05);
  const x = phase === "in" ? (1 - e) * 100 : -e * 100;
  return {
    transform: `translateX(${round3(x)}%)`,
    ...(blur > 0.01 ? { filter: `blur(${round3(blur)}px)` } : {}),
  };
}

const OPAQUE: ReadonlySet<ResolvedCut> = new Set(["fade", "wipe", "iris", "push"]);

/**
 * A shot: still background, stage with camera, its cut and the cursor on top (on screen, outside
 * the cut: in a pan the shot slides under the cursor). Inside, the frame is relative
 * to the shot.
 */
export function ShotView({ shot, scene }: { shot: PlannedShot; scene: Scene }): ReactElement {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const root = useRef<HTMLDivElement>(null);
  const measureRoot = useRef<HTMLDivElement>(null);
  const needs = shot.camera.some((m) => m.target) || shot.cursor.some((m) => m.target);
  // Targets are measured on a hidden copy of the stage with every item at rest, never on the
  // live frame: Remotion renders in several tabs, each mounting the shot at a different frame,
  // and an item measured mid-entrance (half typed, still rising) would put the camera
  // somewhere slightly different in each tab, so the framing would jump every few frames.
  const measured = useMeasuredRects(measureRoot, needs);
  const followed = useFollowRects(
    root,
    shot.camera.flatMap((m) => (m.follow && m.target ? [m.target] : [])),
    frame,
    measured,
  );
  const rects = followed.size > 0 ? new Map([...measured, ...followed]) : measured;

  let style: CSSProperties = {};
  let cutOutT = 0;
  if (shot.cutIn && frame < shot.cutIn.frames) {
    const raw = clamp01(frame / shot.cutIn.frames);
    style =
      shot.cutIn.kind === "push"
        ? panStyle(raw, shot.cutIn.frames, "in", width)
        : cutStyle(shot.cutIn.kind, easeInOut(raw), "in");
  } else if (shot.cutOut && frame >= shot.duration - shot.cutOut.frames) {
    const raw = clamp01((frame - (shot.duration - shot.cutOut.frames)) / shot.cutOut.frames);
    cutOutT = raw;
    style =
      shot.cutOut.kind === "push"
        ? panStyle(raw, shot.cutOut.frames, "out", width)
        : cutStyle(shot.cutOut.kind, easeInOut(raw), "out");
  }
  // If it enters covering the previous one and has no background of its own, paint the theme background.
  const opaque =
    shot.theme !== undefined ||
    (shot.cutIn !== null && OPAQUE.has(shot.cutIn.kind) && shot.backdrop.length === 0);
  // A shot with its own theme carries its tokens, so everything inside reads them.
  const themed = shot.theme ? themeStyle(shot.theme, scene.accent, scene.brand) : {};

  const cursor = cursorAt(shot, frame, width, height, rects);
  // The next shot picks up the cursor from the same point: this one hides it on the cut.
  if (cutOutT > 0) cursor.opacity = shot.cursorHandoff ? 0 : cursor.opacity * (1 - cutOutT);

  return (
    <>
      <AbsoluteFill style={{ ...themed, ...(opaque ? { background: "var(--bg)" } : {}), ...style }}>
        {shot.backdrop.map((p, i) => (
          <PlacedItem key={i} planned={p} scene={scene} frame={frame} />
        ))}
        <CameraLayer
          shot={shot}
          scene={scene}
          frame={frame}
          rects={rects}
          presses={cursor.presses}
          root={root}
        />
      </AbsoluteFill>
      {needs ? (
        <AbsoluteFill ref={measureRoot} aria-hidden="true" style={{ visibility: "hidden" }}>
          {shot.stage.map((p, i) => (
            <PlacedItem key={i} planned={p} scene={scene} frame={restFrame(p)} />
          ))}
        </AbsoluteFill>
      ) : null}
      {shot.theme ? (
        <AbsoluteFill style={{ ...themed, pointerEvents: "none" }}>
          <CursorView c={cursor} />
        </AbsoluteFill>
      ) : (
        <CursorView c={cursor} />
      )}
    </>
  );
}
