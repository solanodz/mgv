import type { ReactNode } from "react";

/**
 * A panel pushed into a card's bottom-right corner: it starts at the card's padding, runs past
 * the right and bottom edges, and sinks under the card's own color on both. It is a picture of
 * the tool at work, so its text can't be selected.
 */
export function Bleed({
  className = "h-48",
  children,
}: {
  /** The visible window's height. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`relative overflow-hidden select-none ${className}`}>
      <div className="absolute top-0 left-5 w-[calc(100%+3rem)] sm:left-6">{children}</div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-surface to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-1/3 bg-linear-to-l from-surface to-transparent"
      />
    </div>
  );
}
