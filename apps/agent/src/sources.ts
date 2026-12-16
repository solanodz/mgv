import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { components, type ComponentMeta, type Scene, type TimelineItem } from "@repo/schema";
import type { Reference } from "./brand.ts";

/**
 * The reference as a brief: every place on the page a claim can come from, with its text.
 * A storyboard's figures and quotes name one as their `source`, and we check that the
 * figure or the words are really there. The agent can write a better line than the page;
 * it can't make up a number or put words in a customer's mouth.
 */
export type Place = { source: string; text: string };

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

export function placesOf(ref: Reference): Place[] {
  const at = (where: string) => `${ref.url} · ${where}`;
  const c = ref.content;
  const out: Place[] = [];
  const hero = [c.hero.headline, c.hero.subheadline, ...c.hero.ctas].filter(Boolean).join(" · ");
  if (hero) out.push({ source: at(c.hero.where), text: hero });
  if (c.description) out.push({ source: at("page description"), text: c.description });
  for (const s of c.sections)
    out.push({
      source: at(s.where),
      text: clean([s.heading, s.text, ...s.items].filter(Boolean).join(" · ")),
    });
  for (const f of c.figures)
    out.push({ source: at(f.where), text: clean([f.value, f.label].filter(Boolean).join(" ")) });
  for (const q of c.quotes)
    out.push({ source: at(q.where), text: clean([q.text, q.by].filter(Boolean).join(" · ")) });
  return out;
}

/** Numbers in a text, as written: "1,200+" is 1200, "99.9%" is 99.9, "$5.46" is 5.46. */
const numbersIn = (text: string) =>
  [...text.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, "")));

/** Letters and digits only, so quotes, dashes and line breaks don't decide a match. */
const bare = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export type SourceCheck = {
  /** Claims that name a place on the page and don't match it. They block the save. */
  errors: { path: string; message: string }[];
  /** Claims sourced somewhere else: allowed, and a person vouches for them at approval. */
  outside: { path: string; source: string }[];
};

/** Checks each figure and quote whose source is a place in the reference. */
export function checkSources(
  scene: Pick<Scene, "timeline" | "shots">,
  ref: Reference,
): SourceCheck {
  const places = new Map(placesOf(ref).map((p) => [p.source, p.text]));
  const out: SourceCheck = { errors: [], outside: [] };
  const check = (it: TimelineItem, path: string) => {
    const meta: ComponentMeta = components[it.component];
    if (!meta.claim || !it.source) return;
    if (!it.source.startsWith(ref.url)) {
      out.outside.push({ path, source: it.source });
      return;
    }
    const text = places.get(it.source);
    if (text === undefined) {
      out.errors.push({
        path,
        message: `"${it.source}" is not a place in the reference. Use one of the places read_reference returned, as is.`,
      });
      return;
    }
    const props = it.props as Record<string, unknown>;
    if (meta.claim === "quote") {
      const words = typeof props.quote === "string" ? props.quote : "";
      if (!bare(text).includes(bare(words)))
        out.errors.push({
          path,
          message: `The quote isn't in ${it.source}. Quote the words as they are there (you may cut it short, not reword it): "${text.slice(0, 160)}"`,
        });
      return;
    }
    const found = numbersIn(text);
    for (const key of ["value", "total", "count"] as const) {
      const v = props[key];
      if (typeof v === "number" && !found.some((n) => Math.abs(n - v) < 1e-9))
        out.errors.push({
          path,
          message: `${String(v)} isn't in ${it.source}, which says: "${text.slice(0, 160)}". Use a figure from there, or a source outside the page that a person can vouch for.`,
        });
    }
  };
  scene.timeline.forEach((it, i) => {
    check(it, `timeline.${String(i)}`);
  });
  scene.shots.forEach((shot, s) => {
    shot.items.forEach((it, i) => {
      check(it, `shots.${String(s)}.items.${String(i)}`);
    });
  });
  return out;
}

/**
 * Copies the reference's screenshots and logo where the renderer finds them, and returns the
 * `src` a storyboard uses for each: a device beat shows a screen, a logo beat the logo.
 */
export function publishImages(ref: Reference, name: string, publicDir: string) {
  const dir = join(publicDir, "references", name);
  mkdirSync(dir, { recursive: true });
  const src = (file: string) => {
    copyFileSync(file, join(dir, basename(file)));
    return `references/${name}/${basename(file)}`;
  };
  const screens = ref.images
    .filter((i) => existsSync(i.file))
    .map((i) => ({ src: src(i.file), what: i.what, use: "device beat, laptop: 1440×900 at 2×" }));
  const logo =
    ref.look.logo &&
    existsSync(ref.look.logo) &&
    [".svg", ".png", ".webp", ".jpg", ".jpeg"].includes(extname(ref.look.logo))
      ? { src: src(ref.look.logo), use: "logo beat" }
      : null;
  return { screens, logo };
}
