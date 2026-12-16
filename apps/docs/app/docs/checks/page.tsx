import type { Metadata } from "next";
import { Doc } from "../_parts/doc";
import { Block, C, Defs, List, P, To } from "../_parts/ui";

export const metadata: Metadata = {
  title: "What is checked",
  description: "How a film is played and measured, and what sends it back to be fixed.",
};

export default function Checks() {
  return (
    <Doc
      href="/docs/checks"
      title="What is checked"
      lead="Every sketch and every film is played and measured, frame after frame, before you see it. What breaks a rule goes back to the agent with the frames it happens on."
      parts={[
        {
          id: "compile",
          title: "It has to compile",
          body: (
            <>
              <P>
                <C>write_film_code</C> compiles the file on its own. An error, or an import that
                isn&apos;t allowed, comes back with its line and nothing goes further.
              </P>
              <Block label="A refusal" lang="json">{`{
  "error": "film.tsx doesn't compile: fix it and write it again.",
  "errors": [
    { "at": "film.tsx:3:22",
      "message": "A film may import only react, …: not \\"three\\". …" }
  ]
}`}</Block>
            </>
          ),
        },
        {
          id: "measured",
          title: "Then it is played",
          body: (
            <>
              <P>
                <C>render_stills</C> looks at one frame in every six, and the last. On each it
                measures what is really drawn, however the code got there.
              </P>
              <Defs
                items={[
                  ["cut", "Words cut by the frame, by a box or by a clip, while they hold still."],
                  ["overlap", "Two lines on top of each other."],
                  [
                    "ink",
                    "Words that don't read on their ground: under 3:1 contrast from 24 pixels up, 4.5:1 below.",
                  ],
                  ["button", "A button, or the words of one of your page's buttons."],
                  ["material", "A picture or video that isn't from your page."],
                  ["font", "Words set in a face your page doesn't use."],
                ]}
              />
              <P>
                Motion isn&apos;t a fault. Words may leave the frame, cross and wipe: cuts, overlaps
                and ink only count when they hold from one look to the next. A button, a foreign
                picture or a wrong face counts however briefly it shows.
              </P>
            </>
          ),
        },
        {
          id: "story",
          title: "And it has to be your story",
          body: (
            <List
              items={[
                "Its beats are yours, in your order, then the ending.",
                "Each beat shows the material you put in it, pictures and videos for half a second or more.",
                "It follows your latest picks. Change them after the film was written and it has to be written again.",
              ]}
            />
          ),
        },
        {
          id: "limits",
          title: "What no check sees",
          body: (
            <>
              <P>
                A dull hold, a jump between two beats, a button inside one of your page&apos;s
                videos. The agent gets the whole film as a picture of its frames, and another of
                every handoff, to look for those.
              </P>
              <P>
                The last look is yours, on <To href="/docs/render">the draft</To>.
              </P>
            </>
          ),
        },
      ]}
    />
  );
}
