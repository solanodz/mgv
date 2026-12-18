"use client";
import { useRef, useState, type ReactNode } from "react";
import { Blocks } from "./blocks";
import { acme, BEATS, Film, Reframed, Way, WAY_MS, ways } from "./motion";
import { heading, tile } from "./ui";
import { useClock } from "./use-clock";

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const inOut = (x: number) => {
  const k = clamp(x);
  return k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
};

/** The mark of what the person picked, in their color. */
function Picked({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-6 shrink-0 place-items-center rounded-full border transition-[background-color,border-color] duration-200 ease-out"
      style={{
        background: on ? "var(--layer-person)" : "transparent",
        borderColor: on ? "var(--layer-person)" : "var(--border-strong)",
        color: "var(--on-layer-person)",
      }}
    >
      <svg
        viewBox="0 0 24 24"
        className={`size-3.5 transition-opacity duration-200 ease-out ${on ? "opacity-100" : "opacity-0"}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}

const ring = (on: boolean) => ({
  boxShadow: on ? "0 0 0 2px var(--layer-person)" : "0 0 0 1px var(--border)",
});

/** One thing to pick, and whether it was picked or left. */
function Option({
  on,
  dim,
  className = "",
  children,
}: {
  on: boolean;
  dim: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <li
      className={`rounded-[16px] bg-bg transition-[box-shadow,opacity] duration-200 ease-out ${className}`}
      style={{ ...ring(on), opacity: dim ? 0.45 : 1 }}
    >
      {children}
    </li>
  );
}

const angles = [
  "acme chases your invoices so you don't have to.",
  "Every invoice you send gets paid.",
  "You never write a payment reminder again.",
];
function Says({ t }: { t: number }) {
  const picked = t > 1000;
  return (
    <ul className="flex flex-col gap-3">
      {angles.map((a, i) => (
        <Option
          key={a}
          on={picked && i === 1}
          dim={picked && i !== 1}
          className="flex items-center justify-between gap-5 p-4 sm:px-6 sm:py-5"
        >
          <span className={`${heading} text-[19px] leading-snug text-text sm:text-[26px]`}>
            {a}
          </span>
          <Picked on={picked && i === 1} />
        </Option>
      ))}
    </ul>
  );
}

const bars = [0.35, 0.55, 0.45, 0.7, 0.62, 0.9];
const pieces: { name: string; keep: boolean; node: ReactNode }[] = [
  {
    name: "Headline",
    keep: true,
    node: (
      <p className={`${heading} text-[20px] leading-[1.05] text-text`}>
        {acme.line[0]} {acme.line[1]}
      </p>
    ),
  },
  {
    name: "Invoice",
    keep: true,
    node: (
      <div className="w-full max-w-60 rounded-[10px] bg-text p-3 text-bg">
        <p className="text-[11px]">{acme.card.name}</p>
        <p className={`${heading} text-[24px] leading-tight`}>$4,200</p>
      </div>
    ),
  },
  {
    name: "Cash chart",
    keep: false,
    node: (
      <div className="flex h-16 items-end gap-1.5">
        {bars.map((h, i) => (
          <span
            key={i}
            className="w-3 rounded-[3px] bg-border-strong"
            style={{ height: `${String(h * 100)}%` }}
          />
        ))}
      </div>
    ),
  },
  {
    name: "Pictures",
    keep: true,
    node: (
      <div className="grid w-full max-w-60 grid-cols-3 gap-1.5">
        {Object.values(acme.photos).map((src) => (
          <span
            key={src}
            className="aspect-square rounded-[10px] bg-cover"
            style={{ backgroundImage: `url(${src})`, backgroundPosition: "88% 50%" }}
          />
        ))}
      </div>
    ),
  },
];
function MadeOf({ t }: { t: number }) {
  return (
    <ul className="grid grid-cols-2 gap-3">
      {pieces.map((x, i) => {
        const on = x.keep && t > 700 + i * 260;
        return (
          <Option
            key={x.name}
            on={on}
            dim={!x.keep && t > 700 + pieces.length * 260}
            className="flex min-w-0 flex-col justify-between gap-3 p-3 sm:p-4"
          >
            <div className="flex h-20 items-center">{x.node}</div>
            <div className="flex items-center justify-between gap-2 text-small text-muted">
              {x.name}
              <Picked on={on} />
            </div>
          </Option>
        );
      })}
    </ul>
  );
}

const beats = [
  { role: "hook", shows: "The headline, word by word", frame: BEATS.color - 500 },
  { role: "proof", shows: "Paid, as large as the frame", frame: BEATS.end - 900 },
  { role: "product", shows: "An invoice gets sent and paid", frame: BEATS.carry - 600 },
];
function Story({ t }: { t: number }) {
  // The order the agent proposed comes back, then the person moves the product before the proof.
  const back = t < 900;
  const k = inOut((t - (back ? 0 : 1500)) / 600);
  const move = back ? 1 - k : k;
  const slot = [0, 1 + move, 2 - move];
  const lift = back ? 0 : Math.sin(Math.PI * k);
  return (
    <ol className="relative h-[calc(var(--row)*3-12px)] [--row:92px] sm:[--row:138px]">
      {beats.map((b, i) => {
        const held = i === 2;
        return (
          <li
            key={b.role}
            className="absolute inset-x-0 top-0 flex h-[calc(var(--row)-12px)] items-center gap-4 rounded-[16px] bg-bg p-2.5 transition-[box-shadow] duration-200 ease-out sm:gap-5 sm:p-3"
            style={{
              ...ring(held && t > 1300),
              zIndex: held ? 1 : 0,
              transform: `translateY(calc(var(--row) * ${String(slot[i] ?? i)})) scale(${String(1 + (held ? 0.03 * lift : 0))})`,
            }}
          >
            <div className="aspect-video h-full shrink-0 overflow-hidden rounded-[8px] shadow-[0_0_0_1px_var(--border)]">
              <Film t={b.frame} />
            </div>
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-small text-subtle">{b.role}</span>
              <span className="text-body leading-snug text-pretty text-text">{b.shows}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const last = ways.length - 1;
function Moves({ t }: { t: number }) {
  const picked = t > WAY_MS;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {ways.map((w, i) => {
        const on = picked && w.id === "mark";
        return (
          <Option
            key={w.id}
            on={on}
            dim={picked && !on}
            className={`flex min-w-0 flex-col gap-1 p-2.5 sm:p-3 ${i === last ? "max-sm:hidden" : ""} ${i === 1 ? "sm:order-first sm:col-span-2 sm:flex-row sm:items-stretch sm:gap-2" : ""}`}
          >
            {/* A sketch is a film, framed like the story's: on a light page its dark ground is a
                picture inside the option, never half of it. */}
            <div
              className={`aspect-video overflow-hidden rounded-[8px] shadow-[0_0_0_1px_var(--border)] ${i === 1 ? "sm:w-[62%] sm:shrink-0" : ""}`}
            >
              <Way id={w.id} t={t} />
            </div>
            <div
              className={`flex flex-1 items-center justify-between gap-3 px-1.5 py-2 text-small text-muted ${i === 1 ? "sm:items-end sm:p-3 sm:text-body" : ""}`}
            >
              {w.title}
              <Picked on={on} />
            </div>
          </Option>
        );
      })}
    </ul>
  );
}

const formats: { name: string; ratio: number; node: (t: number) => ReactNode }[] = [
  { name: "16:9", ratio: 16 / 9, node: (t) => <Film t={t} /> },
  { name: "1:1", ratio: 1, node: () => <Reframed /> },
  { name: "9:16", ratio: 9 / 16, node: () => <Reframed tall /> },
];
/** When the yes is given, and how long the render takes after it, in ms. */
const GIVEN = 700;
const LANDS = 1400;
const RENDER = 1500;
/** The draft waits, the yes comes up, and only then is there a final. */
function Final({ t, playing }: { t: number; playing: boolean }) {
  const k = clamp((t - LANDS) / RENDER);
  return (
    <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-10">
      <div className="flex items-center gap-5 sm:gap-8">
        <Blocks
          shape={playing && t < GIVEN ? "level" : "check"}
          className="-ml-4 w-28 sm:-ml-6 sm:w-40 lg:-ml-7 lg:w-44"
        />
        <Caption name="When it's done">
          Change the draft as often as you like. It renders once you approve.
        </Caption>
      </div>
      <div className="flex flex-col gap-4">
        {/* As wide as the three formats side by side, all as tall as each other. */}
        <div className="flex gap-3 sm:gap-4" aria-hidden="true">
          {formats.map((f) => (
            <div
              key={f.name}
              className="flex min-w-0 flex-col gap-2.5"
              style={{ flex: `${String(f.ratio)} 1 0` }}
            >
              <div
                className="overflow-hidden rounded-[10px] bg-bg sm:rounded-[16px]"
                style={{ aspectRatio: f.ratio, boxShadow: "0 0 0 1px var(--border)" }}
              >
                <div
                  className="size-full transition-opacity duration-300 ease-out"
                  style={{ opacity: k === 1 ? 1 : 0.25 }}
                >
                  {f.node(BEATS.carry - 1500 + (k === 1 ? t - LANDS - RENDER : 0))}
                </div>
              </div>
              <span className="text-small text-muted">{f.name}</span>
            </div>
          ))}
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-border-strong" aria-hidden="true">
          <div
            className="h-full origin-left rounded-full"
            style={{ transform: `scaleX(${String(k)})`, background: "var(--layer-person)" }}
          />
        </div>
      </div>
    </div>
  );
}

function Caption({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3
        className={`${heading} text-[24px] leading-tight tracking-[-0.02em] text-text sm:text-[30px]`}
      >
        {name}
      </h3>
      <p className="max-w-[44ch] text-body text-pretty text-muted">{children}</p>
    </div>
  );
}

const decisions = [
  {
    name: "What it says",
    text: "Two or three readings of your page. Pick one, or rewrite its sentence.",
    span: "lg:col-span-7",
    panel: Says,
    ms: 3400,
  },
  {
    name: "What it's made of",
    text: "Everything your page has, laid out. What you leave out stays out.",
    span: "lg:col-span-5",
    panel: MadeOf,
    ms: 3600,
  },
  {
    name: "Its story",
    text: "Beat by beat. Move them, remove them, say them your way.",
    span: "lg:col-span-5",
    panel: Story,
    ms: 3800,
  },
  {
    name: "How each beat moves",
    text: "Every beat sketched in two or three ways, playing side by side.",
    span: "lg:col-span-7",
    panel: Moves,
    ms: WAY_MS * 2,
  },
  { name: "When it's done", text: "", span: "lg:col-span-12", panel: Final, ms: 7000 },
];
const total = decisions.reduce((sum, d) => sum + d.ms, 0);

/**
 * The person's part: the five things they decide, all in view. One is being decided at a time, in
 * order, and the others rest as they were left; pointing at one decides it again.
 */
export function Direct() {
  const root = useRef<HTMLUListElement>(null);
  const t = useClock(root);
  const [over, setOver] = useState<{ i: number; since: number } | null>(null);

  let at = t === null ? 0 : t % total;
  let active = 0;
  for (const [i, d] of decisions.entries()) {
    if (at < d.ms) {
      active = i;
      break;
    }
    at -= d.ms;
  }
  if (over && t !== null) {
    active = over.i;
    at = (t - over.since) % (decisions[over.i]?.ms ?? 1);
  }
  return (
    <ul ref={root} className="grid gap-3 sm:gap-4 lg:grid-cols-12">
      {decisions.map((d, i) => {
        const playing = t !== null && i === active;
        const local = playing ? at : d.ms - 900;
        const Panel = d.panel;
        return (
          <li
            key={d.name}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse" && t !== null && active !== i) setOver({ i, since: t });
              else if (e.pointerType === "mouse" && t !== null) setOver({ i, since: t - at });
            }}
            onPointerLeave={() => {
              setOver(null);
            }}
            className={`${tile} ${d.span} flex min-w-0 flex-col justify-between gap-8 p-4 select-none sm:p-8`}
          >
            {d.text ? <Caption name={d.name}>{d.text}</Caption> : null}
            <Panel t={local} playing={playing} />
          </li>
        );
      })}
    </ul>
  );
}
