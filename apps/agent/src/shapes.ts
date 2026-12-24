// The same film in another shape. Once the final video is made, the person asks for it on its page:
// vertical for stories, square for a feed. It isn't cropped: it is a film of its own, each scene set
// again for its frame, and they see its draft before it is rendered. The first one stays as it is.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { writeWhole } from "./files.ts";
import { seal, sealed } from "./seal.ts";

export const SHAPES = {
  "16:9": { called: "wide", width: 1920, height: 1080 },
  "9:16": { called: "vertical", width: 1080, height: 1920 },
  "1:1": { called: "square", width: 1080, height: 1080 },
} as const;
export type Shape = keyof typeof SHAPES;

/** What the draft's page sends when the person asks for another shape. */
export const asksForShape = (body: unknown): body is { shape: Shape; stamp?: unknown } =>
  typeof body === "object" &&
  body !== null &&
  "shape" in body &&
  typeof body.shape === "string" &&
  Object.hasOwn(SHAPES, body.shape);

/** The film of that shape: a name of its own, that says whose it is. */
export const shapeName = (name: string, shape: Shape) =>
  `${name.slice(0, 41 - SHAPES[shape].called.length - 1).replace(/-+$/, "")}-${SHAPES[shape].called}`;

type Asked = { of: string; shape: Shape; at: string; seal: string };
const fileOf = (workDir: string, film: string) => join(workDir, film, "shape.json");
const statement = (film: string, a: Omit<Asked, "seal">) =>
  `shape:${film}:${a.of}:${a.shape}:${a.at}`;

/** Records that the person asked for `name` in another shape. */
export function askShape(workDir: string, name: string, shape: Shape): string {
  const film = shapeName(name, shape);
  const asked = { of: name, shape, at: new Date().toISOString() };
  mkdirSync(join(workDir, film), { recursive: true });
  writeWhole(
    fileOf(workDir, film),
    JSON.stringify({ ...asked, seal: seal(statement(film, asked)) }, null, 2) + "\n",
  );
  return film;
}

/** The film this one is another shape of, when the person asked for it. */
export function shapeOf(workDir: string, film: string): { of: string; shape: Shape } | null {
  const file = fileOf(workDir, film);
  if (!existsSync(file)) return null;
  try {
    const { seal: mark, ...asked } = JSON.parse(readFileSync(file, "utf8")) as Asked;
    return sealed(statement(film, asked), mark) && Object.hasOwn(SHAPES, asked.shape)
      ? { of: asked.of, shape: asked.shape }
      : null;
  } catch {
    return null;
  }
}

/** The shapes asked for of a film, each with the name of its own. */
export const shapesAsked = (workDir: string, name: string): { shape: Shape; film: string }[] =>
  (Object.keys(SHAPES) as Shape[]).flatMap((shape) => {
    const film = shapeName(name, shape);
    return shapeOf(workDir, film)?.of === name ? [{ shape, film }] : [];
  });
