import type { Metadata } from "next";
import { Footer } from "../_landing/closing";
import { films, filmPoster, filmSrc, notAffiliated } from "../_landing/films";
import { Nav } from "../_landing/nav";
import { Action, Arrow, column, heading, tile } from "../_landing/ui";

export const metadata: Metadata = {
  title: "Examples",
  description: "Promo films for real brands, each one made from the brand's own public pages.",
};

/** Every film, with sound and controls, and where it came from. */
export default function Examples() {
  return (
    <div className="overflow-x-clip">
      <Nav />
      <main id="main" className={`${column} flex flex-col gap-12 pt-32 pb-24 sm:pt-40`}>
        <header className="flex max-w-2xl flex-col gap-5">
          <h1 className="font-display text-[40px] leading-[1] font-bold tracking-[-0.035em] text-balance text-subtle sm:text-[56px]">
            <span className="text-text">Examples.</span> Each one made from a brand&apos;s own site.
          </h1>
          <p className="text-body-lg text-pretty text-muted">
            Each film is directed and written in code, scene by scene. The words, colors, type and
            pictures come from the brand&apos;s public pages, and parts of the product are redrawn
            so they can move.
          </p>
          <p className="text-small text-pretty text-subtle">{notAffiliated}</p>
        </header>
        <ul className="grid gap-4 sm:gap-6 lg:grid-cols-2">
          {films.map((f) => (
            <li key={f.slug} className={`${tile} flex min-w-0 flex-col overflow-hidden`}>
              <video
                src={filmSrc(f)}
                poster={filmPoster(f)}
                controls
                playsInline
                preload="none"
                className="aspect-video w-full bg-bg object-cover"
              />
              <div className="flex items-end justify-between gap-4 p-5 sm:p-6">
                <div className="flex flex-col gap-1">
                  <h2 className={`${heading} text-[22px] leading-tight text-text`}>{f.brand}</h2>
                  <p className="text-body text-muted">Made from {f.page}</p>
                </div>
                <p className="shrink-0 font-mono text-small text-subtle tabular-nums">
                  {f.seconds} s{f.sound ? "" : " · no sound"}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <div className="flex justify-center">
          <Action href="/#start">
            Make one with your agent <Arrow />
          </Action>
        </div>
      </main>
      <Footer />
    </div>
  );
}
