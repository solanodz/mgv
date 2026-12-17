"use client";
import { useRef, useState, type ReactNode } from "react";
import { Blocks } from "./blocks";
import { BEATS, Film, Slideshow } from "./motion";
import { heading, title } from "./ui";
import { useClock } from "./use-clock";

/** What makes it motion graphics, each said by the beat of the film that shows it. */
const craft = [
  {
    name: "Type leads",
    text: "Your own lines, set big in your own faces.",
    from: BEATS.type,
    to: BEATS.color,
  },
  {
    name: "Color carries",
    text: "An accent grows into the next ground.",
    from: BEATS.color,
    to: BEATS.act,
  },
  {
    name: "Components act",
    text: "Your product does what it really does.",
    from: BEATS.act,
    to: BEATS.carry,
  },
  {
    name: "Nothing cuts",
    text: "The chair goes from headline to last scene.",
    from: BEATS.carry,
    to: BEATS.end,
  },
] as const;

/** A name inside the title that is also the way to see it. */
function Kind({ on, pick, children }: { on: boolean; pick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={pick}
      className={`cursor-pointer text-left underline decoration-[0.05em] underline-offset-[0.14em] transition-[color,text-decoration-color] duration-200 ease-out ${
        on
          ? "text-text decoration-transparent"
          : "text-subtle decoration-border-strong hover:text-text hover:decoration-text"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * The film, as large as the page, under a title that is its own switch: pressing "a slideshow"
 * shows the same page as one. Its four beats run below it like a track.
 */
export function Stage() {
  const root = useRef<HTMLDivElement>(null);
  const t = useClock(root);
  const [moving, setMoving] = useState(true);
  // Picking a beat shifts the film to its start; it goes on playing from there.
  const [shift, setShift] = useState(0);
  const [take, setTake] = useState(0);
  const at = t === null ? BEATS.carry - 400 : (t + shift) % BEATS.end;
  const beat = craft.findIndex((c) => at >= c.from && at < c.to);
  const playFrom = (ms: number, motion: boolean) => {
    setMoving(motion);
    setTake((n) => n + 1);
    if (t !== null) setShift(BEATS.end + ms - (t % BEATS.end));
  };
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      {/* One line on a wide screen, so the film under it is whole on the same screen. */}
      <div className="flex items-center justify-between gap-6">
        <h2 className={`${title} xl:!text-[66px] xl:whitespace-nowrap`}>
          <Kind
            on={moving}
            pick={() => {
              playFrom(0, true);
            }}
          >
            Motion graphics,
          </Kind>{" "}
          <span className="text-subtle">not</span>{" "}
          <Kind
            on={!moving}
            pick={() => {
              playFrom(0, false);
            }}
          >
            a slideshow.
          </Kind>
        </h2>
        {/* It says which of the two is on: one plays, the other is a still. */}
        <Blocks
          shape={moving ? "play" : "pause"}
          // Each beat of the film is felt in it.
          pulse={moving ? take * craft.length + beat + 1 : 0}
          className="-my-6 w-28 max-sm:hidden lg:w-36"
        />
      </div>
      <div
        ref={root}
        role="img"
        aria-label={
          moving
            ? "A short motion graphics film of a made-up page. Its headline rises with pictures opening inside it, a bar under the last word floods the frame, the pictures land on three invoices that get paid, and the picture of a red chair grows into the last scene."
            : "The same made-up page as a slideshow: a screenshot of the page, a screenshot of an invoice and the page's address, each zooming in slowly and fading to the next."
        }
        className="relative aspect-video w-full overflow-hidden rounded-[16px] after:absolute after:inset-0 after:rounded-[inherit] after:shadow-[inset_0_0_0_1px_var(--border)] sm:rounded-[28px]"
      >
        {moving ? <Film t={at} /> : <Slideshow t={at} />}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-6 lg:grid-cols-4">
        {craft.map((c) => {
          const on = moving && at >= c.from && at < c.to;
          const k = on ? (at - c.from) / (c.to - c.from) : moving && at >= c.to ? 1 : 0;
          return (
            <li key={c.name}>
              <button
                type="button"
                onClick={() => {
                  playFrom(c.from, true);
                }}
                className="group flex w-full cursor-pointer flex-col gap-3 text-left transition-transform duration-150 ease-out active:scale-[0.98]"
              >
                <span className="h-1 w-full overflow-hidden rounded-full bg-border-strong">
                  <span
                    className="block h-full origin-left rounded-full bg-text"
                    style={{ transform: `scaleX(${String(k)})` }}
                  />
                </span>
                <span
                  className={`${heading} text-[20px] leading-tight transition-colors duration-200 ease-out group-hover:text-text sm:text-[24px] ${on ? "text-text" : "text-subtle"}`}
                >
                  {c.name}
                </span>
                <span className="text-small text-pretty text-muted sm:text-body">{c.text}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
