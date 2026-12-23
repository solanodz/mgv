"use client";
import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { CopyButton } from "./copy-button";
import { clean, EXAMPLE, troubleWith } from "./install-address";
import { stepsFor, type Step } from "./install-steps";
import { agents, Mark } from "./mark";
import { heading } from "./ui";

/** What is copied, with the reader's address marked in it: where what they typed ended up. */
function Text({ step, site }: { step: Step; site: string }) {
  return (
    <pre className="font-mono text-[14px] leading-[1.75] [overflow-wrap:anywhere] whitespace-pre-wrap sm:text-[16px]">
      {step.around ? (
        <>
          {step.around[0]}
          <mark className="rounded-[4px] bg-[#ff5a1c] box-decoration-clone px-1.5 py-0.5 text-black">
            {site}
          </mark>
          {step.around[1]}
        </>
      ) : (
        step.text
      )}
    </pre>
  );
}

/** The start: the page's address, the agent, and what to copy. One thing to fill in. */
export function Install() {
  const [site, setSite] = useState("");
  const [agent, setAgent] = useState<string>(agents[0].name);
  const id = useId();
  const tabs = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const trouble = troubleWith(site);
  const steps = stepsFor(agent, site || EXAMPLE);

  const onKey = (e: KeyboardEvent) => {
    const at = agents.findIndex((a) => a.name === agent);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: agents.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const i = (to + agents.length) % agents.length;
    const next = agents[i];
    if (!next) return;
    setAgent(next.name);
    tabs.current?.querySelectorAll<HTMLElement>("[role=tab]")[i]?.focus();
  };

  return (
    <section
      id="start"
      aria-labelledby={`${id}-title`}
      className="scroll-mt-0 bg-accent text-on-accent [--focus:var(--on-accent)]"
    >
      <div className="mx-auto flex max-w-[1040px] flex-col px-4 py-24 sm:px-8 sm:py-36">
        <h2
          id={`${id}-title`}
          className={`${heading} text-[clamp(40px,6.4vw,92px)] leading-none tracking-[-0.04em] text-balance`}
        >
          Start with your page.
        </h2>

        <label
          htmlFor={`${id}-site`}
          className="mt-10 flex cursor-text items-baseline border-b-[3px] border-on-accent pb-3 text-[clamp(24px,4.4vw,56px)] leading-tight tracking-[-0.03em] sm:mt-14 sm:pb-4"
        >
          <span className="sr-only">Your page’s address</span>
          <span aria-hidden="true" className="opacity-40 max-sm:hidden">
            https://
          </span>
          <span className="relative min-w-0 flex-1">
            <input
              id={`${id}-site`}
              value={site}
              onChange={(e) => {
                setSite(clean(e.target.value));
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") panel.current?.querySelector("button")?.focus();
              }}
              placeholder={EXAMPLE}
              aria-describedby={`${id}-help`}
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="peer w-full bg-transparent caret-[#ff5a1c] outline-none placeholder:text-on-accent placeholder:opacity-40"
            />
            {site === "" && (
              <span
                aria-hidden="true"
                className="caret pointer-events-none absolute inset-y-[0.12em] -left-px w-[3px] bg-[#ff5a1c] peer-focus:hidden"
              />
            )}
          </span>
        </label>
        <p
          id={`${id}-help`}
          aria-live="polite"
          className="mt-4 min-h-[1.5em] text-small text-pretty"
        >
          {trouble === "local" ? (
            <>
              That page is only on your computer.{" "}
              <Link href="/docs/setup#localhost" className="underline underline-offset-4">
                Allow local addresses
              </Link>{" "}
              first.
            </>
          ) : trouble === "unfinished" ? (
            "Not a whole address yet. It needs an ending, like .com."
          ) : (
            <span className="opacity-70">Type your address. It goes into the text below.</span>
          )}
        </p>

        <div
          ref={tabs}
          role="tablist"
          aria-label="Your agent"
          onKeyDown={onKey}
          className="mt-10 flex flex-wrap gap-x-7 gap-y-2 sm:mt-12"
        >
          {agents.map((a) => {
            const on = a.name === agent;
            return (
              <button
                key={a.name}
                type="button"
                role="tab"
                id={`${id}-${a.mark}`}
                aria-selected={on}
                aria-controls={`${id}-panel`}
                tabIndex={on ? 0 : -1}
                onClick={() => {
                  setAgent(a.name);
                }}
                className={`flex h-11 items-center gap-2 border-b-2 text-label transition-[opacity,border-color] duration-200 ease-out ${on ? "border-on-accent" : "border-transparent opacity-55 hover:opacity-100"}`}
              >
                <Mark src={a.mark} className="size-[18px] !bg-on-accent" />
                {a.name}
              </button>
            );
          })}
        </div>

        <div
          ref={panel}
          role="tabpanel"
          id={`${id}-panel`}
          aria-labelledby={`${id}-${agents.find((a) => a.name === agent)?.mark ?? ""}`}
          className="mt-6"
        >
          {steps.map((s, i) => (
            <div
              key={`${agent} ${s.where}`}
              className="flex flex-col items-start gap-5 border-t border-on-accent/20 py-7 sm:flex-row sm:justify-between sm:gap-12"
            >
              <div className="min-w-0">
                <p className="mb-3 text-small opacity-70">
                  {steps.length > 1 && `${String(i + 1)}. `}
                  {s.where}
                </p>
                <Text step={s} site={site || EXAMPLE} />
              </div>
              <CopyButton
                text={s.text}
                label={steps.length > 1 ? s.copy : "Copy"}
                variant={i === steps.length - 1 ? "ink" : "line"}
              />
            </div>
          ))}
        </div>

        <p className="border-t border-on-accent/20 pt-6 text-small text-pretty">
          <span className="opacity-70">
            Setting up downloads a browser to render with (140 MB). Needs Node 22.6.{" "}
          </span>
          <Link href="/docs/setup" className="hit underline underline-offset-4">
            Use another agent
          </Link>
        </p>
      </div>
    </section>
  );
}
