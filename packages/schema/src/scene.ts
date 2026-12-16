import { brands, tokens } from "@repo/tokens";
import { z } from "zod";
import { expandStoryboard, isStoryboard } from "./storyboard.js";
import { placeShots } from "./timing.js";
import {
  assetPath,
  AUDIO_EXTENSIONS,
  contrastRatio,
  FORMATS,
  hasEmoji,
  type ComponentMeta,
} from "./common.js";
import {
  background,
  BackgroundSchema,
  card,
  cardGrid,
  CardGridSchema,
  CardSchema,
  counter,
  CounterSchema,
  cta,
  CTASchema,
  deviceMockup,
  DeviceMockupSchema,
  featureList,
  FeatureListSchema,
  logoReveal,
  LogoRevealSchema,
  subtitle,
  SubtitleSchema,
} from "./components/others.js";
import {
  lineChart,
  LineChartSchema,
  donutChart,
  DonutChartSchema,
  activityGrid,
  ActivityGridSchema,
  marquee,
  MarqueeSchema,
  chatThread,
  ChatThreadSchema,
  taskList,
  TaskListSchema,
  island,
  IslandSchema,
  notificationStack,
  NotificationStackSchema,
  promptInput,
  PromptInputSchema,
} from "./components/batch-2.js";
import {
  tabs,
  TabsSchema,
  progress,
  ProgressSchema,
  codeInput,
  CodeInputSchema,
  toggleList,
  ToggleListSchema,
  commandPalette,
  CommandPaletteSchema,
  terminal,
  TerminalSchema,
  diffView,
  DiffViewSchema,
  cursorPath,
  CursorPathSchema,
  pricing,
  PricingSchema,
  avatarStack,
  AvatarStackSchema,
  rating,
  RatingSchema,
  funnelChart,
  FunnelChartSchema,
  burst,
  BurstSchema,
  swipeDeck,
  SwipeDeckSchema,
  chromaticText,
  ChromaticTextSchema,
} from "./components/batch-3.js";
import {
  badge,
  BadgeSchema,
  barChart,
  BarChartSchema,
  codeBlock,
  CodeBlockSchema,
  highlight,
  HighlightSchema,
  quote,
  QuoteSchema,
  stat,
  StatSchema,
  timeline,
  TimelineSchema,
  transition,
  TransitionSchema,
} from "./components/new.js";
import {
  loader,
  LoaderSchema,
  shaderBackground,
  ShaderBackgroundSchema,
} from "./components/batch-4.js";
import {
  chaosToCalm,
  ChaosToCalmSchema,
  dotGlobe,
  DotGlobeSchema,
  requestFilter,
  RequestFilterSchema,
} from "./components/batch-5.js";
import { titleReveal, TitleRevealSchema } from "./components/title-reveal.js";

/** Registry of the components available in scenes. Add every new component here. */
export const components = {
  TitleReveal: titleReveal,
  Subtitle: subtitle,
  Background: background,
  CTA: cta,
  LogoReveal: logoReveal,
  Counter: counter,
  FeatureList: featureList,
  Card: card,
  CardGrid: cardGrid,
  DeviceMockup: deviceMockup,
  Highlight: highlight,
  Quote: quote,
  Stat: stat,
  BarChart: barChart,
  Badge: badge,
  Timeline: timeline,
  CodeBlock: codeBlock,
  Transition: transition,
  LineChart: lineChart,
  DonutChart: donutChart,
  ActivityGrid: activityGrid,
  Marquee: marquee,
  ChatThread: chatThread,
  TaskList: taskList,
  Island: island,
  NotificationStack: notificationStack,
  PromptInput: promptInput,
  Tabs: tabs,
  Progress: progress,
  CodeInput: codeInput,
  ToggleList: toggleList,
  CommandPalette: commandPalette,
  Terminal: terminal,
  DiffView: diffView,
  CursorPath: cursorPath,
  Pricing: pricing,
  AvatarStack: avatarStack,
  Rating: rating,
  FunnelChart: funnelChart,
  Burst: burst,
  SwipeDeck: swipeDeck,
  ChromaticText: chromaticText,
  ShaderBackground: shaderBackground,
  Loader: loader,
  DotGlobe: dotGlobe,
  RequestFilter: requestFilter,
  ChaosToCalm: chaosToCalm,
} as const;
export type ComponentName = keyof typeof components;

/** Compositor transitions: slow enters, faster exits. */
export const TRANSITIONS = ["none", "fade", "slide-up", "wipe"] as const;
export type Transition = (typeof TRANSITIONS)[number];
export const TRANSITION_IN_FRAMES = tokens.duration.slow.frames;
export const TRANSITION_OUT_FRAMES = tokens.duration.base.frames;

/** Rules of `lintScene`, by id. Declared here so a scene can waive them by name. */
export const LINT_RULE_IDS = [
  "one-lead",
  "support-count",
  "reading-time",
  "support-after-lead",
  "still-while-reading",
  "explicit-cut",
  "cut-variety",
  "camera-rest",
  "shot-length",
  "promo-shape",
  "sentence-case",
  "unsourced-claim",
] as const;
export type LintRule = (typeof LINT_RULE_IDS)[number];
/** The rules a scene can't waive: they make it unreadable. */
export const UNWAIVABLE_RULES: readonly LintRule[] = ["one-lead", "support-count", "reading-time"];

/** Least contrast between a custom accent and the theme's background (WCAG AA for text). */
export const MIN_ACCENT_CONTRAST = 4.5;

/** Path to the first text with an emoji inside a value, or null. */
function emojiPath(value: unknown, path: (string | number)[] = []): (string | number)[] | null {
  if (typeof value === "string") return hasEmoji(value) ? path : null;
  if (Array.isArray(value)) {
    for (const [i, v] of value.entries()) {
      const found = emojiPath(v, [...path, i]);
      if (found) return found;
    }
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      const found = emojiPath(v, [...path, k]);
      if (found) return found;
    }
  }
  return null;
}

/** Total duration cap: 2 minutes at 30 fps. */
export const MAX_SCENE_FRAMES = 3600;

const frames = z.int().nonnegative();

const item = <N extends ComponentName, P extends z.ZodType>(name: N, props: P) =>
  z.object({
    component: z.literal(name),
    id: z
      .string()
      .regex(/^[a-z0-9-]{1,24}$/, { error: "Use lowercase letters, numbers and hyphens (max 24)." })
      .optional()
      .describe("Name the camera can aim at (`camera[].target`)."),
    from: frames
      .default(0)
      .describe("Start frame: of the video in `timeline`, of the shot inside `shots`."),
    duration: frames.min(1).optional().describe("Duration in frames. Defaults to the component's."),
    pace: z
      .number()
      .min(0.25)
      .max(2)
      .default(1)
      .describe(
        "Speed of the item's own animation: 0.6 types or enters slower, 1.5 faster. The item needs proportionally more frames.",
      ),
    seek: frames
      .default(0)
      .describe(
        "Frames of the item's own animation already played when it appears: to pick up an animation another shot started (the recording on a screen the camera dives into). Counted at the item's `pace`.",
      ),
    position: z
      .enum(["center", "top", "bottom"])
      .optional()
      .describe("Vertical placement inside the safe margins."),
    transitionIn: z
      .enum(TRANSITIONS)
      .default("none")
      .describe(
        `Enter transition (${String(TRANSITION_IN_FRAMES)} frames), on top of the component's own animation. Only in \`timeline\`: inside a shot, the cut handles enters and exits.`,
      ),
    transitionOut: z
      .enum(TRANSITIONS)
      .default("fade")
      .describe(`Exit transition (${String(TRANSITION_OUT_FRAMES)} frames). Only in \`timeline\`.`),
    source: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .optional()
      .describe(
        "Where this item's figure or quote comes from: a report, a dashboard, a person who agreed to be quoted. Never shown. Without it, a figure or a quote counts as placeholder content.",
      ),
    props,
  });

export const TimelineItemSchema = z.discriminatedUnion("component", [
  item("TitleReveal", TitleRevealSchema),
  item("Subtitle", SubtitleSchema),
  item("Background", BackgroundSchema),
  item("CTA", CTASchema),
  item("LogoReveal", LogoRevealSchema),
  item("Counter", CounterSchema),
  item("FeatureList", FeatureListSchema),
  item("Card", CardSchema),
  item("CardGrid", CardGridSchema),
  item("DeviceMockup", DeviceMockupSchema),
  item("Highlight", HighlightSchema),
  item("Quote", QuoteSchema),
  item("Stat", StatSchema),
  item("BarChart", BarChartSchema),
  item("Badge", BadgeSchema),
  item("Timeline", TimelineSchema),
  item("CodeBlock", CodeBlockSchema),
  item("Transition", TransitionSchema),
  item("LineChart", LineChartSchema),
  item("DonutChart", DonutChartSchema),
  item("ActivityGrid", ActivityGridSchema),
  item("Marquee", MarqueeSchema),
  item("ChatThread", ChatThreadSchema),
  item("TaskList", TaskListSchema),
  item("Island", IslandSchema),
  item("NotificationStack", NotificationStackSchema),
  item("PromptInput", PromptInputSchema),
  item("Tabs", TabsSchema),
  item("Progress", ProgressSchema),
  item("CodeInput", CodeInputSchema),
  item("ToggleList", ToggleListSchema),
  item("CommandPalette", CommandPaletteSchema),
  item("Terminal", TerminalSchema),
  item("DiffView", DiffViewSchema),
  item("CursorPath", CursorPathSchema),
  item("Pricing", PricingSchema),
  item("AvatarStack", AvatarStackSchema),
  item("Rating", RatingSchema),
  item("FunnelChart", FunnelChartSchema),
  item("Burst", BurstSchema),
  item("SwipeDeck", SwipeDeckSchema),
  item("ChromaticText", ChromaticTextSchema),
  item("ShaderBackground", ShaderBackgroundSchema),
  item("Loader", LoaderSchema),
  item("DotGlobe", DotGlobeSchema),
  item("RequestFilter", RequestFilterSchema),
  item("ChaosToCalm", ChaosToCalmSchema),
]);

// ── Shots, cuts and camera ───────────────────────────────

/**
 * How a shot enters from the previous one.
 * - `auto`: the compositor picks one by looking at both shots (see `resolveCut`).
 * - `zoom`: the previous shot zooms in and blurs while the new one arrives from behind.
 * - `content`: the background stays; the previous shot's items leave with their own exit and
 *   the new ones enter with their animation, overlapping.
 * - `fade`: the new shot fades in on top.
 * - `wipe`: the new shot wipes in from left to right.
 * - `iris`: the new shot opens in a circle from the center.
 * - `push`: the camera pans to the next shot, to the right, without cutting (with a cursor
 *   that carries over, it reads as one continuous path).
 * - `cut`: hard cut.
 */
export const CUTS = ["auto", "content", "zoom", "fade", "wipe", "iris", "push", "cut"] as const;
export type Cut = (typeof CUTS)[number];
export type ResolvedCut = Exclude<Cut, "auto">;

const SLOW = tokens.duration.slow.frames;
/** Frames of each cut and how many of them show both shots at once. */
export const CUT_TIMING: Record<ResolvedCut, { frames: number; overlap: number }> = {
  content: { frames: SLOW, overlap: Math.round(SLOW / 2) },
  zoom: { frames: Math.round(SLOW * 1.25), overlap: Math.round(SLOW * 1.25) },
  fade: { frames: SLOW, overlap: SLOW },
  wipe: { frames: Math.round(SLOW * 1.5), overlap: Math.round(SLOW * 1.5) },
  iris: { frames: Math.round(SLOW * 1.75), overlap: Math.round(SLOW * 1.75) },
  push: { frames: Math.round(SLOW * 1.75), overlap: Math.round(SLOW * 1.75) },
  cut: { frames: 0, overlap: 0 },
};

/** Named focus points, in fractions of the frame. */
export const FOCUS_ANCHORS = {
  center: [0.5, 0.5],
  top: [0.5, 0.25],
  bottom: [0.5, 0.75],
  left: [0.25, 0.5],
  right: [0.75, 0.5],
  "top-left": [0.25, 0.25],
  "top-right": [0.75, 0.25],
  "bottom-left": [0.25, 0.75],
  "bottom-right": [0.75, 0.75],
} as const;
export type FocusAnchor = keyof typeof FOCUS_ANCHORS;
/**
 * `zoom` cap: enough to dive into a detail until it fills the frame (between a loader's pixels,
 * down to black). Zoom advances on a logarithmic scale, so 1→1000 looks even.
 */
export const MAX_ZOOM = 1000;
/** Cap for automatic framing (`target` without `zoom`): closer than that is the user's call. */
export const AUTO_ZOOM_MAX = 3;

const FocusSchema = z.union([
  z.enum(Object.keys(FOCUS_ANCHORS) as [FocusAnchor, ...FocusAnchor[]]),
  z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }),
]);
export type Focus = z.output<typeof FocusSchema>;

/** A focus point in fractions of the frame. */
export function focusPoint(focus: Focus): readonly [number, number] {
  return typeof focus === "string" ? FOCUS_ANCHORS[focus] : [focus.x, focus.y];
}

export const CameraMoveSchema = z
  .object({
    at: frames.describe("Shot frame where the move starts."),
    duration: frames
      .min(1)
      .default(16)
      .describe(
        "How long it takes to arrive, in frames. Starts fast and eases out long; for a slow zoom-in, chain a second long move.",
      ),
    zoom: z
      .number()
      .min(1)
      .max(MAX_ZOOM)
      .optional()
      .describe(
        `Zoom from 1 (wide shot) to ${String(MAX_ZOOM)}. With \`target\` and no \`zoom\`, it frames the item on its own. With no \`target\`, \`focus\` or \`zoom\`, it returns to the wide shot.`,
      ),
    target: z
      .string()
      .optional()
      .describe("`id` of an item in the shot: the camera centers and frames it."),
    ease: z
      .enum(["snap", "smooth", "linear"])
      .default("snap")
      .describe(
        "`snap`: starts fast and eases out long (zoom-ins). `smooth`: smooth from start to end. `linear`: constant, for a slow drift across the shot.",
      ),
    focus: FocusSchema.optional().describe(
      "Point to center: a name (`top-left`, `center`…) or { x, y } from 0 to 1.",
    ),
    follow: z
      .boolean()
      .default(false)
      .describe(
        "With `target`: the camera follows the item every frame instead of framing it once. If the item marks a point (PromptInput's text caret while typing), it follows that point.",
      ),
  })
  .refine((m) => !(m.target && m.focus), {
    error: "Use `target` or `focus`, not both.",
  })
  .refine((m) => !m.follow || m.target, {
    error: "`follow` needs a `target`.",
  });
export type CameraMove = z.output<typeof CameraMoveSchema>;

/** Frames a cursor click lasts, from when it arrives. */
export const CLICK_FRAMES = 10;

export const CursorMoveSchema = z
  .object({
    at: frames.describe("Shot frame where the move starts."),
    duration: frames.min(1).default(20).describe("How long it takes to arrive, in frames."),
    target: z
      .string()
      .optional()
      .describe(
        "`id` of an item: the cursor goes to its center and follows it if the camera moves.",
      ),
    focus: FocusSchema.optional().describe(
      "Point on screen: a name or { x, y } from 0 to 1. It does not move with the camera.",
    ),
    click: z
      .boolean()
      .default(false)
      .describe(
        `Clicks on arrival (${String(CLICK_FRAMES)} frames). If the item marks where to click (PromptInput's send button), it goes there and the item responds on its own; otherwise it goes to the center and the item gets pressed.`,
      ),
    hide: z
      .boolean()
      .default(false)
      .describe("When it finishes (after the click, if any), the cursor fades out."),
  })
  .refine((m) => Boolean(m.target) !== Boolean(m.focus), {
    error: "Each cursor move goes to a `target` or a `focus` (exactly one of the two).",
  });
export type CursorMove = z.output<typeof CursorMoveSchema>;

export const ShotSchema = z.object({
  name: z
    .string()
    .trim()
    .max(40)
    .optional()
    .describe("Shot name, to make the scene easier to read."),
  duration: z
    .int({
      error: (iss) =>
        iss.input === undefined
          ? "A shot with a camera or a cursor needs its `duration`: they are timed by hand. Without them, leave `duration` and the items' `from` out and the shot is timed for you."
          : undefined,
    })
    .min(1)
    .describe(
      "How long the shot is on screen, in frames (including its exit cut). Leave it out, with the items' `from`, and the planner places the items by role and times the shot by reading time. Required with a camera or a cursor.",
    ),
  theme: z
    .enum(["dark", "light"])
    .optional()
    .describe(
      "This shot's theme, over the scene's: a light shot in a dark video. A change of theme is a change of world, so `auto` cuts to it with `zoom`.",
    ),
  cut: z
    .enum(CUTS)
    .default("auto")
    .describe("How this shot enters from the previous one. Has no effect on the first."),
  cutFrames: z
    .int()
    .min(4)
    .max(60)
    .optional()
    .describe(
      "How long the enter cut lasts, in frames. Without a value, each cut's default. Longer is more gradual (a closing).",
    ),
  camera: z
    .array(CameraMoveSchema)
    .max(8)
    .default([])
    .describe("Camera moves, in order and without overlapping."),
  cursor: z
    .array(CursorMoveSchema)
    .max(12)
    .default([])
    .describe(
      "On-screen cursor, in order. If the next shot also has a cursor, it continues without a cut from where it stopped (if it ended on a `focus`).",
    ),
  items: z
    .array(TimelineItemSchema)
    .min(1)
    .describe(
      "Items in the shot. `from` is relative to the shot; without `duration`, they last until the end of the shot.",
    ),
});
export type Shot = z.output<typeof ShotSchema>;

export const AudioSchema = z.object({
  src: assetPath(AUDIO_EXTENSIONS).describe("Track in public/, for example music/track.mp3."),
  volume: z.number().min(0).max(1).default(0.6),
  fadeInFrames: frames.default(15),
  fadeOutFrames: frames.default(30),
});

const SceneObjectSchema = z
  .object({
    format: z.enum(FORMATS).describe("Output format."),
    fps: z.literal(30).default(30).describe("Frames per second. Only 30 for now."),
    theme: z.enum(["dark", "light"]).default("dark"),
    accent: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, { error: "Expected a hex color #rrggbb." })
      .optional()
      .describe(
        `Optional accent color. Refused below ${String(MIN_ACCENT_CONTRAST)}:1 of contrast against the theme's background.`,
      ),
    brand: z
      .string()
      .refine((b) => b in brands, {
        error: (iss) =>
          `There is no brand "${String(iss.input)}". Known: ${Object.keys(brands).join(", ")}. Add one from a reference with propose_brand, or with \`pnpm --filter @repo/tokens brand <name> <#rrggbb>\`.`,
      })
      .optional()
      .describe(
        "A client brand from the brand kit, by name: its accent tokens, derived from one color and legible in both themes.",
      ),
    audio: AudioSchema.optional().describe("Background music."),
    timeline: z
      .array(TimelineItemSchema)
      .default([])
      .describe(
        "Global layers with absolute times (backgrounds, visual music, marks that span shots). Later ones sit on top.",
      ),
    shots: z
      .array(ShotSchema)
      .max(40)
      .default([])
      .describe(
        "Shots in order. Each enters with its `cut` and can have `camera`. They are drawn above `timeline`.",
      ),
    waive: z
      .partialRecord(
        z.enum(LINT_RULE_IDS),
        z.string().trim().min(12, { error: "Say why in a sentence." }).max(200),
      )
      .optional()
      .describe(
        'Lint warnings this scene keeps on purpose, each with the reason: `{ "explicit-cut": "The client asked for a wipe on the logo." }`. Errors can\'t be waived.',
      ),
  })
  .superRefine((scene, ctx) => {
    if (scene.timeline.length === 0 && scene.shots.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["shots"],
        message: "The scene needs at least one shot in `shots` or one layer in `timeline`.",
      });
    }
    for (const rule of Object.keys(scene.waive ?? {}) as LintRule[]) {
      if (UNWAIVABLE_RULES.includes(rule)) {
        ctx.addIssue({
          code: "custom",
          path: ["waive", rule],
          message: `\`${rule}\` is an error, not a warning: fix the scene instead.`,
        });
      }
    }
    if (scene.accent && scene.brand) {
      ctx.addIssue({
        code: "custom",
        path: ["accent"],
        message: "The brand already sets the accent: leave `accent` out.",
      });
    }
    if (scene.accent) {
      const ratio = contrastRatio(scene.accent, tokens.color[scene.theme].bg);
      if (ratio < MIN_ACCENT_CONTRAST) {
        ctx.addIssue({
          code: "custom",
          path: ["accent"],
          message: `Contrast against the ${scene.theme} background is ${ratio.toFixed(1)}:1; it needs ${String(MIN_ACCENT_CONTRAST)}:1. Use a ${scene.theme === "dark" ? "lighter" : "darker"} color.`,
        });
      }
    }
    const noEmoji = (props: unknown, path: (string | number)[]) => {
      const found = emojiPath(props, [...path, "props"]);
      if (found) {
        ctx.addIssue({
          code: "custom",
          path: found,
          message: "No emoji in a video: use an icon from the set or plain words.",
        });
      }
    };
    scene.timeline.forEach((it, i) => {
      noEmoji(it.props, ["timeline", i]);
    });
    scene.shots.forEach((shot, s) => {
      shot.items.forEach((it, i) => {
        noEmoji(it.props, ["shots", s, "items", i]);
      });
    });
    scene.shots.forEach((shot, s) => {
      const ids = new Set<string>();
      shot.items.forEach((it, i) => {
        const meta = components[it.component];
        if (it.id) {
          if (ids.has(it.id)) {
            ctx.addIssue({
              code: "custom",
              path: ["shots", s, "items", i, "id"],
              message: `The id "${it.id}" is repeated in the shot.`,
            });
          }
          ids.add(it.id);
        }
        if (it.from >= shot.duration) {
          ctx.addIssue({
            code: "custom",
            path: ["shots", s, "items", i, "from"],
            message: `Starts at frame ${String(it.from)} but the shot lasts ${String(shot.duration)}.`,
          });
          return;
        }
        const duration = it.duration ?? shot.duration - it.from;
        if (it.from + duration > shot.duration) {
          ctx.addIssue({
            code: "custom",
            path: ["shots", s, "items", i, "duration"],
            message: `Ends at frame ${String(it.from + duration)} but the shot lasts ${String(shot.duration)}.`,
          });
        }
        const min = Math.ceil(
          Math.max(1, meta.minDurationInFrames - it.seek) / Math.min(1, it.pace),
        );
        if (duration < min) {
          ctx.addIssue({
            code: "custom",
            path: ["shots", s, "items", i, "duration"],
            message: `${it.component} is on screen for ${String(duration)} frames; it needs at least ${String(min)}.`,
          });
        }
      });
      const track = (
        moves: readonly {
          at: number;
          duration: number;
          target?: string | undefined;
          click?: boolean;
        }[],
        key: "camera" | "cursor",
      ) => {
        let free = 0;
        moves.forEach((move, m) => {
          const end = move.at + move.duration;
          if (move.at < free) {
            ctx.addIssue({
              code: "custom",
              path: ["shots", s, key, m, "at"],
              message: `Starts at frame ${String(move.at)} but the previous move ends at ${String(free)}.`,
            });
          }
          if (end > shot.duration) {
            ctx.addIssue({
              code: "custom",
              path: ["shots", s, key, m, "duration"],
              message: `Ends at frame ${String(end)} but the shot lasts ${String(shot.duration)}.`,
            });
          }
          if (move.target && !shot.items.some((it) => it.id === move.target)) {
            ctx.addIssue({
              code: "custom",
              path: ["shots", s, key, m, "target"],
              message: `There is no item with id "${move.target}" in this shot.`,
            });
          }
          free = end + (move.click ? CLICK_FRAMES : 0);
        });
      };
      track(shot.camera, "camera");
      track(shot.cursor, "cursor");
    });
    let end = 0;
    scene.timeline.forEach((it, i) => {
      const meta = components[it.component];
      const duration = it.duration ?? meta.defaultDurationInFrames;
      end = Math.max(end, it.from + duration);
      if (duration < meta.minDurationInFrames) {
        ctx.addIssue({
          code: "custom",
          path: ["timeline", i, "duration"],
          message: `${it.component} lasts ${String(duration)} frames; it needs at least ${String(meta.minDurationInFrames)} for the enter animation to finish.`,
        });
      }
      const transitions =
        (it.transitionIn === "none" ? 0 : TRANSITION_IN_FRAMES) +
        (it.transitionOut === "none" ? 0 : TRANSITION_OUT_FRAMES);
      if (transitions > duration) {
        ctx.addIssue({
          code: "custom",
          path: ["timeline", i, "duration"],
          message: `The transitions add up to ${String(transitions)} frames but the item lasts ${String(duration)}.`,
        });
      }
    });
    end = Math.max(end, shotsDuration(scene.shots));
    if (end > MAX_SCENE_FRAMES) {
      ctx.addIssue({
        code: "custom",
        path: ["timeline"],
        message: `The scene lasts ${String(end)} frames; the maximum is ${String(MAX_SCENE_FRAMES)} (2 minutes).`,
      });
    }
  });

/**
 * A scene. Shots written without `duration` (and without camera or cursor) are timed first by
 * `placeShots`: items placed by role, the length from reading time.
 */
export const SceneSchema = z.preprocess(placeShots, SceneObjectSchema);

export type UnsourcedClaim = {
  /** Where the item is, as in a validation error: `shots.2.items.0`. */
  path: string;
  component: ComponentName;
  claim: "figure" | "quote";
};

/**
 * Items that state a figure or quote someone without saying where it comes from (`source`).
 * The schema can't know whether a number is true; it can tell that nobody vouched for it.
 */
export function unsourcedClaims(scene: Pick<Scene, "timeline" | "shots">): UnsourcedClaim[] {
  const out: UnsourcedClaim[] = [];
  const check = (it: TimelineItem, path: string) => {
    const meta: ComponentMeta = components[it.component];
    if (meta.claim && !it.source) out.push({ path, component: it.component, claim: meta.claim });
  };
  scene.timeline.forEach((it, i) => {
    check(it, `timeline.${String(i)}`);
  });
  scene.shots.forEach((shot, s) => {
    shot.items.forEach((it, i) => {
      check(it, `shots.${String(s)}.items.${String(i)}`);
    });
  });
  return out;
}

/** Key of a shot's background: its `fill` layout items, with their props. */
type CutSide = Pick<Shot, "items"> & { theme?: Shot["theme"] };

/** What a shot looks like behind its content: its backgrounds and its own theme, if any. */
export function backgroundKey(shot: CutSide): string {
  const fills = JSON.stringify(
    shot.items
      .filter((it) => components[it.component].layout === "fill")
      .map((it) => [it.component, it.props]),
  );
  return shot.theme ? `${shot.theme}:${fills}` : fills;
}

/**
 * `auto` cut → a concrete one, looking at both shots:
 * - if the logo enters, `zoom` (the brand closing gets its own cut);
 * - if the background is the same, `content` (the background stays and only the foreground changes);
 * - if the background changes, `zoom`: the cleanest cut between two different worlds.
 */
export function resolveCut(prev: CutSide, next: CutSide & Pick<Shot, "cut">): ResolvedCut {
  if (next.cut !== "auto") return next.cut;
  if (next.items.some((it) => it.component === "LogoReveal")) return "zoom";
  return backgroundKey(prev) === backgroundKey(next) ? "content" : "zoom";
}

/** Resolved cut between two shots, with its frames and overlap (`cutFrames` wins). */
export function cutTiming(
  prev: CutSide,
  next: CutSide & Pick<Shot, "cut" | "cutFrames">,
): { kind: ResolvedCut; frames: number; overlap: number } {
  const kind = resolveCut(prev, next);
  const base = CUT_TIMING[kind];
  if (next.cutFrames === undefined || kind === "cut") return { kind, ...base };
  const frames = next.cutFrames;
  return { kind, frames, overlap: kind === "content" ? Math.round(frames / 2) : frames };
}

/** Start of each shot: the next one starts when its cut's overlap begins. */
export function shotStarts(shots: readonly Shot[]): number[] {
  const starts: number[] = [];
  let t = 0;
  shots.forEach((shot, i) => {
    const prev = shots[i - 1];
    if (prev) {
      const { overlap } = cutTiming(prev, shot);
      t -= Math.min(overlap, prev.duration - 1, shot.duration - 1);
    }
    starts.push(t);
    t += shot.duration;
  });
  return starts;
}

function shotsDuration(shots: readonly Shot[]): number {
  const starts = shotStarts(shots);
  return shots.reduce((end, shot, i) => Math.max(end, (starts[i] ?? 0) + shot.duration), 0);
}

/** A scene as written: shots may leave `duration` out, and their items `from`. */
export type SceneInput = Omit<z.input<typeof SceneObjectSchema>, "shots"> & {
  shots?: (Omit<z.input<typeof ShotSchema>, "duration"> & { duration?: number })[];
};
export type Scene = z.output<typeof SceneSchema>;
export type TimelineItem = Scene["timeline"][number];

/** Effective duration of an item in frames. */
export const itemDuration = (i: TimelineItem): number =>
  i.duration ?? components[i.component].defaultDurationInFrames;

/** Total scene duration: the end of whichever layer or shot ends last. */
export const sceneDuration = (scene: Scene): number =>
  Math.max(1, shotsDuration(scene.shots), ...scene.timeline.map((i) => i.from + itemDuration(i)));

/** Files in public/ the scene uses, with the field they come from (for errors). */
export function sceneAssets(scene: Scene): { path: string; src: string }[] {
  const assets: { path: string; src: string }[] = [];
  if (scene.audio) assets.push({ path: "audio.src", src: scene.audio.src });
  scene.timeline.forEach((it, i) => {
    if ("src" in it.props && typeof it.props.src === "string") {
      assets.push({ path: `timeline.${String(i)}.props.src`, src: it.props.src });
    }
  });
  return assets;
}

export type SceneError = { path: string; message: string };
export type ValidateResult = { ok: true; scene: Scene } | { ok: false; errors: SceneError[] };

const en = z.locales.en();

/**
 * Validates a scene and returns readable errors in English (field and what was expected). A
 * storyboard (an object with `beats`) is expanded first, and its errors point at the beat.
 */
export function validateScene(input: unknown): ValidateResult {
  const board = isStoryboard(input) ? expandStoryboard(input) : null;
  if (board && !board.ok) return board;
  const scene = board?.ok ? board.scene : input;
  const r = SceneSchema.safeParse(scene, { error: en.localeError });
  if (r.success) return { ok: true, scene: r.data };
  return {
    ok: false,
    errors: r.error.issues.map((iss) => {
      const path = iss.path.map(String);
      if (board?.ok && path[0] === "shots" && path[1] !== undefined) {
        // Point at the beat, and name the component the recipe put there.
        const shot = (scene as { shots: { items: { component: string }[] }[] }).shots[
          Number(path[1])
        ];
        const item = path[2] === "items" ? shot?.items[Number(path[3])] : undefined;
        return {
          path: `beats.${String(board.beatOfShot[Number(path[1])])}`,
          message: item ? `${item.component}: ${iss.message}` : iss.message,
        };
      }
      return { path: path.length > 0 ? path.join(".") : "(root)", message: iss.message };
    }),
  };
}

/** Errors as text, one per line. */
export const formatErrors = (errors: SceneError[]): string =>
  errors.map((e) => `- ${e.path}: ${e.message}`).join("\n");
