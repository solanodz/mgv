// A film written as code: the agent's film.tsx, compiled on its own into one ES module the
// studio's "Code" composition loads. React, Remotion and the kit are the host's; the page's
// brand comes in as a module made from its extraction. Nothing else may be imported.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { build, type Message, type Plugin } from "esbuild";
import { DNA_AGAIN, readJson } from "./files.ts";
import { layersIn } from "./footage.ts";
import { captionsFor, cutsFor } from "./transcript.ts";

/** What a film may import, besides "cutside:brand". */
export const HOST_IMPORTS = ["react", "react/jsx-runtime", "remotion", "cutside:kit"] as const;
/** Kept in step with @repo/video's HOST_GLOBAL. */
const HOST_GLOBAL = "__gtvHost";

type Dna = {
  url?: string;
  title?: string;
  measured?: {
    bg?: string;
    ink?: string;
    headingInk?: string;
    accent?: { color?: string; from?: string } | null;
    heading?: { family?: string; weight?: number };
    text?: string;
    radius?: Record<string, unknown>;
  };
  colors?: {
    backgrounds?: { color: string }[];
    text?: { color: string }[];
  };
  fonts?: { family: string; weight: string; style: string; file: string; unicodeRange?: string }[];
  components?: { id: string; kind: string; text?: string; html?: string | null; png?: string }[];
};

const readDna = (dir: string) => readJson(join(dir, "dna.json"), DNA_AGAIN) as Dna;

/** The page's families, from its faces. */
export function pageFonts(dir: string): string[] {
  return [...new Set((readDna(dir).fonts ?? []).map((f) => f.family))];
}

/** The words of the page's buttons: no film shows them as a button. */
export function pageButtons(dir: string): string[] {
  const dna = readDna(dir);
  const words = (dna.components ?? [])
    .filter((c) => c.kind === "button" && c.text)
    .map((c) => c.text ?? "");
  const accent = /"([^"]+)"/.exec(dna.measured?.accent?.from ?? "")?.[1];
  return [...new Set([...words, ...(accent ? [accent] : [])])];
}

/** What a film's frames may show: the inspector's `allowed`. */
export function allowedFor(dir: string, reference: string) {
  return { base: `/films/${reference}/`, fonts: pageFonts(dir), buttons: pageButtons(dir) };
}

/** The files of an extraction a film may show, by folder: what `asset()` takes. */
export function assetsOf(dir: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const folder of ["images", "videos", "components", "footage"]) {
    const at = join(dir, folder);
    if (existsSync(at))
      out[folder] = readdirSync(at)
        .filter((f) => !f.startsWith(".") && !f.endsWith(".json"))
        .sort();
  }
  return out;
}

/** "cutside:brand": the page's colors, faces (loaded before the first frame) and files. */
export function brandModule(dir: string, reference: string): string {
  const dna = readDna(dir);
  const m = dna.measured ?? {};
  const fonts = dna.fonts ?? [];
  const brand = {
    reference,
    url: dna.url ?? "",
    colors: {
      ground: m.bg ?? "#ffffff",
      ink: m.ink ?? "#000000",
      headingInk: m.headingInk ?? m.ink ?? "#000000",
      accent: m.accent?.color ?? null,
      grounds: (dna.colors?.backgrounds ?? []).map((b) => b.color),
      inks: (dna.colors?.text ?? []).map((t) => t.color),
    },
    type: {
      heading: (m.heading?.family ?? "").split(",")[0]?.trim().replace(/"/g, "") ?? "",
      headingWeight: m.heading?.weight ?? 400,
      text: (m.text ?? "").split(",")[0]?.trim().replace(/"/g, "") ?? "",
    },
    radius: m.radius ?? {},
    fonts: fonts.map(({ family, weight, style, file, unicodeRange }) => ({
      family,
      weight,
      style,
      file,
      ...(unicodeRange ? { unicodeRange } : {}),
    })),
    components: (dna.components ?? []).map((c) => ({
      id: `${c.kind}-${c.id}`,
      kind: c.kind,
      text: c.text ?? "",
      png: c.png ?? null,
      html: c.html ?? null,
    })),
    files: assetsOf(dir),
  };
  return `import { continueRender, delayRender, staticFile } from "remotion";
export const brand = ${JSON.stringify(brand, null, 2)};
export const { reference, colors, type, radius, fonts, components, files } = brand;
/** A file of the page's extraction, such as "videos/abc.webm" or "components/card-ax6.png". */
export const asset = (path) => staticFile("films/" + reference + "/" + String(path).replace(/^\\/+/, ""));
/** The videos taken apart by separate_video, by their file: what <Layered> takes. */
export const layers = Object.fromEntries(
  ${JSON.stringify(layersIn(dir))}.map((v) => [
    v.src,
    { ...v, src: asset(v.src), back: asset(v.back), subjects: v.subjects.map(({ file, ...s }) => ({ ...s, src: asset(file) })) },
  ]),
);
/** What is said in the videos with a transcript, by their file: what <Captions> takes. */
export const captions = ${JSON.stringify(captionsFor(dir, { font: brand.type.heading, weight: brand.type.headingWeight, accent: brand.colors.accent }))};
/** What the person cut from those videos, by their file: what cutting() takes. */
export const cuts = Object.fromEntries(
  ${JSON.stringify(cutsFor(dir))}.map((c) => [
    c.src,
    { ...c, src: asset(c.src), sound: c.sound && asset(c.sound) },
  ]),
);
if (typeof document !== "undefined" && !globalThis.__gtvFaces) {
  const handle = delayRender("Loading the page's faces");
  globalThis.__gtvFaces = Promise.all(
    fonts.map((f) =>
      new FontFace(f.family, "url(" + asset(f.file) + ")", { weight: f.weight, style: f.style, ...(f.unicodeRange && { unicodeRange: f.unicodeRange }) })
        .load()
        .then((face) => document.fonts.add(face))
        .catch(() => undefined),
    ),
  ).then(() => continueRender(handle));
}
`;
}

/** Maps the host's modules to what the host lends, and refuses anything else. */
function hostPlugin(brand: string, entry: string): Plugin {
  return {
    name: "gtv-host",
    setup(b) {
      b.onResolve({ filter: /.*/ }, (args) => {
        if (args.kind === "entry-point") return null;
        // Films written before the tool was Cutside import "mgv:kit" or "gtv:kit", and their brand.
        const path = args.path.replace(/^(mgv|gtv):/, "cutside:");
        if (path === "cutside:film" && args.importer === "<stdin>") return { path: entry };
        if (path === "cutside:brand") return { path: "brand", namespace: "gtv-brand" };
        if ((HOST_IMPORTS as readonly string[]).includes(path))
          return { path, namespace: "gtv-host" };
        // The brand module's own import of remotion resolves above; anything else is refused.
        return {
          errors: [
            {
              text: `A film may import only ${[...HOST_IMPORTS, "cutside:brand"].join(", ")}: not "${args.path}". Write it in the film, or use what those give.`,
            },
          ],
        };
      });
      b.onLoad({ filter: /.*/, namespace: "gtv-host" }, (args) => ({
        contents: `module.exports = globalThis[${JSON.stringify(HOST_GLOBAL)}][${JSON.stringify(args.path)}];`,
        loader: "js",
      }));
      b.onLoad({ filter: /.*/, namespace: "gtv-brand" }, () => ({
        contents: brand,
        loader: "js",
      }));
    },
  };
}

export type CompileResult =
  { ok: true; code: string } | { ok: false; errors: { at: string; message: string }[] };

const where = (m: Message) =>
  m.location ? `film.tsx:${String(m.location.line)}:${String(m.location.column + 1)}` : "film.tsx";

/** What gives another answer every time it is asked, and what a film uses instead. */
const DRIFTS: [RegExp, string][] = [
  [/\bMath\s*\.\s*random\b/g, 'random("a name") from remotion'],
  [/\b(?:Date|performance)\s*\.\s*now\b/g, "useCurrentFrame()"],
  [/\bnew\s+Date\b\s*(?:\(\s*\)|(?![\s(]))/g, "useCurrentFrame(), or a date written out"],
];

/** Where a film would draw the same frame in two ways: each frame is drawn on its own. */
export function driftIn(source: string): { at: string; message: string }[] {
  // Comments and plain strings say things, they don't do them: blanked, keeping every place.
  const code = source.replace(
    /\/\*[\s\S]*?\*\/|(?<![:\\])\/\/[^\n]*|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g,
    (s) => s.replace(/[^\n]/g, s.startsWith("/") ? " " : "_"),
  );
  return DRIFTS.flatMap(([find, instead]) =>
    [...code.matchAll(find)].map((m) => {
      const before = code.slice(0, m.index).split("\n");
      return {
        at: `film.tsx:${String(before.length)}:${String((before.at(-1) ?? "").length + 1)}`,
        message: `${m[0]} is different every time a frame is drawn, and the film flickers: use ${instead}.`,
      };
    }),
  );
}

/** Compiles film.tsx (as written to `entry`) into one ES module, with the brand of `dir`. */
export async function compileFilm(
  entry: string,
  dir: string,
  reference: string,
): Promise<CompileResult> {
  const drifts = driftIn(readFileSync(entry, "utf8"));
  if (drifts.length) return { ok: false, errors: drifts };
  try {
    const r = await build({
      // The brand comes first, whether the film imports it or not: it loads the page's faces.
      stdin: {
        contents: `import "cutside:brand";
import * as film from "cutside:film";
export * from "cutside:film";
export default film.default;`,
        resolveDir: dirname(entry),
        loader: "js",
      },
      bundle: true,
      write: false,
      format: "esm",
      platform: "browser",
      target: "es2022",
      jsx: "automatic",
      jsxImportSource: "react",
      logLevel: "silent",
      plugins: [hostPlugin(brandModule(dir, reference), entry)],
    });
    const out = r.outputFiles[0];
    if (!out) return { ok: false, errors: [{ at: "film.tsx", message: "Nothing was compiled." }] };
    return { ok: true, code: out.text };
  } catch (e) {
    const failure = e as { errors?: Message[] };
    if (failure.errors?.length)
      return {
        ok: false,
        errors: failure.errors.map((m) => ({ at: where(m), message: m.text })),
      };
    return { ok: false, errors: [{ at: "film.tsx", message: String(e) }] };
  }
}
