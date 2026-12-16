"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Logo } from "./logo";
import { LOGO_GRID, LOGO_REST } from "./logo-cells";
import { useReduced } from "./use-reduced";

const TURN = Math.PI * 2;
/** How fast the mark catches up with the pointer: the time, in ms, to cover two thirds of the way. */
const FOLLOW_MS = 110;
/** How far around the pointer the cells swell, in cells. */
const REACH = 2.4;

type Pose = {
  /** Where the light comes from. */
  angle: number;
  /** The pointer, in cells from the top left corner. */
  x: number;
  y: number;
  /** How much the cells feel the pointer, 0 to 1. */
  near: number;
};

const rest: Pose = { angle: LOGO_REST, x: LOGO_GRID / 2, y: LOGO_GRID / 2, near: 0 };

/** The shortest way round from one angle to another. */
const arc = (from: number, to: number) => {
  const d = (((to - from) % TURN) + TURN) % TURN;
  return d > TURN / 2 ? d - TURN : d;
};

/**
 * The mark under a pointer. Its light comes from wherever the pointer is, so the three colors
 * turn to follow it, and the cells around the pointer swell until they touch. A press sends the
 * light once around. Left alone, it goes back to rest.
 */
export function LiveLogo({ size, className }: { size: number; className?: string }) {
  const reduce = useReduced();
  const [pose, setPose] = useState(rest);
  const now = useRef(rest);
  const goal = useRef(rest);
  const frame = useRef(0);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
    },
    [],
  );

  const go = (to: Pose) => {
    if (reduce) return;
    goal.current = to;
    if (frame.current) return;
    let last: number | undefined;
    const step = (t: number) => {
      const k = 1 - Math.exp(-(last === undefined ? 16 : t - last) / FOLLOW_MS);
      last = t;
      const a = now.current;
      const g = goal.current;
      const next = {
        angle: a.angle + (g.angle - a.angle) * k,
        x: a.x + (g.x - a.x) * k,
        y: a.y + (g.y - a.y) * k,
        near: a.near + (g.near - a.near) * k,
      };
      const there =
        Math.abs(g.angle - next.angle) < 0.004 &&
        Math.abs(g.near - next.near) < 0.004 &&
        Math.hypot(g.x - next.x, g.y - next.y) < 0.01;
      now.current = there ? g : next;
      setPose(now.current);
      frame.current = there ? 0 : requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  const under = (e: PointerEvent<HTMLElement>): Pose => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * LOGO_GRID;
    const y = ((e.clientY - box.top) / box.height) * LOGO_GRID;
    const dx = x - LOGO_GRID / 2;
    const dy = y - LOGO_GRID / 2;
    // At the very center there is no direction to point in, so the light stays where it was going.
    const from = goal.current.angle;
    const angle = Math.hypot(dx, dy) < 0.4 ? from : from + arc(from, Math.atan2(dy, dx));
    return { angle, x, y, near: 1 };
  };
  const home = () => {
    const from = goal.current.angle;
    go({ ...goal.current, angle: from + arc(from, LOGO_REST), near: 0 });
  };

  return (
    <span
      aria-hidden="true"
      className={`block shrink-0 ${className ?? ""}`}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        const at = under(e);
        // It wakes up where the pointer came in, instead of sliding over from the last place.
        if (now.current.near < 0.05) now.current = { ...now.current, x: at.x, y: at.y };
        go(at);
      }}
      onPointerMove={(e) => {
        if (e.pointerType === "mouse") go(under(e));
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") home();
      }}
      onPointerDown={() => {
        go({ ...goal.current, angle: goal.current.angle + TURN });
      }}
    >
      <Logo
        size={size}
        className="!size-full"
        angle={pose.angle}
        swell={
          pose.near > 0
            ? (x, y) =>
                pose.near * Math.max(0, 1 - Math.hypot(x + 0.5 - pose.x, y + 0.5 - pose.y) / REACH)
            : undefined
        }
      />
    </span>
  );
}
