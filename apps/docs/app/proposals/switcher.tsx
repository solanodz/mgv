"use client";
import { useEffect, useState } from "react";

const ids = ["1", "2", "3", "4", "5"];
const go = (n: string) => {
  document.getElementById(`propuesta-${n}`)?.scrollIntoView({ block: "start" });
};

/** Jumps between the proposals: by its numbers or by the keyboard's, unless something is being typed. */
export function Switcher() {
  const [at, setAt] = useState("1");
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !ids.includes(e.key)) return;
      const t = e.target;
      if (
        t instanceof HTMLElement &&
        t.matches("input:not([type=radio]):not([type=range]), textarea, select")
      )
        return;
      go(e.key);
    };
    const seen = () => {
      const past = ids.filter(
        (n) =>
          (document.getElementById(`propuesta-${n}`)?.getBoundingClientRect().top ?? Infinity) <
          window.innerHeight / 2,
      );
      setAt(past.at(-1) ?? "1");
    };
    seen();
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", seen, { passive: true });
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("scroll", seen);
    };
  }, []);
  return (
    <nav
      lang="es"
      aria-label="Propuestas"
      className="fixed right-3 bottom-3 z-30 flex gap-0.5 rounded-full border border-[#fff]/20 bg-[#1b1b1b] p-1 text-[#fff] shadow-lg [--focus:#fff] sm:right-5 sm:bottom-5"
    >
      {ids.map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`Propuesta ${n}`}
          aria-current={at === n}
          onClick={() => {
            go(n);
          }}
          className={`size-10 rounded-full text-label tabular-nums ${at === n ? "bg-[#fff] text-[#000]" : "text-[#fff]/70 hover:text-[#fff]"}`}
        >
          {n}
        </button>
      ))}
    </nav>
  );
}
