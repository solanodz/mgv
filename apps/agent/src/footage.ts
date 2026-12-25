// Videos and pictures a person gives for their film (someone explaining the service, the product in
// use), and videos taken apart into who is in them and what is behind. All live beside the
// extraction, in folders of their own: reading the page again keeps them.
import { createHash } from "node:crypto";
import { copyFileSync, createReadStream, existsSync, mkdirSync, readFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import type { CutVideo, VideoFacts } from "@repo/render";
import { writeWhole } from "./files.ts";
import { sizeOf } from "./picture-size.ts";

/** A video of the person's, in the shape of the page's own. */
export type Footage = {
  file: string;
  poster: string | null;
  label: string;
  w: number;
  h: number;
  seconds: number;
};

/** A video's layers, each file as the extraction names it. */
export type Layers = CutVideo & { src: string };

const list = (dir: string) => join(dir, "footage", "footage.json");

function readJson<T>(file: string, none: T): T {
  if (!existsSync(file)) return none;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    return none;
  }
}

/** The person's videos, only those whose file is there. */
export const footageIn = (dir: string): Footage[] =>
  readJson<Footage[]>(list(dir), []).filter((f) => existsSync(join(dir, f.file)));

/** Containers a phone, a camera or an editor writes: never a playlist, which names other files. */
const TAKEN = new Set([".mp4", ".mov", ".m4v", ".webm", ".mkv"]);

/** Why a path isn't a video that can be taken in, or null. */
export const footageProblem = (path: string): string | null => {
  if (!TAKEN.has(extname(path).toLowerCase()))
    return `A video comes as ${[...TAKEN].join(", ")}: "${basename(path)}" isn't one.`;
  return existsSync(path) ? null : `There is no file "${path}".`;
};

async function hashOf(path: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer);
  return hash.digest("hex").slice(0, 8);
}

/** Where a video goes: the same one given twice is the same file. */
export async function footagePlace(path: string): Promise<{ file: string; poster: string }> {
  const plain = basename(path, extname(path))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const id = `${plain || "video"}-${await hashOf(path)}`;
  return { file: `footage/${id}.mp4`, poster: `footage/${id}.png` };
}

export function saveFootage(
  dir: string,
  place: { file: string; poster: string },
  label: string,
  facts: VideoFacts,
): Footage {
  const one: Footage = {
    ...place,
    label,
    w: facts.width,
    h: facts.height,
    seconds: Math.round(facts.seconds * 10) / 10,
  };
  mkdirSync(join(dir, "footage"), { recursive: true });
  const all = [...footageIn(dir).filter((f) => f.file !== one.file), one];
  writeWhole(list(dir), JSON.stringify(all, null, 2) + "\n");
  return one;
}

// ── Pictures ───────────────────────────────────────────────────────────────────

/** A picture of the person's, in the shape of the page's own. */
export type OwnPicture = { file: string; alt: string; w: number; h: number };

const pictures = (dir: string) => join(dir, "footage", "pictures.json");

/** The person's pictures, only those whose file is there. */
export const picturesIn = (dir: string): OwnPicture[] =>
  readJson<OwnPicture[]>(pictures(dir), []).filter((p) => existsSync(join(dir, p.file)));

/** What a browser draws. */
const DRAWN = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);

/** Why a path isn't a picture that can be taken in, or null. */
export const pictureProblem = (path: string): string | null => {
  const ext = extname(path).toLowerCase();
  if (ext === ".heic" || ext === ".heif")
    return `"${basename(path)}" is a HEIC photo, which a film can't show. Make a .jpg copy of it (on a Mac: sips -s format jpeg <photo> --out <copy>.jpg) and give that one.`;
  if (!DRAWN.has(ext))
    return `A picture comes as ${[...DRAWN].join(", ")}: "${basename(path)}" isn't one.`;
  return existsSync(path) ? null : `There is no file "${path}".`;
};

/** Takes in a picture of the person's. The same one given twice is the same file. */
export async function savePicture(dir: string, path: string, label: string): Promise<OwnPicture> {
  const size = sizeOf(readFileSync(path));
  if (!size) throw new Error(`"${basename(path)}" can't be read as a picture.`);
  const { file } = await footagePlace(path);
  const one: OwnPicture = {
    // Not the name a video's own picture would take.
    file: file.replace(/\.mp4$/, `-picture${extname(path).toLowerCase()}`),
    alt: label,
    ...size,
  };
  mkdirSync(join(dir, "footage"), { recursive: true });
  copyFileSync(path, join(dir, one.file));
  const all = [...picturesIn(dir).filter((p) => p.file !== one.file), one];
  writeWhole(pictures(dir), JSON.stringify(all, null, 2) + "\n");
  return one;
}

/** The folder of a video's layers, under the extraction. */
export const layersFolder = (src: string) => `layers/${src.replace(/[^a-z0-9]+/gi, "-")}`;
const record = (dir: string) => join(dir, "layers", "layers.json");

/** The videos taken apart, only those whose every file is there. */
export const layersIn = (dir: string): Layers[] =>
  readJson<Layers[]>(record(dir), []).filter((v) =>
    [v.src, v.back, ...v.subjects.map((s) => s.file)].every((f) => existsSync(join(dir, f))),
  );

export function saveLayers(dir: string, src: string, cut: CutVideo): Layers {
  const at = layersFolder(src);
  const one: Layers = {
    ...cut,
    src,
    back: `${at}/${cut.back}`,
    subjects: cut.subjects.map((s) => ({ ...s, file: `${at}/${s.file}` })),
  };
  const all = [...layersIn(dir).filter((v) => v.src !== src), one];
  mkdirSync(join(dir, "layers"), { recursive: true });
  writeWhole(record(dir), JSON.stringify(all, null, 2) + "\n");
  return one;
}

/** A film that shows a video's layers side by side: whole, the back, then each subject alone. */
export function layersLook(v: Layers): string {
  const height = 720;
  const width = Math.round((height * v.width) / v.height / 2) * 2;
  const cells = 2 + v.subjects.length;
  return `import { AbsoluteFill, OffthreadVideo } from "remotion";
import { asset } from "cutside:brand";
export const meta = { durationInFrames: ${String(Math.max(1, Math.round(v.seconds * 30) - 2))}, fps: 30, width: ${String(width * cells)}, height: ${String(height)} };
const cells = ${JSON.stringify([v.src, v.back, ...v.subjects.map((s) => s.file)])};
export default function Look() {
  return (
    <AbsoluteFill style={{ background: "#ff00aa", flexDirection: "row" }}>
      {cells.map((c, i) => (
        <OffthreadVideo key={c} src={asset(c)} muted transparent={i > 1} style={{ width: ${String(width)}, height: ${String(height)} }} />
      ))}
    </AbsoluteFill>
  );
}
`;
}
