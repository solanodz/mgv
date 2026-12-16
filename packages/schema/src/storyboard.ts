import { z } from "zod";
import {
  BackgroundSchema,
  CardGridSchema,
  CTASchema,
  CounterSchema,
  DeviceMockupSchema,
  FeatureListSchema,
  LogoRevealSchema,
  SubtitleSchema,
} from "./components/others.js";
import { QuoteSchema } from "./components/new.js";
import { TitleRevealSchema } from "./components/title-reveal.js";

/**
 * The storyboard: the level above the scene. The author writes beats, each one a recipe with
 * its slots filled ("say this", "this figure"), and `expandStoryboard` turns them into shots.
 * Every frame number, cut, stagger and position comes from the recipe or from the planner.
 */

export const BEAT_ROLES = ["hook", "product", "proof", "closing"] as const;
export type BeatRole = (typeof BEAT_ROLES)[number];

const role = z
  .enum(BEAT_ROLES)
  .optional()
  .describe("What the beat does in the video. Each recipe has a default.");
const name = z.string().trim().max(40).optional().describe("Shot name. Each recipe has a default.");
const source = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .optional()
  .describe(
    "Where the figure or quote comes from. Required to export a video with a claim in it. From a reference, use a place read_reference returned, as is.",
  );

/** A recipe: its slots, its default role and the shot it becomes. */
type Item = {
  component: string;
  props: Record<string, unknown>;
  position?: string;
  source?: string;
};
type Recipe<S extends z.ZodObject> = {
  slots: S;
  role: BeatRole;
  title: string;
  description: string;
  items: (beat: z.output<S>) => Item[];
};
const recipe = <S extends z.ZodObject>(r: Recipe<S>) => r;

export const recipes = {
  logo: recipe({
    slots: z.object({ variant: LogoRevealSchema.shape.variant, src: LogoRevealSchema.shape.src }),
    role: "hook",
    title: "Logo",
    description: "The logo on its own, to open.",
    items: (b) => [
      { component: "LogoReveal", props: { variant: b.variant, ...(b.src && { src: b.src }) } },
    ],
  }),
  statement: recipe({
    slots: z.object({
      say: TitleRevealSchema.shape.text.describe("The title: one idea."),
      detail: SubtitleSchema.shape.text
        .optional()
        .describe("A line under it, as a caption at the bottom."),
    }),
    role: "hook",
    title: "Statement",
    description: "One title, and optionally a caption that lands with it.",
    items: (b) => [
      { component: "TitleReveal", props: { text: b.say } },
      ...(b.detail
        ? [
            {
              component: "Subtitle",
              position: "bottom",
              props: { text: b.detail, variant: "caption" },
            },
          ]
        : []),
    ],
  }),
  list: recipe({
    slots: z.object({
      items: FeatureListSchema.shape.items,
      variant: FeatureListSchema.shape.variant,
    }),
    role: "product",
    title: "List",
    description: "Two to six short points, one after another.",
    items: (b) => [{ component: "FeatureList", props: { items: b.items, variant: b.variant } }],
  }),
  figure: recipe({
    slots: z.object({
      value: CounterSchema.shape.value,
      label: CounterSchema.shape.label,
      prefix: CounterSchema.shape.prefix,
      suffix: CounterSchema.shape.suffix,
      decimals: CounterSchema.shape.decimals,
      source,
    }),
    role: "proof",
    title: "Figure",
    description: "One number that counts up, with what it measures.",
    items: (b) => [
      {
        component: "Counter",
        props: {
          value: b.value,
          ...(b.label && { label: b.label }),
          ...(b.prefix && { prefix: b.prefix }),
          ...(b.suffix && { suffix: b.suffix }),
          ...(b.decimals > 0 && { decimals: b.decimals }),
        },
        ...(b.source && { source: b.source }),
      },
    ],
  }),
  quote: recipe({
    slots: z.object({
      quote: QuoteSchema.shape.quote,
      author: QuoteSchema.shape.author,
      company: QuoteSchema.shape.role.describe("The author's role or company."),
      source,
    }),
    role: "proof",
    title: "Quote",
    description: "A customer's words, read as they appear, with who said them.",
    items: (b) => [
      {
        component: "Quote",
        props: { quote: b.quote, author: b.author, ...(b.company && { role: b.company }) },
        ...(b.source && { source: b.source }),
      },
    ],
  }),
  cards: recipe({
    slots: z.object({ cards: CardGridSchema.shape.cards }),
    role: "product",
    title: "Cards",
    description: "Two to six ideas of the same weight, side by side.",
    items: (b) => [{ component: "CardGrid", props: { cards: b.cards } }],
  }),
  device: recipe({
    slots: z.object({
      device: DeviceMockupSchema.shape.device,
      src: DeviceMockupSchema.shape.src,
      say: SubtitleSchema.shape.text.optional().describe("A caption above the device."),
    }),
    role: "product",
    title: "Device",
    description: "The product on a laptop or a phone, and optionally a caption above it.",
    items: (b) => [
      { component: "DeviceMockup", props: { device: b.device, ...(b.src && { src: b.src }) } },
      ...(b.say
        ? [{ component: "Subtitle", position: "top", props: { text: b.say, variant: "caption" } }]
        : []),
    ],
  }),
  cta: recipe({
    slots: z.object({ cta: CTASchema.shape.label, url: CTASchema.shape.url }),
    role: "closing",
    title: "Closing",
    description: "The call to action, to close.",
    items: (b) => [{ component: "CTA", props: { label: b.cta, ...(b.url && { url: b.url }) } }],
  }),
} as const;
export type RecipeName = keyof typeof recipes;

const beatSchema = <K extends RecipeName>(k: K) =>
  recipes[k].slots.extend({ recipe: z.literal(k), role, name }).strict();

export const BeatSchema = z.discriminatedUnion("recipe", [
  beatSchema("logo"),
  beatSchema("statement"),
  beatSchema("list"),
  beatSchema("figure"),
  beatSchema("quote"),
  beatSchema("cards"),
  beatSchema("device"),
  beatSchema("cta"),
]);
export type Beat = z.output<typeof BeatSchema>;

/**
 * The storyboard's own fields. Anything else (format, theme, accent, audio, waive) is passed to
 * the scene as it is, and the scene checks it.
 */
export const StoryboardSchema = z
  .looseObject({
    backdrop: BackgroundSchema.optional().describe("The background of every shot."),
    beats: z.array(BeatSchema).min(1).max(20),
  })
  .check((ctx) => {
    const roles = ctx.value.beats.map((b) => b.role ?? recipes[b.recipe].role);
    const issue = (path: (string | number)[], message: string) =>
      ctx.issues.push({ code: "custom", input: ctx.value, path, message });
    if (roles.length > 1 && roles[0] !== "hook") {
      issue(["beats", 0], "A storyboard opens with a hook: the logo or a statement.");
    }
    if (roles.length > 1 && roles.at(-1) !== "closing") {
      issue(["beats", roles.length - 1], "A storyboard ends with a closing: the call to action.");
    }
    roles.forEach((r, i) => {
      if (r === "hook" && roles.slice(0, i).some((p) => p !== "hook")) {
        issue(["beats", i], "A hook comes before everything else.");
      }
      if (r === "closing" && i < roles.length - 1)
        issue(["beats", i], "Only the last beat closes.");
    });
  });
export type Storyboard = z.output<typeof StoryboardSchema>;

export const isStoryboard = (input: unknown): boolean =>
  typeof input === "object" && input !== null && "beats" in input;

export type ExpandResult =
  | { ok: true; scene: Record<string, unknown>; beatOfShot: number[] }
  | { ok: false; errors: { path: string; message: string }[] };

/** Turns a storyboard into a scene, one shot per beat, with no frame numbers. */
export function expandStoryboard(input: unknown): ExpandResult {
  const r = StoryboardSchema.safeParse(input, { error: z.locales.en().localeError });
  if (!r.success) {
    return {
      ok: false,
      errors: r.error.issues.map((iss) => ({
        path: iss.path.length > 0 ? iss.path.map(String).join(".") : "(root)",
        message: iss.message,
      })),
    };
  }
  const { backdrop, beats, ...rest } = r.data;
  const shots = beats.map((beat) => {
    const rec = recipes[beat.recipe] as Recipe<z.ZodObject>;
    const items = rec.items(beat);
    return {
      name: beat.name ?? rec.title,
      items: backdrop ? [{ component: "Background", props: backdrop }, ...items] : items,
    };
  });
  return { ok: true, scene: { ...rest, shots }, beatOfShot: beats.map((_, i) => i) };
}
