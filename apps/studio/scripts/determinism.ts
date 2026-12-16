// Phase 1 criterion: frames 0, 30 and 59 are identical across two runs.
// Each run does its own bundle and render; the PNGs are compared by hash.
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sceneFile = process.argv[2] ?? join(root, "..", "..", "scenes", "title-reveal.json");
const inputProps = JSON.parse(readFileSync(sceneFile, "utf8")) as Record<string, unknown>;
// Usage: node scripts/determinism.ts [scene.json] [comma-separated frames]
const frames = (process.argv[3] ?? "0,30,59").split(",").map(Number);
const outDir = join(root, "out", "determinism");
mkdirSync(outDir, { recursive: true });

async function run(n: number): Promise<string[]> {
  const serveUrl = await bundle({ entryPoint: join(root, "src", "index.ts") });
  // ANGLE as in remotion.config.ts: SSR doesn't read the config file.
  const chromiumOptions = { gl: "angle" } as const;
  const composition = await selectComposition({
    serveUrl,
    id: "Scene",
    inputProps,
    chromiumOptions,
  });
  const hashes: string[] = [];
  for (const frame of frames) {
    const output = join(outDir, `run${String(n)}-frame${String(frame)}.png`);
    await renderStill({ composition, serveUrl, inputProps, frame, output, chromiumOptions });
    hashes.push(createHash("sha256").update(readFileSync(output)).digest("hex"));
  }
  return hashes;
}

const a = await run(1);
const b = await run(2);
const results = frames.map((frame, i) => {
  const same = a[i] === b[i];
  console.log(
    `frame ${String(frame)}: ${same ? "identical" : "DIFFERENT"}  ${a[i]?.slice(0, 12) ?? ""}`,
  );
  return same;
});
const ok = results.every(Boolean);
console.log(`PNGs in ${outDir}`);
process.exit(ok ? 0 : 1);
