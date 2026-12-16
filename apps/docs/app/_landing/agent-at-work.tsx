"use client";
import { motion } from "motion/react";
import { Bleed } from "./bleed";
import { BEATS, Film } from "./motion";
import { tile } from "./ui";
import { useReduced } from "./use-reduced";

/** Agents it runs in. Marks from Simple Icons (CC0), drawn in the page's ink. */
const agents: { name: string; mark: string | null }[] = [
  { name: "Claude Code", mark: "/agents/claude.svg" },
  { name: "Codex", mark: "/agents/openai.svg" },
  { name: "Cursor", mark: "/agents/cursor.svg" },
  { name: "Antigravity", mark: null },
  { name: "Hermes", mark: null },
];

export function Mark({ src, className = "size-5" }: { src: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`${className} bg-text`}
      style={{
        maskImage: `url(${src})`,
        maskSize: "contain",
        maskRepeat: "no-repeat",
        maskPosition: "center",
      }}
    />
  );
}

/** The agents as a stack of avatars: the marks we have, then how many more. */
function Agents() {
  const marked = agents.filter((a) => a.mark);
  const more = agents.length - marked.length;
  // Each circle is cut out of the card by a ring in the card's own color, never a line.
  const circle =
    "grid size-10 place-items-center rounded-full bg-surface-raised ring-[3px] ring-surface";
  return (
    <div className="flex items-center gap-4">
      <div className="flex shrink-0 -space-x-2">
        {marked.map((a) => (
          <span key={a.name} className={circle} title={a.name}>
            <Mark src={a.mark ?? ""} />
          </span>
        ))}
        {more > 0 ? (
          <span className={`${circle} font-mono text-[12px] text-muted`}>+{more}</span>
        ) : null}
      </div>
      <p className="text-small text-pretty text-muted">
        {agents.map((a) => a.name).join(", ")} or any agent that speaks MCP.
      </p>
    </div>
  );
}

const sheet: { label: string; at: number }[] = [
  { label: "hook", at: BEATS.color - 500 },
  { label: "product", at: BEATS.carry - 600 },
  { label: "ending", at: BEATS.end - 900 },
];

const calls: [string, string, string][] = [
  ["extract_reference", "acme.dev", "var(--layer-page)"],
  ["propose_sketches", "you picked 4", "var(--layer-person)"],
  ["write_film_code", "film.tsx · 24 s", "var(--layer-page)"],
  ["render_stills", "0 findings", "var(--layer-rules)"],
];

const EASE = [0.23, 1, 0.32, 1] as const;

/** A request in your words, and your agent's answer: its tool calls, then the draft. */
function Chat() {
  const reduce = useReduced();
  // With reduced motion it is simply there: it still has to leave the hidden state it was sent in.
  const show = (delay: number) =>
    reduce
      ? { animate: { opacity: 1, y: 0, filter: "blur(0px)" }, transition: { duration: 0 } }
      : {
          initial: { opacity: 0, y: 6, filter: "blur(3px)" },
          whileInView: { opacity: 1, y: 0, filter: "blur(0px)" },
          viewport: { once: true, margin: "-60px" },
          transition: { duration: 0.45, ease: EASE, delay },
        };
  return (
    <div className="rounded-tl-[16px] border-t border-l border-border bg-bg p-4 text-small">
      <div className="flex max-w-[480px] flex-col gap-4">
        <motion.p
          className="max-w-[70%] self-end rounded-[16px] rounded-br-[4px] bg-surface-raised px-3.5 py-2.5 text-text"
          {...show(0)}
        >
          Make a motion graphics film of acme.dev
        </motion.p>
        <div className="flex gap-3">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-raised">
            <Mark src="/agents/claude.svg" className="size-3.5" />
          </span>
          <div className="flex min-w-0 flex-col gap-3 pt-1">
            <ul className="flex flex-col gap-1.5 font-mono text-[12px]">
              {calls.map(([tool, result, layer], i) => (
                <motion.li key={tool} className="flex items-center gap-2" {...show(0.4 + i * 0.3)}>
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full"
                    style={{ background: layer }}
                  />
                  <span className="text-text">{tool}</span>
                  <span className="text-subtle">{result}</span>
                </motion.li>
              ))}
            </ul>
            <motion.p className="text-muted" {...show(1.6)}>
              The draft is on its Look page. Tell me what to change, or ask for the final.
            </motion.p>
            <motion.ul
              className="grid w-[460px] grid-cols-3 gap-2"
              aria-hidden="true"
              {...show(1.9)}
            >
              {sheet.map((f) => (
                <li key={f.label} className="flex min-w-0 flex-col gap-1.5">
                  <div className="aspect-video overflow-hidden rounded-[8px] border border-border">
                    <Film t={f.at} />
                  </div>
                  <span className="font-mono text-[11px] text-subtle">{f.label}</span>
                </li>
              ))}
            </motion.ul>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The agent's part: a request in your words and the work it does. */
export function AgentAtWork() {
  return (
    <div className={`${tile} flex min-w-0 flex-col gap-6 overflow-hidden pt-5 sm:pt-6`}>
      <div className="px-5 sm:px-6">
        <Agents />
      </div>
      <Bleed className="mt-auto h-80">
        <Chat />
      </Bleed>
    </div>
  );
}
