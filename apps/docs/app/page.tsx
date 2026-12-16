import type { ReactNode } from "react";
import { Agent, Install } from "./_landing/agent";
import { Closing, Footer } from "./_landing/closing";
import { Hero } from "./_landing/hero";
import { LogoBackdrop } from "./_landing/logo-backdrop";
import { HowItWorks } from "./_landing/how-it-works";
import { Nav } from "./_landing/nav";
import { Rules } from "./_landing/rules";
import { Direct } from "./_landing/direct";
import { Stage } from "./_landing/stage";
import { TasteLayers } from "./_landing/taste-layers";
import { column, SectionHead } from "./_landing/ui";

/** One section is one screen: its content sits in the middle of at most a screen's height. */
function Section({
  id,
  fit = false,
  children,
}: {
  id?: string;
  /** As tall as its content, for a band between full screens. */
  fit?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={`${column} flex scroll-mt-20 flex-col justify-center gap-8 ${
        fit ? "py-16 sm:py-24" : "py-14 lg:min-h-[min(100svh,920px)]"
      }`}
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
      <main>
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
            Give your agent a URL. Your page brings the material, you direct, and the rules check
            every film. The logo is only whole when all three are there.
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
          <SectionHead
            title="You direct it. Your agent makes it."
            layer={{ lit: [2], label: "a person" }}
          >
            Your agent shows you options, playing, and you pick. It can&apos;t pick or approve for
            you, and any change it makes after your yes asks again.
          </SectionHead>
          <Direct />
        </Section>

        <Section>
          <SectionHead title="Every film is checked." layer={{ lit: [1], label: "the rules" }}>
            Before you see the draft, it is played and measured. Each finding goes back to your
            agent with what to fix, until there are none.
          </SectionHead>
          <Rules />
        </Section>

        <Section id="agent">
          <SectionHead title="Works with your agent." layer={{ lit: [0], label: "an agent" }}>
            Your agent does the work: it reads the page, sketches each beat, writes the film and
            fixes what the rules find. Add the MCP server and give it a URL.
          </SectionHead>
          <Agent />
        </Section>

        <LogoBackdrop>
          <Section id="start" fit>
            <SectionHead title="Start in a minute.">
              Free and open source. Copy these in order: the browser it renders with, the tool in
              your agent, and a page to make a film from.
            </SectionHead>
            <Install />
          </Section>
        </LogoBackdrop>

        <Closing />
      </main>
      <Footer />
    </div>
  );
}
