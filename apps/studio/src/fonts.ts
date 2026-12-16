import { loadFont } from "@remotion/fonts";
import { addBrand, brandFontFiles, brands, type Brand } from "@repo/tokens";
import { getInputProps, staticFile } from "remotion";

/**
 * Brands confirmed after this bundle was built arrive in the input props, as `brands`. They
 * join the kit before anything reads it: the scene's check, the theme and the faces below.
 */
export const RUNTIME_BRANDS = "brands";
const runtime = getInputProps()[RUNTIME_BRANDS] as Record<string, Brand> | undefined;
for (const [name, brand] of Object.entries(runtime ?? {})) addBrand(name, brand);

// loadFont blocks the render until the font is ready: no font swaps between frames.
// scripts/fonts.ts puts the files in public/fonts.
export const fontsReady = Promise.all([
  loadFont({
    family: "Funnel Display",
    url: staticFile("fonts/funnel-display-latin-700-normal.woff2"),
    weight: "700",
  }),
  loadFont({
    family: "Geist Mono",
    url: staticFile("fonts/geist-mono-latin-400-normal.woff2"),
    weight: "400",
  }),
  ...(["400", "500", "700"] as const).map((weight) =>
    loadFont({ family: "Satoshi", url: staticFile(`fonts/satoshi-${weight}.woff2`), weight }),
  ),
  // Every brand's faces, from scripts/fonts.ts.
  ...brandFontFiles(brands).map((f) =>
    loadFont({ family: f.family, url: staticFile(`fonts/${f.file}`), weight: String(f.weight) }),
  ),
]);
