import type { Metadata } from "next";
import { ThemeToggle } from "../_landing/theme-toggle";
import { heading } from "../_landing/ui";
import { looks } from "./paint";
import { Stage } from "./stage";

export const metadata: Metadata = {
  title: "Colores de los íconos",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <main className="bg-bg text-text">
      <div className="fixed right-4 bottom-4 z-10 rounded-full bg-bg">
        <ThemeToggle />
      </div>
      {looks.map((look, n) => (
        <section key={look.name} id={String(n + 1)} className="border-b border-border-strong">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 bg-surface-raised px-4 py-4 sm:px-8">
            <b>{`${String(n + 1)}. ${look.name}`}</b>
            <span className="flex gap-1" aria-hidden="true">
              {look.chips.map((c) => (
                <i key={c} className="size-4" style={{ background: c }} />
              ))}
            </span>
            <span className="text-small text-muted">{look.idea}</span>
          </div>
          <div className="relative grid aspect-[16/10] w-full place-items-center overflow-hidden">
            <Stage look={n} />
            <h2
              className={`${heading} relative text-center text-[8vw] leading-[0.98] tracking-[-0.045em]`}
            >
              Motion graphics
              <br />
              from your web page
            </h2>
          </div>
        </section>
      ))}
    </main>
  );
}
