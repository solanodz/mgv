import { loadFont } from "@remotion/fonts";
import { addBrand, brandFontFiles, brands, type Brand } from "@repo/tokens";
import { continueRender, delayRender, getInputProps, staticFile } from "remotion";

/**
 * Brands confirmed after this bundle was built arrive in the input props, as `brands`. They
 * join the kit before anything reads it: the scene's check, the theme and the faces below.
 */
export const RUNTIME_BRANDS = "brands";
const runtime = getInputProps()[RUNTIME_BRANDS] as Record<string, Brand> | undefined;
for (const [name, brand] of Object.entries(runtime ?? {})) addBrand(name, brand);

/**
 * A face that may not be there: one downloaded for the person, on a network that may block it.
 * Films are set in their page's faces, so a missing one stops no render. A storyboard that needs
 * it is refused before, where it is downloaded.
 */
const loadIfThere = async (font: Parameters<typeof loadFont>[0]) => {
  const waiting = delayRender(`Looking for ${font.family}`);
  const there = await fetch(font.url, { method: "HEAD" }).then(
    (r) => r.ok,
    () => false,
  );
  const loading = there ? loadFont(font) : null;
  continueRender(waiting);
  await loading;
};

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
    loadIfThere({ family: "Satoshi", url: staticFile(`fonts/satoshi-${weight}.woff2`), weight }),
  ),
  // Every brand's faces, from scripts/fonts.ts. A film written as code is set in its page's own.
  ...("code" in getInputProps() ? [] : brandFontFiles(brands)).map((f) =>
    loadIfThere({ family: f.family, url: staticFile(`fonts/${f.file}`), weight: String(f.weight) }),
  ),
]);
