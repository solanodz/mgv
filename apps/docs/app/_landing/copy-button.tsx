"use client";
import { useEffect, useRef, useState } from "react";

/** Copies to the clipboard; a page that may not use it changes nothing. */
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** A pill for the main copy; a link for a copy beside its own line; ink or a line on a filled band,
 * the same as the two pills of ui.tsx. */
const look = {
  pill: "hit h-8 rounded-full border border-border-strong px-3 font-mono text-small text-muted transition-[transform,background-color,color] hover:bg-surface-raised hover:text-text active:scale-[0.97]",
  ink: "h-11 rounded-full bg-on-accent px-5 text-label whitespace-nowrap text-accent transition-transform active:scale-[0.97]",
  line: "h-11 rounded-full border border-on-accent/30 px-5 text-label whitespace-nowrap text-on-accent transition-[transform,border-color] hover:border-on-accent active:scale-[0.97]",
  link: "hit font-mono text-small text-subtle underline decoration-border-strong underline-offset-4 transition-[color,text-decoration-color] hover:text-text hover:decoration-text",
} as const;

/** Copies `text`, and says so for a moment. */
export function CopyButton({
  text,
  label = "Copy",
  variant = "pill",
}: {
  text: string;
  label?: string;
  variant?: keyof typeof look;
}) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );
  return (
    <button
      type="button"
      onClick={() => {
        void copy(text).then((ok) => {
          if (!ok) return;
          setDone(true);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            setDone(false);
          }, 1600);
        });
      }}
      className={`inline-grid shrink-0 place-items-center duration-(--duration-fast) ease-out ${look[variant]}`}
    >
      {/* Both labels hold the width; the one showing crossfades with a little blur. */}
      {[label, "Copied"].map((word, i) => (
        <span
          key={word}
          aria-hidden={done !== (i === 1)}
          className={`col-start-1 row-start-1 transition-[opacity,filter] duration-(--duration-base) ease-out motion-reduce:transition-none ${
            done === (i === 1) ? "opacity-100 blur-0" : "opacity-0 blur-[2px]"
          }`}
        >
          {word}
        </span>
      ))}
    </button>
  );
}
