// The material: after the brief, before the story. Everything the page has that a film can show
// (its components with HTML copies, the graphics and videos it moves, its pictures) is laid out
// for the person, who picks what the film is made of. The story is told only with what they
// picked, and the page's own words. The agent never picks it for them.
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { MOST_MATERIAL } from "@repo/render";
import { z } from "zod";
import { referenceDir, type DnaLike } from "./film.ts";
import { seal, sealed } from "./seal.ts";
import { writeWhole } from "./files.ts";

export type MaterialItem = {
  /** How the story names it: a component's name, or the file of a picture or video. */
  id: string;
  kind: "component" | "video" | "image";
  label: string;
  /** Its picture in the extraction: a component's, a video's poster, the picture itself. */
  picture: string | null;
  size: string;
};

/**
 * Components a film never shows: a video can't be clicked, has no site to navigate, and an
 * empty field on its own says nothing (a form shows one with what it is for).
 */
const NOT_IN_FILMS = new Set(["button", "nav", "input"]);
/** Pictures smaller than this on both sides are icons, not material. */
const SMALLEST = 160;

/** What a component with no words of its own is called. */
const NAMED: Record<string, string> = {
  media: "A framed picture",
  card: "A card",
  canvas: "A graphic the page draws",
  video: "A video",
  button: "A button",
  badge: "A badge",
  pricing: "A price",
  nav: "The page's menu",
  code: "A block of code",
};

/** What of the page a film can show, as the person picks from it. */
export function materialOf(dna: DnaLike): MaterialItem[] {
  const components = dna.components
    .filter((c) => c.html && !NOT_IN_FILMS.has(c.kind))
    .map((c) => ({
      id: `${c.kind}-${c.id}`,
      kind: "component" as const,
      label: c.text.trim().slice(0, 120) || (NAMED[c.kind] ?? "A piece of the page"),
      picture: c.png,
      size: `${String(Math.round(c.w))}x${String(Math.round(c.h))}`,
    }));
  const videos = dna.media.videos.flatMap((v) =>
    v.file
      ? [
          {
            id: v.file,
            kind: "video" as const,
            label: v.file.startsWith("footage/")
              ? `Your video${v.label ? `: ${v.label}` : ""}`
              : v.file.startsWith("videos/canvas-")
                ? "A graphic the page moves"
                : "A video the page plays",
            picture: v.poster ?? null,
            size: `${String(Math.round(v.w || v.natural?.[0] || 0))}x${String(Math.round(v.h || v.natural?.[1] || 0))}`,
          },
        ]
      : [],
  );
  const images = dna.media.images.flatMap((i, n) =>
    i.file && (i.file.startsWith("footage/") || i.w >= SMALLEST || i.h >= SMALLEST)
      ? [
          {
            id: i.file,
            kind: "image" as const,
            label: i.file.startsWith("footage/")
              ? `Your picture${i.alt ? `: ${i.alt}` : ""}`
              : i.alt.trim() || `Picture ${String(n + 1)}`,
            picture: i.file,
            size: `${String(Math.round(i.w))}x${String(Math.round(i.h))}`,
          },
        ]
      : [],
  );
  // What moves first: it is what a film has that a page's screenshot doesn't.
  return [...videos, ...components, ...images];
}

/** What the agent says goes with the film's message, and why: a suggestion, never a pick. */
export const Fits = z
  .array(
    z.strictObject({
      id: z
        .string()
        .describe("A component by its name (card-ax9), or a picture's or video's file."),
      why: z
        .string()
        .trim()
        .min(8)
        .max(90)
        .describe("Why it goes with the message, in a few plain words the person reads under it."),
    }),
  )
  .max(8);
export type Fits = z.infer<typeof Fits>;

export const MaterialChoice = z.strictObject({
  picked: z
    .array(z.string())
    .min(1, "Pick at least one thing for the film to be made of.")
    .max(
      MOST_MATERIAL,
      `A film is made of ${String(MOST_MATERIAL)} things at most: with more, none is on screen long enough. Leave some out.`,
    )
    .describe("What the person picked for the film, by id, as the material page lists it."),
  note: z
    .string()
    .trim()
    .max(300)
    .optional()
    .describe("Anything they added in their own words: what to lead with, what is missing."),
});
export type MaterialChoice = z.infer<typeof MaterialChoice>;

export type MaterialBy = "page" | "chat";
type Picked = MaterialChoice & { at: string; by: MaterialBy; seal?: string };
type SavedMaterial = {
  reference: string;
  at: string;
  /** When the extraction it lists was read: a page read again lists other material. */
  read: string;
  items: MaterialItem[];
  chosen?: Picked;
};

export const materialDir = (workDir: string, reference: string) =>
  join(workDir, ".material", reference);
const record = (workDir: string, reference: string) =>
  join(materialDir(workDir, reference), "material.json");
const statement = (reference: string, at: string, c: MaterialChoice) =>
  `material:${reference}:${at}:${JSON.stringify([c.picked, c.note ?? null])}`;

const readOf = (workDir: string, reference: string): string | null => {
  const f = join(referenceDir(workDir, reference), "dna.json");
  if (!existsSync(f)) return null;
  try {
    return (JSON.parse(readFileSync(f, "utf8")) as { read?: string }).read ?? null;
  } catch {
    return null;
  }
};

export function saveMaterial(workDir: string, reference: string, items: MaterialItem[]) {
  mkdirSync(materialDir(workDir, reference), { recursive: true });
  const saved: SavedMaterial = {
    reference,
    at: new Date().toISOString(),
    read: readOf(workDir, reference) ?? "",
    items,
  };
  writeWhole(record(workDir, reference), JSON.stringify(saved, null, 2) + "\n");
  return saved;
}

/** The material offered for the page as it was last read; null if none, or for another reading. */
export function loadMaterial(workDir: string, reference: string): SavedMaterial | null {
  const f = record(workDir, reference);
  if (!existsSync(f)) return null;
  try {
    const v = JSON.parse(readFileSync(f, "utf8")) as SavedMaterial;
    return v.read === (readOf(workDir, reference) ?? "") && Array.isArray(v.items) ? v : null;
  } catch {
    return null;
  }
}

export function dropMaterial(workDir: string, reference: string) {
  rmSync(materialDir(workDir, reference), { recursive: true, force: true });
}

export type MaterialCheck =
  | { ok: true; picked: MaterialItem[]; by: MaterialBy }
  | { ok: false; errors: { path: string; message: string }[] };

/** Records what the person picked, from the page (sealed) or the chat. */
export function saveMaterialChoice(
  workDir: string,
  reference: string,
  input: unknown,
  by: MaterialBy = "chat",
): MaterialCheck {
  const saved = loadMaterial(workDir, reference);
  if (!saved)
    return {
      ok: false,
      errors: [
        {
          path: "reference",
          message: `No material was shown for "${reference}" yet: show_material first.`,
        },
      ],
    };
  const r = MaterialChoice.safeParse(input);
  if (!r.success)
    return {
      ok: false,
      errors: r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  const c = r.data;
  const ids = new Set(saved.items.map((m) => m.id));
  const errors = c.picked.flatMap((id, i) =>
    ids.has(id)
      ? []
      : [
          {
            path: `picked.${String(i)}`,
            message: `"${id}" isn't material of this page: ${[...ids].slice(0, 12).join(", ")}.`,
          },
        ],
  );
  if (errors.length) return { ok: false, errors };
  const chosen: Picked = {
    picked: [...new Set(c.picked)],
    ...(c.note ? { note: c.note } : {}),
    at: new Date().toISOString(),
    by,
    ...(by === "page" ? { seal: seal(statement(reference, saved.at, c)) } : {}),
  };
  writeWhole(record(workDir, reference), JSON.stringify({ ...saved, chosen }, null, 2) + "\n");
  const now = chosenMaterial(workDir, reference);
  if (!now) throw new Error("The material just picked can't be read back.");
  return { ok: true, picked: now.picked, by: now.by };
}

/** What the person picked for the film, in full; null if nothing yet. */
export function chosenMaterial(
  workDir: string,
  reference: string,
): { picked: MaterialItem[]; note?: string; by: MaterialBy } | null {
  const saved = loadMaterial(workDir, reference);
  const c = saved?.chosen;
  if (!saved || !c) return null;
  const by: MaterialBy =
    c.by === "page" && sealed(statement(reference, saved.at, c), c.seal) ? "page" : "chat";
  const picked = c.picked.flatMap((id) => saved.items.filter((m) => m.id === id));
  return { picked, ...(c.note ? { note: c.note } : {}), by };
}
