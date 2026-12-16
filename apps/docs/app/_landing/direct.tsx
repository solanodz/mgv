"use client";
import { useRef, useState, type ReactNode } from "react";
import { Film, Way, WAY_MS, ways, acme } from "./motion";
import { heading, tile } from "./ui";
import { useClock } from "./use-clock";

/** Between two things appearing in a panel, and how long a decided one is left to look at. */
const STEP = 260;
const arrive = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

/** The mark of what the person picked, in their color. */
function Picked({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-5 shrink-0 place-items-center rounded-full border transition-[background-color,border-color] duration-200 ease-out"
      style={{
        background: on ? "var(--layer-person)" : "transparent",
        borderColor: on ? "var(--layer-person)" : "var(--border-strong)",
        color: "var(--on-layer-person)",
      }}
    >
      <svg
        viewBox="0 0 24 24"
        className={`size-3 transition-opacity duration-200 ease-out ${on ? "opacity-100" : "opacity-0"}`}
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

/** One option of a panel, in its place and arriving with the others. */
function Option({
  t,
  i,
  on,
  dim,
  className = "",
  children,
}: {
  t: number;
  i: number;
  on: boolean;
  /** Something else was picked. */
  dim: boolean;
  className?: string;
  children: ReactNode;
}) {
  const k = arrive((t - i * 90) / 450);
  return (
    <li
      className={`rounded-[14px] bg-surface transition-[box-shadow,filter] duration-200 ease-out ${className}`}
      style={{
        ...ring(on),
        opacity: k * (dim ? 0.45 : 1),
        transform: `translateY(${String((1 - k) * 14)}px)`,
      }}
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
  const picked = t > 1700;
  return (
    <ul className="flex flex-col gap-3">
      {angles.map((a, i) => (
        <Option
          key={a}
          t={t}
          i={i}
          on={picked && i === 1}
          dim={picked && i !== 1}
          className="flex items-center justify-between gap-5 p-4 sm:p-5"
        >
          <span className={`${heading} text-[18px] leading-snug text-text sm:text-[22px]`}>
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
    name: "The headline",
    keep: true,
    node: (
      <p className={`${heading} text-[17px] leading-[1.05] text-text`}>
        {acme.line[0]} {acme.line[1]}
      </p>
    ),
  },
  {
    name: "The invoice",
    keep: true,
    node: (
      <div className="w-full max-w-36 rounded-[8px] bg-text p-2.5 text-bg">
        <p className="text-[10px]">{acme.card.name}</p>
        <p className={`${heading} text-[20px] leading-tight`}>$4,200</p>
      </div>
    ),
  },
  {
    name: "The cash chart",
    keep: false,
    node: (
      <div className="flex h-14 items-end gap-1.5">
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
    name: "The pictures",
    keep: true,
    node: (
      <div className="flex gap-1.5">
        {Object.values(acme.photos).map((src) => (
          <span
            key={src}
            className="size-14 rounded-[8px] bg-cover bg-center"
            style={{ backgroundImage: `url(${src})` }}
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
        const on = x.keep && t > 1100 + i * STEP;
        return (
          <Option
            key={x.name}
            t={t}
            i={i}
            on={on}
            dim={!x.keep && t > 1100 + pieces.length * STEP}
            className="flex min-w-0 flex-col gap-3 p-4"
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
  { role: "hook", shows: "The headline, word by word" },
  { role: "proof", shows: "Paid, as large as the frame" },
  { role: "product", shows: "An invoice gets sent, then reminds, then gets paid" },
];
const ROW = 84;
function Story({ t }: { t: number }) {
  // The person moves the product before the proof: the two change places.
  const move = arrive((t - 1500) / 600);
  const slot = [0, 1 + move, 2 - move];
  const lift = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 1500) / 600)));
  return (
    <ul className="relative" style={{ height: ROW * beats.length }}>
      {beats.map((b, i) => {
        const k = arrive((t - i * 90) / 450);
        const held = i === 2;
        return (
          <li
            key={b.role}
            className="absolute inset-x-0 top-0 flex items-center gap-4 rounded-[14px] bg-surface px-4 sm:px-5"
            style={{
              ...ring(held && t > 1300),
              height: ROW - 12,
              zIndex: held ? 1 : 0,
              opacity: k,
              transform: `translateY(${String((slot[i] ?? i) * ROW + (1 - k) * 14)}px) scale(${String(1 + (held ? 0.02 * lift : 0))})`,
            }}
          >
            <span className="w-16 shrink-0 font-mono text-small text-subtle">{b.role}</span>
            <span className="text-body leading-snug text-pretty text-text">{b.shows}</span>
          </li>
        );
      })}
    </ul>
  );
}

const NOTE = "Hold the last word a little longer.";
function Moves({ t }: { t: number }) {
  const picked = t > WAY_MS;
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {ways.map((w, i) => {
        const on = picked && w.id === "mark";
        return (
          <Option
            key={w.id}
            t={t}
            i={i}
            on={on}
            dim={picked && !on}
            className={`flex min-w-0 flex-col overflow-hidden ${i === 2 ? "max-sm:hidden" : ""}`}
          >
            <div className="aspect-video" aria-hidden="true">
              <Way id={w.id} t={t} />
            </div>
            <div className="flex items-center justify-between gap-2 px-3.5 py-3 text-small text-muted">
              {w.title}
              <Picked on={on} />
            </div>
          </Option>
        );
      })}
      {/* What they would change, in their own words, goes with the pick. */}
      <Option
        t={t}
        i={ways.length}
        on={false}
        dim={false}
        className="flex min-w-0 flex-col gap-2 p-4 max-sm:hidden"
      >
        <span className="text-small text-subtle">What would you change?</span>
        <span className="text-body text-pretty text-text">
          {NOTE.slice(0, Math.max(0, Math.floor((t - WAY_MS - 300) / 45)))}
          <span className="ml-0.5 inline-block h-[1em] w-px translate-y-[0.15em] bg-text" />
        </span>
      </Option>
    </ul>
  );
}

function Final({ t }: { t: number }) {
  const yes = t > 2600;
  return (
    <div className="flex flex-col gap-4">
      <div
        className="aspect-video overflow-hidden rounded-[14px] border border-border"
        aria-hidden="true"
      >
        <Film t={t + 3300} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-border bg-surface px-4 py-3 text-body text-text">
        Render the final video of acme?
        <span className="flex gap-1.5 text-small" aria-hidden="true">
          <span className="rounded-[8px] border border-border px-3 py-1 text-muted">Decline</span>
          <span
            className="rounded-[8px] px-3 py-1 transition-[transform,background-color,color] duration-150 ease-out"
            style={{
              background: yes ? "var(--layer-person)" : "var(--surface-raised)",
              color: yes ? "var(--on-layer-person)" : "var(--text)",
              transform: yes ? "scale(0.97)" : "none",
            }}
          >
            Accept
          </span>
        </span>
      </div>
    </div>
  );
}

const decisions = [
  {
    name: "What it says",
    text: "Two or three readings of your page. Pick one, or rewrite its sentence.",
    panel: Says,
    ms: 4200,
  },
  {
    name: "What it's made of",
    text: "Everything your page has, laid out. Nothing you leave out goes in.",
    panel: MadeOf,
    ms: 4600,
  },
  {
    name: "Its story",
    text: "Beat by beat. Move them, remove them, say them your way.",
    panel: Story,
    ms: 4200,
  },
  {
    name: "How each beat moves",
    text: "Every beat sketched in two or three ways, playing side by side.",
    panel: Moves,
    ms: WAY_MS * 2,
  },
  {
    name: "When it's done",
    text: "Ask for changes on the draft. The final renders only on your yes.",
    panel: Final,
    ms: 5200,
  },
];
const total = decisions.reduce((sum, d) => sum + d.ms, 0);

/** The person's part: each thing they decide, in order, being decided. */
export function Direct() {
  const root = useRef<HTMLDivElement>(null);
  const t = useClock(root);
  const [picked, setPicked] = useState<number | null>(null);

  // Untouched, it walks through the decisions on its own; a pick holds one and replays it.
  let at = t === null ? 0 : t % total;
  let auto = 0;
  for (const [i, d] of decisions.entries()) {
    if (at < d.ms) {
      auto = i;
      break;
    }
    at -= d.ms;
  }
  const active = picked ?? auto;
  const now = decisions[active] ?? decisions[0];
  if (!now) return null;
  const local = t === null ? now.ms - 1200 : picked === null ? at : t % now.ms;
  const Panel = now.panel;

  return (
    <div
      ref={root}
      className={`${tile} grid overflow-hidden lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`}
    >
      <ul className="flex flex-col gap-1.5 p-3 sm:p-4">
        {decisions.map((d, i) => {
          const on = i === active;
          return (
            <li key={d.name}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setPicked(i);
                }}
                className={`flex w-full flex-col gap-1 rounded-[8px] px-4 py-3 text-left transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] sm:rounded-[12px] ${
                  on ? "bg-surface-raised" : "hover:bg-surface-raised/60"
                }`}
              >
                <span
                  className={`${heading} text-[18px] leading-tight ${on ? "text-text" : "text-muted"}`}
                >
                  {d.name}
                </span>
                <span className="text-small text-pretty text-subtle">{d.text}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex h-[33rem] flex-col justify-center overflow-hidden select-none border-border bg-bg p-4 max-lg:border-t sm:h-[35rem] sm:p-8 lg:h-[33rem] lg:border-l">
        <Panel t={local} />
      </div>
    </div>
  );
}
