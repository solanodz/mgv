"use client";
import { useState } from "react";
import { heading } from "../_landing/ui";
import { AgentChoice, code, fieldProps, fit, StepText, trouble, useStart } from "./parts";

const label = "text-small opacity-60";
const cell = "border-accent/25 px-4 py-3.5 sm:px-7 sm:py-5";

/** The slate that is filled in before a take. The clap that starts the film copies what starts it. */
export function Slate() {
  const s = useStart();
  const [claps, setClaps] = useState(0);
  const step = s.steps[s.at];
  const copied = s.now !== null;
  const last = s.done.length === s.steps.length && !copied;

  return (
    <section aria-labelledby="slate-title" className="overflow-clip bg-accent text-on-accent">
      <div className="mx-auto flex max-w-[1480px] flex-col px-4 pt-24 pb-16 sm:px-8 sm:pb-20">
        <h2
          id="slate-title"
          className={`${heading} relative z-1 text-[clamp(40px,5.8vw,96px)] leading-[0.92] tracking-[-0.045em]`}
        >
          Fill it in.
          <br />
          Clap. Paste.
        </h2>

        <div key={claps} className={claps ? "slate-hit" : ""}>
          <div className="relative mt-9 sm:mt-[5.4vw]">
            <div
              aria-hidden="true"
              className={`slate-stripes slate-arm ${claps ? "slate-clap" : ""}`}
            >
              <span className="absolute bottom-[14%] left-[1.1%] size-[clamp(12px,1.6vw,24px)] rounded-full bg-on-accent ring-[3px] ring-accent" />
            </div>
            <div aria-hidden="true" className="slate-stripes slate-still" />
          </div>

          <div className="rounded-b-[20px] bg-on-accent text-accent [--focus:var(--accent)] sm:rounded-b-[28px]">
            <label className={`${cell} @container block cursor-text border-b-2`}>
              <span className={label}>Production</span>
              <span className="flex h-[max(48px,10.5cqw)] items-center">
                <input
                  {...fieldProps(s)}
                  onChange={(e) => {
                    s.type(e.target.value);
                  }}
                  style={{ fontSize: fit(s.shown, "9.4cqw", "17px") }}
                  className={`${heading} h-[1.3em] w-full bg-transparent tracking-[-0.04em] caret-[#ff5a1c] outline-none placeholder:text-accent/35`}
                />
              </span>
            </label>

            <div className="grid border-b-2 border-accent/25 sm:grid-cols-[1fr_auto_auto]">
              <div className={`${cell} max-sm:border-b-2`}>
                <span className={label}>Crew</span>
                <AgentChoice
                  s={s}
                  name="slate-agent"
                  className="mt-1 flex flex-wrap gap-x-6 gap-y-1"
                  each={(a, on) => (
                    <span
                      className={`${heading} block rounded-[4px] text-[clamp(22px,2.5vw,38px)] leading-[1.25] tracking-[-0.03em] transition-opacity duration-200 ease-out peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${on ? "" : "opacity-45 group-hover/agent:opacity-75"}`}
                    >
                      {a.name}
                    </span>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 sm:contents">
                <div className={`${cell} sm:border-l-2`}>
                  <span className={label}>Director</span>
                  <p
                    className={`${heading} mt-1 text-[clamp(22px,2.5vw,38px)] leading-[1.25] tracking-[-0.03em]`}
                  >
                    You
                  </p>
                </div>
                <div className={`${cell} border-l-2 sm:min-w-[150px]`}>
                  <span className={label}>Take</span>
                  <p
                    className={`${heading} mt-1 text-[clamp(22px,2.5vw,38px)] leading-[1.25] tracking-[-0.03em] tabular-nums`}
                  >
                    {s.at + 1}
                    <span className="opacity-45"> / {s.steps.length}</span>
                  </p>
                </div>
              </div>
            </div>

            <div
              className={`${cell} flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12`}
            >
              <div className="min-w-0 lg:min-h-[208px]">
                <p className={label}>{step?.where}</p>
                <pre
                  className={`${code} mt-2 max-w-[84ch] text-[13px] leading-[1.65] sm:text-[15px]`}
                >
                  {step && <StepText step={step} site={s.shown} />}
                </pre>
              </div>
              <div className="flex shrink-0 flex-col gap-3 lg:items-end lg:pb-1">
                <p aria-live="polite" className="min-h-[1.5em] text-small text-pretty">
                  {trouble(s) || (copied ? "Copied. Paste it." : last ? "That’s everything." : "")}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void s.take().then((ok) => {
                      if (ok) setClaps((c) => c + 1);
                    });
                  }}
                  className={`${heading} h-16 rounded-full bg-accent px-9 text-[24px] tracking-[-0.03em] text-on-accent transition-transform duration-150 ease-out active:scale-[0.96] max-sm:w-full`}
                >
                  {last ? "Clap again" : "Clap to copy"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
