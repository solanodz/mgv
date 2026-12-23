// The kit a film written as code may import as "cutside:kit": what every hand-made film rewrites
// otherwise. None of it is required: a film that imports nothing from here is as welcome.
import { Audio } from "@remotion/media";
import { SOUND_IDS, type SoundId } from "@repo/schema";
import { useContext, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { Easing, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { CutContext, startsAt } from "./cuts.js";
import { Muted, Reading } from "./muted.js";

export { Captions, type CaptionLines, type Without } from "./captions.js";
export { cutting, WithCuts, type Cutting, type VideoCuts } from "./cuts.js";
export { Layered, type Place, type VideoLayers } from "./layered.js";
export { Covered, useSafeArea, type SafeArea } from "./safe.js";
export { Zoom, Zoomed, type Stretch } from "./zoom.js";
export { Muted, Reading };

/** Things arriving: fast, then settling. */
export const EXPO = Easing.bezier(0.16, 1, 0.3, 1);
/** Things crossing the frame: a strong in-out. */
export const MOVE = Easing.bezier(0.77, 0, 0.175, 1);
export const INOUT = Easing.bezier(0.65, 0, 0.35, 1);
export const OUT = Easing.bezier(0.33, 1, 0.68, 1);
export const IN = Easing.bezier(0.32, 0, 0.67, 0);
/** A small overshoot, for something that pops into place. */
export const BACK = Easing.bezier(0.34, 1.4, 0.64, 1);
export const LINEAR = (t: number) => t;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** 0 before `from`, 1 after `to`, eased in between. */
export function progress(
  frame: number,
  from: number,
  to: number,
  easing: (t: number) => number = EXPO,
): number {
  return interpolate(frame, [from, to], [0, 1], { ...clamp, easing });
}

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export type Rect = { x: number; y: number; w: number; h: number; r: number };

export const lerpRect = (a: Rect, b: Rect, t: number): Rect => ({
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
  w: mix(a.w, b.w, t),
  h: mix(a.h, b.h, t),
  r: mix(a.r, b.r, t),
});

/** A rect as an absolutely placed box's style. */
export const place = (r: Rect): CSSProperties => ({
  position: "absolute",
  left: r.x,
  top: r.y,
  width: r.w,
  height: r.h,
  borderRadius: r.r,
});

/** Rising into place out of a slight blur, as a page reveals on scroll. */
export function useEnter(from: number, duration = 30, rise = 28): CSSProperties {
  const t = progress(useCurrentFrame(), from, from + duration);
  return {
    opacity: t,
    transform: `translateY(${String((1 - t) * rise)}px)`,
    filter: t < 1 ? `blur(${String((1 - t) * 6)}px)` : undefined,
  };
}

/** Words rising out of their own line, one after another: how a headline is set down. */
export function Rise({
  text,
  from,
  stagger = 4,
  duration = 28,
  style,
}: {
  text: string;
  from: number;
  stagger?: number;
  duration?: number;
  style?: CSSProperties;
}): ReactElement {
  const frame = useCurrentFrame();
  return (
    <span style={style}>
      {text.split(" ").map((word, i) => {
        const t = progress(frame, from + i * stagger, from + i * stagger + duration);
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              overflow: "hidden",
              verticalAlign: "top",
              paddingBottom: "0.12em",
              marginBottom: "-0.12em",
            }}
          >
            <span
              style={{
                display: "inline-block",
                transform: `translateY(${String((1 - t) * 110)}%)`,
              }}
            >
              {word}
              {" "}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** A message arriving: it pops from its corner and settles. */
export function pop(frame: number, from: number, origin = "left bottom"): CSSProperties {
  const t = progress(frame, from, from + 18, BACK);
  return {
    opacity: progress(frame, from, from + 8, LINEAR),
    transform: `scale(${String(mix(0.86, 1, t))})`,
    transformOrigin: origin,
  };
}

/**
 * A component of the page redrawn in code: marks it as that component, so the frames know it is
 * on screen. It takes no room of its own (display: contents).
 */
export function Drawn({ from, children }: { from: string; children: ReactNode }): ReactElement {
  return (
    <div data-gtv-component={from} style={{ display: "contents" }}>
      {children}
    </div>
  );
}

/** One of the sound effects, from a frame of the film. An unknown name fails and says which exist. */
export function Sound({
  id,
  from,
  volume = 0.5,
  rate = 1,
}: {
  id: SoundId;
  from: number;
  volume?: number;
  rate?: number;
}): ReactElement | null {
  const muted = useContext(Muted);
  const start = startsAt(useContext(CutContext), from, useCurrentFrame());
  if (!SOUND_IDS.includes(id))
    throw new Error(`There is no sound "${id}". There are: ${SOUND_IDS.join(", ")}.`);
  if (muted || start === null) return null;
  return (
    <Sequence from={start} layout="none">
      <Audio src={staticFile(`sfx/${id}.wav`)} volume={volume} playbackRate={rate} />
    </Sequence>
  );
}
