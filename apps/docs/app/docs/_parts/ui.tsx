import Link from "next/link";
import type { ReactNode } from "react";
import { CopyButton } from "../../_landing/copy-button";
import { heading } from "../../_landing/ui";
import { paint, type Lang } from "./code";
import type { Href } from "./pages";

export function Sub({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h3
      id={id}
      className={`${heading} mt-3 scroll-mt-28 text-[21px] leading-tight tracking-[-0.03em] text-text`}
    >
      {children}
    </h3>
  );
}

export function P({ children }: { children: ReactNode }) {
  return <p className="text-body text-pretty text-muted">{children}</p>;
}

/** A way to another page of the docs. */
export function To({ href, children }: { href: Href; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="text-text underline decoration-border-strong underline-offset-4 transition-[text-decoration-color] duration-(--duration-fast) ease-out hover:decoration-text"
    >
      {children}
    </Link>
  );
}

/** A name from the code: a tool, a field, a file. */
export function C({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-[5px] bg-surface-raised px-1 py-px font-mono text-[0.86em] break-words text-text">
      {children}
    </code>
  );
}

/**
 * Code, with what it is above it. Long lines wrap instead of scrolling the page sideways.
 * `copy` is for what a person runs or pastes.
 */
export function Block({
  children,
  label,
  lang = "text",
  copy = false,
}: {
  children: string;
  label: string;
  lang?: Lang;
  copy?: boolean;
}) {
  return (
    <figure className="flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-border bg-surface">
      <figcaption className="flex min-h-11 items-center justify-between gap-4 border-b border-border px-5 py-2 font-mono text-small text-subtle">
        <span className="min-w-0 break-words">{label}</span>
        {copy && <CopyButton text={children} variant="link" />}
      </figcaption>
      <pre className="px-5 py-4 font-mono text-[13px] leading-[1.7] break-words whitespace-pre-wrap text-text">
        {paint(children, lang)}
      </pre>
    </figure>
  );
}

/**
 * Terms and what they are: two columns from the small breakpoint up, stacked on phones, so
 * nothing ever scrolls sideways.
 */
export function Defs({ items }: { items: readonly (readonly [ReactNode, ReactNode])[] }) {
  return (
    <dl className="grid border-t border-border sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
      {items.map(([term, desc], i) => (
        <div
          key={i}
          className="grid gap-1 border-b border-border py-3 sm:col-span-2 sm:grid-cols-subgrid sm:gap-6"
        >
          <dt className="min-w-0 font-mono text-[13px] leading-[1.6] break-words text-text">
            {term}
          </dt>
          <dd className="min-w-0 text-body text-pretty text-muted">{desc}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A short list of plain points. */
export function List({ items }: { items: readonly ReactNode[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 text-body text-pretty text-muted">
          <span aria-hidden="true" className="mt-[11px] h-px w-3 shrink-0 bg-border-strong" />
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** A remark that matters more than the text around it. */
export function Note({ children }: { children: ReactNode }) {
  return (
    <p className="border-l-[3px] border-pick pl-5 text-body text-pretty text-text">{children}</p>
  );
}
