import { TitleReveal } from "@repo/web";
import Link from "next/link";
import { Glow } from "./glow";
import { Logo } from "./logo";
import { Action, Arrow, column, displayFace } from "./ui";

export function Closing() {
  return (
    <section className="relative overflow-clip">
      {/* The same light as the hero: whole, fading out before any edge. */}
      <Glow className="inset-x-0 bottom-0 h-[62%] [mask-image:radial-gradient(ellipse_50%_50%_at_center,black_10%,transparent_100%)]" />
      <div
        className={`${column} relative flex flex-col items-center gap-9 py-24 text-center sm:py-36`}
      >
        {/* The mark at last whole: the page, the rules and a person, together. */}
        <Logo size={64} moving />
        <div className={`${displayFace} max-w-full lg:[zoom:1.3] xl:[zoom:1.45]`}>
          <TitleReveal text="Your page already has a film in it." />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Action href="#start">
            Set up with your agent <Arrow />
          </Action>
          <Action href="#how" variant="ghost">
            How it works
          </Action>
        </div>
      </div>
    </section>
  );
}

const links = [
  ["/#how", "How it works"],
  ["/examples", "Examples"],
  ["/#start", "Start"],
  ["/docs", "Docs"],
] as const;

/** The footer ends on the name, set wider than the page and cut by its edge. */
export function Footer() {
  return (
    <footer className="overflow-clip border-t border-border">
      <div
        className={`${column} flex flex-wrap items-center justify-between gap-x-6 gap-y-6 py-8 text-small text-subtle`}
      >
        <p>
          Free and open source.{" "}
          <a
            href="https://www.npmjs.com/package/@solanodz/mgv"
            className="hit font-mono transition-colors duration-(--duration-fast) ease-out hover:text-text"
          >
            npm i @solanodz/mgv
          </a>
        </p>
        <nav aria-label="Footer" className="flex gap-5">
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className="hit transition-colors duration-(--duration-fast) ease-out hover:text-text"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <p
        aria-hidden="true"
        className="-mb-[0.19em] text-center font-display text-[40vw] leading-none font-semibold tracking-[-0.04em] whitespace-nowrap text-text opacity-[0.07] select-none [mask-image:linear-gradient(to_bottom,black_25%,transparent)]"
      >
        mgv
      </p>
    </footer>
  );
}
