/**
 * The brand kit: one client color in, the four accent tokens out for both themes, already
 * legible. The author never picks a pair of colors.
 *
 * - `accent` keeps the color's hue and as much of its chroma as fits, and moves only its
 *   lightness (in OKLCH), away from the background, until it reaches 4.5:1 on `bg`, `surface`
 *   and `surface-raised` and something can be written on it at 4.5:1. A color that already
 *   passes is kept exactly.
 * - `on-accent` is whichever of the theme's neutrals reads best on it.
 * - `accent-subtle` is the accent mixed into `bg`, as much as `text` on it still reads at 4.5:1.
 * - `focus` is the accent.
 *
 * Everything else (neutrals, spacing, radii, motion) stays ours.
 */

export type BrandTheme = "dark" | "light";
/** The neutrals a brand is measured against, per theme. */
export type Neutrals = { bg: string; surface: string; surfaceRaised: string; text: string };
export type BrandColors = { accent: string; onAccent: string; accentSubtle: string; focus: string };
export type BrandSet = Record<BrandTheme, BrandColors>;

/** Least contrast for text: WCAG AA. */
export const BRAND_MIN_CONTRAST = 4.5;
const SUBTLE_MIX = { dark: 0.22, light: 0.16 } as const;

// ── Color math ──────────────────────────────────────────────────────────────────

type RGB = [number, number, number];

const HEX = /^#[0-9a-fA-F]{6}$/;
export const isHex = (s: string): boolean => HEX.test(s);

function parse(hex: string): RGB {
  if (!isHex(hex.slice(0, 7))) throw new Error(`Expected a color #rrggbb, got "${hex}".`);
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as RGB;
}
const toHex = (rgb: RGB): string =>
  "#" +
  rgb
    .map((c) =>
      Math.round(Math.min(1, Math.max(0, c)) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/** WCAG 2 relative luminance and contrast. */
const luminance = (hex: string) => {
  const [r, g, b] = parse(hex).map(toLinear) as RGB;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

type LCH = { l: number; c: number; h: number };

function toOklch(hex: string): LCH {
  const [r, g, b] = parse(hex).map(toLinear) as RGB;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: L, c: Math.hypot(A, B), h: Math.atan2(B, A) };
}

/** Linear sRGB of an OKLCH color, possibly out of gamut. */
function oklchToLinear({ l: L, c, h }: LCH): RGB {
  const A = c * Math.cos(h);
  const B = c * Math.sin(h);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** The color at this lightness and hue with as much of the chroma as fits in sRGB. */
function inGamut(lch: LCH): string {
  const fits = (c: number) =>
    oklchToLinear({ ...lch, c }).every((v) => v >= -1e-4 && v <= 1 + 1e-4);
  let c = lch.c;
  if (!fits(c)) {
    let [lo, hi] = [0, c];
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
    c = lo;
  }
  return toHex(oklchToLinear({ ...lch, c }).map(toGamma) as RGB);
}

const mix = (a: string, b: string, t: number): string => {
  const [x, y] = [parse(a), parse(b)];
  return toHex(x.map((v, i) => v * t + (y[i] ?? 0) * (1 - t)) as RGB);
};

// ── Derivation ──────────────────────────────────────────────────────────────────

/** Candidates for text on the accent: the neutrals of both themes. */
const onCandidates = (n: Record<BrandTheme, Neutrals>) => [
  n.dark.bg,
  n.light.text,
  n.light.surface,
  n.dark.text,
];

function bestOn(accent: string, candidates: string[]): string {
  return candidates.reduce((best, c) => (contrast(c, accent) > contrast(best, accent) ? c : best));
}

function passes(accent: string, n: Neutrals, candidates: string[]): boolean {
  const grounds = [n.bg, n.surface, n.surfaceRaised];
  return (
    grounds.every((g) => contrast(accent, g) >= BRAND_MIN_CONTRAST) &&
    contrast(bestOn(accent, candidates), accent) >= BRAND_MIN_CONTRAST
  );
}

function deriveTheme(
  color: string,
  theme: BrandTheme,
  neutrals: Record<BrandTheme, Neutrals>,
): BrandColors {
  const n = neutrals[theme];
  const candidates = onCandidates(neutrals);
  let accent = color.toLowerCase();
  if (!passes(accent, n, candidates)) {
    // Away from the background: lighter on dark, darker on light.
    const lch = toOklch(accent);
    const step = theme === "dark" ? 0.005 : -0.005;
    for (let l = lch.l; l >= 0 && l <= 1; l += step) {
      const next = inGamut({ ...lch, l });
      if (passes(next, n, candidates)) {
        accent = next;
        break;
      }
    }
  }
  let accentSubtle = n.bg;
  for (let t: number = SUBTLE_MIX[theme]; t > 0; t -= 0.02) {
    const next = mix(accent, n.bg, t);
    if (contrast(n.text, next) >= BRAND_MIN_CONTRAST) {
      accentSubtle = next;
      break;
    }
  }
  return { accent, onAccent: bestOn(accent, candidates), accentSubtle, focus: accent };
}

/** The four accent tokens for both themes, from one brand color. */
export function deriveBrand(color: string, neutrals: Record<BrandTheme, Neutrals>): BrandSet {
  if (!isHex(color)) throw new Error(`Expected a color #rrggbb, got "${color}".`);
  return {
    dark: deriveTheme(color, "dark", neutrals),
    light: deriveTheme(color, "light", neutrals),
  };
}

/** Every pair a brand set must meet, and the ones it misses. */
export function checkBrand(set: BrandSet, neutrals: Record<BrandTheme, Neutrals>): string[] {
  const problems: string[] = [];
  for (const theme of ["dark", "light"] as const) {
    const s = set[theme];
    const n = neutrals[theme];
    const need = (what: string, a: string, b: string) => {
      const r = contrast(a, b);
      if (r < BRAND_MIN_CONTRAST)
        problems.push(`${theme}: ${what} is ${r.toFixed(2)}:1, below 4.5:1.`);
    };
    need("accent on bg", s.accent, n.bg);
    need("accent on surface", s.accent, n.surface);
    need("accent on surface-raised", s.accent, n.surfaceRaised);
    need("on-accent on accent", s.onAccent, s.accent);
    need("text on accent-subtle", n.text, s.accentSubtle);
    if (s.focus !== s.accent) problems.push(`${theme}: focus is not the accent.`);
  }
  return problems;
}

/** How far the accent moved from the brand color, in OKLCH lightness (0 to 1). */
export function brandShift(color: string, set: BrandSet): Record<BrandTheme, number> {
  const l = toOklch(color).l;
  return {
    dark: Math.abs(toOklch(set.dark.accent).l - l),
    light: Math.abs(toOklch(set.light.accent).l - l),
  };
}

// ── The full kit: palette, type and shape ───────────────────────────────────────

/**
 * What a brand file may say beyond its color. Each part is optional: without `palette` the
 * neutrals stay ours and only the accent changes, as before.
 *
 * - `palette`: the background and text color of one theme or both. The other neutrals
 *   (surfaces, borders, muted text) are derived from these two with the same steps ours take,
 *   and a theme that isn't given is derived from the one that is, in the brand's hues.
 * - `fonts.heading`: the face for titles, numbers and the logo wordmark, at one weight.
 * - `fonts.text`: the face for everything else. Code stays in our mono.
 * - `radius`: the brand's card corner, in web px; every radius scales by it.
 * - `keepText`: the text color of each theme `palette` gives stays exactly as given, even
 *   where it reads below 4.5:1, because the person chose it. Muted text and a neutral accent
 *   follow it. Status and code colors are still made legible.
 */
export type BrandInput = {
  color: string;
  palette?: Partial<Record<BrandTheme, { bg: string; text: string }>>;
  keepText?: boolean;
  fonts?: { heading?: { family: string; weight?: number }; text?: { family: string } };
  radius?: number;
};

/** Every color token of one theme, by camelCase name, as tokens.json has them. */
export type Palette = Record<string, string>;
export type BrandFonts = {
  heading?: { family: string; weight: number };
  text?: { family: string };
};
/** The overrides a brand makes: color tokens per theme, faces, and a radius factor. */
export type BrandKit = {
  dark: Palette;
  light: Palette;
  fonts?: BrandFonts;
  radiusScale?: number;
};

/** The weights the text face is loaded in: the ones the type styles use. */
export const TEXT_WEIGHTS = [400, 500, 600] as const;
/** Our card radius (`radius-lg`), the one a brand's `radius` is measured against. */
export const BASE_RADIUS = 12;
/** Colors made legible on the brand's grounds, beside the accent. */
const KEPT_LEGIBLE = [
  "success",
  "warning",
  "danger",
  "codeKeyword",
  "codeString",
  "codeNumber",
  "codeFunction",
  "codeProperty",
] as const;

const withL = (hex: string, l: number): string => inGamut({ ...toOklch(hex), l: clamp01(l) });
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const isLightGround = (bg: string) => toOklch(bg).l > 0.6;

/** Moves a color's lightness away from the ground until `ok` holds; null if it never does. */
function moveUntil(color: string, ground: string, ok: (c: string) => boolean): string | null {
  if (ok(color)) return color.toLowerCase();
  const lch = toOklch(color);
  const step = isLightGround(ground) ? -0.005 : 0.005;
  for (let l = lch.l; l >= 0 && l <= 1; l += step) {
    const next = inGamut({ ...lch, l });
    if (ok(next)) return next;
  }
  return null;
}

/** The other theme's bg and text, in the given theme's hues. */
function otherTheme(given: { bg: string; text: string }, to: BrandTheme) {
  const bg = toOklch(given.bg);
  const text = toOklch(given.text);
  return to === "dark"
    ? {
        bg: inGamut({ l: 0.17, c: Math.min(text.c, 0.035), h: text.h }),
        text: inGamut({ l: 0.95, c: Math.min(bg.c, 0.02), h: bg.h }),
      }
    : {
        bg: inGamut({ l: 0.975, c: Math.min(text.c, 0.02), h: text.h }),
        text: inGamut({ l: 0.22, c: Math.min(bg.c, 0.04), h: bg.h }),
      };
}

/** The most `text` can be mixed into `bg` and still read at `target` on every ground. */
function quietText(text: string, bg: string, grounds: string[], target: number): string {
  for (let t = 0.3; t <= 1; t += 0.01) {
    const c = mix(text, bg, t);
    if (grounds.every((g) => contrast(c, g) >= target)) return c;
  }
  return text;
}

/** The neutrals of one theme from its bg and text, stepping the way ours step. */
function neutralsFrom(bgIn: string, textIn: string, ours: Palette, keep = false): Palette {
  const bg = bgIn.toLowerCase();
  const dl = (name: string) => toOklch(ours[name] ?? "").l - toOklch(ours.bg ?? "").l;
  const lBg = toOklch(bg).l;
  const surface = withL(bg, lBg + dl("surface"));
  // On a ground already at the edge, the raised surface steps the other way.
  const raisedL = lBg + dl("surfaceRaised");
  const surfaceRaised = withL(bg, raisedL > 1 || raisedL < 0 ? lBg - dl("surfaceRaised") : raisedL);
  const grounds = [bg, surface, surfaceRaised];
  const text = keep
    ? textIn.toLowerCase()
    : (moveUntil(textIn, bg, (c) => grounds.every((g) => contrast(c, g) >= 7)) ??
      moveUntil(textIn, bg, (c) => grounds.every((g) => contrast(c, g) >= BRAND_MIN_CONTRAST)) ??
      textIn.toLowerCase());
  const alpha = (name: string) => (ours[name] ?? "").slice(7, 9) || "1a";
  const target = (name: string, floor: number) =>
    Math.max(floor, contrast(ours[name] ?? "", ours.bg ?? ""));
  return {
    bg,
    surface,
    surfaceRaised,
    text,
    border: text + alpha("border"),
    borderStrong: text + alpha("borderStrong"),
    // Kept text may not reach the target at all: muted then sits a step toward the ground.
    muted: keep
      ? mix(text, bg, 0.85)
      : quietText(text, bg, grounds, target("muted", BRAND_MIN_CONTRAST)),
    subtle: quietText(text, bg, [bg], target("subtle", 3)),
  };
}

const FAMILY = /^[A-Za-z0-9][A-Za-z0-9 ]{1,39}$/;

/** Problems with the parts of a brand file that aren't colors. */
export function checkBrandInput(input: BrandInput): string[] {
  const problems: string[] = [];
  if (!isHex(input.color)) problems.push(`"color" must be a color #rrggbb.`);
  // A brand file is JSON: a theme may come as anything.
  const palette = (input.palette ?? {}) as Record<string, { bg?: unknown; text?: unknown } | null>;
  for (const [theme, p] of Object.entries(palette)) {
    if (
      !p ||
      typeof p.bg !== "string" ||
      typeof p.text !== "string" ||
      !isHex(p.bg) ||
      !isHex(p.text)
    )
      problems.push(`palette.${theme} needs "bg" and "text" as colors #rrggbb.`);
    else if (theme === "dark" && isLightGround(p.bg))
      problems.push(`palette.dark.bg ${p.bg} is a light color; put it under palette.light.`);
    else if (theme === "light" && !isLightGround(p.bg))
      problems.push(`palette.light.bg ${p.bg} is a dark color; put it under palette.dark.`);
  }
  for (const part of ["heading", "text"] as const) {
    const f = input.fonts?.[part];
    if (f && !FAMILY.test(f.family))
      problems.push(`fonts.${part}.family must be a font family name, like "Inter".`);
  }
  const w = input.fonts?.heading?.weight;
  if (w !== undefined && (!Number.isInteger(w) || w < 100 || w > 900 || w % 100 !== 0))
    problems.push(`fonts.heading.weight must be 100, 200, ... 900.`);
  if (input.radius !== undefined && (input.radius < 0 || input.radius > 32))
    problems.push(`"radius" is the card corner in px, from 0 to 32.`);
  return problems;
}

/**
 * The whole kit for a brand: with a palette, every color token of both themes (neutrals
 * derived, text and accent made legible, status and code colors moved only as far as they
 * need); without one, just the accent. Plus the faces and the radius factor.
 */
export function deriveKit(input: BrandInput, ours: Record<BrandTheme, Palette>): BrandKit {
  const problems = checkBrandInput(input);
  if (problems.length > 0) throw new Error(problems.join(" "));
  const p = input.palette ?? {};
  const given = p.light ?? p.dark;
  const fonts: BrandFonts = {
    ...(input.fonts?.heading && {
      heading: { family: input.fonts.heading.family, weight: input.fonts.heading.weight ?? 600 },
    }),
    ...(input.fonts?.text && { text: { family: input.fonts.text.family } }),
  };
  const extra = {
    ...(Object.keys(fonts).length > 0 && { fonts }),
    ...(input.radius !== undefined && {
      radiusScale: Math.round((input.radius / BASE_RADIUS) * 100) / 100,
    }),
  };
  const oursNeutrals = (t: BrandTheme): Neutrals => ({
    bg: ours[t].bg ?? "",
    surface: ours[t].surface ?? "",
    surfaceRaised: ours[t].surfaceRaised ?? "",
    text: ours[t].text ?? "",
  });
  if (!given) {
    const set = deriveBrand(input.color, {
      dark: oursNeutrals("dark"),
      light: oursNeutrals("light"),
    });
    return { dark: { ...set.dark }, light: { ...set.light }, ...extra };
  }
  const base = (t: BrandTheme) => p[t] ?? otherTheme(given, t);
  const kept = keptThemes(input);
  const n = {
    dark: neutralsFrom(base("dark").bg, base("dark").text, ours.dark, kept.includes("dark")),
    light: neutralsFrom(base("light").bg, base("light").text, ours.light, kept.includes("light")),
  };
  const asNeutrals = (t: BrandTheme): Neutrals => ({
    bg: n[t].bg ?? "",
    surface: n[t].surface ?? "",
    surfaceRaised: n[t].surfaceRaised ?? "",
    text: n[t].text ?? "",
  });
  const both = { dark: asNeutrals("dark"), light: asNeutrals("light") };
  // A gray or white accent means monochrome buttons, as ours: in each theme it is that theme's
  // ink, not a gray made dark enough to read.
  const neutral = toOklch(input.color).c < 0.02;
  const accents = neutral
    ? {
        dark: deriveBrand(n.dark.text ?? "", both).dark,
        light: deriveBrand(n.light.text ?? "", both).light,
      }
    : deriveBrand(input.color, both);
  const kit = { ...extra } as BrandKit;
  for (const t of ["dark", "light"] as const) {
    const grounds = [n[t].bg, n[t].surface, n[t].surfaceRaised] as string[];
    const legible: Palette = {};
    for (const name of KEPT_LEGIBLE) {
      const c = ours[t][name];
      if (!c) continue;
      legible[name] =
        moveUntil(c, n[t].bg ?? "", (x) =>
          grounds.every((g) => contrast(x, g) >= BRAND_MIN_CONTRAST),
        ) ?? c;
    }
    // A neutral accent is the theme's ink: where the person kept the text, it is that text.
    const ink =
      neutral && kept.includes(t)
        ? {
            accent: n[t].text ?? "",
            onAccent: n[t].bg ?? "",
            accentSubtle: mix(n[t].text ?? "", n[t].bg ?? "", SUBTLE_MIX[t]),
            focus: n[t].text ?? "",
          }
        : accents[t];
    kit[t] = { ...n[t], ...legible, ...ink };
  }
  return kit;
}

/** The themes whose text the person kept as given (`keepText`): the ones `palette` names. */
export function keptThemes(input: BrandInput): BrandTheme[] {
  if (!input.keepText || !input.palette) return [];
  return (["dark", "light"] as const).filter((t) => input.palette?.[t] !== undefined);
}

/** The pairs `keepText` lets read below 4.5:1: the ones made of the kept text and its kin. */
const KEPT_PAIRS = /^(text|muted|accent|on-accent) on |^text on accent-subtle$/;

/**
 * Every pair a full kit must meet. Colors the kit doesn't set are ours, already checked. In
 * the `kept` themes, the pairs of the person's own text aren't held to 4.5:1.
 */
export function checkKit(kit: BrandKit, kept: readonly BrandTheme[] = []): string[] {
  const problems: string[] = [];
  for (const theme of ["dark", "light"] as const) {
    const k = kit[theme];
    const need = (what: string, a: string | undefined, b: string | undefined) => {
      if (!a || !b) return;
      if (kept.includes(theme) && KEPT_PAIRS.test(what)) return;
      const r = contrast(a.slice(0, 7), b.slice(0, 7));
      if (r < BRAND_MIN_CONTRAST)
        problems.push(`${theme}: ${what} is ${r.toFixed(2)}:1, below 4.5:1.`);
    };
    for (const ground of ["bg", "surface", "surfaceRaised"] as const) {
      need(`text on ${ground}`, k.text, k[ground]);
      need(`muted on ${ground}`, k.muted, k[ground]);
      need(`accent on ${ground}`, k.accent, k[ground]);
      for (const name of KEPT_LEGIBLE) need(`${name} on ${ground}`, k[name], k[ground]);
    }
    need("on-accent on accent", k.onAccent, k.accent);
    need("text on accent-subtle", k.text, k.accentSubtle);
  }
  return problems;
}

/** A font file a brand needs: its family at one weight, and where the fonts script puts it. */
export type BrandFontFile = { family: string; weight: number; file: string };

/**
 * The font files of every brand, under public/fonts/. The text face comes in each weight the
 * type styles use, the heading face in its one weight. A weight the family doesn't have is
 * filled with its nearest one by the fonts script, so the browser never fakes a bold.
 */
export function brandFontFiles(
  kits: Readonly<
    Record<
      string,
      {
        readonly color: string;
        readonly fonts?: {
          readonly heading?: { readonly family: string; readonly weight: number };
          readonly text?: { readonly family: string };
        };
      }
    >
  >,
): BrandFontFile[] {
  const seen = new Map<string, BrandFontFile>();
  const add = (family: string, weight: number) => {
    const slug = family.toLowerCase().replace(/\s+/g, "-");
    const file = `brands/${slug}-${String(weight)}.woff2`;
    seen.set(file, { family, weight, file });
  };
  for (const kit of Object.values(kits)) {
    if (kit.fonts?.heading) add(kit.fonts.heading.family, kit.fonts.heading.weight);
    if (kit.fonts?.text) for (const w of TEXT_WEIGHTS) add(kit.fonts.text.family, w);
  }
  return [...seen.values()];
}
