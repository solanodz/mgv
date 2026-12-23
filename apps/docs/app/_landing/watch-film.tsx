"use client";
import { useRef } from "react";
import { pill, PlayIcon } from "./ui";

/** This page's own film: its words, its wheel of films and its three colors, in 37 seconds. */
const FILM = { src: "/films/mgv.mp4", poster: "/films/mgv.webp", length: "0:37" };

/**
 * The way to watch this page as a film. It opens over the page, as large as the screen lets it,
 * and starts with its sound: the press already asked for it. Closing it, by its button, Escape or
 * a press outside the film, stops it where it is.
 */
export function WatchFilm() {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          void video.current?.play().catch(() => undefined);
        }}
        className={`${pill("ghost")} cursor-pointer`}
      >
        <PlayIcon playing={false} /> Watch the film
      </button>
      <dialog
        ref={dialog}
        aria-label="Cutside, the film"
        className="film-dialog"
        onClose={() => video.current?.pause()}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        {/* Over a dark ground in both themes, so its ink is the same in both. */}
        <div className="flex flex-col gap-3 text-[#ffffff]">
          <div className="flex items-center justify-between gap-4 pl-1">
            <p className="flex items-baseline gap-3 text-label">
              This page, as a film
              <span className="font-mono text-small text-[#ffffff]/60 tabular-nums">
                {FILM.length}
              </span>
            </p>
            <button
              type="button"
              aria-label="Close the film"
              onClick={() => dialog.current?.close()}
              className="grid size-10 cursor-pointer place-items-center rounded-full bg-[#ffffff]/10 transition-[transform,background-color] duration-(--duration-fast) ease-out hover:bg-[#ffffff]/20 active:scale-[0.94]"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <video
            ref={video}
            src={FILM.src}
            poster={FILM.poster}
            controls
            playsInline
            preload="none"
            aria-label="The Cutside film, 37 seconds, with sound"
            className="aspect-video w-full rounded-[14px] bg-[#000000] object-cover shadow-[0_0_0_1px_rgb(255_255_255/0.16)] sm:rounded-[24px]"
          />
        </div>
      </dialog>
    </>
  );
}
