import Link from "next/link";
import type { ReactNode } from "react";

/** Page column: wider than the docs, with the same side padding at every width. */
export const column = "mx-auto w-full max-w-[1200px] px-4 sm:px-8";

/** A large surface with a soft corner: the frame every demo on the page sits in. */
export const tile = "rounded-[20px] border border-border bg-surface sm:rounded-[28px]";

/** Headings written on the page itself, in the same display face. */
export const heading = "font-display font-bold";

/** The title of a section: the hero's own voice, one step down. */
export const title =
  "font-display text-[clamp(34px,10vw,48px)] leading-[1.02] font-bold tracking-[-0.04em] text-balance sm:text-[60px] lg:text-[80px]";

/** Pill link. `solid` is the one main action on screen; `ghost` is everything else. */
export function Action({
  href,
  children,
  variant = "solid",
}: {
  href: string;
  children: ReactNode;
  variant?: "solid" | "ghost";
}) {
  return (
    <Link href={href} className={pill(variant)}>
      {children}
    </Link>
  );
}

/** How a pill is drawn, for the ones that are buttons instead of links. */
export const pill = (variant: "solid" | "ghost") =>
  `inline-flex h-11 items-center gap-2 rounded-full px-5 text-label whitespace-nowrap transition-[transform,background-color,border-color] duration-(--duration-fast) ease-out active:scale-[0.97] ${
    variant === "solid"
      ? "bg-accent text-on-accent"
      : "border border-border-strong bg-bg text-text hover:bg-surface-raised"
  }`;

export function PlayIcon({ playing }: { playing: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      {playing ? (
        <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
      ) : (
        <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
      )}
    </svg>
  );
}

export function Arrow() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
