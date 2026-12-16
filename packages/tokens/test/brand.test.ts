import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readBrands, neutralsOf, paletteOf } from "../scripts/lib/brands.ts";
import type { TokensSource } from "../scripts/lib/schema.ts";
import {
  brandFontFiles,
  brandShift,
  checkBrand,
  checkBrandInput,
  checkKit,
  keptThemes,
  contrast,
  deriveBrand,
  deriveKit,
} from "../src/brand.ts";

const source = JSON.parse(
  readFileSync(join(import.meta.dirname, "..", "tokens.json"), "utf8"),
) as TokensSource;
const neutrals = neutralsOf(source);
const ours = paletteOf(source);

/** Every hue at every lightness and saturation, as hex. */
function sweep(): string[] {
  const out: string[] = [];
  for (let h = 0; h < 360; h += 15) {
    for (const s of [0, 0.35, 0.7, 1]) {
      for (const l of [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95]) {
        const f = (n: number) => {
          const k = (n + h / 30) % 12;
          const a = s * Math.min(l, 1 - l);
          return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
        };
        out.push(
          "#" +
            [f(0), f(8), f(4)]
              .map((v) =>
                Math.round(v * 255)
                  .toString(16)
                  .padStart(2, "0"),
              )
              .join(""),
        );
      }
    }
  }
  return out;
}

describe("deriveBrand", () => {
  it("any color gives a set that passes every pair in both themes", () => {
    const colors = sweep();
    expect(colors.length).toBeGreaterThan(600);
    const failing = colors.filter((c) => checkBrand(deriveBrand(c, neutrals), neutrals).length > 0);
    expect(failing).toEqual([]);
  });

  it("a color that already reads is kept exactly; one that doesn't moves only as far as it needs", () => {
    const set = deriveBrand("#5b8def", neutrals);
    expect(set.dark.accent).toBe("#5b8def");
    expect(set.light.accent).not.toBe("#5b8def");
    expect(contrast(set.light.accent, neutrals.light.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(set.light.accent, neutrals.light.bg)).toBeLessThan(5);
  });

  it("a yellow is darkened for light and kept for dark; a navy is lightened for dark", () => {
    const yellow = deriveBrand("#ffd400", neutrals);
    expect(yellow.dark.accent).toBe("#ffd400");
    expect(brandShift("#ffd400", yellow).light).toBeGreaterThan(0.2);
    const navy = deriveBrand("#1a237e", neutrals);
    expect(navy.light.accent).toBe("#1a237e");
    expect(navy.dark.onAccent).toBe(neutrals.dark.bg);
  });

  it("the hue stays: the derived accent is the same family", () => {
    const hue = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      return Math.atan2(Math.sqrt(3) * ((g ?? 0) - (b ?? 0)), 2 * (r ?? 0) - (g ?? 0) - (b ?? 0));
    };
    for (const c of ["#e53935", "#00a86b", "#7c3aed", "#ff7a00", "#5b8def"]) {
      const set = deriveBrand(c, neutrals);
      for (const t of ["dark", "light"] as const) {
        const d = Math.abs(hue(set[t].accent) - hue(c));
        expect(Math.min(d, 2 * Math.PI - d), `${c} ${t}`).toBeLessThan(0.25);
      }
    }
  });

  it("refuses something that is not a color", () => {
    expect(() => deriveBrand("blue", neutrals)).toThrow("#rrggbb");
  });
});

describe("deriveKit", () => {
  const all = sweep();
  const light = all.filter((c) => contrast(c, "#000000") > 12);
  const dark = all.filter((c) => contrast(c, "#ffffff") > 12);
  const accents = ["#ff6b35", "#5b8def", "#ffd400", "#1a237e", "#16a34a"];

  it("any light or dark ground with any ink gives a kit that passes in both themes", () => {
    const failing: string[] = [];
    for (const bg of light)
      for (const text of dark.slice(0, 6))
        for (const color of accents) {
          const kit = deriveKit({ color, palette: { light: { bg, text } } }, ours);
          if (checkKit(kit).length > 0) failing.push(`light ${bg}/${text}/${color}`);
        }
    for (const bg of dark)
      for (const text of light.slice(0, 6))
        for (const color of accents) {
          const kit = deriveKit({ color, palette: { dark: { bg, text } } }, ours);
          if (checkKit(kit).length > 0) failing.push(`dark ${bg}/${text}/${color}`);
        }
    expect(failing).toEqual([]);
    // The whole sweep, on purpose: about 30 s on a laptop, over two minutes on a CI runner.
  }, 300_000);

  it("keeps the colors it is given when they read, and derives the other theme in their hues", () => {
    const kit = deriveKit(
      { color: "#ff6b35", palette: { light: { bg: "#fffaf3", text: "#14213d" } } },
      ours,
    );
    expect(kit.light.bg).toBe("#fffaf3");
    expect(kit.light.text).toBe("#14213d");
    // The dark ground is a navy, from the ink, not our warm black.
    expect(kit.dark.bg).not.toBe(ours.dark.bg);
    const [r = 0, , b = 0] = [1, 3, 5].map((i) => parseInt(kit.dark.bg?.slice(i, i + 2) ?? "", 16));
    expect(b).toBeGreaterThan(r);
    expect(kit.light.border).toBe("#14213d12");
  });

  it("a gray or white accent becomes each theme's ink, as ours does", () => {
    const kit = deriveKit(
      { color: "#e5e5e6", palette: { dark: { bg: "#08090a", text: "#f7f8f8" } } },
      ours,
    );
    expect(kit.dark.accent).toBe(kit.dark.text);
    expect(kit.light.accent).toBe(kit.light.text);
    expect(checkKit(kit)).toEqual([]);
  });

  it("keepText keeps the person's text as given, and only its own pairs skip the check", () => {
    const input = {
      color: "#ffffff",
      palette: { light: { bg: "#ff5e1f", text: "#fff4ee" } },
      keepText: true,
    };
    const kit = deriveKit(input, ours);
    expect(kit.light.text).toBe("#fff4ee");
    expect(kit.light.accent).toBe("#fff4ee");
    expect(keptThemes(input)).toEqual(["light"]);
    expect(checkKit(kit)).not.toEqual([]);
    expect(checkKit(kit, keptThemes(input))).toEqual([]);
    // Without it, the same text is moved until it reads.
    const moved = deriveKit({ ...input, keepText: false }, ours);
    expect(moved.light.text).not.toBe("#fff4ee");
  });

  it("without a palette only the accent changes, as before", () => {
    const kit = deriveKit({ color: "#5b8def" }, ours);
    expect(Object.keys(kit.dark).sort()).toEqual(["accent", "accentSubtle", "focus", "onAccent"]);
    expect(kit.dark).toEqual(deriveBrand("#5b8def", neutrals).dark);
  });

  it("carries the faces and the radius factor", () => {
    const kit = deriveKit(
      {
        color: "#ff6b35",
        fonts: { heading: { family: "Instrument Serif", weight: 400 }, text: { family: "Inter" } },
        radius: 24,
      },
      ours,
    );
    expect(kit.fonts).toEqual({
      heading: { family: "Instrument Serif", weight: 400 },
      text: { family: "Inter" },
    });
    expect(kit.radiusScale).toBe(2);
    expect(brandFontFiles({ x: { color: "#000000", ...kit } }).map((f) => f.file)).toEqual([
      "brands/instrument-serif-400.woff2",
      "brands/inter-400.woff2",
      "brands/inter-500.woff2",
      "brands/inter-600.woff2",
    ]);
  });

  it("refuses a palette under the wrong theme, a bad family and a radius out of range", () => {
    expect(
      checkBrandInput({ color: "#ff6b35", palette: { dark: { bg: "#ffffff", text: "#000000" } } }),
    ).toEqual(["palette.dark.bg #ffffff is a light color; put it under palette.light."]);
    expect(checkBrandInput({ color: "#ff6b35", fonts: { text: { family: "x" } } })).toHaveLength(1);
    expect(checkBrandInput({ color: "#ff6b35", radius: 40 })).toHaveLength(1);
  });
});

describe("brands/", () => {
  it("every brand in the folder is derived and checked at generation", () => {
    const { brands, errors } = readBrands(join(import.meta.dirname, "..", "brands"), source);
    expect(errors).toEqual([]);
    expect(Object.keys(brands)).toEqual(expect.arrayContaining(["sample", "fieldnote"]));
  });
});
