"use client";
import { loaderTiming } from "@repo/core";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import { LOGO_GRID, LOGO_REST, logoLayers } from "./logo-cells";
import { heading } from "./ui";
import { useClock } from "./use-clock";
import { useReduced } from "./use-reduced";

/**
 * Taste as three circles that overlap: a film is made only where the page's material, the
 * rules and a person all agree. Each wears one of the logo's three terminal colors. Pointing
 * at a circle shows only what that one does; the arrow keys go through the same places.
 */
const layers = [
  {
    name: "The page's material",
    text: "The film is made of what your page already has.",
    points: [
      "Its words, exactly as the page writes them",
      "Its colors, its type faces and its corners",
      "Its own components, redrawn to do what they do",
    ],
    stat: "6 colors · 2 faces · 14 components",
    color: "var(--layer-page)",
    cx: 150,
    cy: 108,
  },
  {
    name: "The rules",
    text: "Every film is played and measured before you see it. What breaks a rule goes back to your agent, with the reason.",
    points: [
      "Nothing cut, covered or too faint to read",
      "Only the page's own faces, pictures and videos",
      "No buttons: a video can't be clicked",
    ],
    stat: "4 findings fixed before the draft",
    color: "var(--layer-rules)",
    cx: 106,
    cy: 184,
  },
  {
    name: "A person",
    text: "You pick what it says, its story and how each beat moves. The final renders only when you say so.",
    points: [
      "Every beat sketched two or three ways, for you to pick",
      "Your yes is for that exact film: change it and it asks again",
      "Then it renders with sound, in 16:9, 1:1 or 9:16",
    ],
    stat: "approved by you",
    color: "var(--layer-person)",
    cx: 194,
    cy: 184,
  },
];

const EASE = [0.23, 1, 0.32, 1] as const;
const R = 88;

/**
 * Where two circles meet, what the film would be without the third. The story: each one alone
 * is not enough, and two are still not this tool.
 */
const pairs: Record<string, { title: string; text: string; missing: number; without: string }> = {
  "0-1": {
    title: "Your page and the rules",
    text: "A film made only from your page that passes every check. But no one has looked at it. It can be correct and still not be the film you wanted.",
    missing: 2,
    without: "Without a person, it renders before you've seen it.",
  },
  "0-2": {
    title: "Your page and you",
    text: "Your own material, approved by your own eye, but nothing measured. A line cut at the edge of the frame, gray words on a gray ground, two titles on top of each other: you'd have to catch every one yourself.",
    missing: 1,
    without: "Without the rules, you are the only check.",
  },
  "1-2": {
    title: "The rules and you",
    text: "A clean film that passes every check and that you approved, about no one in particular. Stock words, colors your brand never used, a look borrowed from somewhere else. It's what most video tools make.",
    missing: 0,
    without: "Without the page, it could be anyone's film.",
  },
};

const center = {
  title: "All three: your film",
  text: "Your page's own material, checked against every rule, approved by you after watching it. Take away any one and it is a different tool. This is the only place a film gets made.",
};

/** Every place in the drawing, for the keyboard: none, each circle, each overlap, the middle. */
const places = [
  { in: [], name: "All three, side by side" },
  ...layers.map((l, i) => ({ in: [i], name: l.name })),
  ...Object.entries(pairs).map(([k, p]) => ({ in: k.split("-").map(Number), name: p.title })),
  { in: [0, 1, 2], name: center.title },
];

export function TasteLayers() {
  // The circles the pointer is in, in order; empty when it is outside all of them.
  const [inside, setInside] = useState<number[]>([]);
  const reduce = useReduced();
  const key = inside.join("-");
  const one = inside.length === 1 ? inside[0] : undefined;
  const pair = inside.length === 2 ? pairs[key] : undefined;
  const all = inside.length === 3;
  const shown = one !== undefined ? layers.filter((_, i) => i === one) : layers;

  const track = (e: MouseEvent<SVGSVGElement>) => {
    const svg = e.currentTarget;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const next = layers.flatMap((l, i) => (Math.hypot(p.x - l.cx, p.y - l.cy) <= R ? [i] : []));
    if (next.join("-") !== key) setInside(next);
  };

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
      <div className="relative mx-auto w-full max-w-[420px] rounded-[24px] outline-offset-8 has-focus-visible:outline-2 has-focus-visible:outline-text">
        <fieldset
          className="peer sr-only"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setInside([]);
          }}
        >
          <legend>What each part does, and what is missing without it</legend>
          {places.map((p) => (
            <label key={p.name}>
              <input
                type="radio"
                name="taste"
                checked={p.in.join("-") === key}
                onChange={() => {
                  setInside(p.in);
                }}
              />
              {p.name}
            </label>
          ))}
        </fieldset>
        <p
          aria-hidden="true"
          className="absolute inset-x-0 top-full pt-4 text-center text-small text-muted opacity-0 peer-has-focus-visible:opacity-100"
        >
          Use the arrow keys
        </p>
        <svg
          viewBox="0 0 300 290"
          className="w-full"
          role="img"
          aria-label="Three overlapping circles: the page's material, the rules and a person. The film is where all three meet."
          onMouseMove={track}
          onMouseLeave={() => {
            setInside([]);
          }}
        >
          <g className="taste-blend">
            {layers.map((l, i) => (
              <circle
                key={l.name}
                cx={l.cx}
                cy={l.cy}
                r={R}
                fill={l.color}
                className="transition-opacity duration-200 ease-out"
                opacity={inside.length === 0 || inside.includes(i) ? 1 : 0.3}
              />
            ))}
          </g>
          <Meet on={inside} />
        </svg>
      </div>
      <div className="min-h-[520px] content-center" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={key || "all"}
            initial={reduce ? false : { opacity: 0, y: 6, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, filter: "blur(4px)" }}
            transition={{ duration: 0.25, ease: EASE }}
          >
            {pair ? (
              <Story
                dots={inside.map((i) => layers[i]?.color ?? "")}
                title={pair.title}
                text={pair.text}
                foot={
                  <p className="flex items-center gap-3 font-mono text-body text-text">
                    <span
                      aria-hidden="true"
                      className="size-3.5 shrink-0 rounded-full ring-1 ring-border-strong"
                      style={{ background: layers[pair.missing]?.color, opacity: 0.35 }}
                    />
                    {pair.without}
                  </p>
                }
              />
            ) : all ? (
              <Story dots={layers.map((l) => l.color)} title={center.title} text={center.text} />
            ) : (
              <ol className="flex flex-col">
                {shown.map((l) => (
                  <li
                    key={l.name}
                    className="flex gap-4 border-b border-border py-6 first:pt-0 last:border-b-0 last:pb-0"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-2 size-4 shrink-0 sm:mt-3 rounded-full"
                      style={{ background: l.color }}
                    />
                    <div className="flex flex-col gap-2">
                      <h3
                        className={`${heading} text-[26px] leading-tight tracking-[-0.02em] text-text sm:text-[32px]`}
                      >
                        {l.name}
                      </h3>
                      <p className="text-body-lg text-pretty text-muted">{l.text}</p>
                      {one !== undefined ? (
                        <ul className="flex flex-col gap-2 pt-2">
                          {l.points.map((p) => (
                            <li key={p} className="flex gap-3 text-body-lg text-text">
                              <span aria-hidden="true" className="text-subtle">
                                —
                              </span>
                              {p}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      <p className="pt-1 font-mono text-body text-text">{l.stat}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/** An overlap told as a short story: whose colors meet, what you get, and what is missing. */
function Story({
  dots,
  title,
  text,
  foot,
}: {
  dots: string[];
  title: string;
  text: string;
  foot?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex -space-x-2" aria-hidden="true">
        {dots.map((c) => (
          <span key={c} className="size-5 rounded-full ring-2 ring-bg" style={{ background: c }} />
        ))}
      </div>
      <h3
        className={`${heading} text-[26px] leading-tight tracking-[-0.02em] text-text sm:text-[32px]`}
      >
        {title}
      </h3>
      <p className="max-w-2xl text-body-lg text-pretty text-muted">{text}</p>
      {foot}
    </div>
  );
}

const TURN_MS = loaderTiming.webLoopMs ?? 2400;
/** The largest square that sits whole inside the overlap of all three circles, with room. */
const MARK = { x: 130, y: 140, side: 40 };

/**
 * Where all three agree: our mark, every cell in one of the three colors and always turning.
 * Only the layers in `on` keep their cells; without one, the mark has holes.
 */
function Meet({ on }: { on: number[] }) {
  const root = useRef<SVGGElement>(null);
  const t = useClock(root);
  const angle = t === null ? LOGO_REST : LOGO_REST + ((t % TURN_MS) / TURN_MS) * Math.PI * 2;
  const cells = logoLayers(angle);
  const cell = MARK.side / LOGO_GRID;
  const gap = cell * 0.1;
  return (
    <g ref={root} shapeRendering="crispEdges" aria-hidden="true" pointerEvents="none">
      {cells.map((layer, i) => {
        const lit = on.length === 0 || on.includes(layer);
        return (
          <rect
            key={i}
            x={MARK.x + (i % LOGO_GRID) * cell + gap}
            y={MARK.y + Math.floor(i / LOGO_GRID) * cell + gap}
            width={cell - 2 * gap}
            height={cell - 2 * gap}
            fill={lit ? layers[layer]?.color : "#111110"}
            opacity={lit ? 1 : 0.08}
          />
        );
      })}
    </g>
  );
}
