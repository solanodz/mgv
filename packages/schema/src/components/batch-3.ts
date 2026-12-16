import { z } from "zod";
import { FORMATS, ICONS, text, type ComponentMeta } from "../common.js";

const icon = z
  .enum(ICONS)
  .optional()
  .describe(`One of: ${ICONS.join(", ")}.`);
const label = (max: number) => z.string().trim().min(1).max(max);
const between = (min: number, max: number, what: string) => ({
  error: `Expected ${min} to ${max} ${what}.`,
});

const base = {
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
} as const;

// ── Tabs ─────────────────────────────────────────────────
export const TabsSchema = z.object({
  tabs: z
    .array(label(14))
    .min(2, between(2, 5, "tabs"))
    .max(5, between(2, 5, "tabs")),
  panels: z.array(text(12, "Tab content.")).max(5).optional(),
  sequence: z
    .array(z.int().min(0).max(4))
    .min(1)
    .max(6)
    .optional()
    .describe("Visit order (indices). Defaults to all, left to right."),
  variant: z.enum(["pill", "underline"]).default("pill"),
});
export const tabs = {
  name: "Tabs",
  category: "product",
  role: "lead",
  description: "Tabs with a single indicator that slides with a spring.",
  whenToUse: ["show sections of a product", "compare modes"],
  avoid: ["more than 5 tabs", "long names"],
  props: TabsSchema,
  defaultDurationInFrames: 120,
  minDurationInFrames: 90,
  ...base,
  example: { tabs: ["Web", "Video", "Docs"] },
} as const satisfies ComponentMeta;

// ── Progress ─────────────────────────────────────────────
export const ProgressSchema = z.object({
  value: z.number().min(0).max(100).describe("Final value, from 0 to 100."),
  label: z.string().trim().max(32).optional(),
  variant: z
    .enum(["bar", "ring", "steps"])
    .default("bar")
    .describe("`bar`: the % rides on the tip. `ring`: ring. `steps`: 12 segments."),
});
export const progress = {
  name: "Progress",
  category: "data",
  role: "lead",
  description: "Progress indicator that fills with ease-in-out.",
  whenToUse: ["uploads, renders, quotas", "a single percentage"],
  avoid: ["comparing several values (use BarChart)"],
  props: ProgressSchema,
  defaultDurationInFrames: 90,
  minDurationInFrames: 60,
  ...base,
  example: { value: 72, label: "Uploading promo.mp4" },
} as const satisfies ComponentMeta;

// ── CodeInput ────────────────────────────────────────────
export const CodeInputSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z]{4,6}$/, { error: "4 to 6 letters or digits." }),
  label: z.string().trim().max(32).default("Verification code"),
  doneLabel: z.string().trim().min(1).max(20).default("Verified"),
  variant: z.enum(["boxes", "line"]).default("boxes"),
});
export const codeInput = {
  name: "CodeInput",
  category: "product",
  role: "lead",
  description: "Verification code that fills itself in and confirms with a check.",
  whenToUse: ["onboarding", "security or passwordless login"],
  avoid: ["codes longer than 6 characters"],
  props: CodeInputSchema,
  defaultDurationInFrames: 105,
  minDurationInFrames: 75,
  ...base,
  example: { code: "482913" },
} as const satisfies ComponentMeta;

// ── ToggleList ───────────────────────────────────────────
export const ToggleListSchema = z.object({
  items: z
    .array(
      z.object({
        label: label(28),
        description: z.string().trim().max(40).optional(),
        on: z.boolean().default(true),
      }),
    )
    .min(2, between(2, 5, "options"))
    .max(5, between(2, 5, "options")),
  variant: z.enum(["switch", "checkbox"]).default("switch"),
});
export const toggleList = {
  name: "ToggleList",
  category: "product",
  role: "lead",
  description: "Settings that turn on one at a time, like someone configuring the product.",
  whenToUse: ["show options or integrations", "customization"],
  avoid: ["more than 5 options"],
  props: ToggleListSchema,
  defaultDurationInFrames: 105,
  minDurationInFrames: 75,
  ...base,
  example: { items: [{ label: "Automatic captions" }, { label: "Export in 4K" }] },
} as const satisfies ComponentMeta;

// ── CommandPalette ───────────────────────────────────────
export const CommandPaletteSchema = z.object({
  items: z
    .array(z.object({ label: label(28), icon, shortcut: z.string().trim().max(4).optional() }))
    .min(3, between(3, 7, "commands"))
    .max(7, between(3, 7, "commands")),
  query: z.string().trim().max(20).default("").describe("What gets typed to filter."),
  select: z.int().min(0).max(6).optional().describe("Index of the chosen command."),
  placeholder: z.string().trim().max(28).default("Search for a command"),
  variant: z.enum(["filter", "browse"]).default("filter"),
});
export const commandPalette = {
  name: "CommandPalette",
  category: "product",
  role: "lead",
  description: "Command palette: type, find, choose. A single highlight that slides.",
  whenToUse: ["products with shortcuts", "show speed of use"],
  avoid: ["more than 7 commands"],
  props: CommandPaletteSchema,
  defaultDurationInFrames: 120,
  minDurationInFrames: 96,
  ...base,
  example: {
    items: [{ label: "New project" }, { label: "Render video" }, { label: "Share" }],
    query: "vid",
  },
} as const satisfies ComponentMeta;

// ── Terminal ─────────────────────────────────────────────
export const TerminalSchema = z.object({
  lines: z
    .array(z.object({ kind: z.enum(["command", "output", "success"]), text: z.string().max(48) }))
    .min(2, between(2, 8, "lines"))
    .max(8, between(2, 8, "lines")),
  title: z.string().trim().max(20).default("zsh"),
  variant: z.enum(["window", "bare"]).default("window"),
});
export const terminal = {
  name: "Terminal",
  category: "product",
  role: "lead",
  description:
    "Scripted terminal: commands that type out, output that appears, success with a check.",
  whenToUse: ["developer tools", "show an installation"],
  avoid: ["long output", "more than 8 lines"],
  props: TerminalSchema,
  defaultDurationInFrames: 150,
  minDurationInFrames: 120,
  ...base,
  example: {
    lines: [
      { kind: "command", text: "pnpm create scene" },
      { kind: "success", text: "Scene ready" },
    ],
  },
} as const satisfies ComponentMeta;

// ── DiffView ─────────────────────────────────────────────
export const DiffViewSchema = z.object({
  lines: z
    .array(z.object({ kind: z.enum(["same", "del", "add"]), text: z.string().max(56) }))
    .min(2)
    .max(12),
  filename: z.string().trim().max(32).default("index.ts"),
  variant: z
    .enum(["marked", "inline"])
    .default("marked")
    .describe(
      "`marked`: everything visible and marked. `inline`: the new replaces the old on its line.",
    ),
});
export const diffView = {
  name: "DiffView",
  category: "product",
  role: "lead",
  description: "Code diff with + and −. Color always comes with its sign.",
  whenToUse: ["show a code change", "agents that edit"],
  avoid: ["more than 12 lines"],
  props: DiffViewSchema,
  defaultDurationInFrames: 120,
  minDurationInFrames: 90,
  ...base,
  example: {
    lines: [
      { kind: "del", text: 'format: "16:9",' },
      { kind: "add", text: 'format: "9:16",' },
    ],
  },
} as const satisfies ComponentMeta;

// ── CursorPath ───────────────────────────────────────────
export const CursorPathSchema = z.object({
  targets: z
    .array(z.object({ label: label(14), icon }))
    .min(2, between(2, 4, "buttons"))
    .max(4, between(2, 4, "buttons")),
  name: z.string().trim().max(14).optional().describe("Name next to the cursor."),
  variant: z.enum(["row", "grid"]).default("row"),
});
export const cursorPath = {
  name: "CursorPath",
  category: "product",
  role: "lead",
  description: "Virtual cursor that moves across the UI in an arc and clicks.",
  whenToUse: ["product demos", "live collaboration"],
  avoid: ["more than 4 targets"],
  props: CursorPathSchema,
  defaultDurationInFrames: 150,
  minDurationInFrames: 120,
  ...base,
  example: { targets: [{ label: "Import" }, { label: "Publish" }], name: "Ana" },
} as const satisfies ComponentMeta;

// ── Pricing ──────────────────────────────────────────────
export const PricingSchema = z.object({
  plans: z
    .array(
      z.object({
        name: label(16),
        monthly: z.number().nonnegative(),
        yearly: z.number().nonnegative(),
        features: z.array(z.string().trim().max(28)).max(4).optional(),
        featured: z.boolean().default(false),
      }),
    )
    .min(1)
    .max(3),
  currency: z.string().max(3).default("$"),
  variant: z
    .enum(["toggle", "static"])
    .default("toggle")
    .describe("`toggle`: switches from monthly to yearly and the prices roll."),
  monthlyLabel: z.string().trim().max(12).default("Monthly"),
  yearlyLabel: z.string().trim().max(12).default("Yearly"),
  badge: z.string().trim().max(12).default("Popular"),
});
export const pricing = {
  name: "Pricing",
  category: "product",
  role: "lead",
  description: "Pricing cards with a monthly/yearly switch and rolling prices.",
  whenToUse: ["announce plans", "close a product video"],
  avoid: ["more than 3 plans", "more than 4 features per plan"],
  props: PricingSchema,
  defaultDurationInFrames: 120,
  minDurationInFrames: 96,
  ...base,
  example: { plans: [{ name: "Pro", monthly: 24, yearly: 19, featured: true }] },
} as const satisfies ComponentMeta;

// ── AvatarStack ──────────────────────────────────────────
export const AvatarStackSchema = z.object({
  names: z.array(label(32)).min(2).max(24),
  total: z.int().nonnegative().optional(),
  label: z.string().trim().max(32).optional(),
  variant: z.enum(["stack", "spread"]).default("stack"),
  locale: z.string().default("en-US"),
});
export const avatarStack = {
  name: "AvatarStack",
  category: "social",
  role: "lead",
  claim: "figure",
  description: "Avatars with initials that add up, with a people counter.",
  whenToUse: ["social proof", "a project team"],
  avoid: ["real photos without permission"],
  props: AvatarStackSchema,
  defaultDurationInFrames: 90,
  minDurationInFrames: 60,
  ...base,
  example: { names: ["Ana Pérez", "Bruno Díaz", "Carla Sosa"], total: 2480, label: "teams" },
} as const satisfies ComponentMeta;

// ── Rating ───────────────────────────────────────────────
export const RatingSchema = z.object({
  value: z.number().min(0).max(5),
  count: z.int().nonnegative().optional(),
  label: z.string().trim().max(16).default("reviews"),
  variant: z.enum(["stars", "bars"]).default("stars"),
  distribution: z
    .array(z.number().min(0).max(100))
    .length(5)
    .optional()
    .describe("For `bars`: % of reviews per star, from 5 to 1."),
  locale: z.string().default("en-US"),
});
export const rating = {
  name: "Rating",
  category: "social",
  role: "lead",
  claim: "figure",
  description: "Rating: stars that fill with a clip and a rolling number.",
  whenToUse: ["store or app reviews", "social proof"],
  avoid: ["made-up ratings"],
  props: RatingSchema,
  defaultDurationInFrames: 90,
  minDurationInFrames: 60,
  ...base,
  example: { value: 4.8, count: 1240 },
} as const satisfies ComponentMeta;

// ── FunnelChart ──────────────────────────────────────────
export const FunnelChartSchema = z.object({
  steps: z
    .array(z.object({ label: label(18), value: z.number().nonnegative() }))
    .min(2, between(2, 6, "steps"))
    .max(6, between(2, 6, "steps")),
  title: z.string().trim().max(40).optional(),
  variant: z.enum(["bars", "centered"]).default("bars"),
  locale: z.string().default("en-US"),
});
export const funnelChart = {
  name: "FunnelChart",
  category: "data",
  role: "lead",
  description: "Conversion funnel with the % between steps.",
  whenToUse: ["product conversion", "a process that filters"],
  avoid: ["steps that don't decrease"],
  props: FunnelChartSchema,
  defaultDurationInFrames: 105,
  minDurationInFrames: 72,
  ...base,
  example: {
    steps: [
      { label: "Visits", value: 48200 },
      { label: "Sign-ups", value: 9640 },
    ],
  },
} as const satisfies ComponentMeta;

// ── Burst ────────────────────────────────────────────────
export const BurstSchema = z.object({
  label: label(24),
  icon: z.enum(ICONS).default("sparkle"),
  seed: z.string().trim().max(24).optional(),
  variant: z
    .enum(["confetti", "sparks"])
    .default("confetti")
    .describe("`confetti`: paper bits with gravity. `sparks`: sparks in a ring."),
  count: z.int().min(8).max(32).default(28),
  palette: z
    .enum(["color", "mono"])
    .default("color")
    .describe("`color`: colored paper bits. `mono`: in the text color."),
});
export const burst = {
  name: "Burst",
  category: "brand",
  role: "lead",
  description: "Celebration: the center pops in with a spring and particles burst around it.",
  whenToUse: ["a milestone", "the end of a process"],
  avoid: ["more than one per video", "serious moments"],
  props: BurstSchema,
  defaultDurationInFrames: 75,
  minDurationInFrames: 60,
  ...base,
  example: { label: "Published!", icon: "check" },
} as const satisfies ComponentMeta;

// ── SwipeDeck ────────────────────────────────────────────
export const SwipeDeckSchema = z.object({
  cards: z
    .array(z.object({ title: label(20), text: z.string().trim().max(48).optional(), icon }))
    .min(2, between(2, 5, "cards"))
    .max(5, between(2, 5, "cards")),
  variant: z
    .enum(["swipe", "cycle"])
    .default("swipe")
    .describe("`swipe`: they fly off to the side. `cycle`: the top one moves to the back."),
});
export const swipeDeck = {
  name: "SwipeDeck",
  category: "product",
  role: "lead",
  description: "Deck of cards that get discarded or rotated.",
  whenToUse: ["steps or benefits one at a time", "show many options in little space"],
  avoid: ["more than 5 cards"],
  props: SwipeDeckSchema,
  defaultDurationInFrames: 135,
  minDurationInFrames: 108,
  ...base,
  example: { cards: [{ title: "Design" }, { title: "Animate" }, { title: "Export" }] },
} as const satisfies ComponentMeta;

// ── ChromaticText ────────────────────────────────────────
export const ChromaticTextSchema = z.object({
  prefix: z.string().trim().max(40).optional().describe("Fixed part of the phrase."),
  words: z
    .array(label(16))
    .min(1, between(1, 5, "words"))
    .max(5, between(1, 5, "words"))
    .describe("Words that take turns at the end of the phrase."),
  variant: z
    .enum(["chromatic", "mono"])
    .default("chromatic")
    .describe("`chromatic`: color band (outside the brand palette). `mono`: text tones."),
});
export const chromaticText = {
  name: "ChromaticText",
  category: "text",
  role: "lead",
  description: "Fixed phrase whose last word rotates, entering behind a color band.",
  whenToUse: ["headlines with several promises", "a background loop on a landing page"],
  avoid: ["more than 5 words", "very long words in 9:16"],
  props: ChromaticTextSchema,
  defaultDurationInFrames: 180,
  minDurationInFrames: 60,
  ...base,
  example: { prefix: "Motion that feels", words: ["natural.", "intentional.", "alive."] },
} as const satisfies ComponentMeta;
