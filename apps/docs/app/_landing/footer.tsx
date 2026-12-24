import Link from "next/link";
import { FooterWord } from "./footer-word";
import { pageWords } from "./product";
import { Action, Arrow } from "./ui";

const REPO = "https://github.com/solanodz/mgv";

const groups = [
  {
    name: "Product",
    links: [
      ["/docs", "How it works"],
      ["/docs/pieces", "Pieces"],
      ["/docs/setup", "Set up"],
    ],
  },
  {
    name: "Docs",
    links: [
      ["/docs/render", "Asking for changes"],
      ["/docs/sketches", "How it moves"],
      ["/docs/checks", "What is checked"],
    ],
  },
  {
    name: "Open source",
    links: [
      [REPO, "GitHub"],
      ["https://www.npmjs.com/package/cutside", "npm"],
      [`${REPO}/blob/main/LICENSE`, "MIT license"],
    ],
  },
] as const;

const about = "Videos made from your page and your own footage, with the agent you already use.";

/**
 * The end of every page: the idea once more with the way in, everywhere else there is to go, and
 * the name in the hero's pixels, standing on the last line.
 */
export function Footer() {
  return (
    <footer className="overflow-clip border-t border-border bg-surface-raised">
      <div className="flex flex-col gap-12 px-4 pt-12 pb-10 sm:px-8 sm:pt-16 lg:flex-row lg:justify-between lg:gap-20 lg:pb-16">
        <div className="flex flex-col items-start gap-6">
          <p className="font-display text-[32px] leading-[1.02] font-bold tracking-[-0.035em] text-text sm:text-[40px]">
            <span className="block">Your agent makes it.</span>
            You’re in between.
          </p>
          <p className="max-w-[34ch] text-body text-pretty text-muted">{about}</p>
          <Action href="/#start">
            {pageWords.action} <Arrow />
          </Action>
        </div>

        <nav
          aria-label="Footer"
          className="grid shrink-0 grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-[repeat(3,136px)] lg:pt-2 xl:grid-cols-[repeat(3,160px)]"
        >
          {groups.map((g) => (
            <div key={g.name} className="flex flex-col gap-3">
              <p className="text-small text-subtle">{g.name}</p>
              <ul className="flex flex-col gap-2.5">
                {g.links.map(([href, label]) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="hit text-label text-text underline decoration-transparent underline-offset-4 transition-[text-decoration-color] duration-(--duration-fast) ease-out hover:decoration-text"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <FooterWord />
    </footer>
  );
}
