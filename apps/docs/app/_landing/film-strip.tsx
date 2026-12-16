"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { filmLoop, filmPoster, films, type Film } from "./films";
import { Arrow } from "./ui";
import { useReduced } from "./use-reduced";

/** Each film sits at its own height, so the row reads as a loose wall, not a grid. */
const offsets = ["mt-14", "mt-0", "mt-24", "mt-6", "mt-16", "mt-2", "mt-20"];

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
      aria-label={`A film made from ${film.page}`}
      className="aspect-video w-full rounded-[16px] border border-border bg-surface object-cover sm:rounded-[20px]"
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

/**
 * The example films, drifting slowly under the hero. The row holds every film twice and
 * moves by exactly one set, so the loop has no seam. It fades out on both sides through a mask, so
 * whatever light is behind it shows whole, and it is clipped by its own box, so the page never scrolls sideways. Hovering holds it still.
 */
export function FilmStrip() {
  const reduce = useReduced();
  const row = [...films, ...films];
  return (
    <div className="relative flex flex-col items-center gap-12">
      <div className="film-carousel relative w-full overflow-hidden py-2 [mask-image:linear-gradient(to_right,transparent,black_20%,black_80%,transparent)]">
        <ul
          className="flex w-max items-start max-lg:[zoom:0.75] max-sm:[zoom:0.5]"
          style={
            reduce
              ? { transform: "translateX(-12%)" }
              : { animation: "film-drift 55s linear infinite" }
          }
        >
          {row.map((f, i) => (
            <li
              key={`${f.slug}-${String(i)}`}
              aria-hidden={i >= films.length ? true : undefined}
              className={`w-[480px] shrink-0 pr-5 ${offsets[i % films.length] ?? ""}`}
            >
              <Clip film={f} />
            </li>
          ))}
        </ul>
      </div>
      <SeeExamples />
    </div>
  );
}
