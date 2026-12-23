"use client";
import { useRef, useState, type PointerEvent } from "react";
import { AgentChoice, code, fieldProps, trouble, useStart } from "./parts";
import { ask } from "../_landing/ask";

/** Nothing but what a person says to their agent. The whole text is the button. */
export function Words() {
  const s = useStart();
  const tag = useRef<HTMLSpanElement>(null);
  const [over, setOver] = useState(false);
  const claude = s.steps.length === 1;
  const request = s.steps.length - 1;
  const words = `${ask.before}${s.shown}${ask.after}`.split(" ");
  const copied = s.now === request;

  const follow = (e: PointerEvent<HTMLButtonElement>) => {
    if (!tag.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    tag.current.style.translate = `${String(e.clientX - box.left + 18)}px ${String(e.clientY - box.top + 18)}px`;
  };

  return (
    <section aria-labelledby="words-title" className="relative bg-bg text-text">
      <div className="mx-auto flex min-h-svh max-w-[1120px] flex-col justify-between gap-20 px-4 pt-32 pb-16 sm:px-8 sm:pt-40">
        <div className="flex flex-col gap-10 sm:gap-14">
          <h2 id="words-title" className="text-body-lg text-muted">
            This is all you say. <span className="text-subtle">Press it to copy.</span>
          </h2>
          <button
            type="button"
            aria-label={claude ? "Copy the request, with its setup" : "Copy the request"}
            onClick={() => void s.take(request)}
            onPointerEnter={(e) => {
              follow(e);
              if (e.pointerType === "mouse") setOver(true);
            }}
            onPointerLeave={() => {
              setOver(false);
            }}
            onPointerMove={follow}
            className="relative -mx-2 rounded-[8px] px-2 text-left outline-offset-8 sm:cursor-none"
          >
            <span
              className={`words-text block text-[clamp(25px,4.1vw,56px)] leading-[1.28] font-medium tracking-[-0.025em] [overflow-wrap:anywhere] ${copied ? "is-copied" : ""}`}
            >
              {words.map((w, i) => (
                <span key={i} style={{ transitionDelay: `${String(i * 14)}ms` }}>
                  {w}{" "}
                </span>
              ))}
            </span>
            <span
              ref={tag}
              aria-hidden="true"
              className={`pointer-events-none absolute top-0 left-0 rounded-full bg-[#ff5a1c] px-4 py-2 text-label whitespace-nowrap text-[#000] transition-[opacity,scale] duration-200 ease-out max-sm:hidden ${over ? "" : "scale-75 opacity-0"}`}
            >
              {copied ? "Copied" : "Copy"}
            </span>
          </button>
        </div>

        <div className="grid gap-x-16 gap-y-10 border-t border-border-strong pt-6 lg:grid-cols-[1fr_1.4fr]">
          <div className="flex flex-col gap-6">
            <label className="flex flex-col gap-1.5">
              <span className="text-small text-subtle">Your page</span>
              <input
                {...fieldProps(s)}
                onChange={(e) => {
                  s.type(e.target.value);
                }}
                className="h-11 w-full border-b border-border-strong bg-transparent text-body-lg outline-none transition-colors duration-150 placeholder:text-subtle focus:border-text"
              />
            </label>
            <AgentChoice
              s={s}
              name="words-agent"
              className="flex flex-wrap gap-x-6"
              each={(a, on) => (
                <span
                  className={`block rounded-[4px] py-2.5 text-label underline-offset-[6px] peer-focus-visible:outline-2 peer-focus-visible:outline-text ${on ? "underline decoration-2" : "text-subtle group-hover/agent:text-text"}`}
                >
                  {a.name}
                </span>
              )}
            />
            <p aria-live="polite" className="min-h-[1.5em] text-small text-pretty text-muted">
              {trouble(s) ||
                (s.now !== null
                  ? "Copied."
                  : claude
                    ? "Copying it brings its setup along: paste it in a terminal."
                    : "The first time, do these two before.")}
            </p>
          </div>
          <ol className="grid content-start gap-x-10 gap-y-8 sm:grid-cols-2">
            {claude ? (
              <li className="sm:col-span-2">
                <p className="text-small text-subtle">What is copied</p>
                <pre className={`${code} mt-2 text-[13px] leading-[1.7] text-muted`}>
                  {s.steps[0]?.text}
                </pre>
              </li>
            ) : (
              s.steps.slice(0, -1).map((step, i) => (
                <li key={step.where} className="flex flex-col items-start gap-2">
                  <p className="text-small text-subtle">{step.where}</p>
                  <pre className={`${code} text-[13px] leading-[1.7] text-muted`}>{step.text}</pre>
                  <button
                    type="button"
                    onClick={() => void s.take(i)}
                    className="hit text-label underline decoration-border-strong underline-offset-4 hover:decoration-text"
                  >
                    {s.now === i ? "Copied" : step.copy}
                  </button>
                </li>
              ))
            )}
          </ol>
        </div>
      </div>
    </section>
  );
}
