// A video taken apart (separate_video): what is behind, what the film puts there, and in front
// the person or the thing cut out of it.
import { useContext, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { OffthreadVideo, useCurrentFrame } from "remotion";
import { Heard } from "./cuts.js";
import { Muted, Reading } from "./muted.js";
import { PictureContext } from "./zoom.js";

/** A video's layers, as "cutside:brand" gives them: every `src` is an address already. */
export type VideoLayers = {
  /** The video whole. */
  src: string;
  /** What is behind, filled in where the subjects were. */
  back: string;
  width: number;
  height: number;
  seconds: number;
  subjects: {
    id: string;
    kind: "person" | "thing";
    src: string;
    /** All the room it takes up as it moves: [x, y, w, h], as parts of the video. */
    reach: [number, number, number, number];
    onScreen: number;
  }[];
};

/** The most the layers may part: past it, the filled in ground behind a subject shows. */
export const DEEPEST = 0.2;

const within = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/**
 * How each depth is drawn for a camera at `x`, `y` (-1 to 1). What is nearer is larger and goes
 * further, and never so far that its edge comes into the frame.
 */
export function depthStyle(
  layer: "back" | "middle" | "front",
  depth: number,
  x: number,
  y: number,
): string | undefined {
  const d = within(depth, 0, DEEPEST);
  if (d === 0) return undefined;
  const near = { back: 0.5, middle: 0.75, front: 1 }[layer];
  const by = (v: number) => `${String(Math.round(within(v, -1, 1) * d * near * 1e5) / 1e3)}%`;
  const move = `translate(${by(x)}, ${by(y)})`;
  // What the film puts in the middle keeps the size it was given.
  return layer === "middle" ? move : `${move} scale(${String(1 + d * near * 2)})`;
}

/** Frames the layers take to part, and to come together again. */
const PARTING = 14;

/** How far apart the layers are on a frame, 0 to 1: nothing outside the stretch, eased at its ends. */
export function parted(frame: number, [from, to]: [number, number]): number {
  if (frame < from || frame >= to) return 0;
  // A stretch too short to part and meet does as much as it can.
  const t = within(Math.min(frame - from, to - 1 - frame) / PARTING, 0, 1);
  return t * t * (3 - 2 * t);
}

/** How a film leaves a subject: moved, in pixels of its box, scaled and turned about `around`. */
export type Place = {
  x?: number;
  y?: number;
  scale?: number;
  /** In degrees, to the right. */
  rotate?: number;
  /** The point that stays put when it is scaled or turned, in pixels of the box; its middle when left out. */
  around?: [number, number];
};

export function placeStyle(p: Place | undefined): CSSProperties {
  if (!p) return {};
  const { x = 0, y = 0, scale = 1, rotate = 0, around } = p;
  if (!x && !y && scale === 1 && !rotate) return {};
  return {
    transform: `translate(${String(x)}px, ${String(y)}px) rotate(${String(rotate)}deg) scale(${String(scale)})`,
    ...(around ? { transformOrigin: `${String(around[0])}px ${String(around[1])}px` } : {}),
  };
}

export function Layered({
  video,
  during,
  children,
  depth = 0,
  x = 0,
  y = 0,
  subjects,
  place,
  trimBefore,
  trimAfter,
  muted = false,
  volume,
  style,
}: {
  video: VideoLayers | undefined;
  /**
   * The frames it is taken apart in, [from, to): as long as something is behind the subjects, or
   * the layers move. On every other the video plays whole, exactly as it was filmed.
   */
  during: [number, number];
  /** What goes behind the subjects, over what was behind them. */
  children?: ReactNode;
  /** How far apart the layers are, 0 to 0.2. At 0 the video looks as it was filmed. */
  depth?: number;
  /** Where the camera is, -1 to 1: move it with the frame, and the layers part. */
  x?: number;
  y?: number;
  /** The subjects that come in front, by id; every one when left out. */
  subjects?: string[];
  /** How the film leaves a subject, by id, while it is apart. */
  place?: Record<string, Place>;
  trimBefore?: number;
  trimAfter?: number;
  muted?: boolean;
  volume?: number;
  style?: CSSProperties;
}): ReactElement {
  const still = useContext(Muted);
  const reading = useContext(Reading);
  const zoom = useContext(PictureContext);
  const frame = useCurrentFrame();
  if (!video)
    throw new Error(
      "<Layered> has no layers for that video: separate_video makes them, and cutside:brand's layers has them by the video's file.",
    );
  // Asked of code no one type-checks: without it the video would be apart all along.
  if ((during as [number, number] | undefined)?.[1] === undefined)
    throw new Error(
      "<Layered> needs during={[from, to]}: the frames something is behind the person, or the layers move. On the rest the video plays whole.",
    );
  const missing = [...(subjects ?? []), ...Object.keys(place ?? {})].filter(
    (id) => !video.subjects.some((s) => s.id === id),
  );
  if (missing.length)
    throw new Error(
      `There is no ${missing.join(", ")} in that video. There is: ${video.subjects.map((s) => s.id).join(", ")}.`,
    );
  const front = video.subjects.filter((s) => !subjects || subjects.includes(s.id));
  // One that stays behind has to be in the ground: the filled one has nobody in it.
  const on = frame >= during[0] && frame < during[1];
  const deepness = front.length === video.subjects.length ? depth * parted(frame, during) : 0;
  const placed = video.subjects.some((s) => placeStyle(place?.[s.id]).transform);
  const apart = on && (deepness > 0 || placed);
  // Every layer the same way, or they would come apart.
  const fill: CSSProperties = zoom ?? {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: "cover",
  };
  const trim = {
    ...(trimBefore === undefined ? {} : { trimBefore }),
    ...(trimAfter === undefined ? {} : { trimAfter }),
  };
  const deep = (layer: "back" | "middle" | "front"): CSSProperties => ({
    position: "absolute",
    inset: 0,
    transform: depthStyle(layer, deepness, x, y),
  });
  const cutout = (s: VideoLayers["subjects"][number], layer: "back" | "front") => (
    <div
      key={s.id}
      style={{ position: "absolute", inset: 0, ...(on ? placeStyle(place?.[s.id]) : {}) }}
    >
      <div style={deep(layer)}>
        <span data-gtv-src={s.src} data-gtv-cutout={s.id} style={{ display: "contents" }}>
          <OffthreadVideo {...trim} src={s.src} muted transparent style={fill} />
        </span>
      </div>
    </div>
  );
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", ...style }}>
      {/* The video itself, always: it carries the sound, and is all there is while nothing parts. */}
      <span data-gtv-src={video.src} style={{ display: "contents" }}>
        <Heard
          {...trim}
          src={video.src}
          muted={muted || still}
          {...(volume === undefined ? {} : { volume })}
          style={fill}
        />
      </span>
      {apart && (
        <div style={deep("back")}>
          {/* To whoever watches it is still this video. */}
          <span data-gtv-src={video.src} style={{ display: "contents" }}>
            <OffthreadVideo {...trim} src={video.back} muted style={fill} />
          </span>
        </div>
      )}
      {/* The filled ground has nobody in it: who stays behind goes back on it. */}
      {apart && video.subjects.filter((s) => !front.includes(s)).map((s) => cutout(s, "back"))}
      {on && (
        <PictureContext.Provider value={null}>
          <div style={deep("middle")}>{children}</div>
        </PictureContext.Provider>
      )}
      {on && front.map((s) => cutout(s, "front"))}
      {/* Whole, the video still says who is in it, so they can be picked on the draft. */}
      {!on && reading && (
        <div data-gtv-unseen style={{ position: "absolute", inset: 0, opacity: 0 }}>
          {video.subjects.map((s) => cutout(s, "front"))}
        </div>
      )}
    </div>
  );
}
