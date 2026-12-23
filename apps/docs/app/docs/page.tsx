import type { Metadata } from "next";
import { Doc } from "./_parts/doc";
import { Path } from "./_parts/path";
import { C, List, P, To } from "./_parts/ui";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How Cutside works: your agent reads your page, you pick what the film says, is made of, tells and moves like, and nothing renders until you approve it.",
};

export default function Overview() {
  return (
    <Doc
      href="/docs"
      title="From your page to a film"
      lead="Cutside is a tool for your agent. You give it a URL, and it makes a motion graphics film out of that page: its words, its type, its colors, its components. The agent does the work and you make the decisions."
      parts={[
        {
          id: "path",
          title: "How a film gets made",
          body: (
            <>
              <P>
                Always in this order. The steps marked <span className="text-pick">You</span> are
                yours, and the agent waits for each one before it goes on.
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
                "Only your page goes in. No templates, no stock footage, no words you never wrote.",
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
