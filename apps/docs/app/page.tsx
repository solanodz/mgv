import type { ReactNode } from "react";
import { Agent } from "./_landing/agent";
import { Closing, Footer } from "./_landing/closing";
import { Hero } from "./_landing/hero";
import { Install } from "./_landing/install";
import { HowItWorks } from "./_landing/how-it-works";
import { Nav } from "./_landing/nav";
import { Rules } from "./_landing/rules";
import { Direct } from "./_landing/direct";
import { Stage } from "./_landing/stage";
import { TasteLayers } from "./_landing/taste-layers";
import { column, SectionHead } from "./_landing/ui";

/** One section is one screen: its content sits in the middle of at most a screen's height. */
function Section({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <section
      id={id}
      className={`${column} flex scroll-mt-20 flex-col justify-center gap-8 py-14 lg:min-h-[min(100svh,920px)]`}
    >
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

        <Section id="motion">
          <SectionHead title="Motion graphics, not a slideshow.">
            No screenshots with a zoom, and no template. Your page&apos;s own pieces, designed to
            move, in one continuous take.
          </SectionHead>
          <Stage />
        </Section>

        <Section id="how">
          <SectionHead title="How it works.">
            Your page brings the material, you direct, and the rules check every film.
          </SectionHead>
          <HowItWorks />
        </Section>

        <Section>
          <SectionHead title="Good taste, enforced.">
            A film is made only where three things agree: the page, the rules, and a person.
          </SectionHead>
          <TasteLayers />
        </Section>

        <Section>
          <SectionHead title="You direct it. Your agent makes it.">
            Your agent shows you options, playing, and you pick. It can&apos;t pick or approve for
            you, and any change it makes after your yes asks again.
          </SectionHead>
          <Direct />
        </Section>

        <Section>
          <SectionHead title="Every film is checked.">
            Before you see the draft, it is played and measured. Each finding goes back to your
            agent with what to fix, until there are none.
          </SectionHead>
          <Rules />
        </Section>

        <Section id="agent">
          <SectionHead title="Works with your agent.">
            It reads the page, sketches each beat, writes the film and fixes what the rules find.
          </SectionHead>
          <Agent />
        </Section>

        <Install />

        <Closing />
      </main>
      <Footer />
    </div>
  );
}
