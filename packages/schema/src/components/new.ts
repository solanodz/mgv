import { z } from "zod";
import {
  assetPath,
  FORMATS,
  ICONS,
  IMAGE_EXTENSIONS,
  text,
  words,
  type ComponentMeta,
} from "../common.js";

const shortText = (max: number, maxChars: number, description: string) =>
  z
    .string()
    .trim()
    .min(1)
    .max(maxChars)
    .refine(words(max), { error: `Max ${max} words.` })
    .describe(`${description} Max ${max} words.`);

// ── Highlight ────────────────────────────────────────────
export const HighlightSchema = z
  .object({
    text: text(10, "The full phrase."),
    highlight: shortText(3, 40, "Part of `text` to mark (must appear verbatim)."),
    variant: z
      .enum(["marker", "underline", "circle"])
      .default("marker")
      .describe(
        "`marker`: highlighter background that sweeps across. `underline`: hand-drawn underline. `circle`: a stroke circles the word.",
      ),
    align: z.enum(["left", "center"]).default("center"),
  })
  .refine((p) => p.text.includes(p.highlight), {
    error: "`highlight` must appear inside `text`.",
    path: ["highlight"],
  });
export const highlight = {
  name: "Highlight",
  category: "text",
  role: "support",
  description: "Large phrase with a hand-marked part. Draws the eye to the key idea.",
  whenToUse: ["emphasize the main benefit", "a single word that matters"],
  avoid: ["marking more than 3 words", "using it alongside another TitleReveal on screen"],
  props: HighlightSchema,
  defaultDurationInFrames: 90,
  minDurationInFrames: 40,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: { text: "Design that feels fast", highlight: "fast", variant: "marker" },
} as const satisfies ComponentMeta;

// ── Quote ────────────────────────────────────────────────
export const QuoteSchema = z.object({
  quote: text(30, "The quote, without quotation marks."),
  author: shortText(4, 40, "Who said it."),
  role: z.string().trim().min(1).max(50).optional().describe("Role or company."),
  avatar: assetPath(IMAGE_EXTENSIONS)
    .optional()
    .describe("Photo in public/. Without avatar, initials are shown."),
  variant: z
    .enum(["reading", "stacked"])
    .default("reading")
    .describe("`reading`: words light up as if being read. `stacked`: they enter one at a time."),
  align: z.enum(["left", "center"]).default("center"),
});
export const quote = {
  name: "Quote",
  category: "content",
  role: "lead",
  claim: "quote",
  description: "Testimonial with author and avatar.",
  whenToUse: ["social proof", "a customer's voice"],
  avoid: ["quotes longer than 30 words", "made-up testimonials"],
  props: QuoteSchema,
  defaultDurationInFrames: 150,
  minDurationInFrames: 60,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: {
    quote: "We went from weeks to days to launch each campaign.",
    author: "Ana Pérez",
    role: "Marketing",
  },
} as const satisfies ComponentMeta;

// ── Stat ─────────────────────────────────────────────────
export const StatSchema = z.object({
  value: z.number().describe("Main value."),
  decimals: z.int().min(0).max(3).default(0),
  prefix: z.string().max(4).default(""),
  suffix: z.string().max(12).default(""),
  label: shortText(5, 40, "What the number measures."),
  delta: z
    .number()
    .optional()
    .describe("Change. Positive goes up (green, ▲), negative goes down (red, ▼)."),
  period: z
    .string()
    .trim()
    .max(24)
    .optional()
    .describe('Period of the delta. E.g. "vs. last month".'),
  series: z
    .array(z.number())
    .min(3)
    .max(24)
    .optional()
    .describe("Series for the trend line (3 to 24 points)."),
  variant: z
    .enum(["card", "plain"])
    .default("card")
    .describe("`card`: inside a card. `plain`: no background."),
});
export const stat = {
  name: "Stat",
  category: "data",
  role: "lead",
  claim: "figure",
  description: "Dashboard metric: rolling number, trend line that draws itself, and change.",
  whenToUse: ["a KPI with context", "show growth"],
  avoid: ["more than one large Stat per scene", "series unrelated to the number"],
  props: StatSchema,
  defaultDurationInFrames: 120,
  minDurationInFrames: 54,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: {
    value: 48200,
    prefix: "$",
    label: "Monthly revenue",
    delta: 12.4,
    period: "vs. last month",
    series: [12, 18, 15, 22, 28, 26, 34],
  },
} as const satisfies ComponentMeta;

// ── BarChart ─────────────────────────────────────────────
export const BarChartSchema = z.object({
  data: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(14),
        value: z.number().nonnegative(),
      }),
    )
    .min(2, { error: "Expected 2 to 8 bars." })
    .max(8, { error: "Expected 2 to 8 bars." }),
  title: z.string().trim().max(50).optional(),
  highlight: z
    .int()
    .min(0)
    .optional()
    .describe("Index of the highlighted bar. Defaults to the largest."),
  variant: z.enum(["vertical", "horizontal"]).default("vertical"),
  decimals: z.int().min(0).max(2).default(0),
  suffix: z.string().max(6).default(""),
});
export const barChart = {
  name: "BarChart",
  category: "data",
  role: "lead",
  description: "Bars that grow in a wave with the value riding on the tip. Highlights one bar.",
  whenToUse: ["compare a few categories", "show a short trend"],
  avoid: ["more than 8 bars", "data that needs precise axes"],
  props: BarChartSchema,
  defaultDurationInFrames: 120,
  minDurationInFrames: 54,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: {
    title: "Projects per year",
    data: [
      { label: "2022", value: 14 },
      { label: "2023", value: 26 },
      { label: "2024", value: 41 },
    ],
  },
} as const satisfies ComponentMeta;

// ── Badge ────────────────────────────────────────────────
export const BadgeSchema = z.object({
  label: shortText(3, 24, "Label text."),
  variant: z
    .enum(["soft", "solid", "status"])
    .default("soft")
    .describe("`soft` and `solid`: label. `status`: loads and confirms with `doneLabel`."),
  doneLabel: z.string().trim().min(1).max(24).optional().describe("Only `status`: final text."),
  icon: z
    .enum(ICONS)
    .optional()
    .describe(`One of: ${ICONS.join(", ")}.`),
});
export const badge = {
  name: "Badge",
  category: "action",
  role: "support",
  description: "Small label. `status` shows a process that finishes successfully.",
  whenToUse: ["announce something new above a title", "show a status"],
  avoid: ["more than one per scene", "using it as a button"],
  props: BadgeSchema,
  defaultDurationInFrames: 75,
  minDurationInFrames: 45,
  layout: "safe",
  defaultPosition: "top",
  formats: FORMATS,
  example: { label: "New", icon: "sparkle" },
} as const satisfies ComponentMeta;

// ── Timeline ─────────────────────────────────────────────
export const TimelineSchema = z.object({
  items: z
    .array(
      z.object({
        date: z.string().trim().min(1).max(16).describe("Date or short label."),
        title: shortText(4, 32, "Milestone."),
        text: z.string().trim().max(60).optional(),
      }),
    )
    .min(2, { error: "Expected 2 to 5 milestones." })
    .max(5, { error: "Expected 2 to 5 milestones." }),
  variant: z
    .enum(["vertical", "horizontal"])
    .default("vertical")
    .describe("`vertical` works in 9:16. `horizontal`, in 16:9 with up to 4 milestones."),
});
export const timeline = {
  name: "Timeline",
  category: "content",
  role: "lead",
  description: "Milestones in sequence: the line advances and each node lights up as it arrives.",
  whenToUse: ["work process", "company history"],
  avoid: ["more than 5 milestones", "horizontal in 9:16"],
  props: TimelineSchema,
  defaultDurationInFrames: 150,
  minDurationInFrames: 72,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: {
    items: [
      { date: "Week 1", title: "Discovery" },
      { date: "Week 3", title: "Design" },
      { date: "Week 6", title: "Launch" },
    ],
  },
} as const satisfies ComponentMeta;

// ── CodeBlock ────────────────────────────────────────────
export const CodeBlockSchema = z.object({
  code: z
    .string()
    .min(1)
    .refine((c) => c.split("\n").length <= 14, { error: "Max 14 lines." })
    .refine((c) => c.split("\n").every((l) => l.length <= 60), {
      error: "Max 60 characters per line.",
    })
    .describe("Code. Max 14 lines of 60 characters."),
  filename: z.string().trim().max(40).optional(),
  language: z.string().trim().max(12).optional(),
  variant: z
    .enum(["typing", "lines"])
    .default("typing")
    .describe(
      "`typing`: types out with a caret. `lines`: lines enter and `highlight` is emphasized.",
    ),
  highlight: z.int().min(1).optional().describe("Line to highlight (1 = first)."),
});
export const codeBlock = {
  name: "CodeBlock",
  category: "product",
  role: "lead",
  description: "Code block that types itself out or highlights a line.",
  whenToUse: ["show an API or a command", "developer product"],
  avoid: ["long code (becomes unreadable in video)", "more than one block per scene"],
  props: CodeBlockSchema,
  defaultDurationInFrames: 150,
  minDurationInFrames: 90,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: { code: 'const scene = await load("promo.json");', filename: "scene.ts" },
} as const satisfies ComponentMeta;

// ── Transition ───────────────────────────────────────────
export const TransitionSchema = z.object({
  variant: z
    .enum(["wipe", "iris", "slats", "fade"])
    .default("wipe")
    .describe(
      "Covers the frame in the first half and uncovers it in the second. `wipe`: sideways sweep. `iris`: circle. `slats`: blinds. `fade`: fade.",
    ),
  tone: z
    .enum(["surface", "accent"])
    .default("surface")
    .describe("`surface`: subtle. `accent`: bold."),
});
export const transition = {
  name: "Transition",
  category: "background",
  role: "overlay",
  description:
    "Full-frame curtain for changing scenes: place it so its midpoint lines up with the cut.",
  whenToUse: ["separate two sections", "a strong change of topic"],
  avoid: [
    "more than 3 per video",
    "using it for every item (that is what transitionIn/Out is for)",
  ],
  props: TransitionSchema,
  defaultDurationInFrames: 24,
  minDurationInFrames: 24,
  layout: "fill",
  defaultPosition: "center",
  formats: FORMATS,
  example: { variant: "wipe" },
} as const satisfies ComponentMeta;
