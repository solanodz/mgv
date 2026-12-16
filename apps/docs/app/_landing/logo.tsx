"use client";
import { loaderTiming } from "@repo/core";
import { useRef } from "react";
import { LOGO_GRID, LOGO_REST, logoLayers } from "./logo-cells";
import { useClock } from "./use-clock";

/** Each cell's color, by the layer it belongs to: the page, the rules, a person. */
const fill = ["var(--layer-page)", "var(--layer-rules)", "var(--layer-person)"];

/** One turn of the light, at the loader's own pace. */
const TURN_MS = loaderTiming.webLoopMs ?? 2400;

/**
 * The mgv mark, at any size, following the theme through the page's tokens.
 * `lit` leaves only some layers in color, so the mark shows what is missing.
 * `moving` turns its light around like the dither loader; with reduced motion it rests.
 */
export function Logo({
  size = 16,
  moving = false,
  lit,
  gap = 2,
  className = "",
}: {
  size?: number;
  moving?: boolean;
  /** Only these layers keep their cells (0 page, 1 rules, 2 person); all of them by default. */
  lit?: number[];
  /** Space between squares, out of each cell's 10. */
  gap?: number;
  className?: string;
}) {
  const root = useRef<SVGSVGElement>(null);
  const t = useClock(root, moving);
  const angle =
    moving && t !== null ? LOGO_REST + ((t % TURN_MS) / TURN_MS) * Math.PI * 2 : LOGO_REST;
  const cells = logoLayers(angle);
  const cell = 10;
  const box = cell * LOGO_GRID;
  return (
    <svg
      ref={root}
      aria-hidden="true"
      width={size}
      height={size}
      viewBox={`0 0 ${String(box)} ${String(box)}`}
      shapeRendering="crispEdges"
      className={`block shrink-0 ${className}`}
    >
      {cells.map((layer, i) => (
        <rect
          key={i}
          x={(i % LOGO_GRID) * cell + gap / 2}
          y={Math.floor(i / LOGO_GRID) * cell + gap / 2}
          width={cell - gap}
          height={cell - gap}
          fill={!lit || lit.includes(layer) ? fill[layer] : "var(--text)"}
          opacity={!lit || lit.includes(layer) ? 1 : 0.1}
        />
      ))}
    </svg>
  );
}
