import { z } from "zod";
import {
  assetPath,
  FORMATS,
  ICONS,
  IMAGE_EXTENSIONS,
  VIDEO_EXTENSIONS,
  text,
  type ComponentMeta,
} from "../common.js";

// ── Subtitle ─────────────────────────────────────────────
/** Two lines of 42 characters: what fits at the bottom of the frame and can be read in time. */
export const SUBTITLE_MAX_CHARS = 84;

export const SubtitleSchema = z.object({
  text: text(20, "Supporting line or spoken phrase.")
    .max(SUBTITLE_MAX_CHARS, {
      error: `Max ${String(SUBTITLE_MAX_CHARS)} characters: two lines of 42.`,
    })
    .describe(
      `Supporting line or spoken phrase. Max 20 words and ${String(SUBTITLE_MAX_CHARS)} characters (two lines of 42).`,
    ),
  variant: z
    .enum(["plain", "caption", "shimmer"])
    .default("plain")
    .describe(
      "`plain`: gray supporting line. `caption`: plate with words that light up in time with the voice. `shimmer`: a shine sweeps across the text once.",
    ),
  align: z.enum(["left", "center"]).default("center"),
});
export const subtitle = {
  name: "Subtitle",
  category: "text",
  role: "support",
  description: "Supporting line under a title, or a caption for something being said.",
  whenToUse: ["complement a TitleReveal", "caption a voice-over"],
  avoid: ["long paragraphs", "repeating the title in other words"],
  props: SubtitleSchema,
  defaultDurationInFrames: 75,
  minDurationInFrames: 36,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: { text: "For the web and for video, from the same code." },
} as const satisfies ComponentMeta;

// ── Background ───────────────────────────────────────────
export const BackgroundSchema = z.object({
  variant: z
    .enum(["grid", "dots", "aurora"])
    .default("grid")
    .describe(
      "Background catalog. `grid`: a ring of light sweeps the grid. `dots`: a diagonal band lights up a dot matrix. `aurora`: diffuse light bands at the top. For more textured backgrounds, use ShaderBackground.",
    ),
  intensity: z.number().min(0).max(1).default(0.6).describe("Light strength (0 to 1)."),
  density: z
    .enum(["sparse", "base", "dense"])
    .default("base")
    .describe("Grid size or number of bands."),
  tone: z.enum(["text", "accent"]).default("text").describe("Which token the light comes from."),
});
export const background = {
  name: "Background",
  category: "background",
  role: "backdrop",
  description: "Full-frame animated background. Goes first in the timeline (stays underneath).",
  whenToUse: ["add texture to the whole scene", "tie several sections together"],
  avoid: ["more than one background at a time", "placing it after other items (it covers them)"],
  props: BackgroundSchema,
  defaultDurationInFrames: 300,
  minDurationInFrames: 1,
  layout: "fill",
  defaultPosition: "center",
  formats: FORMATS,
  example: { variant: "grid" },
} as const satisfies ComponentMeta;

// ── CTA ──────────────────────────────────────────────────
export const CTASchema = z.object({
  label: text(4, "Button text."),
  url: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .optional()
    .describe("Secondary text, for example a domain."),
  variant: z
    .enum(["solid", "outline", "arrow", "stateful"])
    .default("solid")
    .describe(
      "`solid`: filled button with a shine. `outline`: the border draws itself. `arrow`: the arrow travels along a stroke. `stateful`: shrinks, loads and confirms with `doneLabel`.",
    ),
  doneLabel: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .optional()
    .describe('Only `stateful`: final text. Defaults to "Done".'),
});
export const cta = {
  name: "CTA",
  category: "action",
  role: "lead",
  description: "Closing call to action: a button and, optionally, a URL.",
  whenToUse: ["end of the video", "closing a landing page"],
  avoid: ["more than one CTA per scene", "long labels"],
  props: CTASchema,
  defaultDurationInFrames: 90,
  minDurationInFrames: 60,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: { label: "Get started", url: "example.com" },
} as const satisfies ComponentMeta;

// ── LogoReveal ───────────────────────────────────────────
export const LogoRevealSchema = z.object({
  src: assetPath(IMAGE_EXTENSIONS)
    .optional()
    .describe("Logo in public/ (SVG or PNG). Without src, the placeholder wordmark is used."),
  name: z.string().trim().min(1).max(40).optional().describe("Brand name (alt text)."),
  variant: z
    .enum(["iris", "stroke", "cascade"])
    .default("iris")
    .describe(
      "`iris`: opens in a circle from the center. `stroke`: the wordmark draws itself and fills in. `cascade`: letters fall from the center outward. With `src`, only `iris` applies.",
    ),
});
export const logoReveal = {
  name: "LogoReveal",
  category: "brand",
  role: "lead",
  description: "Logo reveal.",
  whenToUse: ["opening", "sign-off at the end"],
  avoid: ["logos with their own background (use a transparent PNG/SVG)"],
  props: LogoRevealSchema,
  defaultDurationInFrames: 60,
  minDurationInFrames: 36,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: { variant: "iris" },
} as const satisfies ComponentMeta;

// ── Counter ──────────────────────────────────────────────
export const CounterSchema = z.object({
  value: z.number().describe("Final value."),
  from: z.number().default(0).describe("Initial value."),
  decimals: z.int().min(0).max(3).default(0),
  prefix: z.string().max(4).default(""),
  suffix: z.string().max(12).default("").describe("For example `%`, `+` or ` users`."),
  label: z.string().trim().max(40).optional().describe("Text below the number."),
  variant: z
    .enum(["odometer", "count"])
    .default("odometer")
    .describe(
      "`odometer`: each digit rolls to its value. `count`: the number counts up with motion blur.",
    ),
  size: z.enum(["stat", "compact"]).default("stat"),
});
export const counter = {
  name: "Counter",
  category: "data",
  role: "lead",
  claim: "figure",
  description: "Number that counts up to a value. For impressive metrics.",
  whenToUse: ["show a key figure", "achievements or volume"],
  avoid: ["several counters at once", "numbers without context (use label)"],
  props: CounterSchema,
  defaultDurationInFrames: 90,
  minDurationInFrames: 45,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: { value: 120, suffix: "+", label: "projects shipped" },
} as const satisfies ComponentMeta;

// ── FeatureList ──────────────────────────────────────────
export const FeatureListSchema = z.object({
  items: z
    .array(text(6, "Item."))
    .min(2, { error: "Expected 2 to 6 items." })
    .max(6, { error: "Expected 2 to 6 items." }),
  variant: z
    .enum(["check", "numbered"])
    .default("check")
    .describe("`check`: each item gets checked. `numbered`: rolling numbers joined by a line."),
  align: z
    .enum(["left", "center"])
    .default("center")
    .describe("`center` centers the block; items stay left-aligned."),
});
export const featureList = {
  name: "FeatureList",
  category: "content",
  role: "lead",
  description: "List of items that enter in sequence.",
  whenToUse: ["list services or benefits", "short steps"],
  avoid: ["more than 6 items", "long phrases"],
  props: FeatureListSchema,
  defaultDurationInFrames: 120,
  minDurationInFrames: 54,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: { items: ["Web", "Mobile", "AI"] },
} as const satisfies ComponentMeta;

// ── Card / CardGrid ──────────────────────────────────────
const CardDataSchema = z.object({
  title: text(5, "Card title."),
  text: z
    .string()
    .trim()
    .refine((t) => t.split(/\s+/).length <= 16, { error: "Max 16 words." })
    .optional(),
  icon: z
    .enum(ICONS)
    .optional()
    .describe(`One of: ${ICONS.join(", ")}.`),
});
const cardVariant = z
  .enum(["surface", "outline", "spotlight", "tilt"])
  .default("surface")
  .describe(
    "`surface`: raised background, the icon draws itself. `outline`: border only. `spotlight`: a light sweeps across the card. `tilt`: enters tilted in 3D and settles.",
  );

export const CardSchema = CardDataSchema.extend({ variant: cardVariant });
export const card = {
  name: "Card",
  category: "content",
  role: "lead",
  description: "Card with icon, title and text.",
  whenToUse: ["highlight a single idea in detail"],
  avoid: ["several separate cards (use CardGrid)"],
  props: CardSchema,
  defaultDurationInFrames: 90,
  minDurationInFrames: 30,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: { title: "Render to MP4", text: "A JSON scene becomes a video.", icon: "play" },
} as const satisfies ComponentMeta;

export const CardGridSchema = z.object({
  cards: z
    .array(CardDataSchema)
    .min(2, { error: "Expected 2 to 6 cards." })
    .max(6, { error: "Expected 2 to 6 cards." }),
  variant: z
    .enum(["wave", "deal"])
    .default("wave")
    .describe(
      "`wave`: enter in a diagonal wave. `deal`: come out of a central deck and get dealt.",
    ),
  cardVariant,
});
export const cardGrid = {
  name: "CardGrid",
  category: "content",
  role: "lead",
  description: "Grid of cards that enter staggered. In 9:16 they stack in one column.",
  whenToUse: ["compare or present 2 to 6 ideas of the same weight"],
  avoid: ["more than 3 cards with long text in 9:16 (they don't fit)"],
  props: CardGridSchema,
  defaultDurationInFrames: 120,
  minDurationInFrames: 48,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: {
    cards: [
      { title: "Web", icon: "globe" },
      { title: "Video", icon: "play" },
    ],
  },
} as const satisfies ComponentMeta;

// ── DeviceMockup ─────────────────────────────────────────
export const DeviceMockupSchema = z.object({
  device: z.enum(["laptop", "phone"]).default("laptop"),
  src: assetPath([...IMAGE_EXTENSIONS, ...VIDEO_EXTENSIONS])
    .optional()
    .describe(
      "Screenshot or screen recording (mp4, webm) in public/. A recording plays muted from the start of the shot. Without src, a skeleton UI is shown.",
    ),
  alt: z.string().max(120).default(""),
});
export const deviceMockup = {
  name: "DeviceMockup",
  category: "product",
  role: "lead",
  description:
    "Laptop or phone screen with a screenshot. The laptop opens its lid, the phone turns to face forward; the UI builds in afterward.",
  whenToUse: ["show the product", "accompany a subtitle that explains a feature"],
  avoid: ["screenshots with small text that is unreadable in video"],
  props: DeviceMockupSchema,
  defaultDurationInFrames: 105,
  minDurationInFrames: 54,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: { device: "laptop" },
} as const satisfies ComponentMeta;
