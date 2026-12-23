// The faces a render needs in public/fonts, so it loads them with staticFile():
// - Satoshi: not on npm; downloaded once from Fontshare (ITF Free Font License), never shipped.
// - Each brand's faces: downloaded once from Google Fonts (latin subset) into fonts/brands/.
// Funnel Display and Geist Mono (OFL) come with the bundle: the studio copies them before building.
import { brandFontFiles, type BrandFonts } from "@repo/tokens";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SATOSHI_WEIGHTS = [400, 500, 700] as const;
/** The longest a font is waited for: some networks never answer, instead of refusing. */
const WITHIN = 15_000;
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

async function satoshi(out: string, log: (line: string) => void) {
  const missing = SATOSHI_WEIGHTS.filter(
    (w) => !existsSync(join(out, `satoshi-${String(w)}.woff2`)),
  );
  if (missing.length === 0) return;
  const css = await fetch(
    `https://api.fontshare.com/v2/css?f[]=satoshi@${missing.join(",")}&display=swap`,
    { signal: AbortSignal.timeout(WITHIN) },
  ).then((r) => r.text());
  for (const block of css.split("@font-face").slice(1)) {
    const url = /url\('([^']+\.woff2)'\)/.exec(block)?.[1];
    const weight = /font-weight:\s*(\d+)/.exec(block)?.[1];
    if (!url || !weight) continue;
    const res = await fetch(url.startsWith("//") ? `https:${url}` : url, {
      signal: AbortSignal.timeout(WITHIN),
    });
    if (!res.ok)
      throw new Error(`Could not download Satoshi ${weight}: HTTP ${String(res.status)}`);
    writeFileSync(join(out, `satoshi-${weight}.woff2`), Buffer.from(await res.arrayBuffer()));
    log(`  Satoshi ${weight} downloaded`);
  }
}

const latinWoff2 = async (family: string, weight: number): Promise<ArrayBuffer | null> => {
  const q = `${family.replace(/ /g, "+")}:wght@${String(weight)}`;
  const res = await fetch(`https://fonts.googleapis.com/css2?family=${q}&display=swap`, {
    headers: { "User-Agent": UA },
  });
  if (!res.ok) return null;
  const css = await res.text();
  const block = css.split("/* latin */")[1] ?? css;
  const url = /url\((https:[^)]+\.woff2)\)/.exec(block)?.[1];
  if (!url) return null;
  const font = await fetch(url);
  if (!font.ok)
    throw new Error(`Could not download ${family} ${String(weight)}: HTTP ${String(font.status)}`);
  return font.arrayBuffer();
};

/**
 * The face our own pages are set in, if it can be had. A film is set in its page's faces and needs
 * none of ours: a network that blocks this one changes how a page looks, and stops nothing.
 */
export async function ensurePageFaces(
  publicDir: string,
  log: (line: string) => void = () => undefined,
): Promise<void> {
  if (performance.now() < notBefore) return;
  const out = join(publicDir, "fonts");
  try {
    mkdirSync(out, { recursive: true });
    await satoshi(out, log);
  } catch (e) {
    notBefore = performance.now() + 30 * 60_000;
    log(
      `Our pages' face couldn't be downloaded, so they use the system's: ${e instanceof Error ? e.message : String(e)}`,
    );
  }
}
/** Refused once, it isn't asked for again at every render. */
let notBefore = 0;

/** Brands as far as fonts go. */
type Faces = Record<string, { readonly color: string; readonly fonts?: Readonly<BrandFonts> }>;

/** Puts every face the brands need in `publicDir`/fonts. Files already there are kept. */
export async function ensureFonts(
  publicDir: string,
  brands: Faces,
  log: (line: string) => void = () => undefined,
): Promise<void> {
  const out = join(publicDir, "fonts");
  mkdirSync(join(out, "brands"), { recursive: true });
  await satoshi(out, log);
  // A weight the family lacks gets its nearest weight's file, so nothing is faked.
  for (const f of brandFontFiles(brands)) {
    if (existsSync(join(out, f.file))) continue;
    const order = [100, 200, 300, 400, 500, 600, 700, 800, 900].sort(
      (a, b) => Math.abs(a - f.weight) - Math.abs(b - f.weight) || b - a,
    );
    let data: ArrayBuffer | null = null;
    let got = 0;
    for (const w of order) {
      data = await latinWoff2(f.family, w);
      if (data) {
        got = w;
        break;
      }
    }
    if (!data)
      throw new Error(
        `"${f.family}" is not on Google Fonts. Check the brand's font name, as fonts.google.com spells it.`,
      );
    writeFileSync(join(out, f.file), Buffer.from(data));
    log(
      `  ${f.family} ${String(f.weight)} downloaded${got === f.weight ? "" : ` (as ${String(got)}, the nearest it has)`}`,
    );
  }
}
