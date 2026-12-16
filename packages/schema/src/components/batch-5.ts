import { z } from "zod";
import { FORMATS, ICONS, words, type ComponentMeta } from "../common.js";

const shortText = (max: number, maxChars: number, description: string) =>
  z
    .string()
    .trim()
    .min(1)
    .max(maxChars)
    .refine(words(max), { error: `Max ${max} words.` })
    .describe(`${description} Max ${max} words, ${maxChars} characters.`);

const base = {
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
} as const;

// ── DotGlobe ─────────────────────────────────────────────
export const DotGlobeSchema = z
  .object({
    nodes: z
      .array(
        z.object({
          label: shortText(3, 16, "Name next to the point: a city or a region.").optional(),
          lat: z.number().min(-90).max(90).describe("Latitude in degrees, south is negative."),
          lon: z.number().min(-180).max(180).describe("Longitude in degrees, west is negative."),
        }),
      )
      .min(2, { error: "Expected 2 to 8 nodes." })
      .max(8, { error: "Expected 2 to 8 nodes." })
      .describe(
        "Points on the globe. The globe rests facing their average, so keep them within about a hemisphere.",
      ),
    arcs: z
      .array(z.tuple([z.int().min(0), z.int().min(0)]))
      .min(1)
      .max(12)
      .optional()
      .describe(
        "Pairs of node indices joined by an arc, e.g. [[0, 1], [0, 2]]. Without it the first node links to every other.",
      ),
    rotation: z
      .number()
      .min(0)
      .max(360)
      .default(90)
      .describe("Degrees the globe turns during the enter before it rests."),
    caption: shortText(10, 60, "Line under the globe.").optional(),
  })
  .refine((p) => (p.arcs ?? []).every(([a, b]) => a < p.nodes.length && b < p.nodes.length), {
    error: "Every arc index must point to a node.",
    path: ["arcs"],
  });
export const dotGlobe = {
  name: "DotGlobe",
  category: "data",
  role: "lead",
  description:
    "Dotted globe that turns into place; labeled points pulse in and arcs draw between them. The land is a drawn dot pattern, not an exact map.",
  whenToUse: ["a global network", "runs close to users", "teams or customers in several regions"],
  avoid: [
    "more than 8 points",
    "points on opposite sides of the world (the far ones hide behind the globe)",
    "claiming exact geography: it reads as a world, not a map",
  ],
  props: DotGlobeSchema,
  defaultDurationInFrames: 180,
  minDurationInFrames: 120,
  ...base,
  example: {
    nodes: [
      { label: "New York", lat: 40.7, lon: -74 },
      { label: "London", lat: 51.5, lon: -0.1 },
      { label: "São Paulo", lat: -23.5, lon: -46.6 },
      { label: "Lagos", lat: 6.5, lon: 3.4 },
    ],
    caption: "Served from the closest region",
  },
} as const satisfies ComponentMeta;

// ── RequestFilter ────────────────────────────────────────
export const RequestFilterSchema = z.object({
  stages: z
    .array(
      z.object({
        label: shortText(2, 12, "Stage name."),
        icon: z
          .enum(ICONS)
          .optional()
          .describe(`One of: ${ICONS.join(", ")}. Defaults to shield.`),
      }),
    )
    .min(2, { error: "Expected 2 to 6 stages." })
    .max(6, { error: "Expected 2 to 6 stages." })
    .describe("Stages the requests pass through, in order."),
  source: shortText(3, 20, "Where the requests come from.").default("Visitor traffic"),
  destination: shortText(3, 20, "Where the clean requests arrive.").default("Your site"),
  blockedRatio: z
    .number()
    .min(0)
    .max(0.8)
    .default(0.3)
    .describe("Share of the 24 requests stopped along the way."),
  seed: z.int().min(0).default(1).describe("Changes which requests are stopped, and where."),
});
export const requestFilter = {
  name: "RequestFilter",
  category: "product",
  role: "lead",
  description:
    "Traffic pipeline: dots travel from a source through a row of labeled stages; some are stopped with a red mark, the rest reach the destination and its counter lights up.",
  whenToUse: [
    "security or filtering in front of an app",
    "a request path through several services",
    "show what gets stopped before it arrives",
  ],
  avoid: [
    "more than 6 stages",
    "reading the counts as real figures: they show a ratio, not traffic",
  ],
  props: RequestFilterSchema,
  defaultDurationInFrames: 180,
  minDurationInFrames: 150,
  ...base,
  example: {
    stages: [
      { label: "Cache", icon: "layers" },
      { label: "Firewall", icon: "shield" },
      { label: "TLS", icon: "lock" },
      { label: "Bot check", icon: "sparkle" },
    ],
    source: "Visitor traffic",
    destination: "Your site",
    blockedRatio: 0.3,
  },
} as const satisfies ComponentMeta;

// ── ChaosToCalm ──────────────────────────────────────────
export const ChaosToCalmSchema = z.object({
  before: z.object({
    title: shortText(4, 28, "Name of the noisy side."),
    items: z
      .array(
        z.object({
          title: shortText(5, 28, "Incident title."),
          severity: z
            .string()
            .trim()
            .min(1)
            .max(6)
            .optional()
            .describe('Short tag: "P0", "High", "Sev 2".'),
          detail: shortText(6, 32, "Second line.").optional(),
        }),
      )
      .min(3, { error: "Expected 3 to 6 incidents." })
      .max(6, { error: "Expected 3 to 6 incidents." }),
  }),
  after: z.object({
    title: shortText(5, 32, "Title of the calm side."),
    status: shortText(8, 44, "One status line, shown with a check."),
  }),
});
export const chaosToCalm = {
  name: "ChaosToCalm",
  category: "content",
  role: "lead",
  description:
    "Before and after: incident cards drift and shake on one side, then a calm accent panel wipes in with a title and one checked status line.",
  whenToUse: ["the problem, then the product", "manual work replaced by automation"],
  avoid: [
    "more than 6 incidents",
    "a status line that is a claim nobody measured",
    "using it as the closing shot: follow it with the proof",
  ],
  props: ChaosToCalmSchema,
  defaultDurationInFrames: 180,
  minDurationInFrames: 120,
  ...base,
  example: {
    before: {
      title: "Before",
      items: [
        { title: "Checkout is down", severity: "P0", detail: "Paged 3 times tonight" },
        { title: "Certificate expired", severity: "High" },
        { title: "Disk at 97%", detail: "db-02" },
        { title: "Deploy rolled back", severity: "P1" },
      ],
    },
    after: { title: "Quiet nights", status: "Every deploy checked before it ships" },
  },
} as const satisfies ComponentMeta;
