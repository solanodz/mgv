// What is said in a video, written on the film as it is said: the words the person corrected, in
// the look they picked. The times are the video's, so it follows the video wherever it plays.
import { useContext, type CSSProperties, type ReactElement } from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CutContext, wordOut } from "./cuts.js";

export type CaptionWord = { text: string; from: number; to: number };
export type CaptionLines = {
  src: string;
  style: "plate" | "pop" | "plain";
  /** "line" when only the lines' times are known: no word is lit as it is said. */
  timed: "word" | "line";
  lines: CaptionWord[][];
  font: string;
  weight: number;
  accent: string;
};

/** Seconds a line stays after its last word, when the next one leaves it room. */
const STAYS = 0.4;
const bare = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** Words shown in another place: always, or only those said in a stretch, [word, from, to). */
export type Without = (string | [word: string, from: number, to: number])[];

/** The line being said at a second of the video, without the words shown elsewhere. */
export function lineAt(
  lines: CaptionWord[][],
  second: number,
  without: Without = [],
): CaptionWord[] {
  const i = lines.findLastIndex((l) => (l[0]?.from ?? Infinity) <= second);
  const line = lines[i];
  const end = line?.at(-1)?.to;
  if (!line || end === undefined) return [];
  if (second >= Math.min(end + STAYS, lines[i + 1]?.[0]?.from ?? Infinity)) return [];
  const out = without.map((w) => (typeof w === "string" ? ([w, -Infinity, Infinity] as const) : w));
  const elsewhere = (w: CaptionWord) =>
    out.some(
      ([text, from, to]) =>
        w.from < to && w.to > from && text.split(/\s+/).some((t) => bare(t) === bare(w.text)),
    );
  // A word shown elsewhere parts its line: read across it, what is left makes no sense.
  const parts: CaptionWord[][] = [[]];
  for (const w of line)
    if (elsewhere(w)) parts.push([]);
    else parts.at(-1)?.push(w);
  return parts.findLast((part) => (part[0]?.from ?? Infinity) <= second) ?? [];
}

/** The captions of a video, over it: give them the video's own trimBefore, in its same Sequence. */
export function Captions({
  of,
  trimBefore = 0,
  without = [],
  hide = [],
  top,
  size = 1,
}: {
  of: CaptionLines | undefined;
  /** The frames the video skips, as given to it. */
  trimBefore?: number;
  /** Words the film shows in another place; a stretch, [word, from, to), in frames of this Sequence. */
  without?: Without;
  /** Stretches with no captions, [from, to) in frames of this Sequence. */
  hide?: [number, number][];
  /** Where they sit, in pixels from the top; low in the frame when left out. */
  top?: number;
  size?: number;
}): ReactElement | null {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const cut = useContext(CutContext)?.by.of;
  if (!of)
    throw new Error(
      'These captions are of no video: give captions["footage/…"] of a video with add_transcript.',
    );
  if (hide.some(([from, to]) => frame >= from && frame < to)) return null;
  const now = (frame + trimBefore) / fps;
  const line = lineAt(
    // What was cut isn't said any more.
    cut?.src.endsWith(of.src) && cut.out.length
      ? of.lines.map((l) => l.filter((w) => !wordOut(w, cut.out))).filter((l) => l.length)
      : of.lines,
    now,
    without.map((w) =>
      typeof w === "string" ? w : [w[0], (w[1] + trimBefore) / fps, (w[2] + trimBefore) / fps],
    ),
  );
  const first = line[0];
  if (!first) return null;
  const px = Math.min(width, height) * 0.056 * size * (of.style === "pop" ? 1.3 : 1);
  const arrive = (from: number) =>
    interpolate((now - from) * fps, [0, 6], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: (t) => 1 - (1 - t) ** 3,
    });
  const lit =
    of.timed === "word" ? line.findLast((w) => w.from <= now && now < w.to + 0.15) : undefined;
  const look: Record<CaptionLines["style"], CSSProperties> = {
    plate: {
      padding: "0.34em 0.62em 0.4em",
      borderRadius: "0.46em",
      background: "rgb(10 12 20 / 0.84)",
      transform: `scale(${String(0.95 + 0.05 * arrive(first.from))})`,
    },
    pop: {
      textTransform: "uppercase",
      WebkitTextStroke: "0.16em #0a0c14",
      paintOrder: "stroke fill",
      letterSpacing: "0.005em",
    },
    plain: { textShadow: "0 0.04em 0.1em rgb(0 0 0 / 0.75), 0 0 0.7em rgb(0 0 0 / 0.7)" },
  };
  return (
    <div
      style={{
        position: "absolute",
        left: "7%",
        right: "7%",
        ...(top === undefined ? { bottom: height > width ? "20%" : "9%" } : { top }),
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          fontFamily: `"${of.font}", sans-serif`,
          fontWeight: of.weight,
          fontSize: px,
          lineHeight: 1.18,
          color: "#ffffff",
          textAlign: "center",
          textWrap: "balance",
          ...look[of.style],
        }}
      >
        {line.map((w, i) => {
          const t = of.style === "pop" && of.timed === "word" ? arrive(w.from) : 1;
          return (
            <span key={i}>
              {i ? " " : ""}
              <span
                style={{
                  color: w === lit && of.style !== "plain" ? of.accent : undefined,
                  ...(of.style === "pop"
                    ? {
                        display: "inline-block",
                        opacity: t,
                        transform: `scale(${String(0.7 + 0.3 * t)})`,
                      }
                    : {}),
                }}
              >
                {w.text}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
