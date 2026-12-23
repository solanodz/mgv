"use client";
import { motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import Link from "next/link";
import { useRef } from "react";
import { filmLoop, filmPoster, films, notAffiliated, type Film } from "./films";
import { useReduced } from "./use-reduced";

/** A brand's name, with its film opening beside it as the line crosses the middle of the screen. */
function Row({ film, flip }: { film: Film; flip: boolean }) {
  const row = useRef<HTMLLIElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const reduce = useReduced();
  const { scrollYProgress } = useScroll({ target: row, offset: ["start end", "end start"] });
  /** 1 in the middle of the screen, 0 some lines away from it. */
  const near = useTransform(() => {
    if (reduce) return 1;
    const k = Math.min(1, Math.max(0, 1.12 - Math.abs(scrollYProgress.get() - 0.5) * 4.2));
    return k * k * (3 - 2 * k);
  });
  const width = useTransform(() => `${(near.get() * 1.62).toFixed(4)}em`);
  const opacity = useTransform(() => 0.5 + near.get() * 0.5);
  const on = useTransform(() => near.get() > 0.12);
  useMotionValueEvent(on, "change", (v) => {
    if (v && !reduce) void video.current?.play().catch(() => undefined);
    else video.current?.pause();
  });
  return (
    <li ref={row}>
      <Link
        href={`/examples#${film.slug}`}
        className={`flex items-center justify-center py-[0.06em] whitespace-nowrap ${flip ? "flex-row-reverse" : ""}`}
      >
        <motion.span style={{ opacity }}>{film.brand}</motion.span>
        <motion.span
          aria-hidden="true"
          className={`relative block h-[0.92em] overflow-hidden rounded-[0.1em] bg-surface-raised ${flip ? "mr-[0.14em]" : "ml-[0.14em]"}`}
          style={{ width }}
        >
          <video
            ref={video}
            src={filmLoop(film)}
            poster={filmPoster(film)}
            muted
            loop
            playsInline
            preload="none"
            className="absolute top-0 left-1/2 h-full w-[1.64em] max-w-none -translate-x-1/2 object-cover"
          />
        </motion.span>
      </Link>
    </li>
  );
}

/** The example films, as a list of names to scroll through. */
export function Showreel() {
  return (
    <section
      id="films"
      aria-labelledby="films-title"
      className="flex flex-col items-center gap-14 px-4 py-28 text-center sm:gap-20 sm:py-44"
    >
      <h2 id="films-title" className="text-body-lg text-muted">
        Eight pages, eight films
      </h2>
      <ul className="font-display text-[11.500vw] leading-none font-bold tracking-[-0.045em] text-text sm:text-[10.500vw]">
        {films.map((f, i) => (
          <Row key={f.slug} film={f} flip={i % 2 === 1} />
        ))}
      </ul>
      <p className="max-w-[70ch] text-small text-pretty text-subtle">{notAffiliated}</p>
    </section>
  );
}
