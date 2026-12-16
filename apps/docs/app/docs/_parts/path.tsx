import Link from "next/link";
import type { Href } from "./pages";

type Step = { who: "agent" | "person"; title: string; does: string; href: Href };

const steps: Step[] = [
  {
    who: "agent",
    title: "Reads your page",
    does: "Its words, colors, faces, components, pictures and videos are taken apart and kept.",
    href: "/docs/extraction",
  },
  {
    who: "person",
    title: "You pick what the film says",
    does: "From two or three readings of your page, each in one sentence you can rewrite.",
    href: "/docs/message",
  },
  {
    who: "person",
    title: "You pick what it's made of",
    does: "From everything on your page that a film can show. What you leave out stays out.",
    href: "/docs/material",
  },
  {
    who: "person",
    title: "You pick its story",
    does: "From two storyboards. Move, remove or rewrite the beats of the one you keep.",
    href: "/docs/story",
  },
  {
    who: "person",
    title: "You pick how each beat moves",
    does: "From sketches already playing: two or three for every beat, and two or three endings.",
    href: "/docs/sketches",
  },
  {
    who: "agent",
    title: "Writes the film",
    does: "As code, from the sketches you picked, each beat handing on to the next.",
    href: "/docs/film",
  },
  {
    who: "agent",
    title: "Plays it and measures it",
    does: "What breaks a rule goes back to be fixed. You see the draft once it is clean.",
    href: "/docs/checks",
  },
  {
    who: "person",
    title: "You approve it",
    does: "Ask for changes as often as you like. The final video renders after your yes.",
    href: "/docs/render",
  },
];

/** From a URL to a video, as it happens: your steps marked in red, each a way to its page. */
export function Path() {
  return (
    <ol className="-mx-4 flex flex-col">
      {steps.map((s, i) => (
        <li key={s.href} className="relative">
          <Link
            href={s.href}
            className="group grid grid-cols-[12px_minmax(0,1fr)] gap-x-4 rounded-[16px] px-4 py-3.5 transition-colors duration-(--duration-fast) ease-out hover:bg-surface"
          >
            <span
              aria-hidden="true"
              className={`mt-[7px] size-3 rounded-full ${
                s.who === "person" ? "bg-pop" : "border-2 border-border-strong"
              }`}
            />
            <span className="flex flex-col gap-0.5">
              <span className="text-body-lg text-text">{s.title}</span>
              <span className="text-body text-pretty text-muted">{s.does}</span>
            </span>
          </Link>
          {i < steps.length - 1 && (
            <span
              aria-hidden="true"
              className="absolute top-[40px] -bottom-[14px] left-[21.5px] w-px bg-border"
            />
          )}
        </li>
      ))}
    </ol>
  );
}
