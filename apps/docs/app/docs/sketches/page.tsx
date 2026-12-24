import type { Metadata } from "next";
import { Doc } from "../_parts/doc";
import { Block, C, Defs, List, Note, P, To } from "../_parts/ui";

export const metadata: Metadata = {
  title: "How it moves",
  description: "The sketches a person watches and picks from, one for every beat and an ending.",
};

export default function Sketches() {
  return (
    <Doc
      href="/docs/sketches"
      title="How it moves"
      lead="You choose motion by watching it, not from a description. Every beat of your story is sketched in two or three ways, plus two or three endings, all playing on one page."
      parts={[
        {
          id: "sketch",
          title: "What a sketch is",
          body: (
            <>
              <P>
                A small film of one beat, three to eight seconds, written as code the same way{" "}
                <To href="/docs/film">the film</To> is. It is made of that beat&apos;s own material
                and ends the way it would hand on to the next one.
              </P>
              <Block label="What propose_sketches takes" lang="json">{`{
  "beats": [
    {
      "beat": "the-week",
      "ways": [
        {
          "id": "days-dealt",
          "title": "The days are dealt like cards",
          "moves": ["Seven days land one after another", "Each one fills as it lands"],
          "code": "<film.tsx>"
        },
        { "id": "week-slides", … }
      ]
    },
    … every other beat, in your order
  ],
  "endings": [ … two or three ]
}`}</Block>
              <Defs
                items={[
                  ["title", "What the viewer sees happen, in 48 characters at most."],
                  [
                    "moves",
                    "One to four things that move, in plain words. You read them by the clip.",
                  ],
                  ["code", "The sketch itself, a small film.tsx."],
                ]}
              />
            </>
          ),
        },
        {
          id: "checked",
          title: "Before you see them",
          body: (
            <>
              <P>
                Every sketch is compiled, played and measured like a film, and it has to show what
                you put in its beat. If one has a finding, the agent sends what changes in that one,
                and the others stay: you see them only when every sketch is clean.
              </P>
              <P>
                The agent also gets each sketch as one picture of its frames, to see what no rule
                sees: an empty moment, small words, things crossing.
              </P>
            </>
          ),
        },
        {
          id: "pick",
          title: "Your pick",
          body: (
            <List
              items={[
                "One sketch in every row, and one ending. Send stays off until each row has one.",
                "Say what you would change, in your own words. It goes into the film with your picks.",
                "After the draft, ask for a beat to move another way and it is sketched again.",
              ]}
            />
          ),
        },
        {
          id: "ending",
          title: "The ending",
          body: (
            <>
              <P>
                One to three seconds where the film settles: the claim set again with the name, the
                product at rest, the logo the story lands in.
              </P>
              <Note>An ending is never a button. Nobody can press it.</Note>
              <P>
                <C>wait_for_choice</C> returns your picks with the code of each, and the film is
                written from those.
              </P>
            </>
          ),
        },
      ]}
    />
  );
}
