"use client";
import { useEffect, useState } from "react";
import { ThemeSwitch } from "../_landing/theme-toggle";

const ids = ["1", "2", "3", "4", "5"];
const go = (id: string) => {
  document.getElementById(`estilo-${id}`)?.scrollIntoView({ block: "start", behavior: "instant" });
};

/** Jumps between the looks, by its numbers or the keyboard's. */
export function Switcher() {
  const [at, setAt] = useState("1");
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!e.metaKey && !e.ctrlKey && !e.altKey && ids.includes(e.key)) go(e.key);
    };
    const seen = () => {
      const top = (id: string) =>
        document.getElementById(`estilo-${id}`)?.getBoundingClientRect().top ?? Infinity;
      setAt(ids.filter((id) => top(id) < window.innerHeight / 2).at(-1) ?? "1");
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
      aria-label="Estilos"
      className="fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-border-strong bg-bg p-1"
    >
      {ids.map((id) => (
        <button
          key={id}
          type="button"
          aria-label={`Estilo ${id}`}
          aria-current={at === id}
          onClick={() => {
            go(id);
          }}
          className="size-11 rounded-full text-label text-muted aria-current:bg-accent aria-current:text-on-accent"
        >
          {id}
        </button>
      ))}
      <ThemeSwitch />
    </nav>
  );
}
