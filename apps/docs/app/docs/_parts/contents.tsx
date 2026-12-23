"use client";

import { useEffect, useState } from "react";

/** How far below the top of the window a section counts as the one being read: under the nav. */
const LINE = 140;

/** The section being read: the last one whose top has passed the line. */
function reading(ids: readonly string[]): string | null {
  let current: string | null = null;
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el && el.getBoundingClientRect().top <= LINE) current = id;
  }
  return current;
}

/** What this page has, beside it on wide screens. The section in view is in the text color. */
export function Contents({ items }: { items: readonly { id: string; title: string }[] }) {
  const [active, setActive] = useState<string | null>(null);
  const ids = items.map((i) => i.id).join(" ");

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setActive(reading(ids.split(" ")));
      });
    };
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
    };
  }, [ids]);

  return (
    <nav aria-label="On this page" className="sticky top-28 flex flex-col gap-2">
      <p className="text-small text-subtle">On this page</p>
      <ul className="flex flex-col">
        {items.map(({ id, title }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={active === id ? "location" : undefined}
              className={`block py-1.5 text-small border-l-2 pl-3 text-pretty transition-colors duration-(--duration-fast) ease-out hover:text-text ${
                active === id ? "border-pick text-text" : "border-border text-muted"
              }`}
            >
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
