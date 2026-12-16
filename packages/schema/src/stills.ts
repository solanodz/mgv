import { entranceFrames } from "./lint.js";
import { planScene } from "./plan.js";
import { components, sceneDuration, TRANSITION_OUT_FRAMES, type Scene } from "./scene.js";

/**
 * A frame worth looking at, and why. `cut` frames show two shots in motion: they are for the eye
 * only, and the geometric checks skip them.
 */
export type ContactFrame = {
  frame: number;
  label: string;
  kind: "rest" | "camera" | "cut" | "last";
};

/** Frames after an entrance lands before the "at rest" still: mid reading time. */
const SETTLE = 15;
/** Stills closer than this to an earlier one are dropped. */
const MIN_GAP = 3;
/** Most stills in one sheet. */
export const MAX_CONTACT_FRAMES = 40;

/**
 * The frames a reviewer needs to judge a scene, chosen from its plan instead of one per second:
 * each shot (or timeline layer) at rest, the middle of each cut, where each camera move lands,
 * and the last frame. Rendering is deterministic, so these stills are the video.
 */
export function contactFrames(scene: Scene): ContactFrame[] {
  const plan = planScene(scene);
  const out: ContactFrame[] = [];

  plan.layers
    .filter((l) => l.legacy && components[l.item.component].layout !== "fill")
    .forEach((l) => {
      const shown = l.duration - 1 - (l.item.transitionOut === "none" ? 0 : TRANSITION_OUT_FRAMES);
      const at = Math.max(0, Math.min(entranceFrames(l.item) + SETTLE, shown));
      out.push({ frame: l.from + at, label: `${l.item.component} at rest`, kind: "rest" });
    });

  plan.shots.forEach((shot) => {
    const n = String(shot.index + 1);
    if (shot.cutIn && shot.cutIn.frames > 0) {
      out.push({
        frame: shot.start + Math.floor(shot.cutIn.frames / 2),
        label: `Cut into shot ${n} (${shot.cutIn.kind})`,
        kind: "cut",
      });
    }
    const ready = Math.max(0, ...shot.stage.map((p) => p.from + entranceFrames(p.item)));
    const shown = shot.duration - 1 - (shot.cutOut?.frames ?? 0);
    out.push({
      frame: shot.start + Math.max(0, Math.min(ready + SETTLE, shown)),
      label: `Shot ${n} at rest`,
      kind: "rest",
    });
    shot.camera.forEach((m, k) => {
      if (m.ease === "linear") return;
      out.push({
        frame: shot.start + Math.min(m.at + m.duration, shot.duration - 1),
        label: `Shot ${n}, camera move ${String(k + 1)} lands`,
        kind: "camera",
      });
    });
  });

  out.push({ frame: sceneDuration(scene) - 1, label: "Last frame", kind: "last" });

  const sorted = out.sort((a, b) => a.frame - b.frame);
  const kept: ContactFrame[] = [];
  for (const f of sorted) {
    const prev = kept.at(-1);
    if (prev && f.frame - prev.frame < MIN_GAP) continue;
    kept.push(f);
  }
  return kept.slice(0, MAX_CONTACT_FRAMES);
}
