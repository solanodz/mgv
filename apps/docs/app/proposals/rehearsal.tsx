"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ask } from "../_landing/ask";
import { CopyButton } from "../_landing/copy-button";
import { heading } from "../_landing/ui";
import { useReduced } from "../_landing/use-reduced";
import { AgentChoice, code, fieldProps, StepText, trouble, useStart } from "./parts";

type Turn = { says: string; answers: [string, string]; play?: true };

/** What the agent asks, in the order it really asks it (app/docs, "How a film gets made"). */
const turns: Turn[] = [
  {
    says: "How long, in which format, and do you have music?",
    answers: ["30 seconds, 16:9, no music", "15 seconds, 9:16, I have a track"],
  },
  {
    says: "I read your page. Which film is it?",
    answers: ["The one about what it does", "The one about who it’s for"],
  },
  {
    says: "What should it be made of?",
    answers: ["Everything you found", "Only the words and one component"],
  },
  { says: "Two ways to open. Pick one.", answers: ["It rises", "It grows"], play: true },
  {
    says: "The draft is ready. What would you change?",
    answers: ["Make the title bigger", "Nothing. Render it."],
  },
];

const bubble =
  "chat-in w-fit max-w-[88%] rounded-[26px] px-5 py-3.5 text-[18px] leading-[1.35] sm:rounded-[34px] sm:px-7 sm:py-5 sm:text-[24px]";

/** The conversation people are about to have, played before they have it. They answer; it goes on. */
export function Rehearsal() {
  const s = useStart();
  const reduce = useReduced();
  /** The page it was sent with, and what was answered to each turn. */
  const [sent, setSent] = useState<string | null>(null);
  const [said, setSaid] = useState<string[]>([]);
  const [thinking, setThinking] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    const el = log.current;
    if (el && sent !== null)
      el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }, [sent, said, thinking, reduce]);

  const wait = () => {
    if (reduce) return;
    setThinking(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setThinking(false);
    }, 1100);
  };
  const answer = (a: string) => {
    setSaid((all) => [...all, a]);
    wait();
  };
  const turn = turns[said.length];
  const name = (sent ?? s.shown).replace(/^www\./, "").split(/[./:]/)[0] ?? "";
  const over = sent !== null && !turn;

  const mine = (children: ReactNode) => (
    <p
      className={`${bubble} self-end rounded-br-[8px] bg-accent text-on-accent sm:rounded-br-[10px]`}
    >
      {children}
    </p>
  );

  return (
    <section aria-labelledby="chat-title" className="bg-bg text-text">
      <div className="mx-auto grid max-w-[1440px] gap-x-16 gap-y-10 px-4 pt-24 pb-16 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:pt-28 lg:pb-20">
        <div className="flex flex-col justify-between gap-12">
          <div className="flex flex-col gap-6">
            <h2
              id="chat-title"
              className={`${heading} text-[clamp(44px,6.2vw,96px)] leading-[0.92] tracking-[-0.045em]`}
            >
              Try the talk first.
            </h2>
            <p className="max-w-[38ch] text-body-lg text-pretty text-muted">
              Your agent does the work and asks you. This is a rehearsal: nothing is sent, and no
              page is read.
            </p>
          </div>

          <div className="flex flex-col gap-6 border-t border-border-strong pt-6 max-lg:hidden">
            <Real s={s} name="chat-agent" />
          </div>
        </div>

        <div className="flex h-[620px] flex-col overflow-hidden rounded-[28px] bg-surface-raised sm:h-[740px] sm:rounded-[40px]">
          <div
            ref={log}
            role="log"
            aria-label="Rehearsal with your agent"
            tabIndex={0}
            className="chat-log relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pt-10 pb-6 outline-offset-[-3px] sm:px-8"
          >
            <span className="mt-auto" />
            {sent === null ? (
              <>
                <p
                  className={`${heading} absolute top-8 left-5 max-w-[12ch] text-[clamp(34px,4.4vw,66px)] leading-[0.98] tracking-[-0.04em] sm:top-10 sm:left-9`}
                >
                  Which page is it about?
                </p>
                <p className="w-fit max-w-[92%] self-end rounded-[26px] rounded-br-[8px] border-2 border-dashed border-border-strong px-5 py-3.5 text-[19px] leading-[1.35] text-muted sm:rounded-[34px] sm:rounded-br-[10px] sm:px-7 sm:py-5 sm:text-[27px]">
                  {ask.before}
                  <b className="[overflow-wrap:anywhere] text-text">{s.shown}</b>
                  {ask.after}
                </p>
              </>
            ) : (
              <>
                {mine(
                  <>
                    {ask.before}
                    <b>{sent}</b>
                    {ask.after}
                  </>,
                )}
                {turns.slice(0, said.length + 1).map((t, i) => {
                  const current = i === said.length;
                  if (current && thinking) return null;
                  return (
                    <div key={t.says} className="contents">
                      <p
                        className={`${bubble} self-start rounded-bl-[8px] bg-bg sm:rounded-bl-[10px]`}
                      >
                        {t.says}
                      </p>
                      {said[i] !== undefined && mine(said[i])}
                    </div>
                  );
                })}
                {thinking && (
                  <p className={`${bubble} flex gap-1.5 self-start rounded-bl-[8px] bg-bg !py-6`}>
                    <span className="sr-only">Working</span>
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        aria-hidden="true"
                        className="chat-dot"
                        style={{ animationDelay: `${String(i * 140)}ms` }}
                      />
                    ))}
                  </p>
                )}
                {over && !thinking && (
                  <>
                    <p
                      className={`${bubble} self-start rounded-bl-[8px] bg-bg sm:rounded-bl-[10px]`}
                    >
                      {said.at(-1) === turns.at(-1)?.answers[0]
                        ? "Done, and measured again. It renders when you say so."
                        : "Rendering, because you said so."}
                    </p>
                    <p
                      className={`chat-in ${heading} pt-4 text-[clamp(26px,3vw,44px)] leading-[1.05] tracking-[-0.035em]`}
                    >
                      That was all of it. Now for real.
                    </p>
                  </>
                )}
              </>
            )}
          </div>

          <div className="flex min-h-[104px] flex-col justify-end p-3 sm:p-4">
            {sent === null ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSent(s.shown);
                  wait();
                }}
                className="flex h-[72px] items-center gap-2 rounded-full bg-bg p-2 pl-6 focus-within:ring-2 focus-within:ring-text sm:h-[84px] sm:pl-8"
              >
                <input
                  {...fieldProps(s)}
                  onChange={(e) => {
                    s.type(e.target.value);
                  }}
                  enterKeyHint="send"
                  className="min-w-0 flex-1 bg-transparent text-[20px] caret-[#ff5a1c] outline-none placeholder:text-subtle sm:text-[28px]"
                />
                <button
                  type="submit"
                  aria-label="Start the rehearsal"
                  className="grid h-full shrink-0 place-items-center rounded-full bg-[#ff5a1c] px-6 text-label text-[#000] transition-transform duration-150 ease-out active:scale-[0.96] sm:px-8 sm:text-[18px]"
                >
                  Say it
                </button>
              </form>
            ) : turn && !thinking ? (
              <div key={turn.says} className="chat-in grid gap-2 sm:grid-cols-2">
                {turn.answers.map((a, i) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => {
                      answer(a);
                    }}
                    className="flex min-h-[60px] flex-col overflow-hidden rounded-[22px] border border-border-strong text-left transition-[background-color,scale] duration-150 ease-out hover:bg-bg active:scale-[0.98] sm:rounded-[26px]"
                  >
                    {turn.play && (
                      <span
                        aria-hidden="true"
                        className="grid aspect-[16/7] w-full place-items-center overflow-hidden bg-[#000] text-[#fff]"
                      >
                        <span
                          className={`${heading} block max-w-full truncate px-4 text-[clamp(22px,3vw,44px)] tracking-[-0.04em] ${i ? "chat-grow" : "chat-rise"}`}
                        >
                          {name}
                        </span>
                      </span>
                    )}
                    <span className="flex flex-1 items-center px-5 py-3 text-[16px] sm:text-[18px]">
                      {a}
                    </span>
                  </button>
                ))}
              </div>
            ) : over && !thinking ? (
              <button
                type="button"
                onClick={() => {
                  setSent(null);
                  setSaid([]);
                }}
                className="chat-in h-[60px] rounded-full border border-border-strong text-label hover:bg-bg"
              >
                Rehearse again
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col gap-6 lg:hidden">
          <Real s={s} name="chat-agent-phone" />
        </div>
      </div>
    </section>
  );
}

/** The way to have it for real: always there, whatever the rehearsal is at. */
function Real({ s, name }: { s: ReturnType<typeof useStart>; name: string }) {
  const step = s.steps[s.at];
  return (
    <>
      <AgentChoice
        s={s}
        name={name}
        className="flex flex-wrap gap-x-5"
        each={(a, on) => (
          <span
            className={`${heading} block rounded-[4px] py-1 text-[24px] tracking-[-0.03em] peer-focus-visible:outline-2 peer-focus-visible:outline-text ${on ? "" : "text-subtle opacity-70 group-hover/agent:opacity-100"}`}
          >
            {a.name}
          </span>
        )}
      />
      <div className="flex flex-col items-start gap-4 lg:min-h-[270px]">
        <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 text-small text-muted">
          {s.steps.length === 1 ? (
            <p>{step?.where}</p>
          ) : (
            s.steps.map((x, i) => (
              <button
                key={x.where}
                type="button"
                aria-pressed={i === s.at}
                onClick={() => {
                  s.setAt(i);
                }}
                className={`hit py-1 underline-offset-[6px] ${i === s.at ? "text-text underline" : "hover:text-text"}`}
              >
                {i + 1}. {x.where}
              </button>
            ))
          )}
        </div>
        <pre className={`${code} text-[13px] leading-[1.65]`}>
          {step && <StepText step={step} site={s.shown} />}
        </pre>
        {step && (
          <span className="[&>button]:bg-accent [&>button]:text-on-accent">
            <CopyButton key={step.where} text={step.text} label={step.copy} variant="ink" />
          </span>
        )}
        <p aria-live="polite" className="text-small text-pretty text-muted">
          {trouble(s)}
        </p>
      </div>
    </>
  );
}
