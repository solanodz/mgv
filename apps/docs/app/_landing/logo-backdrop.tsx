import type { ReactNode } from "react";
import { Logo } from "./logo";

/**
 * A full-width band with our mark behind it: huge, its light turning like the logo's, up at the top left, fading out
 * toward the right and into the page above and below. Its colors follow the theme (globals.css).
 */
export function LogoBackdrop({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate overflow-hidden">
      {/* The band's own fade, top and bottom, so it has no edges against the page. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,transparent,black_22%,black_70%,transparent)]"
      >
        <div className="logo-backdrop absolute -top-[12%] -left-[8%] [mask-image:radial-gradient(ellipse_75%_60%_at_30%_30%,black,transparent)]">
          <Logo size={1600} moving gap={1} className="size-[min(130vw,1600px)]" />
        </div>
      </div>
      {children}
    </div>
  );
}
