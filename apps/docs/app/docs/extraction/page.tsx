import type { Metadata } from "next";
import { Doc } from "../_parts/doc";
import { C, Defs, List, Note, P, To } from "../_parts/ui";

export const metadata: Metadata = {
  title: "Reading the page",
  description: "What is taken from a web page before a film of it is made.",
};

export default function Extraction() {
  return (
    <Doc
      href="/docs/extraction"
      title="Reading the page"
      lead="When a film starts from a web page, it uses what was found there, so the reading is thorough. It keeps the page's own files and measures, not a description of them."
      parts={[
        {
          id: "taken",
          title: "What is taken",
          body: (
            <>
              <P>
                <C>start_film</C> opens the URL you named in a headless Chrome, scrolls through it,
                and takes:
              </P>
              <Defs
                items={[
                  [
                    "Words",
                    "Every word the page shows, once everything has come into view. A film quotes these.",
                  ],
                  [
                    "Colors",
                    "Its ground, ink, heading ink and accent, then every other color by how much of the page it covers.",
                  ],
                  [
                    "Type",
                    "Its scale, and the font files themselves, with the weights each one has.",
                  ],
                  [
                    "Motion",
                    "Its curves and durations, what animates on load, and what comes in as the page scrolls.",
                  ],
                  [
                    "Components",
                    "Cards, forms, tabs, code, testimonials and more, each as a picture and as standalone HTML with its styles.",
                  ],
                  [
                    "Media",
                    "Images, icons and videos. A canvas that moves is recorded as a clip, on its own.",
                  ],
                  ["Logo", "As a drawing, and as a loop when the page animates it."],
                ]}
              />
              <P>
                A page that answers with an error is refused: there is no film of a 404. Each HTML
                copy is compared with its picture, and one that came out different is marked, so the
                agent knows to trust the picture.
              </P>
              <P>
                A page that looks like a login, or that has hardly any words, is read but comes with
                a warning, and your agent asks you if it is the one you meant. A page with nothing
                but words can still be a film, of type in motion, or you can give a video of yours.
              </P>
            </>
          ),
        },
        {
          id: "shown",
          title: "What the agent gets",
          body: (
            <>
              <P>
                Not all of it at once. The answer is a digest, cut to what a film is chosen from,
                and a board with everything drawn on one page to look at.
              </P>
              <Defs
                items={[
                  [
                    "reading",
                    "What the page says most, what it asks its visitor to do, and what it stands on: figures, quotes, logos.",
                  ],
                  [
                    "feel",
                    "How it looks and moves, measured: pace, palette, type, density, corners, and what that means for a film.",
                  ],
                  ["content", "Its headline, its sections in order, its quotes and its figures."],
                  ["colors, type, radii, faces, motion", "The measures a film is drawn with."],
                  [
                    "components, media",
                    "Each by name, with its size, its words and what it is built to do.",
                  ],
                ]}
              />
              <P>
                These are counts and measures. What they mean is the agent&apos;s to read, and{" "}
                <To href="/docs/message">yours to correct</To>.
              </P>
            </>
          ),
        },
        {
          id: "closer",
          title: "Looking closer",
          body: (
            <>
              <P>Two tools go back to the page&apos;s material before anything is sketched:</P>
              <List
                items={[
                  <>
                    <C>read_component</C> gives every part of one component with its box and its
                    words, and what it is already built to do: states stacked in one place, hidden
                    parts, paths that can be drawn.
                  </>,
                  <>
                    <C>look_at_video</C> plays one of the page&apos;s videos as a single picture of
                    its frames with their times, to choose the stretch that plays.
                  </>,
                ]}
              />
              <Note>
                A page is read once. <C>get_reference</C> brings the same reading back later,
                without opening the page again. Reading it again replaces the last reading only once
                the new one is whole, and one name is always one page: another page needs another
                name.
              </Note>
            </>
          ),
        },
      ]}
    />
  );
}
