"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { agents, Mark } from "./mark";
import { useClock } from "./use-clock";

const ON_COLOR = "#000000";
/** The person's green, deep enough for a white tick to read on it. */
const CHECK = "#1fae5b";
/** The page's blue, deep enough for white letters to read on it. */
const PAGE = "#2b7fdb";
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const between = (t: number, from: number, to: number) => clamp((t - from) / (to - from));

/**
 * How long each part is the one being said, in ms. Every word takes the moment since its part
 * began, or nothing while another is said: then it is simply as it ends up.
 */
const SAY = 3000;
type Word = { at: number | null };

/** Where each letter's piece goes when the page comes apart: in em, and degrees. */
const apart = [
  [-0.1, -0.12, -5],
  [-0.02, 0.1, 3],
  [0.07, -0.08, 4],
  [0.16, 0.09, -4],
] as const;
/**
 * "page", cut from one block into its pieces, and whole again. The letters sit closer than their
 * own widths, so every piece of the block is drawn first and the letters go over all of them:
 * no piece covers the letter before it.
 */
function Page({ at }: Word) {
  const k = at === null ? 0 : inOut(between(at, 250, 850)) - inOut(between(at, 2150, 2700));
  const layer = (block: boolean) =>
    Array.from("page").map((letter, i) => {
      const [x, y, turn] = apart[i] ?? [0, 0, 0];
      return (
        <span
          key={letter + String(i)}
          className={`relative ${i === 0 ? "pl-[0.14em]" : ""} ${i === 3 ? "pr-[0.18em]" : ""}`}
          style={{
            transform: `translate(${String(x * k)}em, ${String(y * k)}em) rotate(${String(turn * k)}deg)`,
          }}
        >
          {block ? (
            // Each piece reaches under the next one, as far as its letter does.
            <span
              className={`absolute top-[0.08em] -bottom-[0.2em] left-0 ${i === 0 ? "rounded-l-[0.16em]" : ""} ${i === 3 ? "right-0 rounded-r-[0.16em]" : "-right-[0.06em]"}`}
              style={{ background: PAGE }}
            />
          ) : null}
          <span className={block ? "invisible" : "relative"}>{letter}</span>
        </span>
      );
    });
  return (
    <span className="relative mx-[0.06em] inline-flex leading-none" style={{ color: "#ffffff" }}>
      <span className="absolute inset-0 flex">{layer(true)}</span>
      {layer(false)}
    </span>
  );
}

const TYPED = "writes the film.";
/** "writes the film", as it is written. */
function Writes({ at }: Word) {
  const n = at === null ? TYPED.length : Math.floor(between(at, 250, 1650) * TYPED.length);
  return Array.from(TYPED).map((letter, i) => (
    <span key={i} className="relative" style={{ opacity: i < n ? 1 : 0 }}>
      {letter}
      {/* The caret stands after the last letter written. */}
      {at !== null && i === n - 1 ? (
        <span className="absolute top-[0.16em] right-[-0.1em] h-[0.94em] w-[0.06em] bg-current" />
      ) : null}
    </span>
  ));
}

/** "measure", and its real width on this screen, counted as the line passes over it. */
function Measure({ at }: Word) {
  const word = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = word.current;
    if (!el) return;
    const seen = new ResizeObserver(() => {
      setSize({ w: el.offsetWidth, h: el.offsetHeight });
    });
    seen.observe(el);
    return () => {
      seen.disconnect();
    };
  }, []);
  const k = at === null ? 1 : inOut(between(at, 250, 1500));
  const color = "var(--layer-rules)";
  return (
    <span
      ref={word}
      className="relative mx-[0.06em] inline-block pr-[0.13em] pl-[0.08em] leading-none"
    >
      measure
      <span
        className="absolute inset-x-0 -top-[0.02em] -bottom-[0.1em] border-[0.025em]"
        style={{
          borderColor: color,
          clipPath: `inset(-1em calc(${String((1 - k) * 100)}% - 0.1em) -1em -1em)`,
        }}
      >
        {[
          "-top-[0.06em] -left-[0.06em]",
          "-top-[0.06em] -right-[0.06em]",
          "-bottom-[0.06em] -left-[0.06em]",
          "-bottom-[0.06em] -right-[0.06em]",
        ].map((corner) => (
          <span
            key={corner}
            className={`absolute size-[0.1em] ${corner}`}
            style={{ background: color }}
          />
        ))}
      </span>
      <span
        className="absolute top-full left-1/2 mt-[0.02em] -translate-x-1/2 rounded-full px-2 py-0.5 font-mono text-[11px] leading-tight font-medium tracking-normal whitespace-nowrap tabular-nums max-sm:hidden"
        style={{ background: color, color: ON_COLOR }}
      >
        {Math.round(size.w * k)} × {size.h}
      </span>
    </span>
  );
}

/** "yes.", and the check it gives: the circle lands, then the tick is drawn in it. */
function Yes({ at }: Word) {
  // Said again, the last check leaves first: its place stays, so nothing on the line moves.
  const gone = at === null ? 0 : 1 - between(at, 0, 160);
  const land = at === null ? 1 : 1 - (1 - between(at, 600, 900)) ** 3;
  const tick = at === null ? 1 : inOut(between(at, 760, 1180));
  const leaving = gone > 0 && at !== null;
  return (
    <span className="whitespace-nowrap">
      <svg
        viewBox="0 0 24 24"
        className="mr-[0.14em] inline-block overflow-visible size-[0.78em] align-[-0.07em]"
        fill="none"
        style={{
          opacity: leaving ? gone : land,
          transform: leaving ? undefined : `scale(${String(0.8 + 0.2 * land)})`,
        }}
      >
        <circle cx="12" cy="12" r="12" fill={CHECK} />
        <path
          d="M6.8 12.6l3.6 3.6 7-7.6"
          pathLength={1}
          stroke="#ffffff"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="1 1"
          strokeDashoffset={leaving ? 0 : 1 - tick}
          // A round cap shows even on a line of no length.
          opacity={leaving || tick > 0 ? 1 : 0}
        />
      </svg>
      yes.
    </span>
  );
}

/** How it works, said once: what comes before each word that acts, and after it. */
const parts: { said: string; show: (at: number | null) => ReactNode }[] = [
  {
    said: "mgv takes your page apart.",
    show: (at) => (
      <>
        mgv takes your <Page at={at} /> apart.
      </>
    ),
  },
  {
    said: "Your agent writes the film.",
    show: (at) => (
      <>
        Your agent <Writes at={at} />
      </>
    ),
  },
  {
    said: "The rules measure it.",
    show: (at) => (
      <>
        The rules <Measure at={at} /> it.
      </>
    ),
  },
  {
    said: "Nothing renders until your yes.",
    show: (at) => (
      <>
        Nothing renders until your <Yes at={at} />
      </>
    ),
  },
];

/**
 * The whole product in one sentence, as large as the page allows, whose words do what they say:
 * motion graphics, live. One part is said at a time, in full ink; pointing at a part says it.
 */
export function Sentence() {
  const root = useRef<HTMLDivElement>(null);
  const t = useClock(root);
  const [over, setOver] = useState<{ i: number; since: number } | null>(null);
  const active = over?.i ?? Math.floor((t ?? 0) / SAY) % parts.length;
  // A part pointed at plays once and stays as it ends up.
  const local = t === null ? null : over ? Math.min(SAY, t - over.since) : t % SAY;
  return (
    <div ref={root} className="flex flex-col gap-12 sm:gap-16">
      <h2 className="font-display text-[clamp(34px,10.4vw,50px)] leading-[1.2] font-bold tracking-[-0.04em] sm:text-[68px] lg:text-[80px] xl:text-[96px] xl:leading-[1.18]">
        <span className="sr-only">{parts.map((p) => p.said).join(" ")}</span>
        <span aria-hidden="true">
          {parts.map((p, i) => (
            <span
              key={p.said}
              onPointerEnter={(e) => {
                if (e.pointerType !== "mouse" || t === null) return;
                // The part already being said goes on from where it is.
                setOver({ i, since: i === active ? t - (local ?? 0) : t });
              }}
              onPointerLeave={() => {
                setOver(null);
              }}
              className={`transition-colors duration-300 ease-out ${t === null || active === i ? "text-text" : "text-subtle"}`}
            >
              {p.show(active === i ? local : null)}{" "}
            </span>
          ))}
        </span>
      </h2>
      <ul className="flex flex-wrap items-center gap-x-8 gap-y-4 text-body text-muted">
        {agents.map((a) => (
          <li key={a.name} className="flex items-center gap-2.5">
            <Mark src={a.mark} />
            {a.name}
          </li>
        ))}
        <li>and any agent that speaks MCP</li>
      </ul>
    </div>
  );
}
