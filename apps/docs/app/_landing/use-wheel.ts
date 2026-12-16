"use client";
import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

/** How long the wheel takes to stop under a pointer, and to pick up again. */
const BRAKE_MS = 450;
/** How long it coasts after being thrown. */
const COAST_MS = 1400;
/** How far a press travels before it is a drag and no longer a click. */
const DRAG_PX = 6;
/** The fastest throw, in px per ms, so a hard flick can still be followed by eye. */
const MAX_THROW = 4;
/** Full turns kept behind the wheel, so it can be turned back without reaching its start. */
const TURNS_BEHIND = 10;

type Press = {
  id: number;
  x: number;
  /** Where the animation was when the press became a drag; undefined until then. */
  from?: number;
  /** The last moments of the drag, which give the speed it is let go at. */
  trail: { x: number; at: number }[];
};

/**
 * Drives the wheel of films. The turn itself is one CSS animation; this changes its speed and its
 * place, so everything that moves the wheel, a pointer over it, a throw or a key, is the same turn.
 */
export function useWheel(reduce: boolean) {
  const wheel = useRef<HTMLUListElement>(null);
  const frame = useRef(0);
  const press = useRef<Press>(undefined);
  const dragged = useRef(false);
  const byKey = useRef(false);
  /** The speed the wheel is going to: 0 stopped, 1 its own pace. */
  const goal = useRef(1);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
    },
    [],
  );

  // Which half of the rim is in view, so the cards' order never breaks where it can be seen.
  useEffect(() => {
    const el = wheel.current;
    if (!el) return;
    const cards = [...el.children];
    const io = new IntersectionObserver((entries) => {
      const seen = entries.findLast((e) => e.isIntersecting);
      if (!seen) return;
      const all = 360 / (parseFloat(getComputedStyle(el).getPropertyValue("--deg")) || 9);
      const n = cards.indexOf(seen.target);
      el.toggleAttribute("data-far", n >= all / 4 && n < (all * 3) / 4);
    });
    for (const c of cards) io.observe(c);
    return () => {
      io.disconnect();
    };
  }, []);

  const turn = () => {
    const anim = wheel.current?.getAnimations()[0];
    const round = anim?.effect?.getComputedTiming().duration;
    return anim && typeof round === "number" ? { anim, round } : undefined;
  };
  const place = (anim: Animation, round: number, at: number) => {
    anim.currentTime = (((at % round) + round) % round) + TURNS_BEHIND * round;
  };
  /** One of the wheel's measures, which the stylesheet sets for each width. */
  const size = (name: "--deg" | "--pitch") =>
    wheel.current ? parseFloat(getComputedStyle(wheel.current).getPropertyValue(name)) || 1 : 1;
  /** The time the wheel takes to carry a film one px along the rim. */
  const msPerPx = (round: number) => (round * size("--deg")) / (360 * size("--pitch"));

  /** Eases the speed instead of cutting it, from whatever speed the wheel has. */
  const ease = (to: number, ms = BRAKE_MS, start?: number) => {
    const t = turn();
    if (!t || reduce) return;
    cancelAnimationFrame(frame.current);
    goal.current = to;
    const from = start ?? t.anim.playbackRate;
    let began: number | undefined;
    const step = (now: number) => {
      began ??= now;
      const k = Math.min(1, (now - began) / ms);
      t.anim.playbackRate = from + (to - from) * (1 - (1 - k) ** 3);
      if (k < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  const release = (e: PointerEvent<HTMLElement>, thrown: boolean) => {
    const p = press.current;
    if (p?.id !== e.pointerId) return;
    press.current = undefined;
    delete e.currentTarget.dataset["dragging"];
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const over = e.pointerType === "mouse" && wheel.current?.contains(under) === true;
    const rest = over ? 0 : 1;
    const t = turn();
    const first = p.trail.find((s) => e.timeStamp - s.at < 80);
    if (!t || p.from === undefined || !thrown || !first) {
      ease(rest);
      return;
    }
    const speed = (e.clientX - first.x) / Math.max(1, e.timeStamp - first.at);
    const v = Math.min(MAX_THROW, Math.max(-MAX_THROW, speed));
    // The wheel runs to the left, so a throw to the right turns it back.
    ease(rest, COAST_MS, -v * msPerPx(t.round));
  };

  /** Only the films stop the wheel, not the room around them: the list itself has no size. */
  const rim = {
    onPointerEnter: (e: PointerEvent<HTMLElement>) => {
      // Let go over a film, a throw is already on its way to a stop and keeps its glide.
      if (e.pointerType === "mouse" && !press.current && goal.current !== 0) ease(0);
    },
    onPointerLeave: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === "mouse" && !press.current && goal.current !== 1) ease(1);
    },
  };

  const arc = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || press.current) return;
      dragged.current = false;
      press.current = { id: e.pointerId, x: e.clientX, trail: [] };
      ease(0, 120);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const p = press.current;
      const t = turn();
      if (p?.id !== e.pointerId || !t) return;
      if (p.from === undefined) {
        if (Math.abs(e.clientX - p.x) < DRAG_PX) return;
        cancelAnimationFrame(frame.current);
        if (!reduce) t.anim.playbackRate = 0;
        // From here the film stays under the finger, without the jump of the first px.
        p.x = e.clientX;
        p.from = Number(t.anim.currentTime ?? 0);
        dragged.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.dataset["dragging"] = "";
      }
      p.trail = [...p.trail.slice(-12), { x: e.clientX, at: e.timeStamp }];
      place(t.anim, t.round, p.from - (e.clientX - p.x) * msPerPx(t.round));
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      release(e, true);
    },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => {
      release(e, false);
    },
    /** A drag ends over some film, and it must not open it. */
    onClickCapture: (e: MouseEvent<HTMLElement>) => {
      if (!dragged.current) return;
      dragged.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };

  return {
    wheel,
    rim,
    arc,
    /** Stops the wheel with the film at `i` on top, for the one a key has reached. */
    bring: (i: number) => {
      const t = turn();
      if (!t) return;
      byKey.current = true;
      ease(0);
      place(t.anim, t.round, ((i * size("--deg")) / 360) * t.round);
    },
    leave: () => {
      if (!byKey.current) return;
      byKey.current = false;
      ease(1);
    },
  };
}
