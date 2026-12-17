"use client";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Blocks } from "./blocks";
import { acme } from "./motion";
import { heading, title } from "./ui";
import { useClock } from "./use-clock";

const PAPER = "#f7f6f2";
const INK = "#0e0e0c";
const ACCENT = "#6fb7f5";
/** A share of the frame's width, as the film's own sizes are. */
const u = (n: number) => `${String(n)}cqw`;
const word = (size: number): CSSProperties => ({
  fontSize: u(size),
  lineHeight: 1,
  letterSpacing: "-0.04em",
  whiteSpace: "nowrap",
});
/** How a fault is put right: in place, as the agent's next take would have it. */
const fix =
  "absolute transition-[transform,color,opacity] duration-500 ease-in-out motion-reduce:transition-none";

/**
 * A moment of a film with one thing wrong, and the same moment once it is fixed. The messages are
 * the checks' own words (packages/video/src/code-inspect.ts), about a made-up page, acme.dev.
 */
const faults: {
  name: string;
  path: string;
  message: string;
  ground: string;
  /** Where the check finds it, in shares of the frame: left, top, width, height. */
  box: [number, number, number, number];
  frame: (fixed: boolean) => ReactNode;
}[] = [
  {
    name: "Nothing is cut",
    path: "“chase themselves”",
    message: "is cut by the frame's edge: bring it whole into the frame, or smaller.",
    ground: INK,
    box: [17.5, 27, 82.5, 16.5],
    frame: (fixed) => (
      <div style={{ color: PAPER }}>
        <p className="absolute" style={{ ...word(10.8), left: u(6), top: u(15) }}>
          {acme.line[0]}
        </p>
        <p
          className={`${fix} origin-left`}
          style={{
            ...word(14),
            left: u(6),
            top: u(28),
            transform: fixed ? "scale(0.771)" : `translateX(${u(13)})`,
          }}
        >
          {acme.line[1]}
        </p>
      </div>
    ),
  },
  {
    name: "Everything reads",
    path: "“Paid”",
    message: "reads at 2.0:1 on its ground (needs 3:1): use the ink the page sets on this ground.",
    ground: ACCENT,
    box: [24, 14.5, 52, 28],
    frame: (fixed) => (
      <p
        className={`${fix} inset-0 grid place-items-center`}
        style={{ ...word(26), color: fixed ? INK : PAPER }}
      >
        Paid
      </p>
    ),
  },
  {
    name: "Nothing overlaps",
    path: "“$4,200” and “Paid”",
    message: "are on top of each other: let one leave before the other arrives, or part them.",
    ground: PAPER,
    box: [22, 15, 56, 27],
    frame: (fixed) => (
      <div style={{ color: INK }}>
        <p
          className={`${fix} inset-0 grid place-items-center`}
          style={{ ...word(19), transform: fixed ? `translateY(${u(-9)})` : "none" }}
        >
          $4,200
        </p>
        <p
          className={`${fix} inset-0 grid place-items-center`}
          style={{
            ...word(19),
            color: fixed ? "#6b6a64" : INK,
            transform: fixed ? `translateY(${u(10)})` : `translate(${u(5)}, ${u(3)})`,
          }}
        >
          Paid
        </p>
      </div>
    ),
  },
  {
    name: "Nothing asks for a click",
    path: "<button>",
    message: "is a button, and a video can't be clicked: hide it in every beat.",
    ground: INK,
    box: [35.5, 35, 29, 11],
    frame: (fixed) => (
      <div style={{ color: PAPER }}>
        <p
          className={`${fix} inset-x-0 text-center`}
          style={{ ...word(15), top: u(15), transform: fixed ? `translateY(${u(5.5)})` : "none" }}
        >
          {acme.url}
        </p>
        <span
          className={`${fix} grid place-items-center font-sans font-medium`}
          style={{
            left: u(37),
            top: u(36.5),
            width: u(26),
            height: u(8),
            borderRadius: u(4),
            fontSize: u(3),
            background: PAPER,
            color: INK,
            opacity: fixed ? 0 : 1,
          }}
        >
          Get started
        </span>
      </div>
    ),
  },
];

/** When the fault is found, when it is fixed, and when the next one starts, in ms. */
const FOUND = 900;
const FIXED = 3600;
const TURN = 5600;

/** The film being measured: each fault is found where it is, and fixed. The board has a block out of line while the film does. */
export function Rules() {
  const root = useRef<HTMLDivElement>(null);
  const t = useClock(root);
  const [picked, setPicked] = useState<{ i: number; since: number } | null>(null);

  // Untouched, it goes through the faults on its own; a pick starts from there and goes on.
  const clock = t === null ? FOUND : picked ? t - picked.since + picked.i * TURN : t;
  const active = t === null ? (picked?.i ?? 0) : Math.floor(clock / TURN) % faults.length;
  const at = clock % TURN;
  const fault = faults[active] ?? faults[0];
  if (!fault) return null;
  const found = at >= FOUND && at < FIXED;
  const fixed = at >= FIXED;
  const [x, y, w, h] = fault.box;

  return (
    <div ref={root} className="grid gap-10 lg:grid-cols-12 lg:gap-x-14 lg:gap-y-12">
      <h2 className={`${title} lg:col-span-9`}>
        Measured <span className="text-subtle">before you see it.</span>
      </h2>
      <div className="flex min-w-0 flex-col gap-5 max-lg:order-last lg:col-span-8">
        <div
          key={active}
          className="@container relative aspect-video overflow-hidden rounded-[16px] font-display font-bold select-none sm:rounded-[28px]"
          style={{ background: fault.ground, boxShadow: "inset 0 0 0 1px var(--border)" }}
          aria-hidden="true"
        >
          {fault.frame(fixed)}
          <span
            className="absolute rounded-[6px] transition-[opacity,transform] duration-200 ease-out"
            style={{
              left: `${String(x)}%`,
              top: u(y),
              width: `${String(w)}%`,
              height: u(h),
              border: "2px solid #ec5a70",
              background: "rgb(236 90 112 / 0.14)",
              opacity: found ? 1 : 0,
              transform: found ? "none" : "scale(1.04)",
            }}
          />
        </div>
        <p className="min-h-[5.2em] font-mono text-[14px] leading-relaxed sm:min-h-[3.4em] sm:text-[15px]">
          <span
            className="transition-opacity duration-200 ease-out"
            style={{ opacity: at >= FOUND ? 1 : 0 }}
          >
            <span className={fixed ? "text-success" : "text-code-property"}>
              {fixed ? "✓" : "✗"} {fault.path}
            </span>{" "}
            <span className="text-muted">{fixed ? "fixed by your agent." : fault.message}</span>
          </span>
        </p>
      </div>
      <div className="flex items-center gap-4 sm:gap-10 lg:col-span-4 lg:flex-col lg:items-start lg:justify-between lg:pb-[5.2rem]">
        <Blocks
          shape={found ? "fault" : "level"}
          className="-ml-5 w-28 sm:-ml-9 sm:w-48 lg:-mt-3 lg:-ml-[45px] lg:w-60"
        />
        <ul className="flex flex-col gap-2 sm:gap-3">
          {faults.map((f, i) => (
            <li key={f.name}>
              <button
                type="button"
                aria-pressed={i === active}
                onClick={() => {
                  setPicked({ i, since: t ?? 0 });
                }}
                className={`${heading} cursor-pointer text-left text-[20px] leading-tight tracking-[-0.02em] transition-[color,transform] duration-200 ease-out hover:text-text active:scale-[0.98] sm:text-[30px] lg:text-[25px] xl:text-[30px] ${
                  i === active ? "text-text" : "text-subtle"
                }`}
              >
                {f.name}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
