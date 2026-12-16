import { FilmStrip } from "./film-strip";
import { notAffiliated } from "./films";
import { pageWords } from "./product";
import { Action, Arrow, column } from "./ui";

const HIGHLIGHT = 2; // "Motion graphics"

/**
 * The entrance is CSS, so the claim shows as soon as the page arrives instead of waiting for the
 * scripts. One short wave: the words, then what is under them.
 */
const enter = (i: number) => ({ animationDelay: `${String(i * 50)}ms` });

/** One screen: the claim, two ways in, and the example films underneath. */
export function Hero() {
  const words = pageWords.title.split(" ");
  return (
    <section className="relative overflow-clip">
      <div
        className={`${column} relative flex flex-col items-center gap-7 pt-32 text-center sm:pt-40`}
      >
        <h1 className="max-w-[22ch] font-display text-[52px] leading-[0.96] font-bold tracking-[-0.04em] text-balance text-subtle sm:text-[80px] lg:text-[104px]">
          {words.map((w, i) => (
            <span key={i} className="hero-in inline-block whitespace-pre" style={enter(i)}>
              {i < HIGHLIGHT ? <span className="text-text">{w}</span> : w}
              {i < words.length - 1 ? " " : ""}
            </span>
          ))}
        </h1>
        <p
          className="hero-in max-w-xl text-body-lg text-pretty text-muted"
          style={enter(words.length)}
        >
          {pageWords.lead}
        </p>
        <div
          className="hero-in flex flex-wrap items-center justify-center gap-3"
          style={enter(words.length + 1)}
        >
          <Action href="#start">
            {pageWords.action} <Arrow />
          </Action>
          <Action href="#how" variant="ghost">
            How it works
          </Action>
        </div>
      </div>
      <div className="relative mt-20 pb-6 sm:mt-28">
        <FilmStrip />
        <p className={`${column} mt-4 text-center text-small text-balance text-subtle`}>
          {notAffiliated}
        </p>
      </div>
    </section>
  );
}
