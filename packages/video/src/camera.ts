import { clamp01, cubicBezier } from "@repo/core";
import { AUTO_ZOOM_MAX, FOCUS_ANCHORS, type CameraMove } from "@repo/schema";

export type Rect = { x: number; y: number; w: number; h: number };
export type CameraState = { zoom: number; fx: number; fy: number };

/**
 * Camera curve: starts decisively and brakes long, like a real camera zoom.
 * The UI ease-in-out takes too long to start and feels slow on a zoom-in.
 */
export const cameraEase = cubicBezier([0.5, 0, 0.1, 1]);
const smooth = cubicBezier([0.65, 0, 0.35, 1]);
const EASES = { snap: cameraEase, smooth, linear: (t: number) => t } as const;

/** How much of the frame an item framed on its own takes up (`target` without `zoom`). */
export const FIT = 0.7;

/** Key of the point a move with `follow` tracks (measured every frame). */
export function followKey(id: string): string {
  return `follow:${id}`;
}

/** State a move leads to: zoom and the point (in frame px) that ends up centered. */
export function moveTarget(
  move: CameraMove,
  width: number,
  height: number,
  rects: ReadonlyMap<string, Rect>,
): CameraState {
  const rect = move.target
    ? ((move.follow ? rects.get(followKey(move.target)) : undefined) ?? rects.get(move.target))
    : undefined;
  if (rect) {
    const fit = Math.min((width * FIT) / rect.w, (height * FIT) / rect.h);
    return {
      zoom: move.zoom ?? Math.min(AUTO_ZOOM_MAX, Math.max(1, fit)),
      fx: rect.x + rect.w / 2,
      fy: rect.y + rect.h / 2,
    };
  }
  const focus = move.focus;
  const [ax, ay] =
    focus === undefined
      ? [0.5, 0.5]
      : typeof focus === "string"
        ? FOCUS_ANCHORS[focus]
        : [focus.x, focus.y];
  return { zoom: move.zoom ?? 1, fx: ax * width, fy: ay * height };
}

/**
 * Where the focus is when a move from zoom `z0` to `z1` has reached zoom `z`, as a fraction of the
 * way (0 to 1). Moving the focus in step with the zoom (not with time) makes the move a zoom about
 * one fixed point: the target heads for the center the whole way. Moving it linearly while the
 * zoom grows on a log scale overshoots: in a deep zoom-in the target first drifts out toward the
 * edge and then comes back, a bounce.
 */
export function focusProgress(z0: number, z1: number, z: number, t: number): number {
  if (Math.abs(Math.log(z1 / z0)) < 1e-3) return t;
  return (1 - z0 / z) / (1 - z0 / z1);
}

/**
 * Camera state at a frame of the shot. Moves run in order and don't overlap; each one starts
 * where the previous one left off and arrives with its own ease. Zoom is interpolated on a
 * logarithmic scale and the point follows it (see `focusProgress`), so a zoom never bounces.
 */
export function cameraAt(
  moves: readonly CameraMove[],
  frame: number,
  width: number,
  height: number,
  rects: ReadonlyMap<string, Rect>,
): CameraState {
  let state: CameraState = { zoom: 1, fx: width / 2, fy: height / 2 };
  for (const move of moves) {
    if (frame < move.at) break;
    const to = moveTarget(move, width, height, rects);
    const t = EASES[move.ease](clamp01((frame - move.at) / move.duration));
    if (t >= 1) {
      state = to;
      continue;
    }
    // Logarithmic: every frame zooms by the same ratio (1→2 looks the same as 100→200).
    const zoom = state.zoom * Math.pow(to.zoom / state.zoom, t);
    const u = focusProgress(state.zoom, to.zoom, zoom, t);
    state = {
      zoom,
      fx: state.fx + (to.fx - state.fx) * u,
      fy: state.fy + (to.fy - state.fy) * u,
    };
    break;
  }
  return state;
}

/** Layer offset and scale (origin 0 0), never showing outside the frame. */
export function cameraOffset(
  state: CameraState,
  width: number,
  height: number,
): { tx: number; ty: number; z: number } {
  const z = state.zoom;
  const clamp = (v: number, min: number) => Math.min(0, Math.max(min, v));
  return {
    tx: clamp(width / 2 - state.fx * z, width - width * z),
    ty: clamp(height / 2 - state.fy * z, height - height * z),
    z,
  };
}

/**
 * Layer transform: the focus point ends up centered, never showing outside the frame
 * (if the focus is near an edge, the framing shifts just enough).
 */
export function cameraTransform(state: CameraState, width: number, height: number): string {
  const { tx, ty, z } = cameraOffset(state, width, height);
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return `translate(${String(r(tx))}px, ${String(r(ty))}px) scale(${String(r(z))})`;
}

/** Motion blur cap, in px: visible in motion without muddying what's being read. */
export const MAX_MOTION_BLUR = 5;

/**
 * Motion blur for a frame, in screen px: how far whatever is at the center of the frame moved
 * since the previous frame, plus how much the image spreads from the relative scale change. It's
 * measured at the center because that's where the eye is: in a slow push-in at high zoom the
 * edges fly but the center barely moves. Still, 0; at the peak of a snap, close to the cap.
 */
export function motionBlur(
  prev: CameraState,
  next: CameraState,
  width: number,
  height: number,
): number {
  const a = cameraOffset(prev, width, height);
  const b = cameraOffset(next, width, height);
  // Content point that was at the center of the screen, and where it is now.
  const cx = (width / 2 - a.tx) / a.z;
  const cy = (height / 2 - a.ty) / a.z;
  const pan = Math.hypot(b.tx + cx * b.z - width / 2, b.ty + cy * b.z - height / 2);
  const grow = (Math.abs(b.z - a.z) / Math.min(a.z, b.z)) * (width / 2);
  const blur = Math.max(0, pan + grow - 6) * 0.08;
  return Math.round(Math.min(MAX_MOTION_BLUR, blur) * 100) / 100;
}

/**
 * The blur lives on the scaling layer: to show `px` on screen it has to be divided by the
 * zoom (otherwise, at 7× a 5 px blur looks like 35).
 */
export function layerBlur(px: number, zoom: number): number {
  return Math.round((px / Math.max(1, zoom)) * 100) / 100;
}
