import type { ReactElement } from "react";
import { clamp01 } from "./easing.js";
import { drawStroke } from "./fx.js";
import { round3 } from "./motion.js";

// Minimal set of stroke icons, drawn for the library. TODO(brand): final iconography.
const paths = {
  code: ["M8 6l-6 6 6 6", "M16 6l6 6-6 6"],
  layers: ["M12 3l9 5-9 5-9-5 9-5z", "M3 13l9 5 9-5"],
  bolt: ["M13 2L4 14h7l-1 8 9-12h-7l1-8z"],
  sparkle: [
    "M12 3v5",
    "M12 16v5",
    "M3 12h5",
    "M16 12h5",
    "M12 8l1.2 2.8L16 12l-2.8 1.2L12 16l-1.2-2.8L8 12l2.8-1.2z",
  ],
  chart: ["M3 20h18", "M6 16v-5", "M11 16V6", "M16 16v-8"],
  globe: [
    "M12 3a9 9 0 110 18 9 9 0 010-18z",
    "M3 12h18",
    "M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9",
    "M12 3c-2.5 2.6-3.8 5.6-3.8 9s1.3 6.4 3.8 9",
  ],
  play: ["M7 4l13 8-13 8V4z"],
  check: ["M4 12l5 5L20 6"],
  shield: ["M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6l8-3z"],
  lock: ["M5 11h14v10H5z", "M8 11V7a4 4 0 018 0v4"],
} as const;

export type IconName = keyof typeof paths;
export const iconNames = Object.keys(paths) as IconName[];

/** Strokes that are also filled (index within `paths[name]`): the center of the sparkle is a filled star. */
const filled: Partial<Record<IconName, ReadonlySet<number>>> = {
  sparkle: new Set([4]),
};

/** `draw` (0..1) draws the icon's strokes in order; without `draw` it is shown complete. */
export function Icon({
  name,
  size,
  draw,
}: {
  name: IconName;
  size: number;
  draw?: number;
}): ReactElement {
  const list = paths[name];
  const solid = filled[name];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {list.map((d, i) => {
        const fill = solid?.has(i) ? "currentColor" : undefined;
        if (draw === undefined) return <path key={d} d={d} fill={fill} />;
        // Each stroke starts a little after the previous one and all finish at draw = 1.
        const span = 0.6;
        const start = list.length > 1 ? (i / (list.length - 1)) * (1 - span) : 0;
        const t = (draw - start) / span;
        return (
          <path
            key={d}
            d={d}
            pathLength={1}
            fill={fill}
            // The fill appears once the outline is closed.
            fillOpacity={fill ? round3(clamp01((t - 0.7) / 0.3)) : undefined}
            style={drawStroke(t)}
          />
        );
      })}
    </svg>
  );
}
