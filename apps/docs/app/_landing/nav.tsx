import Link from "next/link";
import { LiveLogo } from "./live-logo";
import { ThemeSwitch } from "./theme-toggle";

/** The links, and whether each fits on a phone: the pill has no room for all four there. */
const links = [
  ["/#how", "How it works", true],
  ["/examples", "Examples", true],
  ["/#start", "Start", true],
  ["/docs", "Docs", false],
] as const;

/** A pill that floats over the page: the mark, its links and the theme. */
export function Nav() {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-30 flex justify-center px-3">
      <div className="pointer-events-auto flex h-12 items-center gap-1 rounded-full border border-border bg-surface/90 p-1.5 backdrop-blur-md">
        <Link
          href="/"
          aria-label="mgv, home"
          className="hit flex h-9 items-center gap-2 rounded-full pr-3 pl-2.5 max-[360px]:pr-1.5 text-label whitespace-nowrap text-text"
        >
          {/* Over the link's tap area, which would keep the pointer from it. */}
          <LiveLogo size={24} className="relative z-1 size-6" />
          <span className="max-sm:hidden">mgv</span>
        </Link>
        <nav aria-label="Main" className="flex items-center">
          {links.map(([href, label, onPhones]) => (
            <Link
              key={href}
              href={href}
              className={`${onPhones ? "flex" : "flex max-sm:hidden"} hit h-9 items-center rounded-full px-3 max-[360px]:px-2 text-label whitespace-nowrap text-muted transition-colors duration-(--duration-fast) ease-out hover:bg-surface-raised hover:text-text`}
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
