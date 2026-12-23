import type { Maker } from "../../_landing/things";

/** The pages of the docs, in the order they are read: the sidebar, and what comes next. */
export const groups = [
  {
    name: "Start",
    pages: [
      { href: "/docs", label: "How it works" },
      { href: "/docs/pieces", label: "Pieces" },
      { href: "/docs/setup", label: "Set up" },
    ],
  },
  {
    name: "Making a film",
    pages: [
      { href: "/docs/extraction", label: "Reading the page" },
      { href: "/docs/message", label: "What it says" },
      { href: "/docs/material", label: "What it's made of" },
      { href: "/docs/story", label: "Its story" },
      { href: "/docs/sketches", label: "How it moves" },
      { href: "/docs/film", label: "The film as code" },
      { href: "/docs/checks", label: "What is checked" },
      { href: "/docs/render", label: "Draft and final video" },
    ],
  },
  {
    name: "Reference",
    pages: [
      { href: "/docs/tools", label: "MCP tools" },
      { href: "/docs/files", label: "Files and settings" },
      { href: "/docs/repo", label: "Packages and apps" },
    ],
  },
] as const;

export type Href = (typeof groups)[number]["pages"][number]["href"];

export const pages: readonly { href: Href; label: string }[] = groups.flatMap((g) => [...g.pages]);

/** The thing that stands for each page, over its title: one of those that float on the landing. */
export const things: Record<Href, Maker> = {
  "/docs": "clapper",
  "/docs/pieces": "swatches",
  "/docs/setup": "address",
  "/docs/extraction": "page",
  "/docs/message": "megaphone",
  "/docs/material": "picture",
  "/docs/story": "story",
  "/docs/sketches": "sketches",
  "/docs/film": "terminal",
  "/docs/checks": "lens",
  "/docs/render": "player",
  "/docs/tools": "dial",
  "/docs/files": "strip",
  "/docs/repo": "timeline",
};
