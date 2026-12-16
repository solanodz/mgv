import { Dithering, GrainGradient, NeuroNoise } from "@paper-design/shaders-react";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { round3 } from "./motion.js";
import type { Scale, Timing } from "./shared.js";

export type ShaderBackgroundProps = {
  /**
   * Backgrounds with Paper shaders (WebGL), taken from the project's shader library in Paper:
   * - `dither`: simplex noise quantized into pixels with 4×4 ordered dithering.
   * - `grain`: wavy gradient with film grain.
   * - `noise`: a web of glowing filaments (neuro noise).
   */
  variant?: "dither" | "grain" | "noise";
  /** Which token the light comes from. */
  tone?: "text" | "accent";
  /**
   * - `mono`: the tone over the background (default).
   * - `color`: three of the code colors that sit well together (blue, purple, pink), outside
   *   the brand palette. `grain` blends the three softly; `dither` and `noise` take two.
   */
  palette?: "mono" | "color";
  /** 0..1: opacity of the shader layer over `--bg`. */
  intensity?: number;
  /** Pattern size: smaller is finer. */
  density?: "sparse" | "base" | "dense";
  scale?: Scale;
  /** 0..1 across the whole item; cyclic (0 and 1 look the same). */
  progress: number;
};

export const shaderBackgroundTiming: Timing = {
  mode: "span",
  enterFrames: 0,
  driver: "linear",
  webLoopMs: 16000,
};

/** Shader-time milliseconds covered in half a cycle (forward); the return is symmetric. */
const TRAVEL_MS = 9000;

type Palette = { light: string; mid: string; back: string; band: string[] };

/** The `color` palette, in order: neighbors on the wheel, from the tokens that color code. */
const BAND = [
  ["--code-function", "#6fb7f5"],
  ["--code-keyword", "#c58cf2"],
  ["--code-property", "#f07a8c"],
] as const;

// Dark theme values until the real variables are read (first render and SSR).
const fallback: Palette = {
  light: "#f2f1ec",
  mid: "#a3a29b",
  back: "#0e0e0c",
  band: BAND.map(([, hex]) => hex),
};

const fill: CSSProperties = { position: "absolute", inset: 0, overflow: "hidden" };

/**
 * Full-frame background with a shader. Exception to "stateless": shaders need real
 * colors, so it reads the theme's CSS variables on mount and again when the theme changes. The shader time is a
 * pure function of `progress` (smooth back and forth), so every video frame is deterministic.
 */
export function ShaderBackground({
  variant = "dither",
  tone = "text",
  palette = "mono",
  intensity = 0.5,
  density = "base",
  scale = "web",
  progress,
}: ShaderBackgroundProps): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState<Palette>(fallback);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sync = () => {
      const css = getComputedStyle(el);
      const read = (name: string, alt: string) => css.getPropertyValue(name).trim() || alt;
      const next = {
        light: read(`--${tone}`, fallback.light),
        mid: read("--muted", fallback.mid),
        back: read("--bg", fallback.back),
        band: BAND.map(([name, hex]) => read(name, hex)),
      };
      setTheme((prev) =>
        prev.light === next.light &&
        prev.mid === next.mid &&
        prev.back === next.back &&
        prev.band.join() === next.band.join()
          ? prev
          : next,
      );
    };
    sync();
    // The theme can change under a mounted shader (a toggle on the web): read the colors again.
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      subtree: true,
      attributeFilter: ["data-theme"],
    });
    return () => {
      observer.disconnect();
    };
  }, [tone]);

  const p = progress - Math.floor(progress);
  // Back and forth with a cosine: zero speed at the ends, 0 and 1 give the same frame.
  const frame = round3(TRAVEL_MS * (0.5 - 0.5 * Math.cos(p * Math.PI * 2)));
  const zoom = { sparse: 1.4, base: 1, dense: 0.7 }[density];
  const video = scale === "video";
  const layer: CSSProperties = {
    ...fill,
    opacity: round3(Math.min(1, Math.max(0, intensity))),
  };
  const common = { speed: 0, frame, style: { width: "100%", height: "100%" } };
  const color = palette === "color";
  const front = color ? (theme.band[0] ?? theme.light) : theme.light;
  const mid = color ? (theme.band[1] ?? theme.mid) : theme.mid;

  return (
    <div ref={ref} aria-hidden="true" style={{ ...fill, background: "var(--bg)" }}>
      <div style={layer}>
        {variant === "grain" ? (
          <GrainGradient
            {...common}
            shape="wave"
            // In color the bands melt into each other; in mono they keep their edge.
            softness={color ? 1 : 0.5}
            intensity={0.5}
            noise={0.25}
            scale={zoom}
            colors={color ? [...theme.band, theme.back] : [theme.mid, theme.light, theme.back]}
            colorBack="#00000000"
          />
        ) : variant === "noise" ? (
          <NeuroNoise
            {...common}
            scale={zoom}
            contrast={0.3}
            brightness={0.05}
            colorFront={front}
            colorMid={mid}
            colorBack="#00000000"
          />
        ) : (
          <Dithering
            {...common}
            shape="simplex"
            type="4x4"
            size={video ? 4 : 2}
            scale={round3(0.6 * zoom)}
            colorFront={mid}
            colorBack="#00000000"
          />
        )}
      </div>
    </div>
  );
}
