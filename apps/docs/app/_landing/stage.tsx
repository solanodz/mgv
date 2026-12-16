"use client";
import { useRef, useState } from "react";
import { BEATS, Film, Slideshow } from "./motion";
import { heading } from "./ui";
import { useClock } from "./use-clock";

/** What makes it motion graphics, each said by the beat of the film that shows it. */
const craft = [
  {
    name: "Type leads",
    text: "Your own lines, set big in your own faces. Your pictures open inside them.",
    from: BEATS.type,
    to: BEATS.color,
  },
  {
    name: "Color carries",
    text: "An accent marks the word that matters, then grows into the next ground.",
    from: BEATS.color,
    to: BEATS.act,
  },
  {
    name: "Components act",
    text: "Parts of your product are redrawn so they do what they really do.",
    from: BEATS.act,
    to: BEATS.carry,
  },
  {
    name: "Nothing cuts",
    text: "The chair starts in the headline, lands on its invoice and becomes the last scene.",
    from: BEATS.carry,
    to: BEATS.end,
  },
] as const;

const kinds = [
  { id: "motion", name: "Motion graphics" },
  { id: "slides", name: "Slideshow" },
] as const;

/**
 * The film playing beside the craft it is made with, lit while the film uses it. The same page
 * can be seen as a slideshow too, in the same time: then none of the craft lights up.
 */
export function Stage() {
  const root = useRef<HTMLDivElement>(null);
  const t = useClock(root);
  const [kind, setKind] = useState<(typeof kinds)[number]["id"]>("motion");
  // Picking a beat shifts the film to its start; it goes on playing from there.
  const [shift, setShift] = useState(0);
  const at = t === null ? BEATS.carry - 400 : (t + shift) % BEATS.end;
  const moving = kind === "motion";
  const playFrom = (ms: number) => {
    if (t !== null) setShift(BEATS.end + ms - (t % BEATS.end));
  };
  return (
    <div
      ref={root}
      className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_288px] lg:items-stretch lg:gap-10"
    >
      <div
        role="img"
        aria-label={
          moving
            ? "A short motion graphics film of a made-up page. Its headline rises with pictures opening inside it, a bar under the last word floods the frame, the pictures land on three invoices that get paid, and the picture of a red chair grows into the last scene."
            : "The same made-up page as a slideshow: a screenshot of the page, a screenshot of an invoice and the page's address, each zooming in slowly and fading to the next."
        }
        className="aspect-video w-full overflow-hidden rounded-[16px] border border-border sm:rounded-[28px]"
      >
        {moving ? <Film t={at} /> : <Slideshow t={at} />}
      </div>
      <div className="flex flex-col gap-6 lg:gap-5">
        <div
          role="group"
          aria-label="See the same page as"
          className="relative grid h-11 grid-cols-2 rounded-full border border-border bg-surface p-1"
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-accent transition-transform duration-200 ease-out motion-reduce:transition-none"
            style={{ transform: `translateX(${moving ? "0" : "100%"})` }}
          />
          {kinds.map((k) => (
            <button
              key={k.id}
              type="button"
              aria-pressed={kind === k.id}
              onClick={() => {
                if (kind === k.id) return;
                setKind(k.id);
                playFrom(0);
              }}
              className={`hit rounded-full text-label whitespace-nowrap transition-[color,transform] duration-150 ease-out active:scale-[0.97] ${kind === k.id ? "text-on-accent" : "text-muted hover:text-text"}`}
            >
              {k.name}
            </button>
          ))}
        </div>
        <ul className="flex flex-1 flex-col justify-between gap-4 lg:gap-2">
          {craft.map((c) => {
            const on = moving && at >= c.from && at < c.to;
            const k = on ? (at - c.from) / (c.to - c.from) : 0;
            return (
              <li key={c.name}>
                <button
                  type="button"
                  onClick={() => {
                    setKind("motion");
                    playFrom(c.from);
                  }}
                  className="group flex w-full gap-4 text-left transition-transform duration-150 ease-out active:scale-[0.98]"
                >
                  <span className="w-0.5 shrink-0 overflow-hidden rounded-full bg-border-strong">
                    <span
                      className="block h-full origin-top bg-text"
                      style={{ transform: `scaleY(${String(k)})` }}
                    />
                  </span>
                  <span
                    className={`flex flex-col gap-1 py-0.5 transition-opacity duration-200 ease-out ${moving ? "" : "opacity-50"}`}
                  >
                    <span
                      className={`${heading} text-[20px] leading-tight transition-colors duration-200 ease-out group-hover:text-text ${on ? "text-text" : "text-muted"}`}
                    >
                      {c.name}
                    </span>
                    <span className="text-small text-pretty text-muted">{c.text}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
