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
  angle: turned = LOGO_REST,
  swell,
  className = "",
}: {
  size?: number;
  moving?: boolean;
  /** Only these layers keep their cells (0 page, 1 rules, 2 person); all of them by default. */
  lit?: number[];
  /** Space between squares, out of each cell's 10. */
  gap?: number;
  /** Where the light comes from while the mark is not `moving`. */
  angle?: number;
  /** How much the cell at (x, y) grows into the space around it, 0 to 1. */
  swell?: ((x: number, y: number) => number) | undefined;
  className?: string;
}) {
  const root = useRef<SVGSVGElement>(null);
  const t = useClock(root, moving);
  const angle = moving && t !== null ? LOGO_REST + ((t % TURN_MS) / TURN_MS) * Math.PI * 2 : turned;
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
      shapeRendering={swell ? undefined : "crispEdges"}
      className={`block shrink-0 ${className}`}
    >
      {cells.map((layer, i) => {
        const x = i % LOGO_GRID;
        const y = Math.floor(i / LOGO_GRID);
        const space = gap * (1 - (swell?.(x, y) ?? 0));
        return (
          <rect
            key={i}
            x={x * cell + space / 2}
            y={y * cell + space / 2}
            width={cell - space}
            height={cell - space}
            fill={!lit || lit.includes(layer) ? fill[layer] : "var(--text)"}
            opacity={!lit || lit.includes(layer) ? 1 : 0.1}
          />
        );
      })}
    </svg>
  );
}
