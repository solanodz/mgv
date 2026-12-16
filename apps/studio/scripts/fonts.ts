// Puts the fonts the video uses in public/fonts, to load them with staticFile().
// - Funnel Display and Geist Mono: copied from @fontsource (OFL license). They ship with the bundle.
// - Satoshi and each brand's faces: downloaded once (see @repo/render's ensureFonts).
import { ensureFonts } from "@repo/render";
import { brands } from "@repo/tokens";
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const pub = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
mkdirSync(join(pub, "fonts"), { recursive: true });

const fontsource = [
  ["@fontsource/funnel-display", "funnel-display-latin-700-normal.woff2"],
  ["@fontsource/geist-mono", "geist-mono-latin-400-normal.woff2"],
] as const;
for (const [pkg, file] of fontsource) {
  const dir = dirname(require.resolve(`${pkg}/package.json`));
  copyFileSync(join(dir, "files", file), join(pub, "fonts", file));
}
await ensureFonts(pub, brands, console.log);
