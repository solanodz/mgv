import type { Metadata } from "next";
import { Doc } from "../_parts/doc";
import { Block, C, List, Note, P } from "../_parts/ui";

export const metadata: Metadata = {
  title: "Draft and final video",
  description: "The Look page, asking for changes, the approval and the final render.",
};

export default function Render() {
  return (
    <Doc
      href="/docs/render"
      title="Draft and final video"
      lead="You watch the film as a draft and ask for changes until it is right. The final video renders only when you ask for it and approve that exact version."
      parts={[
        {
          id: "look",
          title: "The Look page",
          body: (
            <>
              <P>Once a film has no findings, its Look page comes up in your tab. It has:</P>
              <List
                items={[
                  "The whole film, playing in draft quality, with its sound.",
                  "Each beat looping by itself, next to what happens in it.",
                  "Each handoff looping by itself, from one beat into the next.",
                  "What the agent understood of your brand, to watch the film against.",
                ]}
              />
              <P>The draft is half the size each way. It is for watching, not for posting.</P>
            </>
          ),
        },
        {
          id: "changes",
          title: "Asking for changes",
          body: (
            <>
              <P>
                Pause the draft where something is off and click what you would change: each thing
                in the frame is outlined under the pointer, and a second click picks what is behind
                it. For several at once, draw a box around them from an empty place, or click them
                with Shift. Drag what you picked to show where it should be, pull a corner to change
                its size, or turn it with the round handle: the film stays as it is, and the note
                says how far. The next draft is measured to tell you whether everything is there.
              </P>
              <P>
                For a bigger change, use the scenes under the film. Click one to write about all of
                it, add the ones next to it with Shift, or drag across them for just some frames and
                pull the ends to adjust. Play repeats what you chose while you write.
              </P>
              <P>
                When you send your notes, the agent gets each one with its moment, or its stretch of
                the film, what you pointed at and pictures of it. The next draft shows your notes
                again, each with what was done, or why it wasn&apos;t, and Ask again opens a new one
                at the same moment. If you are writing when it is ready, it waits, and your note
                goes with you. Sending notes never approves the film.
              </P>
              <P>
                Or tell the agent in the chat, as often as you like. Each change is a new draft,
                measured again from the start. When you want a beat to move another way, it is
                sketched again and you pick.
              </P>
            </>
          ),
        },
        {
          id: "approval",
          title: "Approving",
          body: (
            <>
              <P>
                When you wouldn&apos;t change anything, press Make the final video on the Look page,
                then Approve and make it. The page says how the render goes, and plays the video
                there once it is made, with a key to save a copy.
              </P>
              <P>
                You can also ask in the chat: <C>render_video</C> then asks you to approve, in your
                agent&apos;s own window, with Accept and Decline. You have 30 minutes, and a no
                comes back as a question: what should change?
              </P>
              <P>
                Both ways list the figures and lines that aren&apos;t on your page, if there are
                any: approving says they are right.
              </P>
              <P>
                If you can&apos;t use either, run this after watching. It asks you to type the
                film&apos;s name back.
              </P>
              <Block label="terminal" lang="sh" copy>
                {"npx cutside approve <name>"}
              </Block>
              <Note>
                You approve a version. If the film or its music changes after your yes, you are
                asked again. If you change what the film says, its story or your picks, the film has
                to be written again first.
              </Note>
            </>
          ),
        },
        {
          id: "final",
          title: "The final render",
          body: (
            <>
              <P>
                An H.264 MP4 in full quality, in the film&apos;s own folder. It won&apos;t render
                while:
              </P>
              <List
                items={[
                  "The film changed since its Look page was made.",
                  "The Look page has findings, or frames that couldn't be measured.",
                  "You changed what it says, its story or your picks after it was written.",
                  "Nobody approved this version.",
                ]}
              />
              <P>
                With <C>check: true</C>, <C>render_video</C> only says what is in the way, without
                asking you anything.
              </P>
            </>
          ),
        },
      ]}
    />
  );
}
