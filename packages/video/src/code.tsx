// The host of a film written as code. The agent's film.tsx is compiled on its own into one ES
// module, served from the bundle's public folder, and loaded here: it uses this bundle's React
// and Remotion, so nothing is rebundled to make a film.
import * as React from "react";
import * as jsx from "react/jsx-runtime";
import { useLayoutEffect, useRef, useState, type ComponentType, type ReactElement } from "react";
import { Audio } from "@remotion/media";
import * as remotion from "remotion";
import {
  AbsoluteFill,
  cancelRender,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  type CalculateMetadataFunction,
} from "remotion";
import * as kit from "./code-kit.js";
import { measureCodeFrame, type Allowed, type CodeReport, type Mark } from "./code-inspect.js";
import { LAYERS_LOG, layersOf } from "./code-layers.js";
import { PART_LOG, showPart, type PartAsked } from "./code-parts.js";
import { INSPECT_LOG } from "./inspect.js";
import { PublishedOn } from "./safe.js";
import { Filmed } from "./zoom.js";

/** Where a compiled film finds the modules it may import. */
export const HOST_GLOBAL = "__gtvHost";

/**
 * When the page's faces are in. The film's code brings them, and says so in "__gtvFaces": until
 * then document.fonts has none to wait for, and words measure as wide as in the fallback font.
 */
async function lettered() {
  await (globalThis as { __gtvFaces?: Promise<unknown> }).__gtvFaces;
  await document.fonts.ready;
}

/**
 * Remotion as a film gets it. A video's frames are drawn from a blob while rendering, so its
 * player is wrapped in a mark of where they come from, for the inspector: a box that takes no
 * room (display: contents).
 */
function marked<P extends { src: string }>(Player: ComponentType<P>): ComponentType<P> {
  const Marked = (props: P) => (
    <span data-gtv-src={props.src} style={{ display: "contents" }}>
      <Player {...props} />
    </span>
  );
  return Marked;
}
/**
 * When every video of the frame has its picture. While rendering, a player draws nothing until
 * its frame arrives: measured before that, the video is not there. One that never comes is the
 * player's own error to give, so this does not wait for it forever.
 */
async function pictured(root: HTMLElement | null, within = 5000) {
  const until = performance.now() + within;
  const missing = () =>
    [...(root?.querySelectorAll("[data-gtv-src]") ?? [])].some((m) => m.childElementCount === 0);
  while (missing() && performance.now() < until)
    await new Promise((done) => requestAnimationFrame(done));
}

const lent = {
  ...remotion,
  OffthreadVideo: marked(Filmed as unknown as ComponentType<{ src: string }>),
};

/** The modules a film may import, by the name it imports them under. */
export const HOST_MODULES: Record<string, unknown> = {
  react: React,
  "react/jsx-runtime": jsx,
  remotion: lent,
  "cutside:kit": kit,
  // Its names in films compiled before the tool was Cutside.
  "mgv:kit": kit,
  "gtv:kit": kit,
};

export type CodeBeat = { id: string; from: number; to: number };

/** What film.tsx exports. */
export type CodeFilm = {
  default: ComponentType;
  meta: { durationInFrames: number; fps?: number; width?: number; height?: number };
  beats?: CodeBeat[];
};

export type CodeProps = {
  /** The compiled module, under the bundle's public folder. */
  code: string;
  /** Measure each still (the Look page's stills only). */
  inspect?: boolean;
  allowed?: Allowed;
  /** Where the person will publish it, by id: what must be read stays out of what they cover. */
  apps?: string[];
  /** Say what each frame is made of as it is rendered (the draft only). */
  layers?: boolean;
  /** One piece of the frame, for the Look page to move (its stills only). */
  part?: PartAsked;
  /** The findings to outline on the frame, as "rule:item"; every one when left out. */
  outline?: string[];
  /** Where the person pointed in their notes: drawn on their frames, and what is there said. */
  marks?: Mark[];
  /** The person's track, under the bundle's public folder. */
  music?: string;
  /** Who narrates it, under the bundle's public folder: the music goes down under them. */
  voice?: string;
  /** Filled from the module's exports when the composition is selected. */
  beats?: CodeBeat[];
};

const loaded = new Map<string, Promise<CodeFilm>>();

/** Loads the compiled film once per page, with the host's modules in place first. */
export function loadCodeFilm(code: string): Promise<CodeFilm> {
  (globalThis as Record<string, unknown>)[HOST_GLOBAL] = HOST_MODULES;
  const url = new URL(staticFile(code), window.location.href).href;
  let film = loaded.get(url);
  if (!film) {
    film = import(/* webpackIgnore: true */ url) as Promise<CodeFilm>;
    loaded.set(url, film);
  }
  return film;
}

/** Why a film's exports can't be played, or null. */
export function codeFilmProblem(film: Partial<CodeFilm>): string | null {
  if (typeof film.default !== "function")
    return "film.tsx must export default the film's component.";
  const m = film.meta;
  if (!m || !Number.isInteger(m.durationInFrames) || m.durationInFrames <= 0)
    return "film.tsx must export meta = { durationInFrames, fps, width, height }, durationInFrames a whole number of frames.";
  return null;
}

export const codeMetadata: CalculateMetadataFunction<CodeProps> = async ({ props }) => {
  const film = await loadCodeFilm(props.code);
  const problem = codeFilmProblem(film);
  if (problem) throw new Error(problem);
  return {
    durationInFrames: film.meta.durationInFrames,
    fps: film.meta.fps ?? 30,
    width: film.meta.width ?? 1920,
    height: film.meta.height ?? 1080,
    props: { ...props, beats: film.beats ?? [] },
  };
};

function CodeInspector({
  root,
  allowed,
  apps,
  outline,
  marks,
}: {
  root: React.RefObject<HTMLDivElement | null>;
  allowed: Allowed;
  apps?: string[] | undefined;
  outline?: string[] | undefined;
  marks?: Mark[] | undefined;
}): ReactElement {
  const frame = useCurrentFrame();
  const [report, setReport] = useState<CodeReport | null>(null);

  // Every frame is measured before it is taken: a film is played through in one page, so each
  // frame holds the renderer on its own.
  useLayoutEffect(() => {
    const handle = delayRender(`Measuring frame ${String(frame)}`);
    let open = true;
    const release = () => {
      if (open) continueRender(handle);
      open = false;
    };
    let cancelled = false;
    void lettered()
      .then(() => pictured(root.current))
      .then(() => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (!cancelled && root.current) {
              const r = measureCodeFrame(root.current, allowed, frame, marks, apps);
              console.log(INSPECT_LOG + JSON.stringify(r));
              setReport(r);
            }
            // Once more, so what it outlines is on the frame.
            requestAnimationFrame(release);
          });
        });
      });
    return () => {
      cancelled = true;
      release();
    };
  }, [root, allowed, frame, marks, apps]);

  const drawn =
    report?.frame === frame
      ? report.findings.filter((f) => !outline || outline.includes(`${f.rule}:${f.item}`))
      : [];
  const pointed = report?.frame === frame ? (report.pointed ?? []) : [];
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {drawn.map((f, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: f.box.x - 6,
            top: f.box.y - 6,
            width: f.box.w + 12,
            height: f.box.h + 12,
            outline: "4px solid #ff3b30",
          }}
        />
      ))}
      {pointed.map(({ label, parts: [part] }) =>
        part ? (
          <div
            key={`on-${label}`}
            style={{
              position: "absolute",
              left: part.box.x - 6,
              top: part.box.y - 6,
              width: part.box.w + 12,
              height: part.box.h + 12,
              outline: "4px solid #ff3b30",
            }}
          />
        ) : null,
      )}
      {(marks ?? [])
        .filter((m) => m.frame === frame)
        .flatMap((m) =>
          (m.things ?? []).flatMap(({ to, ...was }, i) =>
            [was, to].map((t, k) =>
              t ? (
                <div
                  key={`thing-${m.label}-${String(i)}-${String(k)}`}
                  style={{
                    position: "absolute",
                    left: t.box.x - 6,
                    top: t.box.y - 6,
                    width: t.box.w + 12,
                    height: t.box.h + 12,
                    transform: t.turn ? `rotate(${String(t.turn)}deg)` : undefined,
                    outline: `4px ${k ? "dashed" : "solid"} #ff3b30`,
                  }}
                />
              ) : null,
            ),
          ),
        )}
      {(marks ?? [])
        .filter((m) => m.frame === frame)
        .map((m) => (
          <div
            key={`at-${m.label}`}
            style={{
              position: "absolute",
              left: `${String(m.x * 100)}%`,
              top: `${String(m.y * 100)}%`,
              width: 52,
              height: 52,
              margin: "-26px 0 0 -26px",
              borderRadius: 26,
              border: "4px solid #fff",
              boxSizing: "border-box",
              background: "#ff3b30",
              color: "#fff",
              font: "700 26px/44px Arial, sans-serif",
              textAlign: "center",
            }}
          >
            {m.label}
          </div>
        ))}
    </AbsoluteFill>
  );
}

/** Says what each frame is made of, before it is taken. Draws nothing. */
function CodeLayers({
  root,
  base,
}: {
  root: React.RefObject<HTMLDivElement | null>;
  base: string;
}): null {
  const frame = useCurrentFrame();
  useLayoutEffect(() => {
    const handle = delayRender(`Reading what frame ${String(frame)} is made of`);
    let open = true;
    const release = () => {
      if (open) continueRender(handle);
      open = false;
    };
    let cancelled = false;
    void lettered()
      .then(() => pictured(root.current))
      .then(() => {
        requestAnimationFrame(() => {
          if (!cancelled && root.current)
            console.log(
              LAYERS_LOG + JSON.stringify({ frame, layers: layersOf(root.current, base) }),
            );
          release();
        });
      });
    return () => {
      cancelled = true;
      release();
    };
  }, [root, base, frame]);
  return null;
}

/** Leaves one piece of the frame on it, before it is taken. Draws nothing. */
function CodePart({
  root,
  base,
  part,
}: {
  root: React.RefObject<HTMLDivElement | null>;
  base: string;
  part: PartAsked;
}): null {
  const [handle] = useState(() => delayRender("Taking a piece of the frame"));
  useLayoutEffect(() => {
    void lettered()
      .then(() => pictured(root.current))
      .then(() => {
        requestAnimationFrame(() => {
          if (root.current)
            console.log(PART_LOG + JSON.stringify(showPart(root.current, base, part)));
          requestAnimationFrame(() => {
            continueRender(handle);
          });
        });
      })
      .catch((e: unknown) => {
        cancelRender(e instanceof Error ? e : new Error(String(e)));
      });
  }, [root, base, part, handle]);
  return null;
}

/** The person's track under the film: in over half a second, out over the last second and a half. */
function Music({ src, under }: { src: string; under: boolean }): ReactElement {
  const { durationInFrames, fps } = useVideoConfig();
  return (
    <Audio
      src={staticFile(src)}
      volume={(f: number) =>
        (under ? 0.16 : 0.55) *
        interpolate(f, [0, fps / 2], [0, 1], { extrapolateRight: "clamp" }) *
        interpolate(f, [durationInFrames - fps * 1.5, durationInFrames], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      }
    />
  );
}

const NOWHERE: string[] = [];

export function CodeComposition({
  code,
  inspect = false,
  layers = false,
  part,
  allowed,
  apps,
  outline,
  marks,
  music,
  voice,
}: CodeProps): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const [film, setFilm] = useState<CodeFilm | null>(null);
  const [handle] = useState(() => delayRender("Loading the film's code"));
  useLayoutEffect(() => {
    loadCodeFilm(code).then(
      (f) => {
        setFilm(f);
        continueRender(handle);
      },
      (e: unknown) => {
        cancelRender(e instanceof Error ? e : new Error(String(e)));
      },
    );
  }, [code, handle]);
  if (!film) return <AbsoluteFill />;
  const Film = film.default;
  return (
    <AbsoluteFill>
      <AbsoluteFill ref={root} style={{ overflow: "hidden" }}>
        <kit.Muted.Provider value={inspect}>
          <kit.Reading.Provider value={layers || part !== undefined}>
            <PublishedOn.Provider value={apps ?? NOWHERE}>
              <Film />
            </PublishedOn.Provider>
          </kit.Reading.Provider>
        </kit.Muted.Provider>
      </AbsoluteFill>
      {music && !inspect && <Music src={music} under={voice !== undefined} />}
      {voice && !inspect && <Audio src={staticFile(voice)} />}
      {layers && allowed && <CodeLayers root={root} base={allowed.base} />}
      {part && allowed && <CodePart root={root} base={allowed.base} part={part} />}
      {inspect && allowed && (
        <CodeInspector root={root} allowed={allowed} apps={apps} outline={outline} marks={marks} />
      )}
    </AbsoluteFill>
  );
}
