// Validates and lints scene files before anyone renders them.
// Usage: node scripts/check-scenes.ts [--export] [scene.json ...]
// Without files, checks every scene in scenes/. Exits with 1 if any scene has errors or a warning
// without a reason in `waive`. `--export` also asks figures and quotes for their `source`.
import { formatErrors, formatFindings, lintScene, validateScene } from "@repo/schema";
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const scenesDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "scenes");
const args = process.argv.slice(2);
const forExport = args.includes("--export");
const files = args.filter((a) => a !== "--export");
const targets =
  files.length > 0
    ? files
    : readdirSync(scenesDir)
        .filter((f) => f.endsWith(".json"))
        .map((f) => join(scenesDir, f));

let failed = 0;
for (const file of targets) {
  const r = validateScene(JSON.parse(readFileSync(file, "utf8")));
  if (!r.ok) {
    failed++;
    console.log(`✗ ${basename(file)}: not a valid scene\n${formatErrors(r.errors)}\n`);
    continue;
  }
  const { findings, ok } = lintScene(r.scene, { export: forExport });
  if (!ok) failed++;
  const mark = ok ? "✓" : "✗";
  console.log(
    `${mark} ${basename(file)}${findings.length > 0 ? `\n${formatFindings(findings)}` : ""}\n`,
  );
}
console.log(`${String(targets.length - failed)} of ${String(targets.length)} scenes pass.`);
process.exitCode = failed > 0 ? 1 : 0;
