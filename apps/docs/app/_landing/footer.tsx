import Link from "next/link";
import { Blocks } from "./blocks";
import { column } from "./ui";

const REPO = "https://github.com/solanodz/mgv";

const groups = [
  {
    name: "Product",
    links: [
      ["/#how", "How it works"],
      ["/examples", "Examples"],
      ["/#start", "Set up"],
    ],
  },
  {
    name: "Docs",
    links: [
      ["/docs", "Overview"],
      ["/docs/sketches", "How it moves"],
      ["/docs/checks", "What is checked"],
    ],
  },
  {
    name: "Open source",
    links: [
      [REPO, "GitHub"],
      ["https://www.npmjs.com/package/@solanodz/mgv", "npm"],
      [`${REPO}/blob/main/LICENSE`, "MIT license"],
    ],
  },
] as const;

/**
 * The end of every page: the idea once more, in the hero's own type and two inks, beside the mark
 * in blocks, its light going around. Under it, everywhere else there is to go.
 */
export function Footer() {
  return (
    <footer className="border-t border-border">
      <div
        className={`${column} flex flex-col gap-16 pt-16 pb-12 sm:gap-24 sm:pt-24 sm:pb-16 lg:gap-32`}
      >
        <div className="flex flex-col-reverse items-start justify-between gap-10 sm:flex-row sm:items-center">
          <p className="font-display text-[clamp(30px,11.2vw,44px)] leading-[0.98] font-bold tracking-[-0.04em] text-subtle sm:text-[60px] lg:text-[88px]">
            <span className="block text-text">Your page already</span>
            has a film in it.
          </p>
          <Blocks shape="mark" className="-ml-3 w-32 sm:ml-0 sm:w-40 lg:-my-8 lg:w-72" />
        </div>

        <nav
          aria-label="Footer"
          className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-[1fr_repeat(3,168px)]"
        >
          <p className="max-w-[30ch] text-body text-pretty text-muted max-lg:col-span-full">
            Motion graphics films made from a web page, through your own agent.
          </p>
          {groups.map((g) => (
            <div key={g.name} className="flex flex-col gap-3">
              <p className="text-small text-subtle">{g.name}</p>
              <ul className="flex flex-col gap-2.5">
                {g.links.map(([href, label]) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="hit text-label text-muted transition-colors duration-(--duration-fast) ease-out hover:text-text"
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
    </footer>
  );
}
