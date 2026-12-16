// Adds a client brand: node scripts/brand.ts <name> <#rrggbb> ["note"]
// Writes brands/<name>.json, prints the derived accent tokens for both themes with their
// contrasts, and regenerates. A scene then uses it with "brand": "<name>".
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { brandShift, checkBrand, contrast, deriveBrand, isHex } from "../src/brand.ts";
import { BRAND_NAME, neutralsOf } from "./lib/brands.ts";
import type { TokensSource } from "./lib/schema.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [name, color, note] = process.argv.slice(2);
if (!name || !color || !BRAND_NAME.test(name) || !isHex(color)) {
  console.error(
    'Usage: node scripts/brand.ts <name> <#rrggbb> ["note"]  (name: lowercase, digits, dashes)',
  );
  process.exit(2);
}
const source = JSON.parse(readFileSync(join(root, "tokens.json"), "utf8")) as TokensSource;
const neutrals = neutralsOf(source);
const set = deriveBrand(color, neutrals);
const shift = brandShift(color, set);
for (const theme of ["dark", "light"] as const) {
  const s = set[theme];
  const n = neutrals[theme];
  const moved =
    shift[theme] > 0.005 ? ` (lightness moved ${(shift[theme] * 100).toFixed(0)}%)` : " (as given)";
  console.log(`${theme.padEnd(5)}  accent ${s.accent}${moved}`);
  console.log(
    `       on bg ${contrast(s.accent, n.bg).toFixed(2)}:1, on surface ${contrast(s.accent, n.surface).toFixed(2)}:1`,
  );
  console.log(`       on-accent ${s.onAccent} ${contrast(s.onAccent, s.accent).toFixed(2)}:1`);
  console.log(
    `       accent-subtle ${s.accentSubtle}, text on it ${contrast(n.text, s.accentSubtle).toFixed(2)}:1`,
  );
}
const problems = checkBrand(set, neutrals);
if (problems.length > 0) {
  console.error(`Not added:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
writeFileSync(
  join(root, "brands", `${name}.json`),
  JSON.stringify({ color, ...(note && { note }) }, null, 2) + "\n",
);
execFileSync("node", [join(root, "scripts", "generate.ts")], { stdio: "inherit" });
console.log(`Added brands/${name}.json. Use it in a scene with "brand": "${name}".`);
