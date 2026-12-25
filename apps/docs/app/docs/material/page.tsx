import type { Metadata } from "next";
import { Doc } from "../_parts/doc";
import { C, Defs, List, P, To } from "../_parts/ui";

export const metadata: Metadata = {
  title: "What it's made of",
  description: "The material of a page a film can show, and how a person picks it.",
};

export default function Material() {
  return (
    <Doc
      href="/docs/material"
      title="What it's made of"
      lead="Everything on your page that a film can show is laid out in front of you. You pick up to twelve pieces, and the film is made of those and your page's words."
      parts={[
        {
          id: "offered",
          title: "What you see",
          body: (
            <>
              <P>
                <C>show_material</C> lists it all, what moves first. The agent doesn&apos;t choose
                what to leave out.
              </P>
              <Defs
                items={[
                  [
                    "Videos and graphics",
                    "The page's videos, and the canvases it moves, recorded as clips and playing.",
                  ],
                  ["Components", "Each with its picture: the ones with an HTML copy to redraw."],
                  [
                    "Pictures",
                    "Its images, from 160 pixels on a side. Smaller ones are icons. Yours, at any size.",
                  ],
                ]}
              />
              <P>
                With no page, all there is came from you, so nothing is asked here: everything you
                gave goes in, unless it is more than twelve things.
              </P>
              <P>
                Buttons, navigation bars and lone fields are never offered. A video can&apos;t be
                clicked, has no site to navigate, and an empty field says nothing by itself.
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
                "Pick what goes in. Both storyboards you see next use all of it.",
                "Add a note if you want: what to lead with, or what is missing.",
                "Your page's words are always available, so you don't pick those.",
                <>
                  What you leave out stays out: <To href="/docs/story">a story</To> that uses it is
                  refused.
                </>,
              ]}
            />
          ),
        },
      ]}
    />
  );
}
