import Link from "next/link";
import type { ReactNode } from "react";
import { heading } from "../../_landing/ui";
import { Contents } from "./contents";
import { pages, things, type Href } from "./pages";
import { Thing } from "./thing";

export type Part = { id: string; title: string; body: ReactNode };

/** One way out of the page: the one before it, or the one after. */
function Way({ to, next = false }: { to: { href: Href; label: string }; next?: boolean }) {
  return (
    <Link
      href={to.href}
      className={`flex min-w-0 flex-col gap-1.5 rounded-[20px] border border-border px-6 py-5 transition-[border-color,background-color] duration-(--duration-fast) ease-out hover:border-border-strong hover:bg-surface ${
        next ? "sm:col-start-2 sm:items-end sm:text-right" : ""
      }`}
    >
      <span className="text-small text-subtle">{next ? "Next" : "Before"}</span>
      <span className={`${heading} text-[22px] leading-tight tracking-[-0.03em] text-text`}>
        {to.label}
      </span>
    </Link>
  );
}

/** A page of the docs: its title, what it says, its index, and the pages around it. */
export function Doc({
  href,
  title,
  lead,
  intro,
  parts,
}: {
  href: Href;
  title: string;
  lead: ReactNode;
  /** What comes before the first section, under the lead. */
  intro?: ReactNode;
  parts: readonly Part[];
}) {
  const at = pages.findIndex((p) => p.href === href);
  const before = pages[at - 1];
  const after = pages[at + 1];
  return (
    <div className="grid min-w-0 gap-x-12 xl:grid-cols-[minmax(0,1fr)_176px] xl:gap-x-16">
      <main id="main" className="flex max-w-[760px] min-w-0 flex-col gap-16 sm:gap-20">
        <div className="flex flex-col gap-8">
          <header className="flex flex-col gap-5">
            <Thing make={things[href]} size={96} always />
            <h1 className="font-display text-[clamp(44px,6.4vw,84px)] leading-[0.94] font-bold tracking-[-0.045em] text-balance text-text">
              {title}
            </h1>
            <p className="max-w-[56ch] text-[18px] leading-[1.45] text-pretty text-muted sm:text-[20px]">
              {lead}
            </p>
          </header>
          {intro}
        </div>
        {parts.map((p) => (
          <section key={p.id} id={p.id} className="flex scroll-mt-28 flex-col gap-5">
            <h2
              className={`${heading} text-[28px] leading-[1.02] tracking-[-0.035em] text-balance text-text sm:text-[38px]`}
            >
              {p.title}
            </h2>
            {p.body}
          </section>
        ))}
        <nav aria-label="Pages around this one" className="grid gap-3 pt-4 sm:grid-cols-2">
          {before && <Way to={before} />}
          {after && <Way to={after} next />}
        </nav>
      </main>
      <aside className="max-xl:hidden">
        {parts.length > 1 && <Contents items={parts.map(({ id, title }) => ({ id, title }))} />}
      </aside>
    </div>
  );
}
