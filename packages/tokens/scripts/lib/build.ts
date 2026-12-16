// Pure generators: same tokens.json => same outputs, byte for byte.
import type { ThemeId, TokenEntry, TokensSource } from "./schema.ts";

export const DEFAULT_FPS = 30;

const HEADER = "Generated from tokens.json by scripts/generate.ts. Do not edit by hand.";

/** Converts milliseconds to whole frames (rounded to nearest). */
export function msToFrames(ms: number, fps = DEFAULT_FPS): number {
  return Math.round((ms * fps) / 1000);
}

/** "160ms" -> 160 */
export function parseMs(value: string): number {
  const m = /^(\d+(?:\.\d+)?)ms$/.exec(value.trim());
  if (!m?.[1]) throw new Error(`Invalid duration: "${value}" (expected "<n>ms")`);
  return Number(m[1]);
}

/** "cubic-bezier(0.23, 1, 0.32, 1)" -> [0.23, 1, 0.32, 1]; "linear" -> [0, 0, 1, 1] */
export function parseEasing(value: string): [number, number, number, number] {
  if (value.trim() === "linear") return [0, 0, 1, 1];
  const m = /^cubic-bezier\(([^)]+)\)$/.exec(value.trim());
  const nums = m?.[1]?.split(",").map((n) => Number(n.trim()));
  if (nums?.length !== 4 || nums.some((n) => Number.isNaN(n))) {
    throw new Error(`Invalid easing: "${value}"`);
  }
  return nums as [number, number, number, number];
}

/** "space-4" with prefix "space-" -> "4"; "ease-out" with prefix "ease-" -> "out" */
function key(name: string, prefix: string): string {
  return name.startsWith(prefix) ? name.slice(prefix.length) : name;
}

const toCamel = (s: string) => s.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());

function colorBlock(source: TokensSource, theme: ThemeId): string {
  return source.color.tokens.map((c) => `  --${c.name}: ${c.value[theme]};`).join("\n");
}

function scalarVars(source: TokensSource): string[] {
  const families = [
    source.spacing,
    source.radius,
    source.duration,
    source.easing,
    source.stagger,
  ] as const;
  return families.flatMap((f) => f.tokens.map((t: TokenEntry) => `  --${t.name}: ${t.value};`));
}

/** CSS variables: dark by default (and with data-theme="dark"), light with data-theme="light". */
export function buildCss(source: TokensSource): string {
  const fonts = Object.entries(source.type.families).map(([k, v]) => `  --font-${k}: ${v};`);
  return [
    `/* ${source.name}: ${HEADER} */`,
    `:root,\n[data-theme="dark"] {\n  color-scheme: dark;\n${colorBlock(source, "dark")}\n}`,
    `[data-theme="light"] {\n  color-scheme: light;\n${colorBlock(source, "light")}\n}`,
    `:root {\n${[...scalarVars(source), ...fonts].join("\n")}\n}`,
    "",
  ].join("\n\n");
}

/**
 * Tailwind CSS v4 theme. Replaces Tailwind's defaults so only brand utilities exist
 * (no loose colors, no ease-in).
 * Colors reference the tokens.css variables, so the light/dark theme keeps working.
 */
export function buildTailwindTheme(source: TokensSource): string {
  const colors = source.color.tokens.map((c) => `  --color-${c.name}: var(--${c.name});`);
  const radius = source.radius.tokens.map(
    (t) => `  --radius-${key(t.name, "radius-")}: ${t.value};`,
  );
  const ease = source.easing.tokens
    .filter((t) => t.name !== "ease-linear")
    .map((t) => `  --ease-${key(t.name, "ease-")}: ${t.value};`);
  const fonts = Object.entries(source.type.families).map(([k, v]) => `  --font-${k}: ${v};`);
  const text = source.type.groups.flatMap((g) =>
    g.styles.flatMap((s) => {
      const lines = [
        `  --text-${s.name}: ${s.fontSize};`,
        `  --text-${s.name}--line-height: ${s.lineHeight};`,
        `  --text-${s.name}--font-weight: ${String(s.fontWeight)};`,
      ];
      if (s.letterSpacing) lines.push(`  --text-${s.name}--letter-spacing: ${s.letterSpacing};`);
      return lines;
    }),
  );
  const base = source.spacing.tokens.find((t) => t.name === "space-1")?.value ?? "4px";
  return [
    `/* ${source.name}: ${HEADER} */`,
    `/* Usage: @import "tailwindcss"; @import "@repo/tokens/tokens.css"; @import "@repo/tokens/theme.css"; */`,
    `@theme {\n  --color-*: initial;\n  --radius-*: initial;\n  --ease-*: initial;\n  --font-*: initial;\n  --text-*: initial;\n\n  --spacing: ${base};\n${[...radius, ...ease, ...fonts, ...text].join("\n")}\n}`,
    `@theme inline {\n${colors.join("\n")}\n}`,
    "",
  ].join("\n\n");
}

/** Typed TypeScript object (`as const`) with values ready for Motion and Remotion. */
export function buildTs(source: TokensSource, fps = DEFAULT_FPS): string {
  const color = Object.fromEntries(
    (["dark", "light"] as const).map((theme) => [
      theme,
      Object.fromEntries(source.color.tokens.map((c) => [toCamel(c.name), c.value[theme]])),
    ]),
  );
  const timing = (list: TokenEntry[], prefix: string) =>
    Object.fromEntries(
      list.map((t) => {
        const ms = parseMs(t.value);
        return [toCamel(key(t.name, prefix)), { ms, frames: msToFrames(ms, fps) }];
      }),
    );
  const scalar = (list: TokenEntry[], prefix: string) =>
    Object.fromEntries(list.map((t) => [toCamel(key(t.name, prefix)), t.value]));

  const tokens = {
    name: source.name,
    fps,
    color,
    space: scalar(source.spacing.tokens, "space-"),
    radius: scalar(source.radius.tokens, "radius-"),
    duration: timing(source.duration.tokens, "duration-"),
    stagger: timing(source.stagger.tokens, "stagger-"),
    easing: Object.fromEntries(
      source.easing.tokens.map((t) => [toCamel(key(t.name, "ease-")), parseEasing(t.value)]),
    ),
    easingCss: scalar(source.easing.tokens, "ease-"),
    font: source.type.families,
    text: Object.fromEntries(
      source.type.groups.flatMap((g) =>
        g.styles.map((s) => [
          toCamel(s.name),
          {
            family: s.family ?? g.family,
            fontSize: s.fontSize,
            lineHeight: s.lineHeight,
            fontWeight: s.fontWeight,
            ...(s.letterSpacing ? { letterSpacing: s.letterSpacing } : {}),
          },
        ]),
      ),
    ),
  };
  return `// ${HEADER}\n\nexport const tokens = ${JSON.stringify(tokens, null, 2)} as const;\n`;
}
