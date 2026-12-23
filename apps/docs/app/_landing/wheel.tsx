"use client";
import { type PointerEvent as Press, useEffect, useRef, useState } from "react";
import { pieces } from "./pieces";
import { sprite } from "./sprite";
import { useTheme } from "./theme-toggle";
import { Arrow, PlayIcon } from "./ui";
import { useReduced } from "./use-reduced";

const COUNT = pieces.length;
/** From one thing to the next on the wheel, in radians, and how far around they are still seen. */
const STEP = 0.2;
const SIDE = 5;
/** Seconds each one stays at the top. */
const STAY = 4.5;
/** How many pixels a thing has along its longer side. */
const PIXELS = 84;

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const wrap = (n: number) => ((n % COUNT) + COUNT) % COUNT;

/**
 * Every thing of this page on a wheel that shows from below: the one at the top says why it is
 * here. It goes on by itself until someone takes it: by dragging, by a click on another one, or
 * with the buttons.
 */
export function Wheel() {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  /** The room left for the one at the top. */
  const peak = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const reduce = useReduced();
  const [top, setTop] = useState(0);
  const [taken, setTaken] = useState(false);
  const playing = !taken && !reduce;
  /**
   * Where the wheel is and where it goes, in things from the first and past the last; how far
   * apart two are on the screen; and seconds of motion. They outlast a pause and a new theme.
   */
  const wheel = useRef({ at: 0, to: 0, apart: 1, time: 0, waited: 0, held: false });
  /** Draws again after a change, for when nothing moves by itself. */
  const wake = useRef<() => void>(() => undefined);

  useEffect(() => {
    const room = stage.current;
    const el = canvas.current;
    const place = peak.current;
    const pen = el?.getContext("2d");
    if (!room || !el || !place || !pen) return;
    const own = wheel.current;
    const light = theme === "light";
    /** When each one that is on the wheel came to the top. */
    const tops = new Map<number, number>();
    const sprites = new Map<number, ReturnType<typeof sprite>>();
    let [w, h, dense, frame, last] = [0, 0, 1, 0, 0];
    let seen = false;

    const draw = () => {
      const phone = w < 640;
      const size = phone ? w * 0.34 : 176;
      const radius = phone ? w * 1.5 : 900;
      own.apart = radius * STEP;
      const middle = { x: w / 2, y: place.offsetTop + place.offsetHeight / 2 + radius };
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, el.width, el.height);
      pen.imageSmoothingEnabled = false;
      const near = Math.round(own.at);
      for (const n of tops.keys()) if (Math.abs(n - near) > SIDE) tops.delete(n);
      for (let n = near - SIDE; n <= near + SIDE; n++) {
        const turn = (n - own.at) * STEP;
        const x = middle.x + Math.sin(turn) * radius;
        const y = middle.y - Math.cos(turn) * radius;
        if (x < -size || x > w + size || y > h + size) continue;
        const i = wrap(n);
        const it = sprites.get(i) ?? sprite(pieces[i]?.make ?? "player", PIXELS);
        sprites.set(i, it);
        // Each comes up looking like itself, and does what it does from the top on.
        const since = tops.get(n) ?? own.time;
        if (n === near) tops.set(n, since);
        it.paint(reduce ? it.rest : it.rest + own.time - since, light);
        const k = clamp(1 - Math.abs(n - own.at));
        const close = k * k * (3 - 2 * k);
        // At the top each of its pixels is whole pixels of the screen.
        const full = Math.max(1, Math.round((size * dense) / PIXELS));
        const unit = full * (0.6 + 0.4 * close);
        pen.setTransform(1, 0, 0, 1, Math.round(x * dense), Math.round(y * dense));
        pen.rotate(turn);
        // They are gone before the lower edge can cut them.
        pen.globalAlpha = (0.4 + 0.6 * close) * clamp(SIDE - Math.abs(n - own.at));
        pen.drawImage(
          it.el,
          Math.round((-it.w * unit) / 2),
          Math.round((-it.h * unit) / 2),
          it.w * unit,
          it.h * unit,
        );
      }
      pen.globalAlpha = 1;
    };
    const tick = (ms: number) => {
      frame = 0;
      const dt = last ? Math.min(0.05, (ms - last) / 1000) : 0;
      last = ms;
      own.time += dt;
      if (playing && !own.held) {
        own.waited += dt;
        if (own.waited > STAY) {
          own.waited = 0;
          own.to = Math.round(own.to) + 1;
        }
      }
      const left = own.to - own.at;
      own.at = reduce || Math.abs(left) < 0.0015 ? own.to : own.at + left * (1 - Math.exp(-dt * 7));
      setTop(wrap(Math.round(own.at)));
      draw();
      if (!reduce) again();
      else last = 0;
    };
    const again = () => {
      if (!frame && seen) frame = requestAnimationFrame(tick);
    };
    wake.current = again;

    const fit = new ResizeObserver(() => {
      dense = Math.min(window.devicePixelRatio, 2);
      w = room.clientWidth;
      h = room.clientHeight;
      el.width = Math.round(w * dense);
      el.height = Math.round(h * dense);
      draw();
    });
    fit.observe(room);
    const watch = new IntersectionObserver((entries) => {
      seen = entries.at(-1)?.isIntersecting ?? false;
      if (seen) again();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
        last = 0;
      }
    });
    watch.observe(room);
    return () => {
      cancelAnimationFrame(frame);
      fit.disconnect();
      watch.disconnect();
    };
  }, [playing, reduce, theme]);

  const go = (by: number) => {
    setTaken(true);
    wheel.current.to = Math.round(wheel.current.to) + by;
    wake.current();
  };

  /** Takes hold of the wheel. One that is let go where it was taken was a click on a thing. */
  const hold = (e: Press<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const own = wheel.current;
    const el = e.currentTarget;
    const from = { x: e.clientX, to: own.to };
    let moved = false;
    const move = (ev: PointerEvent) => {
      const far = ev.clientX - from.x;
      moved ||= Math.abs(far) > 5;
      if (!moved) return;
      own.held = true;
      own.to = from.to - far / own.apart;
      wake.current();
    };
    const end = (ev: PointerEvent) => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
      own.held = false;
      if (moved) go(0);
      else if (ev.type === "pointerup") {
        const box = el.getBoundingClientRect();
        const by = Math.round((ev.clientX - box.left - box.width / 2) / own.apart);
        if (by) go(by);
      }
    };
    el.setPointerCapture(e.pointerId);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  };

  const piece = pieces[top];
  const button =
    "grid size-11 cursor-pointer place-items-center rounded-md text-muted transition-colors duration-(--duration-fast) ease-out hover:text-text";
  return (
    <section
      id="pieces"
      aria-labelledby="pieces-title"
      className="relative flex min-h-[112svh] flex-col justify-center overflow-clip py-28 sm:py-36"
    >
      <div
        ref={stage}
        onPointerDown={hold}
        className="absolute inset-0 cursor-grab touch-pan-y select-none active:cursor-grabbing"
      >
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
      </div>
      <h2
        id="pieces-title"
        className="pointer-events-none relative mb-6 px-4 text-center font-display text-[clamp(30px,3.9vw,58px)] sm:mb-16 leading-[0.96] font-bold tracking-[-0.045em] text-balance text-text"
      >
        Why each piece is here
      </h2>
      <div ref={peak} aria-hidden="true" className="h-60 sm:h-72" />
      <div className="pointer-events-none relative flex flex-col items-center gap-6 px-4 text-center">
        <div aria-live={playing ? "off" : "polite"} className="flex flex-col items-center gap-3">
          <p className="font-display text-[clamp(26px,2.6vw,38px)] leading-none font-bold tracking-[-0.035em] text-text">
            {piece?.name}
          </p>
          <p className="min-h-[4lh] max-w-[52ch] text-body-lg text-balance text-muted sm:min-h-[2lh]">
            {piece?.why}
          </p>
        </div>
        <div className="pointer-events-auto flex">
          <button
            type="button"
            aria-label="Previous piece"
            onClick={() => {
              go(-1);
            }}
            className={`${button} [&_svg]:-scale-x-100`}
          >
            <Arrow />
          </button>
          {!reduce && (
            <button
              type="button"
              aria-label={playing ? "Stop the wheel" : "Turn the wheel"}
              onClick={() => {
                wheel.current.waited = STAY;
                setTaken(playing);
              }}
              className={button}
            >
              <PlayIcon playing={playing} />
            </button>
          )}
          <button
            type="button"
            aria-label="Next piece"
            onClick={() => {
              go(1);
            }}
            className={button}
          >
            <Arrow />
          </button>
        </div>
      </div>
    </section>
  );
}
