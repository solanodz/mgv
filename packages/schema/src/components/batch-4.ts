import { z } from "zod";
import { FORMATS, type ComponentMeta } from "../common.js";

// ── Loader ───────────────────────────────────────────────
export const LOADER_KINDS = [
  "spinner",
  "dots",
  "bars",
  "dot-matrix",
  "dither",
  "morph",
  "comet",
  "metaballs",
  "newton",
  "helix",
  "scramble",
  "percent",
  "ascii",
] as const;

export const LoaderSchema = z.object({
  kind: z
    .enum(LOADER_KINDS)
    .default("spinner")
    .describe(
      "Loader catalog: `spinner` spinning arc, `dots` three dots, `bars` bars in a wave, `dot-matrix` grid that lights up, `dither` dithered pixels, `morph` shape that changes, `comet` dot with a tail, `metaballs` blobs that merge, `newton` pendulum, `helix` double helix, `scramble` text that scrambles, `percent` percentage, `ascii` character spinner.",
    ),
  label: z
    .string()
    .trim()
    .min(1)
    .max(24)
    .optional()
    .describe("Text next to the loader; in `scramble` and `percent` it is part of the loader."),
  size: z.enum(["sm", "md", "lg"]).default("md"),
  tone: z.enum(["text", "muted", "accent"]).default("text"),
});
export const loader = {
  name: "Loader",
  category: "product",
  role: "support",
  description: "Looping loading indicator. Spins at the same speed on web and in video.",
  whenToUse: ["show that something is processing", "a waiting pause in a demo"],
  avoid: ["more than one loader on screen", "using it as background decoration"],
  props: LoaderSchema,
  defaultDurationInFrames: 90,
  minDurationInFrames: 36,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: { kind: "spinner", label: "Rendering" },
} as const satisfies ComponentMeta;

// ── ShaderBackground ─────────────────────────────────────
export const ShaderBackgroundSchema = z.object({
  variant: z
    .enum(["dither", "grain", "noise"])
    .default("dither")
    .describe(
      "Paper shaders. `dither`: dithered pixel noise. `grain`: wavy gradient with grain. `noise`: light filaments.",
    ),
  tone: z.enum(["text", "accent"]).default("text").describe("Which token the light comes from."),
  palette: z
    .enum(["mono", "color"])
    .default("mono")
    .describe(
      "`mono`: the tone over the background. `color`: blue, purple and pink, blended softly.",
    ),
  intensity: z.number().min(0).max(1).default(0.5).describe("Shader opacity over the background."),
  density: z.enum(["sparse", "base", "dense"]).default("base"),
});
export const shaderBackground = {
  name: "ShaderBackground",
  category: "background",
  role: "backdrop",
  description:
    "Full-frame background made with a shader (WebGL). Goes first in the timeline (stays underneath).",
  whenToUse: ["an opening or closing scene with rich texture", "add depth behind a title"],
  avoid: [
    "more than one background at a time",
    "behind small text (the pattern competes)",
    "placing it after other items (it covers them)",
  ],
  props: ShaderBackgroundSchema,
  defaultDurationInFrames: 300,
  minDurationInFrames: 1,
  layout: "fill",
  defaultPosition: "center",
  formats: FORMATS,
  example: { variant: "dither" },
} as const satisfies ComponentMeta;
