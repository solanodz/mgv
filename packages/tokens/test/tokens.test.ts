import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildCss,
  buildTailwindTheme,
  buildTs,
  msToFrames,
  parseEasing,
  parseMs,
} from "../scripts/lib/build.ts";
import { validate, type ThemeId, type TokensSource } from "../scripts/lib/schema.ts";

const source = JSON.parse(
  readFileSync(join(import.meta.dirname, "..", "tokens.json"), "utf8"),
) as TokensSource;

const color = (name: string, theme: ThemeId): string => {
  const token = source.color.tokens.find((c) => c.name === name);
  if (!token) throw new Error(`Missing color "${name}"`);
  return token.value[theme];
};

/** WCAG 2 contrast between two hex colors. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r = 0, g = 0, bl = 0] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe("tokens.json", () => {
  it("is valid", () => {
    expect(validate(source)).toEqual([]);
  });

  it("reports readable errors", () => {
    const broken = structuredClone(source);
    const [bg] = broken.color.tokens;
    if (bg) bg.value.light = "red";
    expect(validate(broken)).toContain(
      'color.bg.light: expected a hex #rrggbb or #rrggbbaa, got "red"',
    );
  });
});

describe("AA contrast in both themes", () => {
  const pairs: [fg: string, bg: string, min: number][] = [
    ["text", "bg", 4.5],
    ["text", "surface", 4.5],
    ["text", "surface-raised", 4.5],
    ["text", "accent-subtle", 4.5],
    ["muted", "bg", 4.5],
    ["muted", "surface", 4.5],
    ["subtle", "bg", 4.5],
    ["subtle", "surface", 4.5],
    ["subtle", "surface-raised", 4.5],
    ["accent", "bg", 4.5],
    ["on-accent", "accent", 4.5],
    ["success", "bg", 4.5],
    ["warning", "bg", 4.5],
    ["danger", "bg", 4.5],
    ...(["keyword", "string", "number", "function", "property"] as const).flatMap(
      (k): [string, string, number][] => [
        [`code-${k}`, "surface", 4.5],
        [`code-${k}`, "surface-raised", 4.5],
      ],
    ),
    ["focus", "bg", 3],
    ["focus", "surface", 3],
  ];
  for (const theme of ["dark", "light"] as const) {
    it.each(pairs)(`${theme}: %s on %s ≥ %d:1`, (fg, bg, min) => {
      expect(contrast(color(fg, theme), color(bg, theme))).toBeGreaterThanOrEqual(min);
    });
  }
});

describe("motion", () => {
  it("converts durations to frames at 30 fps like the guide's table", () => {
    const frames = Object.fromEntries(
      source.duration.tokens.map((t) => [t.name, msToFrames(parseMs(t.value))]),
    );
    expect(frames).toEqual({
      "duration-instant": 3,
      "duration-fast": 5,
      "duration-base": 7,
      "duration-slow": 12,
      "duration-scene": 45,
    });
  });

  it("parses easing curves", () => {
    expect(parseEasing("cubic-bezier(0.23, 1, 0.32, 1)")).toEqual([0.23, 1, 0.32, 1]);
    expect(parseEasing("linear")).toEqual([0, 0, 1, 1]);
    expect(() => parseEasing("ease-in")).toThrow('Invalid easing: "ease-in"');
  });

  it("does not define ease-in", () => {
    expect(source.easing.tokens.map((t) => t.name)).not.toContain("ease-in");
  });
});

describe("generated outputs", () => {
  it("are deterministic", () => {
    expect(buildCss(source)).toBe(buildCss(source));
    expect(buildTailwindTheme(source)).toBe(buildTailwindTheme(source));
    expect(buildTs(source)).toBe(buildTs(source));
  });

  it("tokens.css declares every color in both themes", () => {
    const css = buildCss(source);
    const [dark = "", light = ""] = css.split('[data-theme="light"]');
    for (const c of source.color.tokens) {
      expect(dark).toContain(`--${c.name}: ${c.value.dark};`);
      expect(light).toContain(`--${c.name}: ${c.value.light};`);
    }
  });

  it("the Tailwind theme replaces the defaults and references the variables", () => {
    const theme = buildTailwindTheme(source);
    for (const ns of ["color", "radius", "ease", "font", "text"]) {
      expect(theme).toContain(`--${ns}-*: initial;`);
    }
    expect(theme).toContain("--spacing: 4px;");
    expect(theme).toContain("--color-accent: var(--accent);");
    expect(theme).toContain("--ease-out: cubic-bezier(0.23, 1, 0.32, 1);");
    expect(theme).toContain("--text-video-display--letter-spacing: -0.03em;");
    expect(theme).not.toMatch(/--ease-in:/);
  });

  it("the TS object includes ms and frames", () => {
    const ts = buildTs(source);
    expect(ts).toContain('"scene": {\n      "ms": 1500,\n      "frames": 45\n    }');
    expect(ts).toMatch(/as const;\n$/);
  });
});
