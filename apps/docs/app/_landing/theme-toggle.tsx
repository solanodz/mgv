"use client";
import { useSyncExternalStore } from "react";

type Theme = "dark" | "light";

const read = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

const subscribe = (cb: () => void) => {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => {
    mo.disconnect();
  };
};

const apply = (t: Theme) => {
  document.documentElement.dataset.theme = t;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--bg"));
  try {
    localStorage.setItem("theme", t);
  } catch {
    // No storage: the theme only lasts for this visit.
  }
};

/** The theme on screen. On the server and before hydration it reads as dark. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, read, () => "dark");
}

/** Light or dark: sets `data-theme` on <html> and remembers it. */
export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, read, () => "dark");
  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className="flex h-8 items-center rounded-full border border-border p-0.5"
    >
      {(["light", "dark"] as const).map((t) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={theme === t}
          onClick={() => {
            apply(t);
          }}
          className={`h-full rounded-full px-3 text-small transition-colors duration-(--duration-fast) ease-out ${
            theme === t ? "bg-surface-raised text-text" : "text-subtle hover:text-muted"
          }`}
        >
          {t === "light" ? "Light" : "Dark"}
        </button>
      ))}
    </div>
  );
}

/** The same choice as one round button, for places with no room for two labels. */
export function ThemeSwitch() {
  const theme = useSyncExternalStore(subscribe, read, () => "dark");
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      aria-label={`Switch to the ${next} theme`}
      onClick={() => {
        apply(next);
      }}
      className="hit flex size-9 items-center justify-center rounded-full text-muted transition-[transform,color,background-color] duration-(--duration-fast) ease-out hover:bg-surface-raised hover:text-text active:scale-[0.97]"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        {theme === "dark" ? (
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" strokeLinejoin="round" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
          </>
        )}
      </svg>
    </button>
  );
}
