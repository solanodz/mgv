import type { Metadata } from "next";
import { Doc } from "../_parts/doc";
import { Block, C, Defs, List, Note, P, To } from "../_parts/ui";

export const metadata: Metadata = {
  title: "The film as code",
  description: "The one file a film is, what it can import, and how it is written.",
};

const shape = `import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Rise, progress, place, lerpRect, INOUT, MOVE } from "cutside:kit";
import { colors, type } from "cutside:brand";

export const meta = { durationInFrames: 750, fps: 30, width: 1920, height: 1080 };

// Your story, beat by beat, then the ending.
export const beats = [
  { id: "the-promise", from: 0, to: 128 },
  { id: "the-week", from: 128, to: 336 },
  // …
  { id: "ending", from: 680, to: 750 },
];

export default function Film() {
  const f = useCurrentFrame();
  // The highlight under a word, which grows into the next beat's ground.
  const word = { x: 620, y: 560, w: 680 * progress(f, 40, 60, INOUT), h: 150, r: 14 };
  const frame = { x: 0, y: 0, w: 1920, h: 1080, r: 0 };
  const box = lerpRect(word, frame, progress(f, 96, 126, MOVE));
  return (
    <AbsoluteFill style={{ background: colors.ground, fontFamily: type.heading }}>
      <div style={{ ...place(box), background: colors.accent }} />
      <Rise text="Your boats, booked by breakfast" from={0} />
    </AbsoluteFill>
  );
}`;

export default function Film() {
  return (
    <Doc
      href="/docs/film"
      title="The film as code"
      lead="A film is one file, film.tsx, written the way a motion designer who knows Remotion would write it by hand from your page. There are no scenes to fill in and no presets to choose from."
      parts={[
        {
          id: "file",
          title: "The file",
          body: (
            <>
              <P>
                The agent writes it with <C>write_film_code</C> from the sketches you picked, in
                your order, with the changes you asked for. When you send notes, it sends only the
                pieces of code that change, so a small note comes back sooner.
              </P>
              <Block label="film.tsx, for an invented page that rents boats" lang="tsx">
                {shape}
              </Block>
              <Defs
                items={[
                  ["default export", "The film: a React component."],
                  ["meta", "How long it is, its frames per second and its size."],
                  [
                    "beats",
                    "Where each beat of your story starts and ends, in frames, then the ending.",
                  ],
                ]}
              />
              <P>
                Every frame is drawn from its number alone. No timers, no randomness and no network,
                so a frame always comes out the same.
              </P>
            </>
          ),
        },
        {
          id: "imports",
          title: "What it can import",
          body: (
            <>
              <P>
                Four modules: <C>react</C>, <C>remotion</C>, <C>cutside:brand</C> and{" "}
                <C>cutside:kit</C>. Anything else is refused when the film compiles, with its line.
              </P>
              <Defs
                items={[
                  [
                    "cutside:brand",
                    <>
                      Your page: <C>colors</C>, <C>type</C> with its fonts already loaded,{" "}
                      <C>radius</C>, <C>components</C>, <C>files</C>, and <C>asset()</C> for the
                      address of any picture or video.
                    </>,
                  ],
                  [
                    "cutside:kit",
                    <>
                      Helpers: easings, <C>progress</C>, <C>mix</C>, <C>lerpRect</C>, <C>place</C>,{" "}
                      <C>useEnter</C>, <C>Rise</C>, <C>pop</C>, <C>Sound</C> and <C>Drawn</C>. None
                      is required.
                    </>,
                  ],
                ]}
              />
            </>
          ),
        },
        {
          id: "craft",
          title: "How it is written",
          body: (
            <>
              <P>
                Before sketching, the agent reads <C>get_film_craft</C>: the shape of the file and
                the craft it is held to. In short:
              </P>
              <List
                items={[
                  "Type leads. The page's own sentences, large, one idea on screen at a time, held long enough to read.",
                  "Components act. One that has to move is redrawn in code and does what the product does: messages arrive in order, a rule builds, an amount counts.",
                  "Shapes and color carry the eye. A highlight grows until it is the next ground.",
                  "No cuts. The end of a beat becomes the start of the next.",
                  "Fast in, settle, hold, move on. Holds vary, so the film breathes.",
                  "Depth from scale, blur and shadow. Nothing is tilted in 3D.",
                ]}
              />
              <P>
                A redrawn component is wrapped in <C>{'<Drawn from="card-ax3">'}</C>, which is how{" "}
                <To href="/docs/checks">the checks</To> know it is one of your page&apos;s.
              </P>
            </>
          ),
        },
        {
          id: "sound",
          title: "Sound",
          body: (
            <>
              <P>
                The film places its own effects with <C>{"<Sound>"}</C>, on the few moments that
                carry it: a block landing, a sheet crossing, a figure settling.
              </P>
              <Note>
                Music only comes from you. Give the agent your track and it plays under the film,
                faded in and out. Without one there is no music.
              </Note>
            </>
          ),
        },
      ]}
    />
  );
}
