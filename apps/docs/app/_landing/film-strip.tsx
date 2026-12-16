"use client";
import Link from "next/link";
import { useEffect, useRef, type CSSProperties } from "react";
import { filmLoop, filmPoster, films, type Film } from "./films";
import { Arrow } from "./ui";
import { useReduced } from "./use-reduced";
import { useWheel } from "./use-wheel";

/** A film playing on loop, without sound, only while it is on screen. */
function Clip({ film }: { film: Film }) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduce = useReduced();
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (reduce) {
      v.pause();
      return;
    }
    const io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) void v.play().catch(() => undefined);
      else v.pause();
    });
    io.observe(v);
    return () => {
      io.disconnect();
    };
  }, [reduce]);
  return (
    <video
      ref={ref}
      src={filmLoop(film)}
      poster={filmPoster(film)}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      className="aspect-video w-full rounded-[14px] bg-surface object-cover shadow-[0_0_0_1px_var(--border),-16px_10px_20px_-16px_rgb(14_14_12/0.35)] sm:rounded-[20px]"
    />
  );
}

/**
 * The way to every film: a large pill in ink, its arrow in a circle. Under a pointer the circle
 * opens until it is the whole pill, and the arrow grows. The label is drawn twice, once on each
 * ground, so it changes ink exactly where the circle's edge passes.
 */
function SeeExamples() {
  const label =
    "flex h-full items-center pr-20 pl-8 font-display text-[22px] leading-none font-bold whitespace-nowrap";
  return (
    <Link
      href="/examples"
      className="group relative block h-16 overflow-hidden rounded-full bg-accent text-on-accent ring-1 ring-accent transition-transform duration-150 ease-out active:scale-[0.97]"
    >
      <span className={label}>See examples</span>
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-on-accent text-accent transition-[clip-path] duration-300 ease-out [clip-path:circle(24px_at_calc(100%-32px)_50%)] group-hover:duration-600 group-hover:[clip-path:circle(120%_at_calc(100%-32px)_50%)] group-focus-visible:[clip-path:circle(120%_at_calc(100%-32px)_50%)] motion-reduce:transition-none"
      >
        <span className={label}>See examples</span>
        <span className="absolute top-2 right-2 grid size-12 place-items-center">
          <span className="transition-transform duration-300 ease-out group-hover:scale-[1.7] group-focus-visible:scale-[1.7] motion-reduce:transition-none">
            <Arrow />
          </span>
        </span>
      </span>
    </Link>
  );
}

/** Rounds of the films on the rim: forty cards, nine degrees apart, close the whole wheel. */
const ROUNDS = 5;

/**
 * The example films, small, riding the rim of a very large wheel under the hero. The rim is
 * full, so it turns without a seam. It slows to a stop when a pointer is on a film, can be
 * dragged and thrown, and each film leads to its own place in the examples. From the keyboard, the
 * wheel turns to the film that has the focus. The fade on both sides is a mask, so it works on any
 * ground.
 */
export function FilmStrip() {
  const { wheel, rim, arc, bring, leave } = useWheel(useReduced());

  return (
    <div className="relative flex flex-col items-center">
      <div
        className="film-arc relative w-full overflow-clip [mask-image:linear-gradient(to_right,transparent,black_18%,black_82%,transparent)]"
        {...arc}
      >
        <ul ref={wheel} {...rim} className="film-wheel" onBlur={leave}>
          {Array.from({ length: ROUNDS * films.length }, (_, n) => {
            const film = films[n % films.length];
            if (!film) return null;
            // One round is read and reached by keyboard; the others only fill the rim.
            const main = n < films.length;
            return (
              <li
                key={n}
                aria-hidden={main ? undefined : true}
                style={{ "--at": n } as CSSProperties}
              >
                <Link
                  href={`/examples#${film.slug}`}
                  draggable={false}
                  tabIndex={main ? undefined : -1}
                  aria-label={`Watch the ${film.brand} film`}
                  onFocus={(e) => {
                    if (main && e.currentTarget.matches(":focus-visible")) bring(n);
                  }}
                  className="group relative block rounded-[14px] transition-transform duration-200 ease-out active:scale-[0.98] sm:rounded-[20px]"
                >
                  <Clip film={film} />
                  {/* Over a video, so its ink and its ground are the same in both themes. */}
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 grid place-items-center rounded-[inherit] bg-[rgb(14_14_12/0.68)] font-display text-[26px] leading-none font-bold tracking-[-0.03em] text-[#f7f6f2] opacity-0 transition-opacity duration-200 ease-out group-focus-visible:opacity-100 sm:text-[44px] [@media(hover:hover)]:group-hover:opacity-100"
                  >
                    {film.brand}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
      <SeeExamples />
    </div>
  );
}
