import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./logo";

/** Page column: wider than the docs, with the same side padding at every width. */
export const column = "mx-auto w-full max-w-[1200px] px-4 sm:px-8";

/** A large surface with a soft corner: the frame every demo on the page sits in. */
export const tile = "rounded-[20px] border border-border bg-surface sm:rounded-[28px]";

/**
 * Sets a library item in the display face. The items ask for `--font-sans`, so pointing that
 * variable at the display font inside a wrapper is enough; plain text around it is not affected.
 */
export const displayFace = "[--font-sans:var(--font-display)]";

/** Headings written on the page itself, in the same display face. */
export const heading = "font-display font-bold";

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
    <Link
      href={href}
      className={`inline-flex h-11 items-center gap-2 rounded-full px-5 text-label whitespace-nowrap transition-[transform,background-color,border-color] duration-(--duration-fast) ease-out active:scale-[0.97] ${
        variant === "solid"
          ? "bg-accent text-on-accent"
          : "border border-border-strong text-text hover:bg-surface-raised"
      }`}
    >
      {children}
    </Link>
  );
}

/** The claim of a section, as large as the page allows. */
export function Statement({ children, as: Tag = "h2" }: { children: ReactNode; as?: "h2" | "p" }) {
  return (
    <Tag
      className={`${heading} text-h1 text-balance text-text sm:text-[48px] sm:leading-[1.04] sm:tracking-[-0.025em]`}
    >
      {children}
    </Tag>
  );
}

/** Section opening: the statement on the left and one paragraph on the right. */
export function SectionHead({
  title,
  children,
  aside,
  layer,
}: {
  title: ReactNode;
  children: ReactNode;
  aside?: ReactNode;
  /** The layer of taste this section is about: our mark with only that part lit, and its name. */
  layer?: { lit: number[]; label: string };
}) {
  return (
    <header className="flex flex-col gap-5">
      {layer ? (
        <div className="flex items-center gap-2.5">
          <Logo size={28} moving lit={layer.lit} />
          <span className="font-mono text-body text-muted">{layer.label}</span>
        </div>
      ) : null}
      <Statement>{title}</Statement>
      <div className="flex flex-col items-start gap-4">
        <p className="max-w-md text-body text-pretty text-muted">{children}</p>
        {aside}
      </div>
    </header>
  );
}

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
