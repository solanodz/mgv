"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo, Name } from "./logo";
import { ThemeSwitch } from "./theme-toggle";

/** Each is a page of the docs, so they go to the same place from anywhere on the site. */
const links = [
  ["/docs", "How it works"],
  ["/docs/pieces", "Pieces"],
  ["/docs/setup", "Set up"],
] as const;

/** A pill that floats over the page: the name, its links and the theme. */
export function Nav() {
  const at = usePathname();
  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-30 flex justify-center px-3">
      <div className="pointer-events-auto flex h-12 items-center gap-1 rounded-full border border-border bg-surface/90 p-1.5 backdrop-blur-md">
        <Link
          href="/"
          aria-label="Cutside, home"
          className="cuts hit flex h-9 items-center rounded-full pr-3 pl-3 max-[360px]:pr-1.5 text-label whitespace-nowrap text-text"
        >
          <Logo height={18} className="sm:hidden" />
          <Name height={16} className="max-sm:hidden" />
        </Link>
        <nav aria-label="Main" className="flex items-center">
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={at === href ? "page" : undefined}
              className={`hit flex h-9 items-center rounded-full px-3 max-[360px]:px-2 text-label whitespace-nowrap transition-colors duration-(--duration-fast) ease-out hover:bg-surface-raised hover:text-text ${
                at === href ? "bg-surface-raised text-text" : "text-muted"
              }`}
            >
              {label}
            </Link>
          ))}
        </nav>
        <ThemeSwitch />
      </div>
    </header>
  );
}
