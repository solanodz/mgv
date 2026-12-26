import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { heading } from "../../_landing/ui";
import type { Maker } from "../../_landing/things";
import { Doc } from "../_parts/doc";
import type { Href } from "../_parts/pages";
import { Thing } from "../_parts/thing";
import { C, Note, P } from "../_parts/ui";

export const metadata: Metadata = {
  title: "Pieces",
  description: "Every piece of a film: what your page brings, what you decide, and what is made.",
};

type Piece = { make: Maker; name: string; does: ReactNode; href: Href; more: string };

const brought: Piece[] = [
  {
    make: "address",
    name: "Your address",
    does: "It starts with a public URL. The page is opened in a real browser and scrolled to the end, so what only shows on the way down counts too.",
    href: "/docs/extraction",
    more: "Reading the page",
  },
  {
    make: "words",
    name: "Its words",
    does: "Every word the page shows is kept, and a film quotes them as they are. A quote your page doesn't have is refused.",
    href: "/docs/extraction",
    more: "What is taken",
  },
  {
    make: "letters",
    name: "Its type",
    does: "The font files themselves, with their weights and sizes. Words set in a face your page doesn't use are sent back.",
    href: "/docs/checks",
    more: "What is checked",
  },
  {
    make: "swatches",
    name: "Its colors",
    does: "Its ground, its ink, its accent, and every other color by how much of the page it covers.",
    href: "/docs/extraction",
    more: "What is taken",
  },
  {
    make: "picture",
    name: "Its pictures",
    does: "Images from 160 pixels on a side, its videos, and the graphics it moves, recorded as clips. You pick which go in.",
    href: "/docs/material",
    more: "What it's made of",
  },
  {
    make: "toggle",
    name: "Its components",
    does: "Cards, forms, tabs, code and testimonials. One that has to move is redrawn in code and does what the product does.",
    href: "/docs/film",
    more: "How it is written",
  },
  {
    make: "strip",
    name: "Your footage",
    does: "A video of someone explaining the service, or of the product in use. The people in it can be lifted from what is behind them.",
    href: "/docs/tools",
    more: "MCP tools",
  },
];

const decided: Piece[] = [
  {
    make: "megaphone",
    name: "The message",
    does: "Two or three readings of your page, each in one sentence. Pick one and rewrite it if you would say it another way.",
    href: "/docs/message",
    more: "What it says",
  },
  {
    make: "story",
    name: "The story",
    does: "Two storyboards of four to six beats, more in a longer film. Keep one, then move, remove or rewrite its beats.",
    href: "/docs/story",
    more: "Its story",
  },
  {
    make: "sketches",
    name: "The sketches",
    does: "Every beat in two or three moving versions, and two or three endings, all playing on one page.",
    href: "/docs/sketches",
    more: "How it moves",
  },
  {
    make: "pin",
    name: "Your notes",
    does: "Pause the draft, click what you would change and say it. You can also drag it, resize it or turn it to show how.",
    href: "/docs/render",
    more: "Asking for changes",
  },
  {
    make: "check",
    name: "Your yes",
    does: "You approve one exact version. If the film changes after that, you are asked again.",
    href: "/docs/render",
    more: "Approving",
  },
];

const made: Piece[] = [
  {
    make: "terminal",
    name: "The film as code",
    does: "Your agent writes one file from the sketches you picked, so any part of it can still change.",
    href: "/docs/film",
    more: "The film as code",
  },
  {
    make: "curve",
    name: "The motion",
    does: "Fast in, settle, hold, move on. The end of a beat becomes the start of the next, without a cut.",
    href: "/docs/film",
    more: "How it is written",
  },
  {
    make: "lens",
    name: "The checks",
    does: "One frame in every six is measured: words cut off, lines on top of each other, ink that doesn't read on its ground.",
    href: "/docs/checks",
    more: "What is checked",
  },
  {
    make: "clapper",
    name: "The draft",
    does: "The whole film with its sound, and every beat and handoff looping by itself. Each round of notes makes a new one.",
    href: "/docs/render",
    more: "The Look page",
  },
  {
    make: "player",
    name: "The video",
    does: "An MP4 in full quality, rendered on your own computer: wide, vertical or square.",
    href: "/docs/render",
    more: "The final render",
  },
];

function Pieces({ items }: { items: Piece[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.map((p) => (
        <li key={p.name} className="grid">
          <Link
            href={p.href}
            className="flex flex-col gap-5 rounded-[20px] border border-border bg-surface p-6 transition-colors duration-(--duration-fast) ease-out hover:border-border-strong hover:bg-surface-raised sm:rounded-[28px]"
          >
            <Thing make={p.make} size={96} />
            <span className="flex flex-1 flex-col gap-2">
              <span
                className={`${heading} text-[25px] leading-tight tracking-[-0.035em] text-text`}
              >
                {p.name}
              </span>
              <span className="text-body text-pretty text-muted">{p.does}</span>
            </span>
            <span className="text-small text-text underline decoration-border-strong underline-offset-4">
              {p.more}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function PiecesPage() {
  return (
    <Doc
      href="/docs/pieces"
      title="Pieces"
      lead="Everything a film is made of, and what each piece is for. Some come from your page, some are your decisions, and the rest is made from those."
      parts={[
        {
          id: "brought",
          title: "What you bring",
          body: (
            <>
              <Pieces items={brought} />
              <Note>
                Nothing else goes in: no templates, no stock footage, no words you never wrote.
              </Note>
            </>
          ),
        },
        { id: "decided", title: "What you decide", body: <Pieces items={decided} /> },
        {
          id: "made",
          title: "What gets made",
          body: (
            <>
              <Pieces items={made} />
              <P>
                Music is yours too. Give your agent a track and it plays under the film. Without
                one, the film only has the sounds it places with <C>{"<Sound>"}</C>.
              </P>
            </>
          ),
        },
      ]}
    />
  );
}
