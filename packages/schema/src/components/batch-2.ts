import { z } from "zod";
import { FORMATS, ICONS, text, words, type ComponentMeta } from "../common.js";

const shortText = (max: number, maxChars: number, description: string) =>
  z
    .string()
    .trim()
    .min(1)
    .max(maxChars)
    .refine(words(max), { error: `Max ${max} words.` })
    .describe(`${description} Max ${max} words.`);

const icon = z
  .enum(ICONS)
  .optional()
  .describe(`One of: ${ICONS.join(", ")}.`);

const numberFormat = {
  decimals: z.int().min(0).max(3).default(0),
  prefix: z.string().max(4).default(""),
  suffix: z.string().max(12).default(""),
};

// ── LineChart ────────────────────────────────────────────
export const LineChartSchema = z.object({
  series: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(24),
        values: z.array(z.number()).min(3).max(24),
      }),
    )
    .min(1)
    .max(2)
    .describe("1 or 2 series. The first one is the lead."),
  labels: z
    .array(z.string().trim().max(10))
    .max(24)
    .optional()
    .describe("X-axis labels. The first, middle and last are shown."),
  title: z.string().trim().max(40).optional(),
  variant: z
    .enum(["area", "line"])
    .default("area")
    .describe("`area`: stroke with fill. `line`: stroke only."),
  ...numberFormat,
});
export const lineChart = {
  name: "LineChart",
  category: "data",
  role: "lead",
  description:
    "Line that draws itself with a playhead reading the value; the number on top follows it.",
  whenToUse: ["show change over time", "growth of a metric"],
  avoid: ["more than 2 series", "series unrelated to the title"],
  props: LineChartSchema,
  defaultDurationInFrames: 120,
  minDurationInFrames: 60,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: {
    title: "Active users",
    series: [{ label: "2025", values: [320, 380, 450, 520, 610, 760, 910] }],
  },
} as const satisfies ComponentMeta;

// ── DonutChart ───────────────────────────────────────────
export const DonutChartSchema = z.object({
  data: z
    .array(z.object({ label: z.string().trim().min(1).max(20), value: z.number().positive() }))
    .min(2, { error: "Expected 2 to 5 segments." })
    .max(5, { error: "Expected 2 to 5 segments." }),
  label: z.string().trim().max(24).optional().describe("Text below the center number."),
  value: z.number().optional().describe("Center number. Defaults to the total."),
  variant: z
    .enum(["donut", "gauge"])
    .default("donut")
    .describe("`donut`: full ring. `gauge`: half ring, for progress or usage."),
  ...numberFormat,
});
export const donutChart = {
  name: "DonutChart",
  category: "data",
  role: "lead",
  description: "Ring that sweeps in a single gesture, a rolling center number and a legend with %.",
  whenToUse: ["show a distribution", "usage of a plan or quota (gauge)"],
  avoid: ["more than 5 segments", "values that are very close to each other"],
  props: DonutChartSchema,
  defaultDurationInFrames: 105,
  minDurationInFrames: 54,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: {
    data: [
      { label: "Organic", value: 46 },
      { label: "Social", value: 28 },
      { label: "Direct", value: 26 },
    ],
    label: "visits",
  },
} as const satisfies ComponentMeta;

// ── ActivityGrid ─────────────────────────────────────────
export const ActivityGridSchema = z.object({
  weeks: z.int().min(8).max(52).default(26).describe("Weeks in the grid."),
  seed: z
    .string()
    .trim()
    .min(1)
    .max(24)
    .default("activity")
    .describe("Seed for the generated data: the same text always gives the same grid."),
  total: z.number().nonnegative().optional().describe("Total shown with the grid."),
  label: z.string().trim().max(32).optional().describe('E.g. "commits this year".'),
  variant: z
    .enum(["wave", "timeline"])
    .default("wave")
    .describe("`wave`: diagonal wave. `timeline`: days light up in order and the total counts up."),
});
export const activityGrid = {
  name: "ActivityGrid",
  category: "data",
  role: "lead",
  description: "Activity grid in the style of a contributions calendar.",
  whenToUse: ["show consistency or volume of work", "developer products"],
  avoid: ["more than 26 weeks in 9:16 (it doesn't fit)"],
  props: ActivityGridSchema,
  defaultDurationInFrames: 120,
  minDurationInFrames: 60,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: { total: 1284, label: "commits this year" },
} as const satisfies ComponentMeta;

// ── Marquee ──────────────────────────────────────────────
export const MarqueeSchema = z.object({
  items: z
    .array(z.string().trim().min(1).max(24))
    .min(3, { error: "Expected 3 to 12 items." })
    .max(12, { error: "Expected 3 to 12 items." }),
  variant: z
    .enum(["words", "logos"])
    .default("words")
    .describe("`words`: large words, filled and outlined. `logos`: names in pills."),
  direction: z.enum(["left", "right"]).default("left"),
});
export const marquee = {
  name: "Marquee",
  category: "brand",
  role: "support",
  description: "Infinite strip at constant speed with edges that fade out.",
  whenToUse: ["row of clients or technologies", "brand keywords"],
  avoid: ["long text", "more than one strip per scene"],
  props: MarqueeSchema,
  defaultDurationInFrames: 240,
  minDurationInFrames: 90,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: { items: ["Design", "Product", "Video", "Brand"] },
} as const satisfies ComponentMeta;

// ── ChatThread ───────────────────────────────────────────
export const ChatThreadSchema = z.object({
  messages: z
    .array(
      z.object({
        from: z.enum(["user", "assistant"]),
        text: text(30, "Message."),
      }),
    )
    .min(2, { error: "Expected 2 to 6 messages." })
    .max(6, { error: "Expected 2 to 6 messages." }),
  variant: z
    .enum(["bubbles", "minimal"])
    .default("bubbles")
    .describe(
      "`bubbles`: bubbles; each reply grows out of the typing indicator. `minimal`: reply without a bubble.",
    ),
});
export const chatThread = {
  name: "ChatThread",
  category: "product",
  role: "lead",
  description: "Scripted conversation between user and assistant. The height never changes.",
  whenToUse: ["demo of an assistant or chatbot", "tell a use case as a dialogue"],
  avoid: ["more than 6 messages", "long messages in 9:16"],
  props: ChatThreadSchema,
  defaultDurationInFrames: 180,
  minDurationInFrames: 120,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: {
    messages: [
      { from: "user", text: "Can you put together the launch video?" },
      { from: "assistant", text: "Yes, in 16:9 and 9:16 with the brand palette." },
    ],
  },
} as const satisfies ComponentMeta;

// ── TaskList ─────────────────────────────────────────────
export const TaskListSchema = z.object({
  title: z.string().trim().min(1).max(24).default("Plan"),
  tasks: z
    .array(shortText(5, 36, "Task."))
    .min(2, { error: "Expected 2 to 6 tasks." })
    .max(6, { error: "Expected 2 to 6 tasks." }),
  variant: z
    .enum(["card", "plain"])
    .default("card")
    .describe("`card`: card with a counter and progress bar. `plain`: just the list."),
});
export const taskList = {
  name: "TaskList",
  category: "product",
  role: "lead",
  description:
    "An agent's plan being completed: the active task shines, finished ones get crossed out.",
  whenToUse: ["show an agent at work", "a step-by-step process that finishes"],
  avoid: ["more than 6 tasks", "tasks that never finish"],
  props: TaskListSchema,
  defaultDurationInFrames: 150,
  minDurationInFrames: 96,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: { tasks: ["Read the scene", "Validate", "Render"] },
} as const satisfies ComponentMeta;

// ── Island ───────────────────────────────────────────────
export const IslandSchema = z.object({
  states: z
    .array(
      z.object({
        title: shortText(4, 28, "State."),
        detail: z
          .string()
          .trim()
          .max(40)
          .optional()
          .describe("With detail, the island expands into a card."),
        icon,
        live: z.boolean().default(false).describe("Shows oscillating bars, like live audio."),
      }),
    )
    .min(1)
    .max(4),
  variant: z
    .enum(["inverse", "surface"])
    .default("inverse")
    .describe("`inverse`: light pill (maximum contrast). `surface`: raised surface."),
});
export const island = {
  name: "Island",
  category: "product",
  role: "lead",
  description: "Pill that changes shape between states (dynamic island style).",
  whenToUse: ["show a background process", "live product status"],
  avoid: ["more than 4 states", "long text (it gets cut off)"],
  props: IslandSchema,
  defaultDurationInFrames: 150,
  minDurationInFrames: 96,
  layout: "safe",
  defaultPosition: "top",
  formats: FORMATS,
  example: {
    states: [
      { title: "Rendering", icon: "play" },
      { title: "Video ready", detail: "promo.mp4 · 15 s", icon: "check" },
    ],
  },
} as const satisfies ComponentMeta;

// ── NotificationStack ────────────────────────────────────
export const NotificationStackSchema = z.object({
  items: z
    .array(
      z.object({
        title: shortText(4, 32, "Title."),
        text: z.string().trim().max(48).optional(),
        icon,
        time: z.string().trim().max(8).optional().describe('E.g. "now", "2 min".'),
      }),
    )
    .min(2, { error: "Expected 2 to 5 notifications." })
    .max(5, { error: "Expected 2 to 5 notifications." }),
  variant: z
    .enum(["stack", "expand"])
    .default("stack")
    .describe(
      "`stack`: they stack and peek out. `expand`: at the end the stack opens into a list.",
    ),
});
export const notificationStack = {
  name: "NotificationStack",
  category: "product",
  role: "lead",
  description: "Notifications that arrive one at a time and stack; they can open into a list.",
  whenToUse: ["show a live product", "incoming results"],
  avoid: ["more than 5", "long text"],
  props: NotificationStackSchema,
  defaultDurationInFrames: 150,
  minDurationInFrames: 90,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: {
    items: [
      { title: "Render finished", text: "promo.mp4 is ready", icon: "play", time: "now" },
      { title: "Deploy", text: "The landing page is live", icon: "globe", time: "3 min" },
    ],
  },
} as const satisfies ComponentMeta;

// ── PromptInput ──────────────────────────────────────────
export const PromptInputSchema = z.object({
  prompt: text(16, "What gets typed."),
  placeholder: z.string().trim().max(40).default("Ask anything"),
  variant: z
    .enum(["send", "think"])
    .default("send")
    .describe(
      "`send`: sends and confirms with a check. `think`: stays thinking with an orbiting arc.",
    ),
  thinkingLabel: z.string().trim().min(1).max(20).default("Thinking"),
});
export const promptInput = {
  name: "PromptInput",
  category: "product",
  role: "lead",
  description: "Prompt box that types itself and sends.",
  whenToUse: ["open an AI demo", "show a query before the result"],
  avoid: ["prompts longer than 16 words"],
  props: PromptInputSchema,
  defaultDurationInFrames: 120,
  minDurationInFrames: 90,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: { prompt: "Make a 15-second video for the launch" },
} as const satisfies ComponentMeta;
