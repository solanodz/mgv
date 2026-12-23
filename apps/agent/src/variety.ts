// What a brand's films already did: how each opened and how each ended. A brand's next film
// doesn't open or end the same way, and two pages in a row don't get the same set of options.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { referenceDir } from "./film.ts";
import { writeWhole } from "./files.ts";

/** How a film opened or ended: its title for the person, and what moved in it. */
export type Mark = { title: string; motion: string[] };
export type FilmMarks = {
  film: string;
  reference: string;
  /** The angle it told: a film of the same page and angle is that film being reworked. */
  angle: string;
  at: string;
  opening: Mark;
  ending: Mark;
};
type Memory = { films: FilmMarks[] };

const dir = (workDir: string) => join(workDir, ".variety");

/** The brand a page belongs to: its site, so two pages of one site are one brand. */
export function brandOf(workDir: string, reference: string): string {
  try {
    const dna = JSON.parse(
      readFileSync(join(referenceDir(workDir, reference), "dna.json"), "utf8"),
    ) as { url?: string };
    if (dna.url) return new URL(dna.url).hostname.replace(/^www\./, "");
  } catch {
    // An extraction with no address is a brand of its own.
  }
  return reference;
}

const file = (workDir: string, brand: string) =>
  join(dir(workDir), `${brand.replace(/[^a-z0-9.-]/gi, "_")}.json`);

function load(workDir: string, brand: string): Memory {
  const f = file(workDir, brand);
  if (!existsSync(f)) return { films: [] };
  try {
    const m = JSON.parse(readFileSync(f, "utf8")) as Memory;
    return Array.isArray(m.films) ? m : { films: [] };
  } catch {
    return { films: [] };
  }
}

/**
 * The brand's last film, the one the next must not repeat. A film of this same page and angle is
 * the one being made again, not an earlier one.
 */
export function lastFilm(workDir: string, reference: string, angle: string): FilmMarks | null {
  const films = load(workDir, brandOf(workDir, reference)).films.filter(
    (f) => !(f.reference === reference && f.angle === angle),
  );
  return films.at(-1) ?? null;
}

/** Remembers how a film saved for the brand opens and ends. Writing it again replaces it. */
export function remember(workDir: string, marks: FilmMarks) {
  const brand = brandOf(workDir, marks.reference);
  const m = load(workDir, brand);
  const films = [...m.films.filter((f) => f.film !== marks.film), marks].slice(-20);
  mkdirSync(dir(workDir), { recursive: true });
  writeWhole(file(workDir, brand), JSON.stringify({ films }, null, 2) + "\n");
}

const sameMotion = (a: string[], b: string[]) =>
  a.length > 0 && a.length === b.length && a.every((k, i) => k === b[i]);
const sameTitle = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Whether a way repeats a mark: the same title, or the same motion. */
export function repeats(way: Mark, mark: Mark): boolean {
  return sameTitle(way.title, mark.title) || sameMotion(way.motion, mark.motion);
}

/**
 * The titles of the last set of options shown, on any page: a page whose options are the same
 * words as the page before was told like it, not from its own material.
 */
export function lastOptions(workDir: string): { reference: string; titles: string[] } | null {
  const f = join(dir(workDir), "last-options.json");
  if (!existsSync(f)) return null;
  try {
    return JSON.parse(readFileSync(f, "utf8")) as { reference: string; titles: string[] };
  } catch {
    return null;
  }
}

export function rememberOptions(workDir: string, reference: string, titles: string[]) {
  mkdirSync(dir(workDir), { recursive: true });
  writeWhole(
    join(dir(workDir), "last-options.json"),
    JSON.stringify({ reference, titles }, null, 2) + "\n",
  );
}

/** Whether two sets of option titles are the same words, whatever their order. */
export function sameOptions(a: string[], b: string[]): boolean {
  const norm = (l: string[]) => [...new Set(l.map((t) => t.trim().toLowerCase()))].sort();
  const x = norm(a);
  const y = norm(b);
  return x.length > 0 && x.length === y.length && x.every((t, i) => t === y[i]);
}
