"use client";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { filmPoster, films, filmSrc, type Film } from "./films";
import { Action, Arrow } from "./ui";

/** Each film sits at its own height, so the row reads as a loose wall, not a grid. */
const offsets = ["mt-14", "mt-0", "mt-24", "mt-6", "mt-16", "mt-2", "mt-20"];

/** A film playing on loop, without sound, only while it is on screen. */
function Clip({ film }: { film: Film }) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotion();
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
      src={filmSrc(film)}
      poster={filmPoster(film)}
      muted
      loop
      playsInline
      preload="metadata"
      aria-label={`A film made from ${film.page}`}
      className="aspect-video w-full rounded-[16px] border border-border bg-surface object-cover sm:rounded-[20px]"
    />
  );
}

/**
 * The example films, drifting slowly under the hero. The row holds every film twice and
 * moves by exactly one set, so the loop has no seam. It fades out on both sides through a mask, so
 * whatever light is behind it shows whole, and it is clipped by its own box, so the page never scrolls sideways. Hovering holds it still.
 */
export function FilmStrip() {
  const reduce = useReducedMotion();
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
      <Action href="/examples" variant="ghost">
        See examples <Arrow />
      </Action>
    </div>
  );
}
