import Link from "next/link";
import { heading } from "../../_landing/ui";
import { things, type Href } from "./pages";
import { Thing } from "./thing";

type Step = { who: "agent" | "person"; title: string; does: string; href: Href };

const steps: Step[] = [
  {
    who: "agent",
    title: "Takes in what you gave",
    does: "Its words, colors, faces, components, pictures and videos are taken apart and kept.",
    href: "/docs/extraction",
  },
  {
    who: "person",
    title: "You say what you need",
    does: "Where you publish it, how long it is, how it sounds, who it is for. One question at a time.",
    href: "/docs/message",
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

/** From a URL to a video, as it happens: your steps say so in blue, and each is a way to its page. */
export function Path() {
  return (
    <ol className="flex flex-col border-t border-border">
      {steps.map((s) => (
        <li key={s.href} className="border-b border-border">
          <Link
            href={s.href}
            className="grid grid-cols-[66px_minmax(0,1fr)] items-center gap-x-4 py-5 transition-colors duration-(--duration-fast) ease-out hover:bg-surface sm:grid-cols-[72px_minmax(0,1fr)_auto] sm:gap-x-7"
          >
            <span className="grid justify-items-center">
              <Thing make={things[s.href]} size={66} />
            </span>
            <span className="flex flex-col gap-1.5">
              <span
                className={`${heading} text-[21px] leading-tight tracking-[-0.03em] text-text sm:text-[25px]`}
              >
                {s.title}
              </span>
              <span className="text-body text-pretty text-muted">{s.does}</span>
            </span>
            <span
              className={`w-fit rounded-full px-3 py-1 text-small max-sm:col-start-2 max-sm:mt-3 sm:mr-3 ${
                s.who === "person" ? "bg-pick text-on-pick" : "border border-border text-subtle"
              }`}
            >
              {s.who === "person" ? "You" : "Your agent"}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
