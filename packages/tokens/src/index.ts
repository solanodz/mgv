export { tokens } from "./generated/tokens.js";
export { MARK, MARK_BOX, MARK_ROUND, type MarkPiece } from "./mark.js";
import { brands as generated } from "./generated/brands.js";
import type { BrandFonts, Palette } from "./brand.js";

/** A brand as the video reads it: its color tokens per theme, faces and radius factor. */
export type Brand = {
  readonly color: string;
  readonly note?: string;
  readonly dark: Readonly<Palette>;
  readonly light: Readonly<Palette>;
  readonly fonts?: Readonly<BrandFonts>;
  readonly radiusScale?: number;
};
export type BrandName = keyof typeof generated;

/**
 * Every brand: the ones generated from brands/*.json, plus any a long-running process adds
 * after a person confirms one, without restarting (the agent's server).
 */
export const brands: Record<string, Brand> = { ...generated };

/** Adds or replaces a brand for this process. Files on disk are the record; this is a cache. */
export function addBrand(name: string, brand: Brand): void {
  brands[name] = brand;
}
export {
  BASE_RADIUS,
  BRAND_MIN_CONTRAST,
  TEXT_WEIGHTS,
  brandFontFiles,
  brandShift,
  checkBrand,
  checkBrandInput,
  checkKit,
  keptThemes,
  contrast,
  deriveBrand,
  deriveKit,
  type BrandColors,
  type BrandFontFile,
  type BrandFonts,
  type BrandInput,
  type BrandKit,
  type Palette,
  type BrandSet,
  type BrandTheme,
  type Neutrals,
} from "./brand.js";
export { springs, type SpringConfig, type SpringName } from "./springs.js";
export {
  PUBLISH_APP_IDS,
  coveredBy,
  fitsApps,
  knownApps,
  publishApps,
  safeAreaFor,
  type Covered,
  type PublishApp,
  type PublishAppId,
  type SafeArea,
} from "./apps.js";
export { videoFormats, type VideoFormat, type VideoFormatId } from "./video.js";

/** Converts milliseconds to whole frames. Use the same fps as the composition. */
export function msToFrames(ms: number, fps: number): number {
  return Math.round((ms * fps) / 1000);
}
