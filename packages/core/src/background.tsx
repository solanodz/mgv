import type { CSSProperties, ReactElement } from "react";
import { round3 } from "./motion.js";
import type { Scale, Timing } from "./shared.js";

export type BackgroundDensity = "sparse" | "base" | "dense";

export type BackgroundProps = {
  /**
   * - `grid`: fine grid; a ring of light sweeps it from the center outward.
   * - `dots`: dot matrix; a diagonal band lights them up as it passes.
   * - `aurora`: bands of diffuse light along the top that undulate.
   */
  variant?: "grid" | "dots" | "aurora";
  scale?: Scale;
  /** 0..1 across the whole item; the motion is cyclic (0 and 1 look the same). */
  progress: number;
  /**
   * Intensity of the light or animated layer, from 0 (off) to 1 (maximum). Defaults to 0.6.
   * Even at 1 it is still a background: it doesn't compete with the content.
   */
  intensity?: number;
  /** Cell size or number of bands. Defaults to `base`. */
  density?: BackgroundDensity;
  /** Token the light comes from: `text` (monochrome) or `accent`. Defaults to `text`. */
  tone?: "text" | "accent";
};

export const backgroundTiming: Timing = {
  mode: "span",
  enterFrames: 0,
  driver: "linear",
  webLoopMs: 12000,
};

const fill: CSSProperties = { position: "absolute", inset: 0, overflow: "hidden" };

const DEFAULT_INTENSITY = 0.6;

const pick = <T,>(density: BackgroundDensity, sparse: T, base: T, dense: T): T =>
  density === "sparse" ? sparse : density === "dense" ? dense : base;

/** Animated background. Fills its whole container (absolute position). Always subtle: it doesn't compete. */
export function Background({
  variant = "grid",
  scale = "web",
  progress,
  intensity = DEFAULT_INTENSITY,
  density = "base",
  tone = "text",
}: BackgroundProps): ReactElement {
  const video = scale === "video";
  const p = progress - Math.floor(progress);
  const turn = p * Math.PI * 2;
  const vignette = "radial-gradient(ellipse at center, #000 25%, transparent 78%)";
  // Intensity factor: 1 at the default value (the existing variants don't change).
  const amt = Math.min(1, Math.max(0, intensity)) / DEFAULT_INTENSITY;
  const token = tone === "accent" ? "var(--accent)" : "var(--text)";
  /** Light: the tone token at `pct`% (scaled by intensity), over transparent. */
  const light = (pct: number, base = token) => {
    const v = round3(Math.min(100, pct * amt));
    return `color-mix(in srgb, ${base} ${v}%, transparent)`;
  };

  if (variant === "dots") {
    const step = video ? pick(density, 46, 32, 24) : pick(density, 26, 18, 13);
    const dot = video ? 2 : 1.2;
    // Diagonal band: enters at one corner and exits at the opposite one; at 0 and 1 it's out of frame.
    // The band is a fixed mask at the center of a layer 3× larger; the layer travels with
    // transform along the diagonal (120deg) and the dots counter-shift to stay
    // still. The travel is measured in container units (cqw/cqh).
    const travel = round3(-80 + p * 160);
    const along = (a: number, b: number) =>
      `calc(${round3(travel * a)}cqw + ${round3(travel * b)}cqh)`;
    const dx = along(0.75, 0.433);
    const dy = along(0.433, 0.25);
    const dots = (color: string): CSSProperties => ({
      ...fill,
      backgroundImage: `radial-gradient(circle, ${color} ${dot}px, transparent ${dot + 0.6}px)`,
      backgroundSize: `${step}px ${step}px`,
      backgroundPosition: "center",
    });
    return (
      <div aria-hidden="true" style={{ ...fill, background: "var(--bg)", containerType: "size" }}>
        <div style={{ ...dots("var(--border)"), maskImage: vignette }} />
        <div style={{ ...fill, maskImage: vignette }}>
          <div
            style={{
              position: "absolute",
              inset: "-100%",
              // ±14% of the original travel, on a layer 3× larger.
              maskImage:
                "linear-gradient(120deg, transparent 45.333%, #000 50%, transparent 54.667%)",
              transform: `translate(${dx}, ${dy})`,
            }}
          >
            <div
              style={{
                ...dots(light(55)),
                inset: "33.333%",
                transform: `translate(calc(-1 * ${dx}), calc(-1 * ${dy}))`,
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  const cell = video ? pick(density, 128, 96, 64) : pick(density, 64, 48, 32);

  if (variant === "aurora") {
    // Bands: fixed elliptical gradient at the top, heavily blurred; they undulate with transform (sine of 2π·p).
    const blur = video ? 96 : 44;
    const bands = [
      { cx: 38, cy: 8, w: 62, h: 20, pct: 9, phase: 0 },
      { cx: 66, cy: 14, w: 54, h: 17, pct: 7, phase: 2.1 },
      { cx: 50, cy: 4, w: 46, h: 14, pct: 6, phase: 4.2 },
    ].slice(0, pick(density, 1, 2, 3));
    return (
      <div aria-hidden="true" style={{ ...fill, background: "var(--bg)" }}>
        {bands.map((b, i) => {
          const s = Math.sin(turn + b.phase);
          const c = Math.cos(turn + b.phase);
          const dx = round3(s * 7);
          const dy = round3(c * 2.5);
          const sx = round3(1 + c * 0.12);
          const sy = round3(1 + s * 0.22);
          const skew = round3(s * 4);
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                inset: "-20%",
                background: `radial-gradient(ellipse ${b.w}% ${b.h}% at ${b.cx}% ${b.cy + 14}%, ${light(b.pct)} 0%, transparent 70%)`,
                filter: `blur(${blur}px)`,
                transformOrigin: "50% 0%",
                transform: `translate(${dx}%, ${dy}%) scale(${sx}, ${sy}) skewX(${skew}deg)`,
                opacity: round3(0.8 + 0.2 * c),
              }}
            />
          );
        })}
      </div>
    );
  }

  const grid = (color: string): CSSProperties => ({
    ...fill,
    backgroundImage: `linear-gradient(${color} 1px, transparent 1px), linear-gradient(90deg, ${color} 1px, transparent 1px)`,
    backgroundSize: `${cell}px ${cell}px`,
    backgroundPosition: "center",
  });
  // Ring that expands from the center; it starts and ends out of frame to close the loop.
  // The ring is a fixed mask (radius RING) on a layer 3× larger that scales with
  // transform; the grid inside counter-scales so it doesn't change size.
  const RING = 56;
  const radius = -12 + p * 124;
  const ring = Math.max(0.05, radius / RING);
  return (
    <div aria-hidden="true" style={{ ...fill, background: "var(--bg)" }}>
      <div style={{ ...grid("var(--border)"), maskImage: vignette, opacity: 0.7 }} />
      <div style={{ ...fill, maskImage: vignette }}>
        <div
          style={{
            position: "absolute",
            inset: "-100%",
            maskImage: `radial-gradient(circle at 50% 50%, transparent ${round3((RING - 8) / 3)}%, #000 ${round3(RING / 3)}%, transparent ${round3((RING + 8) / 3)}%)`,
            transform: `scale(${round3(ring)})`,
            opacity: round3(Math.min(1, Math.max(0, (radius + 8) / 8))),
          }}
        >
          <div
            style={{
              ...grid(light(45)),
              inset: "33.333%",
              transform: `scale(${round3(1 / ring)})`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
