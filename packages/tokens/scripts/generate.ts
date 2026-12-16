// Generates the package outputs from tokens.json:
//   src/generated/tokens.ts  -> typed object (tsc compiles it to dist/)
//   src/generated/brands.ts  -> each client brand in brands/*.json, derived and checked
//   dist/tokens.css          -> CSS variables (dark/light themes)
//   dist/theme.css           -> Tailwind CSS v4 theme
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildBrandsTs, readBrands } from "./lib/brands.ts";
import { buildCss, buildTailwindTheme, buildTs } from "./lib/build.ts";
import { validate, type TokensSource } from "./lib/schema.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const raw: unknown = JSON.parse(readFileSync(join(root, "tokens.json"), "utf8"));

const errors = validate(raw);
if (errors.length > 0) {
  console.error(`tokens.json has ${String(errors.length)} error(s):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
const source = raw as TokensSource;

const { brands, errors: brandErrors } = readBrands(join(root, "brands"), source);
if (brandErrors.length > 0) {
  console.error(
    `brands/ has ${String(brandErrors.length)} problem(s):\n- ${brandErrors.join("\n- ")}`,
  );
  process.exit(1);
}

const write = (rel: string, content: string) => {
  const file = join(root, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
  console.log(`  ${rel}`);
};

console.log("Generating tokens:");
write("src/generated/tokens.ts", buildTs(source));
write("src/generated/brands.ts", buildBrandsTs(brands));
write("dist/tokens.css", buildCss(source));
write("dist/theme.css", buildTailwindTheme(source));
