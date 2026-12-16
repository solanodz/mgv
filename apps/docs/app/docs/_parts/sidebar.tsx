"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { groups, pages } from "./pages";

/** The pages by group. The one being read sits on a raised pill, in the text color. */
function Pages({ at }: { at: string }) {
  return (
    <div className="flex flex-col gap-7">
      {groups.map((g) => (
        <div key={g.name} className="flex flex-col gap-2">
          <p className="text-small text-subtle">{g.name}</p>
          <ul className="-mx-3 flex flex-col gap-0.5">
            {g.pages.map((p) => (
              <li key={p.href}>
                <Link
                  href={p.href}
                  aria-current={at === p.href ? "page" : undefined}
                  className={`flex h-9 items-center rounded-full px-3 active:bg-surface-raised text-label whitespace-nowrap transition-colors duration-(--duration-fast) ease-out max-lg:h-11 ${
                    at === p.href
                      ? "bg-surface-raised text-text"
                      : "text-muted hover:bg-surface hover:text-text"
                  }`}
                >
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** The docs' index: a column beside the page, or folded above it where there is no room. */
export function Sidebar() {
  const at = usePathname();
  const here = pages.find((p) => p.href === at)?.label ?? "Docs";
  return (
    <>
      <nav
        aria-label="Docs"
        className="sticky top-28 max-h-[calc(100dvh-8rem)] overflow-y-auto overscroll-contain px-3 pb-6 [scrollbar-width:none] max-lg:hidden"
      >
        <Pages at={at} />
      </nav>
      {/* Keyed by the page, so going to another one folds it again. */}
      <details key={at} className="group rounded-[20px] border border-border bg-surface lg:hidden">
        <summary className="flex h-12 cursor-pointer list-none items-center justify-between gap-4 px-5 text-label text-text [&::-webkit-details-marker]:hidden">
          <span>
            <span className="text-subtle">Docs</span>
            <span aria-hidden="true" className="px-2 text-subtle">
              /
            </span>
            {here}
          </span>
          <span
            aria-hidden="true"
            className="font-mono text-subtle transition-transform duration-(--duration-fast) ease-out group-open:rotate-45"
          >
            +
          </span>
        </summary>
        <nav aria-label="Docs" className="border-t border-border px-5 py-5">
          <Pages at={at} />
        </nav>
      </details>
    </>
  );
}
