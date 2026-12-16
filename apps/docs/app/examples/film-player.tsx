"use client";
import { useEffect, useRef } from "react";
import { filmPoster, filmSrc, type Film } from "../_landing/films";

/**
 * A film with its sound and controls. Coming from its own link it starts by itself, since the
 * click already asked to watch it. Opened any other way the browser may refuse, and it waits.
 */
export function FilmPlayer({ film }: { film: Film }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (location.hash === `#${film.slug}`) void ref.current?.play().catch(() => undefined);
  }, [film.slug]);
  return (
    <video
      ref={ref}
      src={filmSrc(film)}
      poster={filmPoster(film)}
      controls
      playsInline
      preload="none"
      aria-label={`The ${film.brand} film`}
      className="aspect-video w-full bg-bg object-cover"
    />
  );
}
