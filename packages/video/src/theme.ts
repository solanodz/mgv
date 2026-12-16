import { brands, tokens, videoFormats, type VideoFormatId } from "@repo/tokens";
import type { CSSProperties } from "react";

/** The parts of a brand that aren't colors. */
type BrandLook = {
  fonts?: { heading?: { family: string; weight: number }; text?: { family: string } };
  radiusScale?: number;
};

const stack = (family: string) => `"${family}", ui-sans-serif, system-ui, sans-serif`;

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/**
 * Theme CSS variables as an inline style, so the Remotion bundle doesn't depend on loading
 * tokens.css. A brand replaces the color tokens it sets (the accent, or every color when it
 * has a palette), its faces and its radius factor; a bare accent replaces `accent` and `focus`.
 */
export function themeStyle(
  theme: "dark" | "light",
  accent?: string,
  brand?: string,
): CSSProperties {
  const vars: Record<string, string> = {};
  for (const [k, v] of Object.entries(tokens.color[theme])) vars[`--${kebab(k)}`] = v;
  for (const [k, v] of Object.entries(tokens.font)) vars[`--font-${k}`] = v;
  const entry = brand ? brands[brand] : undefined;
  if (entry) {
    for (const [k, v] of Object.entries(entry[theme])) vars[`--${kebab(k)}`] = v;
    const look: BrandLook = entry;
    const heading = look.fonts?.heading;
    if (heading) {
      vars["--font-heading"] = stack(heading.family);
      vars["--font-display"] = stack(heading.family);
      vars["--font-heading-weight"] = String(heading.weight);
    }
    if (look.fonts?.text) vars["--font-sans"] = stack(look.fonts.text.family);
    if (look.radiusScale !== undefined) vars["--radius-k"] = String(look.radiusScale);
  } else if (accent) {
    vars["--accent"] = accent;
    vars["--focus"] = accent;
  }
  return { ...vars, colorScheme: theme };
}

/** Safe-margin padding for the format. */
export function safeArea(format: VideoFormatId): CSSProperties {
  const { safe } = videoFormats[format];
  return { padding: `${safe.top}px ${safe.x}px ${safe.bottom}px` };
}
