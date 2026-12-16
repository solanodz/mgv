import { z } from "zod";

export const FORMATS = ["16:9", "9:16", "1:1"] as const;

export const words = (max: number) => (t: string) => t.trim().split(/\s+/).length <= max;

/** Required text with a word limit. */
export const text = (max: number, description: string) =>
  z
    .string()
    .trim()
    .min(1)
    .refine(words(max), { error: `Max ${max} words.` })
    .describe(`${description} Max ${max} words.`);

/** Path relative to the studio's public/ folder. No "..", no absolute paths. */
export const assetPath = (extensions: readonly string[]) =>
  z.string().regex(new RegExp(`^(?!/)(?!.*\\.\\.)[\\w\\-./]+\\.(${extensions.join("|")})$`, "i"), {
    error: `Expected a path relative to public/ with extension ${extensions.join(", ")}.`,
  });

export const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "svg"] as const;
/** Screen recordings: a device mockup can play one, muted. */
export const VIDEO_EXTENSIONS = ["mp4", "webm"] as const;
export const AUDIO_EXTENSIONS = ["mp3", "wav", "m4a", "ogg"] as const;

export const ICONS = [
  "code",
  "layers",
  "bolt",
  "sparkle",
  "chart",
  "globe",
  "play",
  "check",
  "shield",
  "lock",
] as const;

/**
 * The part a component plays in a shot.
 * - `lead`: tells the shot's idea. One at a time.
 * - `support`: goes with a lead (a label, a caption, a status). Two at most, after the lead.
 * - `backdrop`: fills the frame behind everything and stays still under the camera.
 * - `overlay`: covers the frame for a moment (a curtain).
 */
export const ROLES = ["lead", "support", "backdrop", "overlay"] as const;
export type Role = (typeof ROLES)[number];

/** Characters that render as emoji: emoji by default, or forced to with the variation selector. */
const EMOJI = /\p{Emoji_Presentation}|\uFE0F/u;
export const hasEmoji = (t: string): boolean => EMOJI.test(t);

/** Relative luminance of a #rrggbb color (WCAG 2). */
function luminance(hex: string): number {
  const channel = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG contrast ratio between two #rrggbb colors, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Agent-readable metadata. `props` is the Zod schema (without progress). */
export type ComponentMeta<S extends z.ZodType = z.ZodType> = {
  name: string;
  category: string;
  /** The part it plays in a shot. `backdrop` and `overlay` always go with `layout: "fill"`. */
  role: Role;
  /** It states a figure or quotes someone: the item should say where that comes from (`source`). */
  claim?: "figure" | "quote";
  description: string;
  whenToUse: readonly string[];
  avoid: readonly string[];
  props: S;
  /** How long it shows by default in a scene. */
  defaultDurationInFrames: number;
  /** Minimum for the enter animation to finish and be readable. */
  minDurationInFrames: number;
  /** `safe`: inside the safe margins. `fill`: covers the whole frame (backgrounds). */
  layout: "safe" | "fill";
  defaultPosition: "center" | "top" | "bottom";
  formats: readonly (typeof FORMATS)[number][];
  example: Record<string, unknown>;
};
