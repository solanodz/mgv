"use client";
import { useRef, type ReactNode } from "react";
import { acme, BEATS, Film, Reframed } from "./motion";
import { Bleed } from "./bleed";
import { Logo } from "./logo";
import { heading, tile } from "./ui";
import { useClock } from "./use-clock";

/**
 * One step. Its mark is our logo with only the layers the film has gathered so far: the page,
 * then a person, then the rules. It is whole only once all three are in.
 */
function Card({
  title,
  text,
  lit,
  label,
  className = "",
  children,
}: {
  title: string;
  text: string;
  lit: number[];
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <li className={`${tile} relative flex min-w-0 flex-col overflow-hidden ${className}`}>
      <div className="flex flex-col gap-3 p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <Logo size={28} moving lit={lit} />
          <span className="font-mono text-body text-muted">{label}</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <h3 className={`${heading} text-[22px] leading-tight text-text`}>{title}</h3>
          <p className="max-w-md text-body text-pretty text-muted">{text}</p>
        </div>
      </div>
      <div className="mt-auto">{children}</div>
    </li>
  );
}

/** What the page holds, read top to bottom; each part lights up as the reading passes it. */
const parts: { tag: string; top: number; node: ReactNode }[] = [
  {
    tag: "words",
    top: 16,
    node: (
      <p className={`${heading} text-[22px] leading-tight text-text`}>
        {acme.line[0]} {acme.line[1]}
      </p>
    ),
  },
  {
    tag: "type",
    top: 40,
    node: (
      <div className="flex flex-col gap-1.5">
        <span className="h-1.5 w-32 rounded-full sm:w-56 bg-border-strong" />
        <span className="h-1.5 w-24 rounded-full sm:w-40 bg-border-strong" />
      </div>
    ),
  },
  {
    tag: "colors",
    top: 58,
    node: (
      <div className="flex gap-1.5">
        {["#6fb7f5", "#f7f6f2", "#0e0e0c"].map((c) => (
          <span
            key={c}
            className="size-4 rounded-full border border-border-strong"
            style={{ background: c }}
          />
        ))}
      </div>
    ),
  },
  {
    tag: "components",
    top: 76,
    node: (
      <span className="flex w-44 items-center justify-between rounded-[8px] bg-text px-3 py-1.5 text-small text-bg">
        {acme.card.name} <span className={heading}>$4,200</span>
      </span>
    ),
  },
];
const READ_MS = 3200;
const READ_HOLD = 1400;

/** A page, and the reading passing down it: what it reaches is taken, and named. */
function Reading() {
  const root = useRef<HTMLDivElement>(null);
  const t = useClock(root);
  const at = t === null ? READ_MS : t % (READ_MS + READ_HOLD);
  const line = Math.min(100, (at / READ_MS) * 100);
  return (
    <div ref={root} className="px-5 pb-5 sm:px-6 sm:pb-6" aria-hidden="true">
      <div className="relative h-60 overflow-hidden rounded-[12px] border border-border bg-bg">
        <span className="absolute top-3 left-3 rounded-full border border-border px-2.5 py-0.5 font-mono text-[11px] text-subtle">
          {acme.url}
        </span>
        {parts.map((p) => {
          const read = line >= p.top;
          return (
            <div
              key={p.tag}
              className="absolute right-4 left-4 flex items-center justify-between gap-4"
              style={{ top: `${String(p.top)}%` }}
            >
              <div
                className="rounded-[8px] p-1 transition-[box-shadow] duration-300 ease-out"
                style={{
                  boxShadow: read ? "0 0 0 1.5px var(--layer-page)" : "0 0 0 1.5px transparent",
                }}
              >
                {p.node}
              </div>
              <span
                className="font-mono text-small transition-[opacity,transform] duration-300 ease-out"
                style={{
                  color: "var(--layer-page)",
                  opacity: read ? 1 : 0,
                  transform: read ? "none" : "translateX(-6px)",
                }}
              >
                {p.tag}
              </span>
            </div>
          );
        })}
        {line < 100 ? (
          <span
            className="absolute inset-x-0 h-px"
            style={{
              top: `${String(line)}%`,
              background: "var(--layer-page)",
              boxShadow: "0 0 12px var(--layer-page)",
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

/** The film an agent writes, as it writes it: one module, every frame a function of the time. */
function Script() {
  const k = "text-code-property";
  const v = "text-success";
  const f = "text-code-function";
  return (
    <Bleed className="h-44">
      <pre className="rounded-tl-[12px] border-t border-l border-border bg-bg p-4 font-mono text-[13px] leading-relaxed text-muted">
        <span className={k}>const</span> t = <span className={f}>useCurrentFrame</span>();{"\n"}
        <span className={k}>const</span> flood = <span className={f}>progress</span>(t, 81, 108);
        {"\n\n<"}
        <span className={f}>Rise</span> text=<span className={v}>&quot;Invoices that&quot;</span>
        {" />\n<"}
        <span className={f}>Drawn</span> from=<span className={v}>&quot;card-ax6&quot;</span>
        {">\n  <"}
        <span className={f}>Invoice</span> paid={"{t > 176}"}
        {" />\n</"}
        <span className={f}>Drawn</span>
        {">"}
      </pre>
    </Bleed>
  );
}

const checks: { text: string; ok: boolean }[] = [
  { text: "The page's own words", ok: true },
  { text: "The page's own faces", ok: true },
  { text: "Nothing cut by the frame", ok: true },
  { text: "“Get started”, a button", ok: false },
  { text: "Ink that reads on its ground", ok: true },
  { text: "No line on top of another", ok: true },
];

/** The checks a film passes before anyone sees it. */
function Checks() {
  return (
    <Bleed className="h-52">
      <ul className="flex flex-col divide-y divide-border rounded-tl-[12px] border-t border-l border-border bg-bg">
        {checks.map((c) => (
          <li key={c.text} className="flex items-center gap-3 px-3.5 py-2.5 text-small">
            <span
              aria-hidden="true"
              className={`grid size-4 shrink-0 place-items-center rounded-full ${c.ok ? "bg-text text-bg" : "bg-pop text-bg"}`}
            >
              <svg
                viewBox="0 0 24 24"
                className="size-2.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={c.ok ? "M5 12.5l4.5 4.5L19 7.5" : "M7 7l10 10M17 7L7 17"} />
              </svg>
            </span>
            <span className={c.ok ? "text-muted" : "text-subtle line-through decoration-pop"}>
              {c.text}
            </span>
            {c.ok ? null : <span className="ml-auto font-mono text-[11px] text-pop">refused</span>}
          </li>
        ))}
      </ul>
    </Bleed>
  );
}

const sheet = [BEATS.color - 500, BEATS.act + 250, BEATS.carry - 600, BEATS.end - 900];
const formats: { name: string; aspect: string; node: ReactNode }[] = [
  {
    name: "16:9",
    aspect: "aspect-video w-[58%]",
    node: <Film t={BEATS.color - 500} />,
  },
  { name: "1:1", aspect: "aspect-square w-[24%]", node: <Reframed /> },
  { name: "9:16", aspect: "aspect-[9/16] w-[14%]", node: <Reframed tall /> },
];
/** When each stage starts in the loop, in ms: the draft, your yes, the render, the film. */
const STAGE = { sheet: 0, yes: 1800, render: 3400, film: 5200, end: 7600 };

/** One stage of the approval, lit while it is the current one or done. */
function Stage({ label, on, children }: { label: string; on: boolean; children: ReactNode }) {
  return (
    <div
      className="flex min-w-0 flex-col gap-3 rounded-[12px] border border-border bg-bg p-3 transition-opacity duration-300 ease-out"
      style={{ opacity: on ? 1 : 0.35 }}
    >
      <span className="font-mono text-[11px] text-subtle">{label}</span>
      {children}
    </div>
  );
}

/** The draft, then your yes, then the render, then the film. */
function Approval() {
  const root = useRef<HTMLDivElement>(null);
  const t = useClock(root);
  const at = t === null ? STAGE.end - 1 : t % STAGE.end;
  const yes = at >= STAGE.yes + 900;
  const progress = Math.min(1, Math.max(0, (at - STAGE.render) / (STAGE.film - STAGE.render)));
  const film = at >= STAGE.film;
  return (
    <div
      ref={root}
      className="grid gap-2 px-5 pb-5 sm:grid-cols-[minmax(0,4fr)_minmax(0,3fr)_minmax(0,5fr)] sm:px-6 sm:pb-6"
      aria-hidden="true"
    >
      <Stage label="the draft" on>
        <div className="grid grid-cols-2 gap-1.5">
          {sheet.map((b) => (
            <div
              key={b}
              className="aspect-video overflow-hidden rounded-[6px] border border-border"
            >
              <Film t={b} />
            </div>
          ))}
        </div>
        <span className="font-mono text-[11px] text-muted">0 findings · playing</span>
      </Stage>
      <Stage label="your yes" on={at >= STAGE.yes}>
        <div className="flex flex-1 flex-col justify-center gap-2 text-[12px]">
          <p className="text-text">Render the final?</p>
          <span className="flex gap-1.5">
            <span className="rounded-[6px] border border-border px-2 py-0.5 text-muted">
              Decline
            </span>
            <span
              className="rounded-[6px] px-2 py-0.5 transition-[transform,background-color,color] duration-150 ease-out"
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
        <div className="h-1 overflow-hidden rounded-full bg-border">
          <div
            className="h-full rounded-full"
            style={{ width: `${String(progress * 100)}%`, background: "var(--layer-person)" }}
          />
        </div>
        <span className="font-mono text-[11px] text-muted">
          {progress > 0 && progress < 1
            ? `rendering ${String(Math.round(progress * 360))}/360`
            : progress >= 1
              ? "rendered"
              : yes
                ? "approved"
                : "waiting for you"}
        </span>
      </Stage>
      <Stage label="your film" on={film}>
        <div className="flex flex-1 items-end gap-2">
          {formats.map((f) => (
            <div
              key={f.name}
              className={`${f.aspect} overflow-hidden rounded-[6px] border border-border bg-surface`}
            >
              {film ? f.node : null}
            </div>
          ))}
        </div>
        <span className="font-mono text-[11px] text-muted">MP4 with sound · 16:9 · 1:1 · 9:16</span>
      </Stage>
    </div>
  );
}

/** What the tool does, from a URL to a film: the logo fills in as each layer joins. */
export function HowItWorks() {
  return (
    <ul className="grid gap-3 sm:gap-4 lg:grid-cols-6">
      <Card
        className="lg:col-span-4"
        lit={[0]}
        label="the page"
        title="It takes your page apart"
        text="Your words, type, colors, components, pictures and videos, kept as your page has them. The film is made of these."
      >
        <Reading />
      </Card>
      <Card
        className="lg:col-span-2"
        lit={[0, 2]}
        label="+ a person"
        title="You direct, your agent writes"
        text="You pick the story and how each beat moves. Your agent writes it as code, with no template under it."
      >
        <Script />
      </Card>
      <Card
        className="lg:col-span-2"
        lit={[0, 1, 2]}
        label="+ the rules"
        title="The whole film is measured"
        text="It's played and measured every few frames. What's wrong goes back to your agent with how to fix it."
      >
        <Checks />
      </Card>
      <Card
        className="lg:col-span-4"
        lit={[0, 1, 2]}
        label="your film"
        title="You approve, it renders"
        text="You watch it as a draft and ask for changes. On your yes, and only then, the final MP4 with sound in 16:9, 1:1 or 9:16."
      >
        <Approval />
      </Card>
    </ul>
  );
}
