import type { Metadata } from "next";
import { Doc } from "../_parts/doc";
import { Block, C, Defs, Note, P } from "../_parts/ui";

export const metadata: Metadata = {
  title: "Files and settings",
  description: "Where films, pages and approvals are kept, and the settings the tool reads.",
};

export default function Files() {
  return (
    <Doc
      href="/docs/files"
      title="Files and settings"
      lead="Everything is kept on your computer, in one folder in your home. Nothing is written in your project."
      parts={[
        {
          id: "home",
          title: "The folder",
          body: (
            <Block label="~/.cutside/">{`videos/
  <film>/                 one folder per film
  .references/<page>/     each page that was read
  .angles/<page>/         the readings, and the one you picked
  .material/<page>/       what you picked to make it of
  .stories/<page>/        the storyboards, and yours
  .sketches/<page>/       every sketch, with its code and its clip
browser/                  the browser it renders with
render/                   what Remotion renders from`}</Block>
          ),
        },
        {
          id: "film",
          title: "A film",
          body: (
            <Block label="videos/<film>/">{`film.tsx               the film, as the agent wrote it
film-<hash>.js         the same, compiled
agent-<film>.json      which page it is from, and your track if you gave one
picks.json             the sketches it was written from
sheet/index.html       its Look page
sheet/draft.mp4        the draft
sheet/film.png         the film as a picture of its frames
sheet/handoffs.png     each handoff, frame by frame
stills.json            what was measured, and for which version
notes.json             what you asked to change on the draft, sent from its page
answers.json           what your agent did with each note
notes/                 the frame of each note, with where you pointed marked
approval.json          who approved which version, and when
<film>.mp4             the final video
rendered.json          which version the final video is`}</Block>
          ),
        },
        {
          id: "page",
          title: "A page that was read",
          body: (
            <Block label="videos/.references/<page>/">{`dna.json        every measure, with paths to the files
brief.json      what the agent understood of the brand
text.txt        every word the page shows
board.png       everything found, drawn on one page
screens/        the first screen and each section
components/     each component, as a picture and as HTML
fonts/          the page's own font files
images/ svgs/   its pictures and icons
videos/         its videos, and the graphics it moves as clips
logo.svg        its logo`}</Block>
          ),
        },
        {
          id: "settings",
          title: "Settings",
          body: (
            <>
              <P>
                Environment variables, in <C>env</C> in the server&apos;s entry of your MCP config.
              </P>
              <Defs
                items={[
                  ["CUTSIDE_HOME", "Another folder instead of ~/.cutside."],
                  ["CUTSIDE_ALLOW_LOCAL", "1 to read pages on localhost and local networks."],
                  [
                    "CUTSIDE_SEAL_KEY",
                    "Another file for the key, instead of ~/.config/cutside/seal.key.",
                  ],
                  ["CUTSIDE_OPEN", "0 to open no pages in your browser, for scripts and tests."],
                ]}
              />
            </>
          ),
        },
        {
          id: "seal",
          title: "The seal",
          body: (
            <>
              <P>
                Your approvals, and the picks you send from a page, are sealed with a key kept
                outside the films&apos; folder. An approval written by hand, without it,
                doesn&apos;t count.
              </P>
              <Note>
                It stops an agent that can only reach your project. It can&apos;t stop a program
                that runs as you and can read your whole home folder.
              </Note>
            </>
          ),
        },
      ]}
    />
  );
}
