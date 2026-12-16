import type { ReactElement } from "react";
import { AsciiLoader } from "./loaders/ascii.js";
import { BarsLoader } from "./loaders/bars.js";
import { CometLoader } from "./loaders/comet.js";
import { DitherLoader } from "./loaders/dither.js";
import { DotMatrixLoader } from "./loaders/dot-matrix.js";
import { DotsLoader } from "./loaders/dots.js";
import { HelixLoader } from "./loaders/helix.js";
import { MetaballsLoader } from "./loaders/metaballs.js";
import { MorphLoader } from "./loaders/morph.js";
import { NewtonLoader } from "./loaders/newton.js";
import { PercentLoader } from "./loaders/percent.js";
import { ScrambleLoader } from "./loaders/scramble.js";
import { SpinnerLoader } from "./loaders/spinner.js";
import { LOADER_LOOP_MS, type LoaderKind } from "./loaders/types.js";
import { space, textStyle, type Scale, type Timing } from "./shared.js";

export const loaderKinds = [
  "spinner",
  "dots",
  "bars",
  "dot-matrix",
  "dither",
  "morph",
  "comet",
  "metaballs",
  "newton",
  "helix",
  "scramble",
  "percent",
  "ascii",
] as const;
export type LoaderKindName = (typeof loaderKinds)[number];

const kinds: Record<LoaderKindName, LoaderKind> = {
  spinner: SpinnerLoader,
  dots: DotsLoader,
  bars: BarsLoader,
  "dot-matrix": DotMatrixLoader,
  dither: DitherLoader,
  morph: MorphLoader,
  comet: CometLoader,
  metaballs: MetaballsLoader,
  newton: NewtonLoader,
  helix: HelixLoader,
  scramble: ScrambleLoader,
  percent: PercentLoader,
  ascii: AsciiLoader,
};

/** Kinds that draw the text themselves (the rest show it alongside, in `muted`). */
const textKinds: ReadonlySet<LoaderKindName> = new Set(["scramble", "percent"]);

export type LoaderProps = {
  /** Which loader: a catalog, which is why it isn't called `variant` (see component rules). */
  kind?: LoaderKindName;
  /** Text: next to the loader, or the loader itself in `scramble` and `percent`. */
  label?: string;
  size?: "sm" | "md" | "lg";
  tone?: "text" | "muted" | "accent";
  scale?: Scale;
  /** 0..1 cyclic: 0 and 1 look the same. */
  progress: number;
};

export const loaderTiming: Timing = {
  mode: "loop",
  enterFrames: 0,
  driver: "linear",
  webLoopMs: LOADER_LOOP_MS,
};

const boxes = { sm: [16, 40], md: [24, 64], lg: [40, 96] } as const;

/** Loading indicator. Cyclic and as tall as its box: it never changes size. */
export function Loader({
  kind = "spinner",
  label,
  size = "md",
  tone = "text",
  scale = "web",
  progress,
}: LoaderProps): ReactElement {
  const video = scale === "video";
  const box = boxes[size][video ? 1 : 0];
  const Kind = kinds[kind];
  const color = `var(--${tone})`;
  const ownsText = textKinds.has(kind);
  return (
    <div
      role="status"
      aria-label={label ?? "Loading"}
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        gap: space(scale, "3"),
      }}
    >
      <Kind box={box} color={color} label={label} scale={scale} progress={progress} />
      {label && !ownsText ? (
        <span
          aria-hidden="true"
          style={{ ...textStyle(video ? "videoBody" : "label"), color: "var(--muted)" }}
        >
          {label}
        </span>
      ) : null}
    </div>
  );
}
