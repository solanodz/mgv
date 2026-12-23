// The stretches the person took out of a video of someone talking. What is timed to the speech is
// written on the video whole, as if nothing had been cut, and <WithCuts> plays it without them:
// the video, who is in it, its captions and what is drawn over it all skip the same frames.
import { createContext, useContext, type ReactElement, type ReactNode } from "react";
import {
  Html5Audio,
  OffthreadVideo,
  Sequence,
  useCurrentFrame,
  type OffthreadVideoProps,
} from "remotion";

/** What "cutside:brand" gives as `cuts`, by video. */
export type VideoCuts = {
  src: string;
  /** The video's sound, silent in every cut and with its edges softened; null with nothing cut. */
  sound: string | null;
  /** What is out, in seconds of the video: [from, to), in order and apart from each other. */
  out: [number, number][];
};

/** A stretch that stays: where it starts in the video whole, and in the film. */
type Kept = { from: number; at: number; frames: number };

export type Cutting = {
  of: VideoCuts;
  /** Whether anything of it is out. */
  any: boolean;
  /** How many frames are left. */
  length: number;
  /** Where a frame of the whole video is now: one that was cut, where the film goes on after it. */
  at: (frame: number) => number;
  /** Whether a frame of the whole video is still in the film. */
  kept: (frame: number) => boolean;
  /** The frame of the whole video that plays at one of the film; null after its end. */
  source: (frame: number) => number | null;
  /** The frames of the film where it goes on after something that was cut. */
  joins: number[];
};

/** Seconds are kept to a few decimals: a frame's edge isn't missed for it. */
const NEAR = 0.01;

/**
 * How a stretch of a video plays without what the person cut. Everything is in frames of that
 * stretch as it was before any cut.
 */
export function cutting(
  of: VideoCuts | undefined,
  {
    durationInFrames,
    fps = 30,
    trimBefore = 0,
    without = [],
  }: {
    /** How long it plays with nothing cut. */
    durationInFrames: number;
    fps?: number;
    /** The frames the video skips at its start, as given to it. */
    trimBefore?: number;
    /** Stretches the film leaves out besides, [from, to): a scene the person removed. */
    without?: [number, number][];
  },
): Cutting {
  if (!of)
    throw new Error(
      'These cuts are of no video: give cuts["footage/…"] of a video with add_transcript.',
    );
  if (!Number.isInteger(durationInFrames) || durationInFrames <= 0)
    throw new Error("cutting() needs durationInFrames: how long the video plays with nothing cut.");
  // Inwards, so a film at another rate never plays a part of the sound that isn't softened.
  const out = [
    ...of.out.map(([from, to]): [number, number] => [
      Math.ceil(from * fps - NEAR) - trimBefore,
      Math.floor(to * fps + NEAR) - trimBefore,
    ]),
    ...without,
  ]
    .filter(([from, to]) => to > from)
    .sort((a, b) => a[0] - b[0]);
  const parts: Kept[] = [];
  let from = 0;
  let at = 0;
  const keep = (to: number) => {
    if (to <= from) return;
    parts.push({ from, at, frames: to - from });
    at += to - from;
  };
  for (const [a, b] of out) {
    keep(Math.min(a, durationInFrames));
    from = Math.max(from, b);
  }
  keep(durationInFrames);
  const length = at;
  const cut = (frame: number) => out.some(([a, b]) => frame >= a && frame < b);
  return {
    of,
    any: length < durationInFrames,
    length,
    at: (frame) =>
      frame < 0
        ? frame
        : parts.reduce((n, p) => n + Math.min(p.frames, Math.max(0, frame - p.from)), 0) +
          Math.max(0, frame - durationInFrames),
    kept: (frame) => !cut(frame),
    source: (frame) => {
      const part = parts.findLast((p) => p.at <= frame);
      // Past its end it goes on as the video would, unless that was cut too.
      const now =
        frame < length
          ? (part?.from ?? 0) + frame - (part?.at ?? 0)
          : durationInFrames + frame - length;
      return cut(now) ? null : now;
    },
    joins: parts.slice(1).map((p) => p.at),
  };
}

/** Whether a word is out of the video: most of it falls in what was cut. */
export const wordOut = (w: { from: number; to: number }, out: VideoCuts["out"]) =>
  out.some(([from, to]) => (w.from + w.to) / 2 >= from && (w.from + w.to) / 2 < to);

/** What is around something drawn on the whole video. */
export type CutNow = {
  by: Cutting;
  /** The frame of the whole video being played. */
  frame: number;
  /** How far the whole video is moved for that frame to play now. */
  shift: number;
};
export const CutContext = createContext<CutNow | null>(null);

/**
 * Plays what is inside without what the person cut: in it, useCurrentFrame() is the frame of the
 * video whole, so what is written for the speech stays on the word it was put on.
 */
export function WithCuts({
  by,
  children,
}: {
  by: Cutting;
  children: ReactNode;
}): ReactElement | null {
  const frame = useCurrentFrame();
  if (!by.any) return <>{children}</>;
  const source = by.source(frame);
  if (source === null) return null;
  const shift = frame - source;
  // One sequence that moves, not one for each stretch: a sound that began before a cut goes on.
  return (
    <CutContext.Provider value={{ by, frame: source, shift }}>
      <Sequence from={shift} layout="none">
        {children}
      </Sequence>
    </CutContext.Provider>
  );
}

/**
 * Where something that starts at a frame of the whole video has to start for it to be heard whole
 * across the cuts, in frames of where it is written. Null when what it goes with was cut.
 */
export function startsAt(cut: CutNow | null, from: number, frame: number): number | null {
  if (!cut) return from;
  // Written in a sequence of its own, its frames start further on.
  const start = from + cut.frame - frame;
  if (!cut.by.kept(start)) return null;
  return from + cut.by.at(start) - cut.shift - start;
}

/** What of a video says when it plays and how it sounds. */
const SOUNDS = [
  "trimBefore",
  "trimAfter",
  "durationInFrames",
  "startFrom",
  "endAt",
  "volume",
  "playbackRate",
  "preservePitch",
] as const;

/** A video, heard without a click where it was cut. */
export function Heard(props: OffthreadVideoProps): ReactElement {
  const cut = useContext(CutContext);
  const sound = cut && cut.by.of.src === props.src ? cut.by.of.sound : null;
  if (!sound || props.muted) return <OffthreadVideo {...props} />;
  const same = Object.fromEntries(
    SOUNDS.flatMap((k) => (props[k] === undefined ? [] : [[k, props[k]]])),
  );
  return (
    <>
      <OffthreadVideo {...props} muted />
      <Html5Audio {...same} src={sound} />
    </>
  );
}
