import type { CSSProperties } from "react";
import { MARK, MARK_BOX } from "@repo/tokens";

const [x, y, width, height] = MARK_BOX;

const parts = MARK.map(({ part, points, whole }) => (
  <polygon
    key={part}
    points={points.map((p) => p.join(",")).join(" ")}
    style={{ "--x": `${String(whole[0])}px`, "--y": `${String(whole[1])}px` } as CSSProperties}
  />
));

/**
 * The Cutside mark, a C cut from top to bottom, in the ink of the text around it. `height` is in pixels and
 * the width follows.
 */
export function Logo({ height: h = 16, className = "" }: { height?: number; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      width={(h * width) / height}
      height={h}
      viewBox={`${String(x)} ${String(y)} ${String(width)} ${String(height)}`}
      fill="currentColor"
      className={`block shrink-0 ${className}`}
    >
      {parts}
    </svg>
  );
}

/** The rest of the name after the C, in the same letters and at the mark's own scale. */
const REST =
  "M72 55.7Q63.6 55.7 59.1 51.3Q54.7 46.9 54.7 39.3V14.9H65.8V37.1Q65.8 41.5 68 43.7Q70.3 45.8 74.7 45.8Q79.4 45.8 81.9 43.5Q84.4 41.1 84.4 36.8V14.9H95.5V44H101V55H89.7V48.4H86.9Q84.5 52 81.1 53.9Q77.6 55.7 72 55.7ZM117.5 55Q113.2 55 110.8 52.8Q108.5 50.6 108.5 46.2V23.6H101.6V14.9H108.6V2.8H119.4V14.9H128.7V23.6H119.6V46.3H129.7V55ZM150.9 55.8Q142 55.8 136.9 52.1Q131.8 48.4 131.4 41.7H142.1Q142.6 44.6 144.9 46Q147.1 47.4 151.3 47.4Q158.2 47.4 158.2 43.6Q158.2 42 157.2 41.1Q156.2 40.2 153.7 39.7L144.8 38Q132.7 35.7 132.7 26.7Q132.7 20.9 137.4 17.5Q142 14.1 150.1 14.1Q158.2 14.1 163 17.6Q167.7 21.1 168.2 27.5H157.5Q156.8 24.7 154.9 23.4Q153 22.1 149.5 22.1Q146.4 22.1 144.8 23Q143.2 24 143.2 25.8Q143.2 27 144.2 27.9Q145.2 28.8 147.3 29.2L156.4 30.9Q162.7 32.2 165.7 35Q168.6 37.8 168.6 42.6Q168.6 48.8 164 52.3Q159.4 55.8 150.9 55.8ZM172.7 55V14.9H183.8V55ZM178.2 10.9Q175.7 10.9 173.9 9.1Q172.1 7.4 172.1 4.8Q172.1 2.3 173.9 0.5Q175.7 -1.3 178.2 -1.3Q180.8 -1.3 182.6 0.5Q184.3 2.3 184.3 4.8Q184.3 7.4 182.6 9.1Q180.8 10.9 178.2 10.9ZM207.4 55.8Q201.3 55.8 196.9 53.2Q192.6 50.6 190.4 45.9Q188.2 41.1 188.2 34.9Q188.2 28.6 190.3 23.9Q192.5 19.2 196.6 16.6Q200.7 14.1 206.5 14.1Q210.9 14.1 214.1 15.7Q217.2 17.3 219 20.3H219.2V-1.2H230.4V44H235.8V55H224.6V48.4H221.8Q219.7 51.9 216.1 53.9Q212.5 55.8 207.4 55.8ZM209.5 46.2Q214 46.2 216.6 43.7Q219.2 41.1 219.2 36.7V33.1Q219.2 28.7 216.6 26.2Q214 23.7 209.5 23.7Q204.4 23.7 201.9 26.7Q199.3 29.7 199.3 34.9Q199.3 40.1 201.9 43.2Q204.4 46.2 209.5 46.2ZM258.8 55.8Q252.3 55.8 247.5 53.2Q242.7 50.6 240.1 45.9Q237.4 41.2 237.4 34.8Q237.4 28.4 240 23.7Q242.5 19.1 247.2 16.6Q252 14.1 258.4 14.1Q264.7 14.1 269.2 16.5Q273.7 18.9 276.1 23.4Q278.5 27.8 278.5 34.1V37.8H248.1Q248.8 42.3 251.5 44.6Q254.2 47 258.7 47Q262.3 47 264.3 45.8Q266.4 44.6 267.3 42.1H278.4Q277.1 48.5 271.9 52.2Q266.8 55.8 258.8 55.8ZM248.4 30.4H267.9Q267.4 26.6 264.9 24.7Q262.5 22.8 258.5 22.8Q254.4 22.8 251.8 24.8Q249.2 26.7 248.4 30.4Z";
const [NAME_W, NAME_TOP, NAME_H] = [278.5, -1.3, 58.3];

/**
 * The whole name. Its C is in one piece, and inside a `cuts` it is cut into the mark while the
 * pointer is over (globals.css).
 */
export function Name({ height: h = 16, className = "" }: { height?: number; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      width={(h * NAME_W) / NAME_H}
      height={h}
      viewBox={`0 ${String(NAME_TOP)} ${String(NAME_W)} ${String(NAME_H)}`}
      fill="currentColor"
      className={`name block shrink-0 overflow-visible ${className}`}
    >
      {parts}
      <path d={REST} />
    </svg>
  );
}
