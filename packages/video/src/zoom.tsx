// Moving in on a video of someone talking to a fixed camera, on the phrases that matter, and back
// out. Only the picture moves: the video and who is cut out of it, by the same amount about the
// same point. What the film writes behind them or over them stays where it was put.
import {
  createContext,
  useContext,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";
import { useCurrentFrame, useVideoConfig, type OffthreadVideoProps } from "remotion";
import type { CameraMove } from "@repo/schema";
import { cameraAt } from "./camera.js";
import { CutContext, Heard, type CutNow } from "./cuts.js";

/** A stretch to move in on, [from, to) in frames, and how much when it isn't the film's `by`. */
export type Stretch = [from: number, to: number, by?: number | undefined];

/** The most the picture grows, all told: past it a face is no longer what was filmed. */
export const CLOSEST = 0.3;
/** Seconds a move takes, in or out. */
const MOVES = 1.5;
/** Seconds a framing is kept before another join changes it: less is a flicker. */
const KEPT = 0.5;
/** Where a face goes when the frame shows only part of the video: the middle, a little high. */
const FACE = [0.5, 0.4] as const;

const within = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/**
 * The moves in and out for these stretches. One always takes as long as another: a stretch too
 * short for it is stayed on, and with no time to be out before the next, it doesn't go out.
 */
export function zoomMoves(on: Stretch[], by: number, over: number): CameraMove[] {
  const moves: CameraMove[] = [];
  const go = (at: number, zoom: number) => {
    moves.push({ at, duration: over, zoom, ease: "smooth" } as CameraMove);
    return at + over;
  };
  const inOrder = on.filter(([from, to]) => to > from).sort((a, b) => a[0] - b[0]);
  let now = 1;
  let free = -Infinity;
  inOrder.forEach(([from, to, much = by], i) => {
    const zoom = 1 + within(much, 0, CLOSEST);
    if (zoom !== now) free = go(Math.max(from, free), zoom);
    now = zoom;
    const leaves = Math.max(to, free);
    const next = inOrder[i + 1];
    if (now === 1 || (next && next[0] < leaves + over * 2)) return;
    free = go(leaves, 1);
    now = 1;
  });
  return moves;
}

/** Whether a frame has the closer framing: every join changes it, unless the last one just did. */
export function closer(frame: number, joins: number[], least: number): boolean {
  let is = false;
  let last = -Infinity;
  for (const at of [...joins].sort((a, b) => a - b)) {
    if (at > frame) break;
    if (at - last < least) continue;
    is = !is;
    last = at;
  }
  return is;
}

/** How much larger the picture is on a frame. */
export function zoomAt(
  frame: number,
  {
    on = [],
    by,
    over,
    joins,
    joinBy,
    fps,
    cut = null,
  }: {
    on?: Stretch[] | undefined;
    by: number;
    over: number;
    joins: boolean | number[];
    joinBy: number;
    fps: number;
    cut?: CutNow | null;
  },
): number {
  // Counted as the film plays, not as the video was filmed: a move a cut falls in goes on.
  const start = cut ? cut.frame - frame : 0;
  const at = (f: number) => (cut ? cut.by.at(f + start) : f);
  const now = at(frame);
  const { zoom } = cameraAt(
    zoomMoves(
      on.map(([from, to, much]) => [at(from), at(to), much]),
      by,
      over,
    ),
    now,
    1,
    1,
    new Map(),
  );
  const changes = joins === true ? (cut?.by.joins ?? []) : (joins || []).map(at);
  const base = closer(now, changes, KEPT * fps) ? 1 + within(joinBy, 0, CLOSEST) : 1;
  return Math.min(1 + CLOSEST, zoom * base);
}

/**
 * Where a video goes for it to cover a box with the face in it, never past its own edges: its box
 * and the face, as parts of the box.
 */
export function framed(
  of: { width: number; height: number },
  box: { width: number; height: number },
  look: [number, number],
) {
  const k = Math.max(box.width / of.width, box.height / of.height);
  const along = (size: number, room: number, face: number, to: number) => {
    const full = (size * k) / room;
    // A video of the frame's own shape has nothing outside it: a hair over is its rounding.
    if (full < 1.002) return { from: 0, full: 1, face };
    const from = within(to - face * full, 1 - full, 0);
    return { from, full, face: from + face * full };
  };
  const x = along(of.width, box.width, look[0], FACE[0]);
  const y = along(of.height, box.height, look[1], FACE[1]);
  return { left: x.from, top: y.from, width: x.full, height: y.full, face: [x.face, y.face] };
}

const part = (n: number) => `${String(Math.round(n * 1e6) / 1e4)}%`;

/** How the picture is drawn, and what the film asks to go with it; null with no <Zoom> around. */
type Zooming = { picture: CSSProperties; along: CSSProperties };
const ZoomContext = createContext<Zooming | null>(null);
/** The same, for the videos: what is put behind someone isn't their video. */
export const PictureContext = createContext<CSSProperties | null>(null);

export function Zoom({
  of,
  look,
  on = [],
  by = 0.08,
  over,
  joins = false,
  joinBy = 0.1,
  style,
  children,
}: {
  /** The video's size: `layers["…"]` has it, or give it as `{ width, height }`. */
  of: { width: number; height: number } | undefined;
  /** The middle of the face, as parts of the video whole: [0.5, 0.3]. */
  look: [number, number];
  /** What to move in on: it starts on the first frame of each, and goes back after its last. */
  on?: Stretch[];
  /** How much larger the picture gets, 0 to 0.3. */
  by?: number;
  /** Frames a move takes. */
  over?: number;
  /** Changes the framing at every cut the person made (true), or on these frames. */
  joins?: boolean | number[];
  joinBy?: number;
  /** Where it goes, when it isn't the whole frame: `place(rect)`. */
  style?: CSSProperties;
  children?: ReactNode;
}): ReactElement {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const cut = useContext(CutContext);
  // Asked of code no one type-checks: without them a face could be left out of the frame.
  if (!(Number(of?.width) > 0 && Number(of?.height) > 0) || !of)
    throw new Error(
      '<Zoom> needs of={layers["…"]}, or of={{ width, height }}: the size of the video in it.',
    );
  const face = (look as number[] | undefined) ?? [];
  if (face.length !== 2 || !face.every((n) => n >= 0 && n <= 1))
    throw new Error(
      "<Zoom> needs look={[x, y]}: the middle of the face, from 0 to 1 across and down the video whole.",
    );
  const box = {
    width: typeof style?.width === "number" ? style.width : width,
    height: typeof style?.height === "number" ? style.height : height,
  };
  const zoom = zoomAt(frame, {
    on,
    by,
    over: Math.max(1, over ?? Math.round(MOVES * fps)),
    joins,
    joinBy,
    fps,
    cut,
  });
  const at = framed(of, box, look);
  // Only the transform moves: a box that grew would land on whole pixels, and shake.
  const transform = `scale(${String(Math.round(zoom * 1e6) / 1e6)})`;
  const zooming: Zooming = {
    picture: {
      position: "absolute",
      left: part(at.left),
      top: part(at.top),
      width: part(at.width),
      height: part(at.height),
      maxWidth: "none",
      objectFit: "cover",
      transform,
      transformOrigin: `${part(look[0])} ${part(look[1])}`,
    },
    along: {
      position: "absolute",
      inset: 0,
      transform,
      transformOrigin: `${part(at.face[0] ?? 0.5)} ${part(at.face[1] ?? 0.5)}`,
    },
  };
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", ...style }}>
      <ZoomContext.Provider value={zooming}>
        <PictureContext.Provider value={zooming.picture}>{children}</PictureContext.Provider>
      </ZoomContext.Provider>
    </div>
  );
}

/** What goes with the picture as it moves in: a ring round something in the video. */
export function Zoomed({ children }: { children: ReactNode }): ReactElement {
  const zoom = useContext(ZoomContext);
  if (!zoom) throw new Error("<Zoomed> goes inside a <Zoom>: it moves with its picture.");
  return <div style={zoom.along}>{children}</div>;
}

/** A video as a film plays it: heard without its cuts' clicks, and drawn by the <Zoom> it is in. */
export function Filmed(props: OffthreadVideoProps): ReactElement {
  const picture = useContext(PictureContext);
  return picture ? (
    <Heard {...props} style={{ ...props.style, ...picture }} />
  ) : (
    <Heard {...props} />
  );
}
