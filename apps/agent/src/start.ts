// How a film starts: what the person asked for, in their words, and what they gave for it. A web
// page is one of the things a film can come from, never a condition: it can be made of their own
// videos and pictures, of both and a page, or of nothing but what they said. What they asked decides
// which steps the film goes through.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { writeWhole } from "./files.ts";

export const GOALS = ["edit", "film"] as const;
export type Goal = (typeof GOALS)[number];

const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "A color is written like #1a2b3c.");

/** The colors of a film with no page to take them from. */
export const Look = z.strictObject({
  ground: hex.describe("What is behind everything."),
  ink: hex.describe("Its words, readable on the ground."),
  accent: hex.optional().describe("One color to point with."),
});
export type Look = z.infer<typeof Look>;

/** What was asked, kept next to the film's material. */
export type Start = {
  goal: Goal;
  asked: string;
  at: string;
  /** The person answers the basics before anything else: not so in a film from before they were asked. */
  asks?: true;
};

const file = (dir: string) => join(dir, "start.json");

export function startOf(dir: string): Start | null {
  if (!existsSync(file(dir))) return null;
  try {
    const s = JSON.parse(readFileSync(file(dir), "utf8")) as Partial<Start>;
    return s.goal && GOALS.includes(s.goal) && typeof s.asked === "string" ? (s as Start) : null;
  } catch {
    return null;
  }
}

export function saveStart(dir: string, goal: Goal, asked: string, asks = false): Start {
  const start: Start = {
    goal,
    asked,
    at: new Date().toISOString(),
    ...(asks ? { asks } : {}),
  };
  mkdirSync(dir, { recursive: true });
  writeWhole(file(dir), JSON.stringify(start, null, 2) + "\n");
  return start;
}

/** Whether the film is the person's own video, edited. */
export const isEdit = (dir: string) => startOf(dir)?.goal === "edit";

/** Whether a page was read for this film: without one, nothing is held against a page's words. */
export function hasPage(dir: string): boolean {
  try {
    const { url } = JSON.parse(readFileSync(join(dir, "dna.json"), "utf8")) as { url?: string };
    return Boolean(url);
  } catch {
    // A damaged reading says so where it is read.
    return true;
  }
}

/** Parts of an address that name where a site is kept, or this tool, and not whose it is. */
const NOBODYS = new Set(
  "cutside www app web site blog docs pages com net org vercel netlify github gitlab cloudflare herokuapp webflow framer notion localhost".split(
    " ",
  ),
);

/**
 * Whether the person named this page: its address, or the name of its site. Cutside's own name is
 * how they call the tool, so it takes the whole address to mean its page.
 */
export function namesPage(asked: string, url: string): boolean {
  if (!URL.canParse(url)) return false;
  const said = asked.toLowerCase();
  const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  if (said.includes(host)) return true;
  const words = new Set(said.split(/[^\p{L}\p{N}-]+/u).flatMap((w) => [w, ...w.split("-")]));
  // A name of two words is one in an address: "Buenos Mates" is buenosmates.com.
  const run = said.replace(/[^\p{L}\p{N}]+/gu, "");
  return host
    .split(".")
    .slice(0, -1)
    .some(
      (part) =>
        part.length >= 3 &&
        !NOBODYS.has(part) &&
        (words.has(part) || (part.length >= 8 && run.includes(part.replaceAll("-", "")))),
    );
}

/** The faces a film with no page is set in: ours, that come with the renderer. */
const FACES = [
  { family: "Funnel Display", weight: "700", from: "funnel-display-latin-700-normal.woff2" },
  { family: "Satoshi", weight: "400", from: "satoshi-400.woff2" },
  { family: "Satoshi", weight: "500", from: "satoshi-500.woff2" },
];
const PLAIN: Look = { ground: "#111111", ink: "#ffffff" };

/** Writes what a reading would, for a film with no page: plain colors and faces, and no words. */
export function writeOwn(dir: string, bundledFonts: string, look: Look = PLAIN): void {
  mkdirSync(join(dir, "fonts"), { recursive: true });
  const fonts = FACES.filter((f) => existsSync(join(bundledFonts, f.from))).map((f) => {
    copyFileSync(join(bundledFonts, f.from), join(dir, "fonts", f.from));
    return { family: f.family, weight: f.weight, style: "normal", file: `fonts/${f.from}` };
  });
  const dna = {
    url: "",
    read: new Date().toISOString(),
    colors: {
      backgrounds: [{ color: look.ground, area: 1 }],
      text: [{ color: look.ink, chars: 1 }],
    },
    type: [],
    radii: [],
    fonts,
    components: [],
    content: null,
    motion: { easings: [], durations: [], reveals: [] },
    media: { images: [], svgs: [], videos: [] },
    measured: {
      logo: null,
      bg: look.ground,
      ink: look.ink,
      headingInk: look.ink,
      accent: look.accent ? { color: look.accent } : null,
      heading: { family: "Funnel Display", weight: 700 },
      text: "Satoshi",
    },
    screens: [],
  };
  writeWhole(join(dir, "dna.json"), JSON.stringify(dna, null, 2) + "\n");
}
