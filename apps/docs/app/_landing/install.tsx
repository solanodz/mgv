"use client";
import Link from "next/link";
import { useState } from "react";
import { Mark } from "./agent-at-work";
import { ask } from "./ask";
import { CopyButton } from "./copy-button";
import { column, heading } from "./ui";

const EXAMPLE = "your-site.com";
/** The longest address that still reads at this size. */
const LONGEST = 48;

/** The agents that are set up with a config file, by their marks. */
const others = [
  { name: "Cursor", mark: "/agents/cursor.svg" },
  { name: "Codex", mark: "/agents/openai.svg" },
];

/** Only what an address is made of: it goes inside quotes in a command people run. */
const clean = (typed: string) =>
  typed
    .replace(/^\s*https?:\/\//i, "")
    .replace(/[^\p{L}\p{N}.\-_/:~%?=&#+@]/gu, "")
    .slice(0, LONGEST);

/** How wide a line is, in em: a little more than the display face sets it, so it never clips. */
const widthOf = (letters: string[]) =>
  letters.reduce(
    (sum, l) =>
      sum +
      (/[MW@%]/.test(l) ? 1.1 : /[A-Zmw]/.test(l) ? 0.92 : /[fijlrt.\-:/]/.test(l) ? 0.42 : 0.62),
    0.1,
  );

/**
 * The start, as one sentence the reader finishes. Their address is the largest thing on the page:
 * each letter rises into place as it is typed, and the command under it, which sets everything up
 * and asks for the film, carries the same address.
 */
export function Install() {
  const [site, setSite] = useState("");
  const shown = site || EXAMPLE;
  const steps = ["npx -y @solanodz/mgv setup &&", "claude mcp add mgv -- npx -y @solanodz/mgv &&"];
  const letters = Array.from(shown);
  // Past the example's width the line gets smaller instead of longer, so it is always whole.
  const size = `${Math.min(13.5, 100 / widthOf(letters)).toFixed(2)}cqw`;
  const line = `${heading} block w-full p-0 text-left leading-none tracking-[-0.04em] whitespace-pre [font-kerning:none] [font-variant-ligatures:none]`;

  return (
    <section
      id="start"
      className="scroll-mt-16 bg-accent text-on-accent [--focus:var(--on-accent)]"
    >
      <div
        className={`${column} flex flex-col justify-between gap-16 pt-9 pb-9 sm:pt-14 sm:pb-14 lg:min-h-[min(calc(100svh-6rem),760px)]`}
      >
        <div className="flex flex-col gap-2">
          <h2
            className={`${heading} text-[34px] leading-[1.04] tracking-[-0.03em] text-balance sm:text-[64px]`}
          >
            Make a film from
          </h2>

          <div className="@container">
            {/* One height for every size of line, so typing moves nothing else. */}
            <label className="relative flex h-[16cqw] cursor-text items-end border-b-2 border-on-accent/20 transition-[border-color] duration-150 ease-out focus-within:border-on-accent sm:border-b-4">
              <span className="sr-only">Your page&apos;s address</span>
              <input
                type="text"
                inputMode="url"
                value={site}
                onChange={(e) => {
                  setSite(clean(e.target.value));
                }}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                style={{ fontSize: size }}
                className={`${line} h-[1.25em] bg-transparent text-transparent caret-on-accent outline-none`}
              />
              {/* What the field says, letter by letter: the field itself only holds the caret. */}
              <span
                aria-hidden="true"
                style={{ fontSize: size }}
                className={`${line} pointer-events-none absolute inset-x-0 bottom-0 h-[1.25em] overflow-hidden !leading-[1.25] ${
                  site ? "" : "opacity-30"
                }`}
              >
                {letters.map((letter, i) => (
                  <span
                    key={`${site ? "typed" : "example"}-${String(i)}`}
                    className="inline-block transition-transform duration-300 ease-out motion-reduce:transition-none starting:translate-y-full"
                  >
                    {letter}
                  </span>
                ))}
              </span>
            </label>
          </div>
        </div>

        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
          <div className="flex min-w-0 flex-col items-start gap-6">
            <pre className="max-w-[68ch] font-mono text-[14px] leading-[1.7] break-words whitespace-pre-wrap sm:text-[17px]">
              {steps.map((s) => (
                <span key={s} className="opacity-60">
                  {s}
                  {"\n"}
                </span>
              ))}
              <span className="opacity-60">claude &apos;{ask.before}</span>
              {shown}
              <span className="opacity-60">{ask.after}&apos;</span>
            </pre>
            <CopyButton
              text={[...steps, `claude '${ask.before}${shown}${ask.after}'`].join("\n")}
              label="Copy for Claude Code"
              variant="ink"
            />
          </div>
          <div className="flex max-w-sm shrink-0 flex-col gap-4 text-small text-pretty">
            <p className="opacity-70">
              Run it in a terminal, once. It gets the browser films are rendered with (140 MB), adds
              mgv to Claude Code and asks for your film. After that, just ask. Needs Node 22.6.
            </p>
            <Link
              href="/docs/setup"
              className="hit flex w-fit items-center gap-3 underline decoration-on-accent/30 underline-offset-4 transition-[text-decoration-color] duration-150 ease-out hover:decoration-on-accent"
            >
              <span className="flex items-center gap-2" aria-hidden="true">
                {others.map((a) => (
                  <Mark key={a.name} src={a.mark} className="size-4 !bg-on-accent" />
                ))}
              </span>
              Cursor, Codex or another agent
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
