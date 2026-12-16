// Contact sheet: the stills a reviewer needs, with geometric checks measured on each one.
// Usage: node scripts/contact-sheet.ts <scene.json>
// Writes out/contact/<scene>/index.html (open it in a browser) and report.json. Exits with 1 if
// the scene is invalid, has lint errors, or a still fails a geometric check.
import { bundle } from "@remotion/bundler";
import { contactSheet } from "@repo/render";
import { formatErrors, validateScene } from "@repo/schema";
import { readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/contact-sheet.ts <scene.json>");
  process.exit(2);
}
const input = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
const parsed = validateScene(input);
if (!parsed.ok) {
  console.error(`Not a valid scene:\n${formatErrors(parsed.errors)}`);
  process.exit(1);
}
const name = basename(file, ".json");
const serveUrl = await bundle({ entryPoint: join(root, "src", "index.ts") });
const sheet = await contactSheet({
  serveUrl,
  input,
  name,
  outDir: join(root, "out", "contact", name),
});

const geometric = sheet.stills.flatMap((s) =>
  (s.report?.findings ?? []).map((f) => ({ frame: s.frame, label: s.label, ...f })),
);
const unmeasured = sheet.stills.filter((s) => s.report === null).length;
console.log(
  `${name}: ${String(sheet.stills.length)} stills in ${sheet.seconds.toFixed(1)} s → ${sheet.html}`,
);
for (const g of geometric)
  console.log(`- still ${g.rule} at frame ${String(g.frame)} (${g.label}): ${g.message}`);
if (unmeasured > 0) console.log(`- ${String(unmeasured)} stills weren't measured.`);
const lintErrors = sheet.lint.filter((f) => f.severity === "error").length;
if (lintErrors > 0)
  console.log(`- ${String(lintErrors)} lint errors: pnpm check-scenes lists them.`);
process.exitCode = geometric.length > 0 || lintErrors > 0 || unmeasured > 0 ? 1 : 0;
