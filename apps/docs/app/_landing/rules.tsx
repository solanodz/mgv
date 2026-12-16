"use client";
import { useRef, useState } from "react";
import { Bleed } from "./bleed";
import { heading, tile } from "./ui";
import { useClock } from "./use-clock";

/**
 * The kinds of rules a film is checked against, each with refusals it really returns. The
 * messages are the checks' own words (packages/video/src/code-inspect.ts, apps/agent/src), filled
 * in for a made-up page, acme.dev.
 */
const rules: { name: string; text: string; refusals: [string, string][] }[] = [
  {
    name: "Only what your page has",
    text: "Its words, its faces, its pictures and videos. Anything else is drawn in code or left out.",
    refusals: [
      [
        "beats.1",
        "The page doesn't say \"Ship stunning videos\". Words on screen are the page's own, as it writes them.",
      ],
      [
        "“Invoices that”",
        "is set in Inter, which the page doesn't use: set it in Funnel Display or Satoshi.",
      ],
      [
        "stock/office.jpg",
        "is not from the page's extraction: use the page's own pictures and videos, or draw it in code.",
      ],
    ],
  },
  {
    name: "Everything can be read",
    text: "Each word is measured where it lands, on the ground it lands on, for as long as it holds.",
    refusals: [
      [
        "“chase themselves”",
        "is cut by the frame's edge: bring it whole into the frame, or smaller.",
      ],
      [
        "“Reminded”",
        "reads at 2.1:1 on its ground (needs 3:1): use the ink the page sets on this ground.",
      ],
      [
        "“$4,200” and “Paid”",
        "are on top of each other: let one leave before the other arrives, or part them.",
      ],
    ],
  },
  {
    name: "A film, not a page",
    text: "Nothing on screen asks for a click, because nobody can give it one.",
    refusals: [
      ["<button>", "is a button, and a video can't be clicked: hide it in every beat."],
      [
        "“Get started”",
        "is a button's label on the page, and a video can't be clicked: say it as words, or leave it out.",
      ],
    ],
  },
  {
    name: "The story you picked",
    text: "Your beats, in your order, each showing what you put in it.",
    refusals: [
      [
        "product-rise",
        'doesn\'t show card-ax6, which the person put in "product": show it, as the page has it or redrawn with its words, held long enough to see.',
      ],
    ],
  },
];

const STEP_MS = 650;
const HOLD_MS = 2600;
const turn = (n: number) => n * STEP_MS + HOLD_MS;

/** The kinds of rules, and the refusals of the one in view, appearing one by one. */
export function Rules() {
  const root = useRef<HTMLDivElement>(null);
  const t = useClock(root);
  const [picked, setPicked] = useState<number | null>(null);

  // Untouched, it walks through the kinds on its own; a pick holds one and replays its refusals.
  const total = rules.reduce((sum, r) => sum + turn(r.refusals.length + 1), 0);
  let at = t === null ? 0 : t % total;
  let auto = 0;
  for (const [i, r] of rules.entries()) {
    if (at < turn(r.refusals.length + 1)) {
      auto = i;
      break;
    }
    at -= turn(r.refusals.length + 1);
  }
  const active = picked ?? auto;
  const rule = rules[active] ?? rules[0];
  if (!rule) return null;
  const local = picked === null ? at : t === null ? 0 : t % turn(rule.refusals.length + 1);
  const shown = t === null ? rule.refusals.length + 1 : Math.floor(local / STEP_MS) + 1;

  return (
    <div
      ref={root}
      className={`${tile} grid overflow-hidden lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`}
    >
      <ul className="flex flex-col gap-1.5 p-3 sm:p-4">
        {rules.map((r, i) => {
          const on = i === active;
          return (
            <li key={r.name}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setPicked(i);
                }}
                className={`flex w-full flex-col gap-1 rounded-[8px] px-4 py-3.5 text-left sm:rounded-[12px] transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] ${
                  on ? "bg-surface-raised" : "hover:bg-surface-raised/60"
                }`}
              >
                <span
                  className={`${heading} text-[18px] leading-tight ${on ? "text-text" : "text-muted"}`}
                >
                  {r.name}
                </span>
                <span className="text-small text-pretty text-subtle">{r.text}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <Bleed className="mt-6 h-80 sm:mt-8 lg:h-auto">
        <div
          className="flex min-h-96 flex-col gap-4 rounded-tl-[12px] border-t border-l border-border bg-bg p-6 font-mono text-[15px] leading-relaxed"
          aria-live="polite"
        >
          <p className="text-text">
            <span className="text-code-function">▸ </span>
            playing acme
          </p>
          {rule.refusals.slice(0, shown).map(([path, message]) => (
            <p key={path} className="flex max-w-[min(26rem,62vw)] flex-col gap-0.5">
              <span className="whitespace-nowrap" style={{ color: "var(--layer-rules)" }}>
                ✗ {path}
              </span>
              <span className="whitespace-normal text-muted">{message}</span>
            </p>
          ))}
          {shown > rule.refusals.length ? (
            <p className="max-w-[min(26rem,62vw)] text-subtle">
              Fix the findings and run it again.
            </p>
          ) : null}
        </div>
      </Bleed>
    </div>
  );
}
