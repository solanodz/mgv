import type { Metadata } from "next";
import { Doc } from "./_parts/doc";
import { Path } from "./_parts/path";
import { C, Defs, List, P, To } from "./_parts/ui";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How Cutside works: your agent takes in your page, your videos or your pictures, you pick what the film says, is made of, tells and moves like, and nothing renders until you approve it.",
};

export default function Overview() {
  return (
    <Doc
      href="/docs"
      title="From what you have to a film"
      lead="Cutside is a tool for your agent. You say what you want and give it what you have: a web page, your own videos, your pictures, or just the idea. It makes a motion graphics film out of that, or edits the video you gave. The agent does the work and you make the decisions."
      parts={[
        {
          id: "start",
          title: "What you can start from",
          body: (
            <>
              <P>
                The agent first works out what you want, tells you what it understood, and asks if
                your request could mean two things.
              </P>
              <Defs
                items={[
                  [
                    "A web page",
                    "Its words, type, colors and components. Only a page you name: it never looks for one.",
                  ],
                  [
                    "A video to edit",
                    "Your video is the film, whole and in its order, with what you asked for over it or behind who is in it. You aren't asked what it should say.",
                  ],
                  [
                    "Videos and pictures",
                    "A film made anew from what you gave, with or without a page.",
                  ],
                  ["Only an idea", "Type, shapes and drawings in motion, from what you say."],
                ]}
              />
            </>
          ),
        },
        {
          id: "path",
          title: "How a film gets made",
          body: (
            <>
              <P>
                Always in this order; a step with nothing for you to decide is skipped. The steps
                marked <span className="text-pick">You</span> are yours, and the agent waits for
                each one before it goes on.
              </P>
              <Path />
            </>
          ),
        },
        {
          id: "picking",
          title: "How you pick",
          body: (
            <>
              <P>
                You decide everything in one tab of your browser. Pick, press Send, and your answer
                goes straight back to the agent. The page then says what the agent is doing, and
                goes to what comes next by itself, once it is ready for you. You can also answer in
                the chat, in your own words.
              </P>
              <List
                items={[
                  <>
                    The pages are served from your own computer, at a random address on{" "}
                    <C>127.0.0.1</C>.
                  </>,
                  "What you send from a page is sealed as yours. What you say in the chat is recorded by the agent, which is told never to pick for you.",
                  "Change your mind and the later steps that depended on it are asked again.",
                ]}
              />
            </>
          ),
        },
        {
          id: "rules",
          title: "What never changes",
          body: (
            <List
              items={[
                "Only what you gave goes in. No templates, no stock footage, and what it says that neither you nor your page said is pointed out.",
                "No buttons. A video can't be clicked, so a film never shows one.",
                "No music unless you bring a track. Sound effects are placed where things move.",
                <>
                  Every film is <To href="/docs/checks">played and measured</To> before you see it.
                </>,
                <>
                  The final video renders only after{" "}
                  <To href="/docs/render">a person approves that exact version</To>.
                </>,
              ]}
            />
          ),
        },
      ]}
    />
  );
}
