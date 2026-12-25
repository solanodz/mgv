import type { Metadata } from "next";
import { Doc } from "../_parts/doc";
import { Block, C, Defs, List, P } from "../_parts/ui";

export const metadata: Metadata = {
  title: "Its story",
  description: "The two storyboards a person picks from, and what each beat holds.",
};

export default function Story() {
  return (
    <Doc
      href="/docs/story"
      title="Its story"
      lead="Two storyboards, made of what you picked. They differ in what the viewer watches, and the one you keep is yours to edit."
      parts={[
        {
          id: "beats",
          title: "What a beat is",
          body: (
            <>
              <P>
                A storyboard has four to six beats, and up to sixteen in a longer film. A beat is
                one thing the viewer watches, said in a line you can picture, with the page&apos;s
                material that is on screen.
              </P>
              <Block label="One beat, as propose_story takes it" lang="json">{`{
  "id": "the-week",
  "role": "product",
  "shows": "The week fills with bookings, one day after another",
  "carries": "remember",
  "material": [
    { "kind": "component", "name": "card-ax3" },
    { "kind": "words", "quote": "Your boats, booked by breakfast" }
  ],
  "handsOn": "card-ax3"
}`}</Block>
              <Defs
                items={[
                  [
                    "role",
                    "hook makes them look, product is the product acting, proof is why to believe it, payoff is what they get.",
                  ],
                  [
                    "carries",
                    "The part of what the film says this beat holds: its message, what the viewer remembers, its audience, or what it asks.",
                  ],
                  ["material", "One to three pieces: components, images, videos or words."],
                  [
                    "handsOn",
                    "A component or moving graphic that stays on screen into the next beat, so the film travels with it.",
                  ],
                ]}
              />
            </>
          ),
        },
        {
          id: "refused",
          title: "What is refused",
          body: (
            <List
              items={[
                "Material you didn't pick, or a storyboard that leaves out something you did.",
                "Words your page doesn't say.",
                "A story that never lands what the viewer should remember, or never shows the product.",
                "Two storyboards where the viewer would watch the same thing.",
              ]}
            />
          ),
        },
        {
          id: "pick",
          title: "Your pick",
          body: (
            <>
              <P>
                The page shows both, each beat with its own pictures. Pick one and make it yours:
              </P>
              <List
                items={[
                  "Move beats to another place.",
                  "Remove the ones you don't need, down to three.",
                  "Rewrite what any of them shows.",
                ]}
              />
              <P>
                What you send is the film&apos;s spine. Every step after <C>choose_story</C> keeps
                your beats, in your order.
              </P>
            </>
          ),
        },
      ]}
    />
  );
}
