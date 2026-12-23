"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { clean, EXAMPLE, troubleWith, widthOf } from "../_landing/install-address";
import { stepsFor, type Step } from "../_landing/install-steps";
import { agents } from "../_landing/mark";

/** What every proposal knows: the page, the agent, what to copy and how far along that is. */
export function useStart() {
  const [site, setSite] = useState("");
  const [agent, setAgent] = useState<string>(agents[0].name);
  const [at, setAt] = useState(0);
  /** The step just copied, for a moment; and all that were. */
  const [now, setNow] = useState<number | null>(null);
  const [done, setDone] = useState<number[]>([]);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );
  const shown = site || EXAMPLE;
  const steps = stepsFor(agent, shown);

  /** Copies a step, and once it was seen goes on to the next one. */
  const take = async (i = at) => {
    const step = steps[i];
    if (!step) return false;
    try {
      await navigator.clipboard.writeText(step.text);
    } catch {
      setFailed(true);
      return false;
    }
    setFailed(false);
    setAt(i);
    setNow(i);
    setDone((d) => (d.includes(i) ? d : [...d, i]));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setNow(null);
      setAt(Math.min(i + 1, steps.length - 1));
    }, 1500);
    return true;
  };

  return {
    site,
    shown,
    type: (typed: string) => {
      setSite(clean(typed));
    },
    trouble: troubleWith(site),
    agent,
    choose: (name: string) => {
      clearTimeout(timer.current);
      setAgent(name);
      setAt(0);
      setNow(null);
      setDone([]);
      setFailed(false);
    },
    steps,
    at,
    setAt,
    now,
    done,
    failed,
    take,
  };
}
export type Start = ReturnType<typeof useStart>;

/** What is off about the address or the copy, in words; empty while all is well. */
export function trouble(s: Start) {
  if (s.failed) return "Your browser wouldn’t copy it. Select the text instead.";
  if (s.trouble === "local")
    return "A page on your computer needs one more setting. See Docs, Set it up.";
  if (s.trouble === "unfinished") return "Not a whole address yet. It needs an ending, like .com.";
  return "";
}

export const fieldProps = (s: Start) =>
  ({
    type: "text",
    inputMode: "url",
    value: s.site,
    placeholder: EXAMPLE,
    autoComplete: "off",
    autoCapitalize: "none",
    autoCorrect: "off",
    spellCheck: false,
    "aria-label": "Your page's address",
  }) as const;

/** The size at which a line fills its container, between two others. */
export const fit = (line: string, most: string, least = "18px") =>
  `max(${least}, min(${most}, ${(97 / widthOf(Array.from(line))).toFixed(2)}cqw))`;

/** The three agents as one choice: arrow keys and all come from the browser's own radios. */
export function AgentChoice({
  s,
  name,
  className = "",
  each,
}: {
  s: Start;
  name: string;
  className?: string;
  each: (agent: (typeof agents)[number], on: boolean) => ReactNode;
}) {
  return (
    <fieldset className={`min-w-0 ${className}`}>
      <legend className="sr-only">Your agent</legend>
      {agents.map((a) => (
        <label key={a.name} className="group/agent relative cursor-pointer">
          <input
            type="radio"
            name={name}
            value={a.name}
            checked={s.agent === a.name}
            onChange={() => {
              s.choose(a.name);
            }}
            className="peer absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
          />
          {each(a, s.agent === a.name)}
        </label>
      ))}
    </fieldset>
  );
}

/** A step's text, with the address standing out of what is always the same. */
export function StepText({
  step,
  site,
  soft = "opacity-60",
}: {
  step: Step;
  site: string;
  soft?: string;
}) {
  if (!step.around) return step.text;
  return (
    <>
      <span className={soft}>{step.around[0]}</span>
      <span className="font-bold">{site}</span>
      <span className={soft}>{step.around[1]}</span>
    </>
  );
}

export const code = "font-mono [overflow-wrap:anywhere] whitespace-pre-wrap";
