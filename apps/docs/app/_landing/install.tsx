"use client";
import Link from "next/link";
import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { CopyButton } from "./copy-button";
import { clean, EXAMPLE, troubleWith, widthOf } from "./install-address";
import { stepsFor, type Step } from "./install-steps";
import { agents, Mark } from "./mark";
import "./start.css";

/** What is copied, with the reader's address marked in it: where what they typed ended up. */
function Text({ step, site }: { step: Step; site: string }) {
  return (
    <pre className="font-mono text-[14px] leading-[1.75] [overflow-wrap:anywhere] whitespace-pre-wrap sm:text-[16px]">
      {step.around ? (
        <>
          {step.around[0]}
          <mark className="rounded-[4px] bg-pick box-decoration-clone px-1.5 py-0.5 text-on-pick">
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

/**
 * The start: the page's address, the agent, and what to copy. The address is the one large thing,
 * a sign across the whole width. It comes down to a calm size while it is typed.
 */
export function Install() {
  const [site, setSite] = useState("");
  const [agent, setAgent] = useState<string>(agents[0].name);
  const id = useId();
  const tabs = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const trouble = troubleWith(site);
  const shown = site || EXAMPLE;
  const steps = stepsFor(agent, shown);

  const onKey = (e: KeyboardEvent) => {
    const at = agents.findIndex((a) => a.name === agent);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: agents.length - 1 }[e.key];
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
      className="start scroll-mt-0 bg-accent text-on-accent [--focus:var(--on-accent)]"
    >
      <div className="mx-auto max-w-[1264px] px-4 py-24 sm:px-8 sm:py-36">
        <div className="start-row">
          <h2 id={`${id}-title`} className="text-[18px] font-bold">
            Start with your page.
          </h2>
          <p id={`${id}-help`} aria-live="polite" className="min-h-[1.5em] text-pretty">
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
              <span className="opacity-70">Click the name and type yours.</span>
            )}
          </p>
        </div>

        <div className="sign" style={{ "--wide": widthOf(Array.from(shown)) } as CSSProperties}>
          <label>
            <span className="sr-only">Your page’s address</span>
            <input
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
            />
          </label>
        </div>

        <div className="start-row">
          <div
            ref={tabs}
            role="tablist"
            aria-label="Your agent"
            aria-orientation="vertical"
            onKeyDown={onKey}
            className="start-agents"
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
                >
                  <Mark src={a.mark} className="size-[0.86em] shrink-0 !bg-current" />
                  {a.name}
                </button>
              );
            })}
          </div>
          <div>
            <div
              ref={panel}
              role="tabpanel"
              id={`${id}-panel`}
              aria-labelledby={`${id}-${agents.find((a) => a.name === agent)?.mark ?? ""}`}
              className="flex flex-col gap-10"
            >
              {steps.map((s, i) => (
                <div key={`${agent} ${s.where}`} className="start-step">
                  <div className="min-w-0">
                    <p className="mb-3 text-small opacity-70">
                      {steps.length > 1 && `${String(i + 1)}. `}
                      {s.where}
                    </p>
                    <Text step={s} site={shown} />
                  </div>
                  <CopyButton
                    text={s.text}
                    label={steps.length > 1 ? s.copy : "Copy"}
                    variant={i === steps.length - 1 ? "ink" : "line"}
                  />
                </div>
              ))}
            </div>
            <p className="mt-12 text-small text-pretty">
              <span className="opacity-70">
                Setting up downloads a browser to render with (140 MB). Needs Node 22.6.{" "}
              </span>
              <Link href="/docs/setup" className="hit underline underline-offset-4">
                Use another agent
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
