import type { ReactNode } from "react";
import { Direct } from "./_landing/direct";
import { Footer } from "./_landing/footer";
import { Hero } from "./_landing/hero";
import { Install } from "./_landing/install";
import { Nav } from "./_landing/nav";
import { Rules } from "./_landing/rules";
import { Sentence } from "./_landing/sentence";
import { Stage } from "./_landing/stage";
import { column, title } from "./_landing/ui";

/** One idea a section, with air around it. Each lays itself out: no two share a shape. */
function Section({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <section id={id} className={`${column} scroll-mt-4 py-16 sm:py-24 lg:scroll-mt-0 lg:py-32`}>
      {children}
    </section>
  );
}

export default function Page() {
  return (
    // Nothing on this page may widen it: whatever runs past an edge is clipped here.
    <div className="overflow-x-clip">
      <Nav />
      <main id="main">
        <Hero />

        <Section id="how">
          <Sentence />
        </Section>

        <Section id="motion">
          <Stage />
        </Section>

        <Section id="direct">
          <div className="flex flex-col gap-10 sm:gap-14">
            <h2 className={title}>
              You direct it. <span className="block text-subtle">Your agent makes it.</span>
            </h2>
            <Direct />
          </div>
        </Section>

        <Section id="checks">
          <Rules />
        </Section>

        <Install />
      </main>
      <Footer />
    </div>
  );
}
