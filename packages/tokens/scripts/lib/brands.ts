import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  checkBrand,
  checkBrandInput,
  checkKit,
  deriveKit,
  keptThemes,
  type BrandInput,
  type BrandKit,
  type Neutrals,
  type Palette,
} from "../../src/brand.ts";
import type { TokensSource } from "./schema.ts";

export const BRAND_NAME = /^[a-z][a-z0-9-]{1,30}$/;

/** The neutrals of tokens.json a brand is measured against. */
export function neutralsOf(source: TokensSource): Record<"dark" | "light", Neutrals> {
  const v = (name: string, theme: "dark" | "light") => {
    const t = source.color.tokens.find((c) => c.name === name);
    if (!t) throw new Error(`tokens.json has no color "${name}".`);
    return t.value[theme];
  };
  const of = (t: "dark" | "light") => ({
    bg: v("bg", t),
    surface: v("surface", t),
    surfaceRaised: v("surface-raised", t),
    text: v("text", t),
  });
  return { dark: of("dark"), light: of("light") };
}

/** Every color token of tokens.json, per theme, by camelCase name. */
export function paletteOf(source: TokensSource): Record<"dark" | "light", Palette> {
  const camel = (s: string) => s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
  const of = (t: "dark" | "light") =>
    Object.fromEntries(source.color.tokens.map((c) => [camel(c.name), c.value[t]]));
  return { dark: of("dark"), light: of("light") };
}

export type Brand = { color: string; note?: string } & BrandKit;

/** Reads brands/*.json, derives each set and checks it. Returns the brands or the problems. */
export function readBrands(
  dir: string,
  source: TokensSource,
): { brands: Record<string, Brand>; errors: string[] } {
  const neutrals = neutralsOf(source);
  const palette = paletteOf(source);
  const brands: Record<string, Brand> = {};
  const errors: string[] = [];
  if (!existsSync(dir)) return { brands, errors };
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort();
  for (const file of files) {
    const name = file.replace(/\.json$/, "");
    const raw = JSON.parse(readFileSync(join(dir, file), "utf8")) as Omit<BrandInput, "color"> & {
      color?: unknown;
      note?: unknown;
    };
    if (!BRAND_NAME.test(name)) {
      errors.push(`brands/${file}: the name must be lowercase letters, digits and dashes.`);
      continue;
    }
    const input: BrandInput = {
      color: typeof raw.color === "string" ? raw.color : "",
      ...(raw.palette && { palette: raw.palette }),
      ...(raw.fonts && { fonts: raw.fonts }),
      ...(raw.radius !== undefined && { radius: raw.radius }),
      ...(raw.keepText === true && { keepText: true }),
    };
    const invalid = checkBrandInput(input);
    if (invalid.length > 0) {
      for (const p of invalid) errors.push(`brands/${file}: ${p}`);
      continue;
    }
    const kit = deriveKit(input, palette);
    const misses = input.palette
      ? checkKit(kit, keptThemes(input))
      : checkBrand(
          {
            dark: kit.dark as never,
            light: kit.light as never,
          },
          neutrals,
        );
    for (const p of misses) errors.push(`brands/${file}: ${p}`);
    brands[name] = {
      color: input.color.toLowerCase(),
      ...(typeof raw.note === "string" && { note: raw.note }),
      ...kit,
    };
  }
  return { brands, errors };
}

export function buildBrandsTs(brands: Record<string, Brand>): string {
  return `// Generated from brands/*.json by scripts/generate.ts. Do not edit by hand.

export const brands = ${JSON.stringify(brands, null, 2)} as const;

export type BrandName = keyof typeof brands;
`;
}
