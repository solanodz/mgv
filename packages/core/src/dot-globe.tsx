import type { ReactElement } from "react";
import { clamp01 } from "./easing.js";
import { random, springAt } from "./fx.js";
import { easeInOut, easeOut, revealStyle, round3, segment, staggerFor } from "./motion.js";
import {
  border,
  radius,
  space,
  textStyle,
  type Orientation,
  type Scale,
  type Timing,
} from "./shared.js";

export type GlobeNode = {
  /** Short name next to the point: a city, a region, a data center. */
  label?: string;
  /** Latitude in degrees, -90 (south) to 90 (north). */
  lat: number;
  /** Longitude in degrees, -180 (west) to 180 (east). */
  lon: number;
};

export type DotGlobeProps = {
  /** 2 to 8 points on the globe. */
  nodes: GlobeNode[];
  /** Pairs of node indices joined by an arc. Without it, the first node links to every other. */
  arcs?: [number, number][];
  /** Degrees the globe turns during the enter before it rests facing the nodes. */
  rotation?: number;
  caption?: string;
  scale?: Scale;
  orientation?: Orientation;
  progress: number;
};

/** 120 frames. */
export const dotGlobeTiming: Timing = { mode: "enter", enterFrames: 120, driver: "linear" };

// ---------------------------------------------------------------------------
// Land mask: a few ellipses in degrees that read as continents. Drawn for the library;
// it isn't a map and no map data is loaded.
// ---------------------------------------------------------------------------

/** [lon, lat, lon radius, lat radius]. */
const LAND: readonly (readonly [number, number, number, number])[] = [
  // North America
  [-100, 45, 26, 15],
  [-112, 60, 28, 9],
  [-152, 63, 12, 6],
  [-78, 57, 12, 9],
  [-102, 25, 10, 8],
  [-86, 15, 6, 6],
  [-42, 72, 12, 9],
  // South America
  [-60, -8, 15, 13],
  [-66, -28, 8, 13],
  [-71, -44, 4, 8],
  [-44, -12, 8, 9],
  // Europe
  [12, 50, 14, 7],
  [26, 59, 13, 7],
  [-4, 40, 5, 4],
  // Africa
  [14, 11, 21, 11],
  [-7, 14, 10, 7],
  [26, -8, 12, 13],
  [24, -25, 8, 8],
  [44, 8, 5, 5],
  // Asia
  [88, 50, 42, 13],
  [104, 64, 40, 8],
  [79, 21, 8, 9],
  [106, 31, 15, 10],
  [104, 14, 6, 8],
  [46, 24, 10, 8],
  [138, 37, 3, 6],
  [118, -2, 14, 5],
  // Oceania
  [134, -25, 16, 10],
  [172, -42, 3, 5],
];

const DEG = Math.PI / 180;
const round1 = (v: number): number => Math.round(v * 10) / 10;
const STEP = 3;
const MASK_SEED = 7;

const wrap = (deg: number): number => ((((deg + 180) % 360) + 360) % 360) - 180;

function isLand(lat: number, lon: number, index: number): boolean {
  // Ragged coasts: each sample's threshold moves a little, the same on every render.
  const edge = 1 + (random(MASK_SEED, index) - 0.5) * 0.35;
  return LAND.some(([lc, la, rl, ra]) => {
    const dx = wrap(lon - lc) / rl;
    const dy = (lat - la) / ra;
    return dx * dx + dy * dy <= edge;
  });
}

type Vec = readonly [number, number, number];

const toVec = (lat: number, lon: number): Vec => [
  Math.cos(lat * DEG) * Math.sin(lon * DEG),
  Math.sin(lat * DEG),
  Math.cos(lat * DEG) * Math.cos(lon * DEG),
];

/** Land samples on an even grid: the step in longitude widens toward the poles. */
const LAND_DOTS: readonly Vec[] = (() => {
  const out: Vec[] = [];
  let index = 0;
  for (let lat = -54; lat <= 78; lat += STEP) {
    const count = Math.max(1, Math.round((360 / STEP) * Math.cos(lat * DEG)));
    for (let k = 0; k < count; k++) {
      const lon = -180 + (k + 0.5) * (360 / count);
      if (isLand(lat, lon, index++)) out.push(toVec(lat, lon));
    }
  }
  return out;
})();

/** Turns a globe-fixed vector so (lat0, lon0) faces the viewer. */
function view(v: Vec, lon0: number, lat0: number): Vec {
  const cl = Math.cos(lon0 * DEG);
  const sl = Math.sin(lon0 * DEG);
  const x = v[0] * cl - v[2] * sl;
  const z1 = v[0] * sl + v[2] * cl;
  const ct = Math.cos(lat0 * DEG);
  const st = Math.sin(lat0 * DEG);
  return [x, v[1] * ct - z1 * st, v[1] * st + z1 * ct];
}

/** Average longitude on the circle: -170 and 170 average to 180, not 0. */
function meanLon(nodes: GlobeNode[]): number {
  const s = nodes.reduce((a, n) => a + Math.sin(n.lon * DEG), 0);
  const c = nodes.reduce((a, n) => a + Math.cos(n.lon * DEG), 0);
  return Math.atan2(s, c) / DEG;
}

/** Spherical interpolation between two unit vectors. */
function slerp(a: Vec, b: Vec, omega: number, t: number): Vec {
  const so = Math.sin(omega);
  const wa = Math.sin((1 - t) * omega) / so;
  const wb = Math.sin(t * omega) / so;
  return [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb];
}

const ARC_SAMPLES = 48;
/** Depth bands for the land dots: near the edge they fade, so the sphere reads round. */
const BANDS = 5;

/** Dotted globe that turns into place; points pulse in and arcs draw between them. */
export function DotGlobe({
  nodes,
  arcs,
  rotation = 90,
  caption,
  scale = "web",
  orientation = "landscape",
  progress,
}: DotGlobeProps): ReactElement {
  const video = scale === "video";
  const size = video ? (orientation === "portrait" ? 880 : 720) : 360;
  const c = size / 2;
  const R = c * 0.9;
  const dotR = video ? 3.6 : 1.7;
  const n = nodes.length;

  const turn = easeInOut(clamp01(progress));
  const lon0 = meanLon(nodes) - rotation * (1 - turn);
  const lat0 = Math.max(-30, Math.min(40, nodes.reduce((a, p) => a + p.lat, 0) / n)) * 0.8;

  const project = (v: Vec, h = 1) => {
    const [x, y, z] = view(v, lon0, lat0);
    return { x: c + x * R * h, y: c - y * R * h, z };
  };

  // Land, grouped in depth bands so each band shares one opacity.
  const visible = LAND_DOTS.map((v) => project(v)).filter((p) => p.z > 0.02);
  const bands = Array.from({ length: BANDS }, (_, b) =>
    visible
      .filter((p) => Math.min(BANDS - 1, Math.floor(p.z * BANDS)) === b)
      .map((p) => `${String(round1(p.x))},${String(round1(p.y))}`),
  );

  const vecs = nodes.map((p) => toVec(p.lat, p.lon));
  const nodeStagger = staggerFor(n, 0.05, 0.2);
  const appear = nodes.map((_, i) =>
    segment(progress, 0.15 + i * nodeStagger, 0.3 + i * nodeStagger),
  );

  const pairs: [number, number][] = (arcs ?? nodes.slice(1).map((_, i) => [0, i + 1])).filter(
    ([a, b]) => a !== b && a >= 0 && b >= 0 && a < n && b < n,
  );
  const arcStagger = staggerFor(pairs.length, 0.08, 0.2);

  const globe = revealStyle(segment(progress, 0, 0.3), { scale: 0.94 });
  const stroke = video ? 3 : 1.5;

  const names = nodes.map((p) => p.label).filter(Boolean);
  const label =
    caption ??
    `Globe with ${String(n)} locations${names.length > 0 ? `: ${names.join(", ")}` : ""}`;

  return (
    <figure
      role="img"
      aria-label={label}
      style={{
        margin: 0,
        marginInline: "auto",
        width: "100%",
        maxWidth: size,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: space(scale, "4"),
      }}
    >
      <div
        aria-hidden="true"
        style={{ position: "relative", width: "100%", aspectRatio: "1 / 1", ...globe }}
      >
        <svg
          viewBox={`0 0 ${String(size)} ${String(size)}`}
          width="100%"
          height="100%"
          style={{ display: "block", overflow: "visible" }}
        >
          <circle
            cx={c}
            cy={c}
            r={R}
            fill="var(--surface)"
            stroke="var(--border)"
            strokeWidth={stroke * 0.66}
          />
          {bands.map((pts, b) => (
            <g key={b} fill="var(--text)" fillOpacity={round3(0.14 + (b / (BANDS - 1)) * 0.5)}>
              {pts.map((xy) => {
                const [x, y] = xy.split(",");
                return <circle key={xy} cx={x} cy={y} r={dotR} />;
              })}
            </g>
          ))}
          {pairs.map(([ia, ib], j) => {
            const a = vecs[ia];
            const b = vecs[ib];
            if (!a || !b) return null;
            const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
            const omega = Math.acos(dot);
            if (omega < 0.01) return null;
            const draw = easeOut(segment(progress, 0.45 + j * arcStagger, 0.75 + j * arcStagger));
            if (draw <= 0) return null;
            const lift = 0.06 + 0.22 * (omega / Math.PI);
            const last = draw * ARC_SAMPLES;
            let d = "";
            let pen = false;
            let tip: { x: number; y: number } | null = null;
            for (let k = 0; k <= Math.ceil(last); k++) {
              const t = Math.min(k, last) / ARC_SAMPLES;
              const p = project(slerp(a, b, omega, t), 1 + lift * Math.sin(Math.PI * t));
              const dx = p.x - c;
              const dy = p.y - c;
              // Hidden only when it's behind the globe and inside its outline.
              const visible = p.z > 0 || dx * dx + dy * dy > R * R;
              if (visible) {
                d += `${pen ? "L" : "M"}${String(round1(p.x))} ${String(round1(p.y))}`;
                tip = p;
              } else tip = null;
              pen = visible;
            }
            return (
              <g key={`${String(ia)}-${String(ib)}`}>
                <path
                  d={d}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={0.85}
                />
                {tip && draw < 1 ? (
                  <circle
                    cx={round1(tip.x)}
                    cy={round1(tip.y)}
                    r={stroke * 1.6}
                    fill="var(--accent)"
                  />
                ) : null}
              </g>
            );
          })}
          {vecs.map((v, i) => {
            const p = project(v);
            const vis = clamp01(p.z * 5);
            const a = appear[i] ?? 0;
            if (a <= 0 || vis <= 0) return null;
            const base = video ? 9 : 4;
            const r = base * springAt(a * 0.6, "snappy");
            const pulse = easeOut(segment(progress, 0.15 + i * nodeStagger, 0.5 + i * nodeStagger));
            return (
              <g key={i} opacity={round3(vis)}>
                <circle
                  cx={round1(p.x)}
                  cy={round1(p.y)}
                  r={round1(base * (1.4 + 1.6 * pulse))}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth={stroke * 0.8}
                  strokeOpacity={round3(Math.max(0.2, 1 - pulse) * Math.min(1, a * 3))}
                />
                <circle cx={round1(p.x)} cy={round1(p.y)} r={round1(r)} fill="var(--accent)" />
              </g>
            );
          })}
        </svg>
        {nodes.map((node, i) => {
          if (!node.label) return null;
          const p = project(toVec(node.lat, node.lon));
          const vis = clamp01(p.z * 5);
          const a = appear[i] ?? 0;
          const shown = clamp01(a * 2 - 0.4) * vis;
          if (shown <= 0) return null;
          const offset = (video ? 9 : 4) * 3 + (video ? 10 : 4);
          // Labels point away from the center, so neighbours part; unless that runs off the box.
          const fontSize = video ? 36 : 13;
          const width = node.label.length * fontSize * 0.58 + (video ? 40 : 16) + offset;
          const flip = p.x < c ? p.x - width >= 0 : p.x + width > size;
          return (
            <span
              key={i}
              style={{
                position: "absolute",
                left: `${String(round3((p.x / size) * 100))}%`,
                top: `${String(round3((p.y / size) * 100))}%`,
                transform: `translate(${flip ? `calc(-100% - ${String(offset)}px)` : `${String(offset)}px`}, -50%)`,
                ...textStyle(video ? "videoCaption" : "small"),
                color: "var(--text)",
                background: "var(--surface-raised)",
                border: border(scale),
                borderRadius: radius(scale, "full"),
                padding: video ? "4px 20px" : "2px 8px",
                whiteSpace: "nowrap",
                opacity: round3(shown),
              }}
            >
              {node.label}
            </span>
          );
        })}
      </div>
      {caption ? (
        <figcaption
          style={{
            ...textStyle(video ? "videoBody" : "body"),
            color: "var(--muted)",
            textAlign: "center",
            ...revealStyle(segment(progress, 0.55, 0.85), { y: video ? 16 : 6, blur: 2 }),
          }}
        >
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}
