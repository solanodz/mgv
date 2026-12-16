import { videoFormats } from "@repo/tokens";
import { z } from "zod";
import { SOUND_IDS, SOUND_MOMENTS } from "./sounds.js";

/**
 * A film: a video composed only from what an extraction found on a reference page (its colors,
 * faces, corners, curves, media, its own components and its words), with none of our
 * components. Scenes overlap, and every handoff carries something across:
 *
 *   scroll  the page scrolls: this scene leaves up (or down) as the next one rises into place
 *   push    the next scene pushes this one out sideways, carrying motion already on screen
 *   morph   a box of this scene becomes a box of the next one (position, size, corners, fill)
 *   grow    a box of this scene grows into the next scene, which is revealed inside it
 *   zoom    the camera dives into a point of this scene and carries on into the next one
 *   cover   the next scene slides over this one, which sinks back and darkens
 *   iris    the next scene opens in a circle from a point of this one
 *   blinds  the next scene closes over this one in horizontal slats, top to bottom
 *   whip    the camera whips sideways and lands on the next scene, blurred by the speed
 *   deck    this scene sinks back like a card and the next one is dealt on top
 *
 * There is no fade-and-cut: a film's scenes are connected or they are not a film.
 */

/** The 16:9 frame; a film in another format takes its size from `filmSize`. */
export const FILM_SIZE = { width: 1920, height: 1080 } as const;

export const FILM_FORMATS = ["16:9", "9:16", "1:1"] as const;
export type FilmFormat = (typeof FILM_FORMATS)[number];

/** The frame of a film in its format: 1920x1080, 1080x1920 or 1080x1080. */
export function filmSize(film: { format?: FilmFormat }): { width: number; height: number } {
  const f = videoFormats[film.format ?? "16:9"];
  return { width: f.width, height: f.height };
}

const ID = /^[a-z][a-z0-9-]{0,40}$/;
const id = z.string().regex(ID, { error: "Lowercase letters, digits and dashes." });

/** `#rrggbb`, optionally with an alpha as `#rrggbb/0.5`, or `transparent`. Checked against the page. */
export const FilmColor = z
  .string()
  .regex(/^(#[0-9a-fA-F]{6}(\/(0(\.\d+)?|1(\.0+)?))?|transparent)$/, {
    error: "A color is #rrggbb, #rrggbb/alpha or transparent.",
  })
  .describe(
    "A color the page uses (see the extraction's colors), optionally with an alpha: #ff5e1f/0.2.",
  );

const Frame = z
  .object({
    x: z.number().min(-1920).max(2320),
    y: z.number().min(-1920).max(2320),
    w: z.number().min(1).max(2720),
    h: z.number().min(1).max(2720),
  })
  .describe(
    "Where the element sits, in pixels of the film's frame (1920x1080, 1080x1920 or 1080x1080) or of its parent box.",
  );

const Font = z.object({
  family: z.string().min(1).describe("A family the extraction downloaded."),
  size: z.number().min(10).max(400),
  weight: z.number().int().min(100).max(900).default(400),
  tracking: z
    .number()
    .min(-0.1)
    .max(0.3)
    .default(0)
    .describe("Letter spacing in em: -0.025 is the page's -1.4px at 56px."),
  leading: z.number().min(0.8).max(2).default(1.15),
});

const Enter = z.union([
  z
    .number()
    .int()
    .min(0)
    .describe("The frame of the scene it enters on, with the film's entrance."),
  z.object({
    at: z.number().int().min(0),
    y: z.number().min(-200).max(200).optional(),
    x: z.number().min(-400).max(400).optional(),
    blur: z.number().min(0).max(12).optional(),
    scale: z
      .number()
      .min(0.5)
      .max(2.5)
      .optional()
      .describe("The size it starts at: above 1 it lands, below 1 it grows into place."),
    rotateX: z
      .number()
      .min(-60)
      .max(60)
      .optional()
      .describe("Degrees it starts turned back (positive) or forward, settling flat."),
    rotateY: z.number().min(-60).max(60).optional().describe("Degrees it starts turned sideways."),
    duration: z.number().int().min(6).max(90).optional(),
  }),
]);

const Loop = z.object({
  kind: z
    .enum(["bob", "drift", "spin"])
    .describe(
      "bob: floats up and down. drift: settles from a little larger over the scene. spin: turns.",
    ),
  amount: z
    .number()
    .min(0)
    .max(40)
    .default(8)
    .describe("bob: pixels. drift: percent of scale. spin: degrees per second."),
  period: z.number().int().min(20).max(400).default(90).describe("bob: frames per cycle."),
});

const Move = z.object({
  at: z.number().int().min(0).describe("The frame of the scene the move starts on."),
  x: z.number().min(-1920).max(1920).default(0).describe("Pixels right of its frame."),
  y: z.number().min(-1920).max(1920).default(0).describe("Pixels below its frame."),
  scale: z
    .number()
    .min(0.5)
    .max(2)
    .default(1)
    .describe("Its size at the end of the move: 0.85 and back to 1 is a click."),
  duration: z.number().int().min(4).max(300).default(24),
});

const Path = z
  .array(Move)
  .min(1)
  .max(12)
  .describe(
    "Moves of the element over the scene, each from where the last one left it, on the film's move curve: a pointer going from one thing to the next. It starts on its frame.",
  );

/** The longest a script may be, in characters: a component's motion, not a program. */
export const SCRIPT_MAX = 6000;

const base = {
  id: id.optional().describe("Needed to morph or grow it."),
  frame: Frame.optional(),
  enter: Enter.optional(),
  exit: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("The frame of the scene it leaves on (the entrance played backward)."),
  loop: Loop.optional(),
  path: Path.optional(),
  opacity: z.number().min(0).max(1).optional(),
};

export type FilmNode =
  | ({ type: "box" } & FilmBox)
  | ({ type: "text" } & z.infer<typeof Text>)
  | ({ type: "image" } & z.infer<typeof Image>)
  | ({ type: "video" } & z.infer<typeof Video>)
  | ({ type: "component" } & z.infer<typeof Component>)
  | ({ type: "marquee" } & z.infer<typeof Marquee>)
  | ({ type: "wall" } & z.infer<typeof Wall>);

type Base = {
  id?: string;
  frame?: z.infer<typeof Frame>;
  enter?: z.infer<typeof Enter>;
  exit?: number;
  loop?: z.infer<typeof Loop>;
  path?: z.infer<typeof Path>;
  opacity?: number;
};

export type FilmBox = Base & {
  fill?: string;
  border?: { width: number; color: string };
  radius?: number | "pill";
  padding?: number | [number, number];
  layout?: {
    direction: "row" | "column";
    gap: number;
    align: "start" | "center" | "end" | "stretch";
    justify: "start" | "center" | "end" | "between";
  };
  clip?: boolean;
  stagger?: number;
  device?: { model: "iphone"; island: boolean };
  children: FilmNode[];
};

const Text = z.object({
  ...base,
  type: z.literal("text"),
  text: z.string().trim().min(1).max(220).describe("Words the page says, as it says them."),
  font: Font,
  color: FilmColor,
  align: z.enum(["left", "center", "right"]).default("left"),
  width: z.number().min(40).max(1920).optional().describe("Wraps at this width."),
  steps: z
    .array(
      z.object({
        at: z.number().int().min(0),
        text: z.string().trim().min(1).max(80),
        color: FilmColor.optional(),
      }),
    )
    .max(8)
    .optional()
    .describe("The text changes on these frames, each time to words the page says."),
  byWord: z
    .number()
    .int()
    .min(1)
    .max(20)
    .optional()
    .describe(
      "Its words enter one at a time, this many frames apart, with the film's entrance. A step's new words enter the same way.",
    ),
  count: z
    .object({
      at: z.number().int().min(0).describe("The frame of the scene it starts counting on."),
      duration: z.number().int().min(10).max(120).default(45),
    })
    .optional()
    .describe(
      "Its figure counts up from zero to what the page says, keeping its format: 3.2x, 85,000+, 40%.",
    ),
  through: z
    .string()
    .min(1)
    .optional()
    .describe(
      "A video or picture of the extraction (videos/…, images/…) seen through the letters: the words are windows onto it. Give the text a frame; one or two lines.",
    ),
  becomes: z
    .object({
      id: id.describe("A component of the same scene, by its id."),
      line: z.string().min(1).describe("One of that component's lines (see its parts)."),
      at: z.number().int().min(0).describe("The frame of the scene it starts travelling on."),
      duration: z.number().int().min(8).max(60).default(22),
    })
    .optional()
    .describe(
      "The words travel into one of a component's lines and become it: the headline lands as the product's own line. Bring the component in as it lands.",
    ),
});

const Image = z.object({
  ...base,
  type: z.literal("image"),
  src: z
    .string()
    .min(1)
    .describe(
      "A file of the extraction: images/…, svgs/…, logo.svg, or a component's picture components/<name>.png.",
    ),
  w: z
    .number()
    .min(4)
    .max(2400)
    .optional()
    .describe("The picture's width; the frame's by default."),
  h: z
    .number()
    .min(4)
    .max(1600)
    .optional()
    .describe("The picture's height; the frame's by default."),
  fit: z.enum(["contain", "cover"]).default("contain"),
  invert: z
    .number()
    .min(0)
    .max(1)
    .optional()
    .describe(
      "Flips light and dark: a white mark onto a light ground, or a dark one onto a dark ground. An svg keeps the colors the page drew it in.",
    ),
  blend: z.enum(["normal", "multiply", "screen"]).default("normal"),
  mask: z.enum(["none", "radial", "fade-x", "fade-y"]).default("none"),
});

const Video = z.object({
  ...base,
  type: z.literal("video"),
  src: z.string().min(1).describe("A video of the extraction: videos/…"),
  start: z
    .number()
    .min(0)
    .max(600)
    .default(0)
    .describe(
      "Seconds into the video it starts from. It plays from the scene's first frame and loops.",
    ),
});

const Act = z.discriminatedUnion("do", [
  z.object({
    do: z.literal("type"),
    at: z.number().int().min(0),
    field: z
      .string()
      .min(1)
      .describe("The field, by its placeholder or label (see the component's parts)."),
    text: z.string().trim().min(1).max(80).describe("Words the page says, typed into it."),
    duration: z.number().int().min(6).max(120).default(36),
  }),
  z.object({
    do: z.literal("write"),
    at: z.number().int().min(0),
    text: z
      .string()
      .min(1)
      .describe("One of the component's own lines (see its parts), written out letter by letter."),
    duration: z.number().int().min(6).max(120).default(30),
  }),
  z.object({
    do: z.literal("build"),
    at: z.number().int().min(0),
    every: z
      .number()
      .int()
      .min(1)
      .max(12)
      .default(3)
      .describe(
        "Frames between its pieces: its texts, pictures and icons arrive in reading order. A component of many pieces (a product window) comes in faster, so every build is in within 2 seconds.",
      ),
  }),
  z.object({
    do: z.literal("press"),
    at: z.number().int().min(0),
    button: z
      .string()
      .min(1)
      .describe("The button or link, by its text (see the component's parts)."),
    cursor: z
      .boolean()
      .default(true)
      .describe("A pointer travels to the button and clicks it. false presses it untouched."),
  }),
  z.object({
    do: z.literal("scroll"),
    at: z.number().int().min(0),
    to: z
      .string()
      .min(1)
      .describe(
        "The line it brings into view (see the component's parts): what the component clips, a chat or a list, moves up until this line sits in the middle.",
      ),
    duration: z.number().int().min(6).max(120).default(30),
  }),
  z.object({
    do: z.literal("spin"),
    at: z.number().int().min(0),
    near: z
      .string()
      .min(1)
      .describe("The line its icon sits by (see the component's parts): a loader's label."),
    speed: z.number().min(30).max(1080).default(360).describe("Degrees per second."),
  }),
  z.object({
    do: z.literal("swap"),
    at: z.number().int().min(0),
    to: z
      .string()
      .min(1)
      .describe(
        "The line it changes to (see the component's parts): of two states the page stacks in one place, the one holding this line shows.",
      ),
    near: z
      .string()
      .min(1)
      .optional()
      .describe(
        "A line of the row it happens in, when the line it changes to is in several rows. Every state stacked in that row changes with it: a dot to a check, a time to Solved.",
      ),
    duration: z.number().int().min(4).max(60).default(12),
  }),
  z.object({
    do: z.literal("edit"),
    at: z.number().int().min(0),
    line: z.string().min(1).describe("One of its lines (see the component's parts), in place."),
    to: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .describe(
        "Other words or figures the page says, replacing the line in its own style: a status Todo to Done, a plan's price, a name. Figures on both sides roll from one to the other.",
      ),
    duration: z.number().int().min(4).max(60).default(14),
  }),
  z.object({
    do: z.literal("lift"),
    at: z.number().int().min(0),
    line: z
      .string()
      .min(1)
      .describe(
        "A line of the part that lifts (see the component's parts): its row, card or button rises out of the component, larger, while the rest dims behind it.",
      ),
    scale: z.number().min(1.05).max(2.5).default(1.3).describe("How much larger it rises."),
    duration: z.number().int().min(6).max(60).default(18),
    until: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("The frame of the scene it settles back on. Without one it stays out."),
  }),
  z.object({
    do: z.literal("add"),
    at: z.number().int().min(0),
    line: z
      .string()
      .min(1)
      .describe(
        "A line of the row that arrives (see the component's parts): before the act the row isn't there; it opens its place, pushing the rows after it, and drops in. A new message, a notification, an item added.",
      ),
    duration: z.number().int().min(4).max(60).default(14),
  }),
  z.object({
    do: z.literal("move"),
    at: z.number().int().min(0),
    line: z.string().min(1).describe("A line of the row that moves (see the component's parts)."),
    to: z
      .string()
      .min(1)
      .describe(
        "A line of the row whose place it takes, in the same list: the rows between make way.",
      ),
    duration: z.number().int().min(8).max(90).default(28),
    cursor: z
      .boolean()
      .default(true)
      .describe("A pointer grabs the row and drags it. false: the list reorders by itself."),
  }),
  z.object({
    do: z.literal("script"),
    at: z.number().int().min(0),
    duration: z
      .number()
      .int()
      .min(6)
      .max(300)
      .describe("Frames from start to end: t runs from 0 to 1 over them."),
    what: z
      .string()
      .trim()
      .min(8)
      .max(160)
      .describe(
        "What happens, in one sentence the person reads: each row turns to its next state, the total adds itself up.",
      ),
    code: z
      .string()
      .min(10)
      .max(SCRIPT_MAX)
      .describe(
        "The body of a function (t, f, $) run on every frame over the component's HTML copy: t is the act's progress 0..1, f the scene's frame, $ the motion kit. Each frame starts from the page's state, so set everything from t and f alone. Kit: $.root; $.text(words) the smallest element holding them; $.all(selector) / $.one(selector); $.box(el) {x, y, w, h} in the component's pixels; $.set(el, {opacity, translate, scale, rotate, clipPath, color, ...}); $.attr(el, name, value); $.say(el, words) and $.html(el, markup) for other words of the page or its own split into pieces; $.shape(css) a plain shape over the component; $.clone(el); $.count(words, k) a line's figures rolled toward their value; $.span(a, b, ease) progress between two scene frames; $.mix(a, b, k); $.noise(seed); $.ease.out / inOut / soft / linear / curve(css). No clock, randomness, network, window or document.",
      ),
  }),
  z.object({
    do: z.literal("explode"),
    at: z.number().int().min(0),
    duration: z
      .number()
      .int()
      .min(30)
      .max(240)
      .default(75)
      .describe("From flat, apart in depth, and back together."),
    depth: z
      .number()
      .min(20)
      .max(300)
      .default(90)
      .describe("Pixels between its layers when apart."),
  }),
]);
export type FilmAct = z.infer<typeof Act>;

const Component = z.object({
  ...base,
  type: z.literal("component"),
  component: z
    .string()
    .min(1)
    .describe("One of the page's own components, by its name in the extraction: card-ax9."),
  scale: z
    .number()
    .min(0.25)
    .max(3)
    .default(1)
    .describe("Its size: its size on the page times this. A frame only places it."),
  acts: z
    .array(Act)
    .max(8)
    .optional()
    .describe(
      "What happens in it, on these frames: it builds itself, a line is written out or edited, a field typed into, a button pressed, a row added or lifted out, its layers taken apart.",
    ),
  respell: z
    .array(z.object({ line: z.string().min(1), as: z.string().min(1) }))
    .max(6)
    .optional()
    .describe(
      "One of its lines with other capitals, when the person asks (@alex as @Alex): the same letters in the same order, in its own place and style. Never other words.",
    ),
});

const Marquee = z.object({
  ...base,
  type: z.literal("marquee"),
  items: z
    .array(z.string().min(1))
    .min(3)
    .max(40)
    .describe("Images of the extraction, in a row that keeps moving."),
  itemWidth: z.number().min(40).max(600).default(260),
  height: z.number().min(20).max(400).default(120),
  speed: z.number().min(-20).max(20).default(2).describe("Pixels per frame; negative runs right."),
});

const Wall = z.object({
  ...base,
  type: z.literal("wall"),
  items: z
    .array(z.string().min(1))
    .min(4)
    .max(36)
    .describe(
      "The page's components by name (card-ax9) and pictures (images/…, svgs/…), filling the grid in order. Repeat them to fill it.",
    ),
  columns: z.number().int().min(2).max(8).default(4),
  cell: z
    .object({ w: z.number().min(60).max(900), h: z.number().min(40).max(900) })
    .describe("Each item is fitted into a cell this size."),
  gap: z.number().min(0).max(200).default(32),
  tilt: z
    .number()
    .min(0)
    .max(60)
    .default(0)
    .describe("Degrees the wall leans back in depth, as if lying on a table."),
  drift: z
    .number()
    .min(-12)
    .max(12)
    .default(0)
    .describe("Pixels per frame it slides up (negative: down), so the camera travels it."),
});

const Box: z.ZodType<FilmBox> = z.lazy(() =>
  z.object({
    ...base,
    type: z.literal("box"),
    fill: FilmColor.optional(),
    border: z.object({ width: z.number().min(0.5).max(4), color: FilmColor }).optional(),
    radius: z.union([z.number().min(0).max(64), z.literal("pill")]).optional(),
    padding: z
      .union([
        z.number().min(0).max(200),
        z.tuple([z.number().min(0).max(200), z.number().min(0).max(200)]),
      ])
      .optional(),
    layout: z
      .object({
        direction: z.enum(["row", "column"]).default("column"),
        gap: z.number().min(0).max(200).default(0),
        align: z.enum(["start", "center", "end", "stretch"]).default("start"),
        justify: z.enum(["start", "center", "end", "between"]).default("start"),
      })
      .optional(),
    clip: z.boolean().optional(),
    device: z
      .object({
        model: z.literal("iphone"),
        island: z
          .boolean()
          .default(true)
          .describe("The Dynamic Island. false when what it shows brings its own."),
      })
      .optional()
      .describe(
        "The box is a phone, drawn by us: its frame is the whole phone, and its children sit on the screen, placed from the screen's corner and cut to its corners. For the page's own phone screen, not for a picture that already shows a phone.",
      ),
    stagger: z
      .number()
      .int()
      .min(0)
      .max(30)
      .optional()
      .describe("Children without their own entrance enter this many frames apart."),
    children: z.array(Node).max(40).default([]),
  }),
) as unknown as z.ZodType<FilmBox>;

export const Node: z.ZodType<FilmNode> = z.lazy(() =>
  z.discriminatedUnion("type", [
    Box as unknown as z.ZodObject<{ type: z.ZodLiteral<"box"> }>,
    Text,
    Image,
    Video,
    Component,
    Marquee,
    Wall,
  ]),
) as unknown as z.ZodType<FilmNode>;

export const FilmTransition = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("scroll"),
    direction: z.enum(["up", "down"]).default("up"),
    duration: z.number().int().min(12).max(60).default(34),
  }),
  z.object({
    kind: z.literal("push"),
    direction: z.enum(["left", "right"]).default("left"),
    duration: z.number().int().min(12).max(60).default(38),
  }),
  z.object({
    kind: z.literal("morph"),
    from: id.describe("A box of this scene, with a frame."),
    to: id.describe("A box of the next scene, with a frame."),
    duration: z.number().int().min(16).max(60).default(40),
  }),
  z.object({
    kind: z.literal("grow"),
    from: id.describe("A box of this scene, with a frame."),
    to: id
      .optional()
      .describe("The box of the next scene it becomes. Without one, the whole frame."),
    duration: z.number().int().min(16).max(60).default(42),
  }),
  z.object({
    kind: z.literal("zoom"),
    focus: z
      .object({ x: z.number().min(0).max(1920), y: z.number().min(0).max(1920) })
      .optional()
      .describe(
        "The point of this scene the camera dives into; the next scene opens from it. Without one, the center.",
      ),
    duration: z.number().int().min(16).max(60).default(36),
  }),
  z.object({
    kind: z.literal("cover"),
    direction: z.enum(["up", "left"]).default("up"),
    duration: z.number().int().min(16).max(60).default(40),
  }),
  z.object({
    kind: z.literal("iris"),
    focus: z
      .object({ x: z.number().min(0).max(1920), y: z.number().min(0).max(1920) })
      .optional()
      .describe(
        "Where the circle opens from: put it on the thing that leads into the next scene. Without one, the center.",
      ),
    duration: z.number().int().min(16).max(60).default(40),
  }),
  z.object({
    kind: z.literal("blinds"),
    slats: z.number().int().min(3).max(12).default(6).describe("How many slats close."),
    duration: z.number().int().min(16).max(60).default(36),
  }),
  z.object({
    kind: z.literal("whip"),
    direction: z.enum(["left", "right"]).default("left"),
    duration: z
      .number()
      .int()
      .min(8)
      .max(30)
      .default(16)
      .describe("A whip is fast: half a second or less."),
  }),
  z.object({
    kind: z.literal("deck"),
    duration: z.number().int().min(16).max(60).default(38),
  }),
]);
export type FilmTransition = z.infer<typeof FilmTransition>;

const Shot = z.object({
  at: z.number().int().min(0).describe("The frame of the scene the move starts on."),
  duration: z.number().int().min(10).max(300).default(45),
  scale: z
    .number()
    .min(1)
    .max(3)
    .describe("1 is the whole frame; 2 shows half of it, twice as large."),
  focus: z
    .object({ x: z.number().min(0).max(1920), y: z.number().min(0).max(1920) })
    .optional()
    .describe("The point of the frame it moves toward. Without one, the center."),
});

export const FilmScene = z.object({
  id,
  duration: z
    .number()
    .int()
    .min(30)
    .max(600)
    .describe("Frames at 30 fps, including the transition out."),
  fill: FilmColor.default("#ffffff").describe("The scene's ground."),
  children: z.array(Node).min(1).max(40),
  transition: FilmTransition.optional().describe(
    "How it hands off to the next scene. Every scene but the last has one.",
  ),
  camera: z
    .array(Shot)
    .max(6)
    .optional()
    .describe(
      "Moves of the camera over the scene, each from where the last one left it, on the film's move curve. It starts on the whole frame.",
    ),
});
export type FilmScene = z.infer<typeof FilmScene>;

/**
 * How a film is told. Each style is a set of rules checked on the film, on top of the
 * promo's; the agent's guide says how to write each.
 *
 *   promo      the default: a hook, one idea per scene, the payoff
 *   editorial  slow and spacious, big type, long scenes, quiet handoffs
 *   kinetic    the words are the show: short type scenes on a beat
 *   tour       the product used: components acting, the camera close on each
 *   terminal   the page's monospace face, lines written and typed
 */
/**
 * How a film is told, chosen before it is written: the one idea it is built around.
 */
export const FILM_STRUCTURES = [
  "live-task",
  "zoom-through",
  "the-number",
  "conversation",
  "the-wall",
  "before-after",
  "builds-itself",
  "one-word",
] as const;
export type FilmStructure = (typeof FILM_STRUCTURES)[number];

export const FILM_STYLES = ["promo", "editorial", "kinetic", "tour", "terminal"] as const;
export type FilmStyle = (typeof FILM_STYLES)[number];

export const Film = z.object({
  kind: z.literal("film"),
  reference: id.describe("The extraction it is made from, by the name given to extract_reference."),
  concept: z
    .object({
      idea: z
        .string()
        .trim()
        .min(12)
        .max(200)
        .describe(
          'The film in one sentence, before any scene: what it shows happening, not what the page lists. "A Linear issue goes from Todo to Done without anyone touching it".',
        ),
      structure: z.enum(FILM_STRUCTURES).describe("How it is told (see the guide's structures)."),
    })
    .describe("Chosen first: every scene serves it."),
  fps: z.literal(30).default(30),
  format: z
    .enum(FILM_FORMATS)
    .default("16:9")
    .describe("16:9 for the web and video, 9:16 for stories and reels, 1:1 for feeds."),
  style: z
    .enum(FILM_STYLES)
    .default("promo")
    .describe("How the film is told; each style has its own rules (see the guide)."),
  motion: z
    .object({
      ease: z
        .string()
        .describe("The page's entrance curve, as its CSS writes it: cubic-bezier(…) or a keyword."),
      move: z
        .string()
        .default("cubic-bezier(0.77, 0, 0.175, 1)")
        .describe("The curve for things crossing the frame in a transition."),
      enter: z
        .object({
          y: z.number().min(-120).max(120).default(28),
          blur: z.number().min(0).max(12).default(6),
          scale: z.number().min(0.8).max(1.2).default(1),
          duration: z.number().int().min(6).max(90).default(30),
        })
        .default({ y: 28, blur: 6, scale: 1, duration: 30 })
        .describe(
          "The page's entrance: where things start before settling, read from its reveals and animations.",
        ),
    })
    .describe("The page's own motion."),
  scenes: z.array(FilmScene).min(2).max(12),
  sound: z
    .object({
      music: z
        .string()
        .regex(/\.(mp3|wav|m4a|aac|ogg)$/i, "A music file: mp3, wav, m4a, aac or ogg.")
        .optional()
        .describe(
          "A track the person gave you, by its path on their machine: their own music or one they licensed. Without it the film has no music. Never choose or download music yourself.",
        ),
      effects: z
        .boolean()
        .default(true)
        .describe(
          "Sound effects on what happens: words landing, handoffs, typing, presses, counts, builds. Placed for you; false leaves only the sounds you add.",
        ),
      swap: z
        .array(
          z.object({
            scene: z.string().describe("The scene's id."),
            moment: z
              .enum(SOUND_MOMENTS)
              .describe(
                "Which of its sounds: land (words landing), swap (words swapped), count (a figure counting), handoff (leaving it for the next scene), key (typing), press (a click), piece (a build's pieces).",
              ),
            sound: z.enum(SOUND_IDS).describe("The sound to play there instead, from the catalog."),
          }),
        )
        .max(12)
        .optional()
        .describe(
          "Changes the sound placed on a kind of moment in one scene, keeping when it plays. Only when the placed one doesn't fit.",
        ),
      add: z
        .array(
          z.object({
            sound: z.enum(SOUND_IDS).describe("A sound from the catalog."),
            scene: z.string().describe("The scene's id."),
            at: z.number().int().min(0).describe("The frame of the scene it meets."),
            volume: z.number().min(0.1).max(1).default(1),
          }),
        )
        .max(12)
        .optional()
        .describe(
          "Sounds where nothing sounds on its own: a hit on the logo, a riser before the closing. A few, never a sound on every frame.",
        ),
    })
    .default({ effects: true })
    .describe("The film's sound."),
});
export type Film = z.infer<typeof Film>;
export type FilmInput = z.input<typeof Film>;

/** How long a sketch may run, in frames: six seconds. */
export const SKETCH_FRAMES = 180;

/**
 * A sketch: one or two scenes, six seconds at most, written to show how a film or one of the
 * page's components would move, before the film is written. A film in everything else, and
 * checked like one.
 */
export const Sketch = Film.extend({
  scenes: z
    .array(FilmScene)
    .min(1)
    .max(2)
    .describe("One or two scenes: one moment of the film, not the film."),
});

// ── Timeline ──────────────────────────────────────────────────────────────────

export type FilmSpan = {
  scene: FilmScene;
  index: number;
  start: number;
  end: number;
  out: FilmTransition | null;
};

/** Each scene's span in film frames. The next scene starts as this one's transition starts. */
export function filmTimeline(film: Film): { spans: FilmSpan[]; duration: number } {
  const spans: FilmSpan[] = [];
  let start = 0;
  film.scenes.forEach((scene, index) => {
    const out = scene.transition ?? null;
    spans.push({ scene, index, start, end: start + scene.duration, out });
    start += scene.duration - (out?.duration ?? 0);
  });
  const last = spans.at(-1);
  return { spans, duration: last ? last.end : 0 };
}

const HANDOFF = {
  scroll: "scrolls",
  push: "pushes",
  morph: "morphs",
  grow: "grows",
  zoom: "zooms",
  cover: "is covered",
  iris: "opens",
  blinds: "closes in slats",
  whip: "whips",
  deck: "is dealt over",
} as const;

const KEYWORDS: Record<string, [number, number, number, number]> = {
  linear: [0, 0, 1, 1],
  ease: [0.25, 0.1, 0.25, 1],
  "ease-in": [0.42, 0, 1, 1],
  "ease-out": [0, 0, 0.58, 1],
  "ease-in-out": [0.42, 0, 0.58, 1],
};

/** A CSS curve as a function of progress, for the frames a reviewer is shown. */
export function curveOf(css: string): (t: number) => number {
  const m = /cubic-bezier\(([^)]+)\)/.exec(css);
  const nums = m?.[1]?.split(",").map(Number);
  const [x1, y1, x2, y2] =
    nums?.length === 4 && nums.every(Number.isFinite)
      ? (nums as [number, number, number, number])
      : (KEYWORDS[css.trim()] ?? KEYWORDS.ease ?? [0.25, 0.1, 0.25, 1]);
  const at = (a: number, b: number, u: number) =>
    3 * a * u * (1 - u) ** 2 + 3 * b * u ** 2 * (1 - u) + u ** 3;
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 30; k++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < t) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

type Still = { frame: number; label: string; kind: "rest" | "camera" | "cut" };

/**
 * Frames a reviewer needs: each scene at rest (after its entrances, its handoff in and its
 * camera), the moment each of its components acts, and each transition at the middle of its
 * movement (by the film's move curve, not by the clock).
 */
export function filmFrames(film: Film): Still[] {
  const { spans } = filmTimeline(film);
  const move = curveOf(film.motion.move);
  const out: Still[] = [];
  for (const s of spans) {
    const arrival = s.index > 0 ? (spans[s.index - 1]?.out?.duration ?? 0) : 0;
    const camera = Math.max(0, ...(s.scene.camera ?? []).map((c) => c.at + c.duration));
    const settled = Math.max(
      film.motion.enter.duration,
      arrival + 4,
      camera + 2,
      ...nodes(s.scene.children).map((n) => restOf(n, film) + 4),
    );
    const shown = s.end - s.start - (s.out?.duration ?? 0) - 1;
    out.push({
      frame: s.start + Math.min(settled, shown),
      label: `${s.scene.id} at rest`,
      kind: "rest",
    });
    // A camera move reads halfway: the sheet shows where it is heading, not only where it ends.
    for (const c of s.scene.camera ?? []) {
      const at = c.at + Math.round(c.duration / 2);
      if (at >= shown || at < arrival || c.duration < 8) continue;
      out.push({ frame: s.start + at, label: `${s.scene.id}: camera moving`, kind: "camera" });
    }
    for (const n of nodes(s.scene.children)) {
      // What comes and goes in the middle of a scene reads halfway, where it can overlap what it
      // replaces: a word fading out as the next lands, a logo arriving beside its line. A swapped
      // word reads once it has landed, so the sheet shows every word the text says.
      const d = entranceOf(n, film);
      const what = nameOf(n);
      const enters = enterAt(n);
      const push = (at: number, label: string) => {
        if (at < shown && at >= arrival) out.push({ frame: s.start + at, label, kind: "rest" });
      };
      if (enters >= 8) push(enters + Math.round(d / 2), `${s.scene.id}: ${what} entering`);
      if (n.exit !== undefined)
        push(n.exit + Math.round(d * 0.3), `${s.scene.id}: ${what} leaving`);
      if (n.type === "text" && n.becomes)
        push(
          n.becomes.at + Math.round(n.becomes.duration / 2),
          `${s.scene.id}: ${what} becoming "${n.becomes.line}"`,
        );
      if (n.type === "text")
        for (const st of n.steps ?? [])
          if (st.at < shown - 1)
            push(Math.min(st.at + d, shown - 1), `${s.scene.id}: "${st.text}" swapped in`);
      // A path reads where each move arrives: the thing it went to, before the next.
      let from = { x: 0, y: 0 };
      for (const m of [...(n.path ?? [])].sort((a, b) => a.at - b.at)) {
        const moved = m.x !== from.x || m.y !== from.y;
        from = { x: m.x, y: m.y };
        const at = m.at + m.duration;
        if (!moved || at >= shown || at < arrival) continue;
        out.push({
          frame: s.start + at,
          label: `${s.scene.id}: ${n.type === "image" ? n.src.split("/").pop() : n.type} arrives`,
          kind: "rest",
        });
      }
      if (n.type !== "component") continue;
      for (const a of n.acts ?? []) {
        // A spin is there all along: the scene at rest shows it.
        if (a.do === "spin") continue;
        if (a.do === "scroll") {
          const done = a.at + a.duration;
          if (done < shown && done >= arrival)
            out.push({
              frame: s.start + done,
              label: `${s.scene.id}: scrolled to "${a.to}"`,
              kind: "rest",
            });
          continue;
        }
        const at =
          a.do === "type" || a.do === "write"
            ? a.at + Math.round(a.duration * 0.6)
            : a.do === "build"
              ? a.at + 12
              : a.do === "swap" ||
                  a.do === "edit" ||
                  a.do === "add" ||
                  a.do === "lift" ||
                  a.do === "move"
                ? a.at + a.duration
                : a.do === "explode" || a.do === "script"
                  ? a.at + Math.round(a.duration / 2)
                  : a.at + 4;
        // Inside a handoff the frame shows two scenes at once: an act reads at rest.
        if (at >= shown || at < arrival) continue;
        out.push({
          frame: s.start + at,
          label:
            a.do === "type"
              ? `${s.scene.id}: "${a.field}" being typed into`
              : a.do === "write"
                ? `${s.scene.id}: "${a.text}" being written`
                : a.do === "build"
                  ? `${s.scene.id}: ${n.component} building itself`
                  : a.do === "swap"
                    ? `${s.scene.id}: "${a.near ?? a.to}" changed to "${a.to}"`
                    : a.do === "edit"
                      ? `${s.scene.id}: "${a.line}" edited to "${a.to}"`
                      : a.do === "add"
                        ? `${s.scene.id}: "${a.line}" added`
                        : a.do === "lift"
                          ? `${s.scene.id}: "${a.line}" lifted out`
                          : a.do === "explode"
                            ? `${s.scene.id}: ${n.component} taken apart`
                            : a.do === "move"
                              ? `${s.scene.id}: "${a.line}" moved to "${a.to}"`
                              : a.do === "script"
                                ? `${s.scene.id}: ${n.component} halfway through: ${a.what}`
                                : `${s.scene.id}: "${a.button}" pressed`,
          kind: "rest",
        });
      }
    }
    if (s.out) {
      const d = s.out.duration;
      let k = 1;
      while (k < d - 1 && move(k / d) < 0.5) k++;
      out.push({
        frame: s.end - d + k,
        label: `${s.scene.id} ${HANDOFF[s.out.kind]} into the next scene`,
        kind: "cut",
      });
    }
  }
  return out.sort((a, b) => a.frame - b.frame);
}

// ── Sound ─────────────────────────────────────────────────────────────────────

/** The fewest frames between two key sounds: 15 a second, as fast as a quick typist. */
const KEY_GAP = 2;

/** Something the film does that is heard, from its first frame to its last (film frames). */
type FilmCueOf =
  | {
      kind: "land";
      start: number;
      end: number;
      first: boolean;
      word: number;
      /** One of the words of a line entering word by word. */
      byWord: boolean;
    }
  | { kind: "swap"; start: number; end: number; lands: boolean }
  | { kind: "count"; start: number; end: number }
  | { kind: "handoff"; start: number; end: number; handoff: FilmTransition["kind"] }
  | { kind: "key"; start: number; end: number; space: boolean }
  | { kind: "press"; start: number; end: number }
  | { kind: "piece"; start: number; end: number; index: number };
/** A moment that sounds, and the scene it happens in. */
export type FilmCue = FilmCueOf & { scene: string };

/**
 * What a film does that should be heard, read from the film itself: words that land from larger
 * (and each word of them), words swapped, figures counting, handoffs, each letter written or
 * typed, presses, and a build's pieces arriving.
 */
export function filmCues(film: Film): FilmCue[] {
  const cues: FilmCue[] = [];
  const { spans } = filmTimeline(film);
  let first = true;
  for (const span of spans) {
    const local: FilmCueOf[] = [];
    const at = (f: number) => span.start + f;
    const walk = (list: FilmNode[]) => {
      for (const n of list) {
        if (n.type === "box") walk(n.children);
        const pose = typeof n.enter === "object" ? n.enter : null;
        const d = pose?.duration ?? film.motion.enter.duration;
        if (n.type === "text") {
          const lands = (pose?.scale ?? 1) > 1.05;
          if (lands) {
            const words = n.byWord ? n.text.split(/\s+/).length : 1;
            for (let i = 0; i < words; i++) {
              const start = at(enterAt(n) + i * (n.byWord ?? 0));
              local.push({
                kind: "land",
                start,
                end: start + d,
                first,
                word: i,
                byWord: words > 1,
              });
            }
            first = false;
          }
          for (const step of n.steps ?? []) {
            local.push({ kind: "swap", start: at(step.at), end: at(step.at) + d, lands });
          }
          if (n.count) {
            local.push({
              kind: "count",
              start: at(n.count.at),
              end: at(n.count.at + n.count.duration),
            });
          }
        }
        // A path's click (its size dipping) sounds like a press.
        let size = 1;
        for (const m of [...(n.path ?? [])].sort((a, b) => a.at - b.at)) {
          if (m.scale < size) local.push({ kind: "press", start: at(m.at), end: at(m.at) + 4 });
          size = m.scale;
        }
        if (n.type === "component") {
          for (const a of n.acts ?? []) {
            if (a.do === "type" || a.do === "write") {
              // A key sounds on the frame its letter shows (the renderer shows letter i once
              // round(t * n) passes it), so the sound keeps the text's pace. Text written faster
              // than anyone types sounds at most every KEY_GAP frames, still from its first
              // letter to its last.
              const n = a.text.length;
              let last = -Infinity;
              for (let i = 0; i < n; i++) {
                const f = at(a.at + Math.ceil(((i + 0.5) * a.duration) / n));
                if (f - last < KEY_GAP && i < n - 1) continue;
                if (f === last) continue;
                last = f;
                local.push({ kind: "key", start: f, end: f, space: a.text.charAt(i) === " " });
              }
            } else if (a.do === "press") {
              local.push({ kind: "press", start: at(a.at), end: at(a.at) + 4 });
            } else if (a.do === "swap" || a.do === "edit" || a.do === "add" || a.do === "lift") {
              local.push({ kind: "piece", start: at(a.at), end: at(a.at) + 12, index: 0 });
            } else if (a.do === "explode") {
              local.push({ kind: "piece", start: at(a.at), end: at(a.at) + 12, index: 0 });
              local.push({
                kind: "piece",
                start: at(a.at + a.duration - 18),
                end: at(a.at + a.duration - 6),
                index: 1,
              });
            } else if (a.do === "move") {
              if (a.cursor) local.push({ kind: "press", start: at(a.at), end: at(a.at) + 4 });
              const f = at(a.at + a.duration);
              local.push({ kind: "piece", start: f - 4, end: f + 8, index: 0 });
            } else if (a.do === "script") {
              local.push({ kind: "piece", start: at(a.at), end: at(a.at) + 12, index: 0 });
            } else if (a.do === "spin" || a.do === "scroll") {
              // A loader turns quietly; a list slides quietly.
            } else {
              for (let i = 0; i < 5; i++) {
                const f = at(a.at + i * a.every);
                local.push({ kind: "piece", start: f, end: f + 12, index: i });
              }
            }
          }
        }
      }
    };
    walk(span.scene.children);
    if (span.out) {
      local.push({
        kind: "handoff",
        start: span.end - span.out.duration,
        end: span.end,
        handoff: span.out.kind,
      });
    }
    for (const c of local) cues.push({ ...c, scene: span.scene.id });
  }
  return cues.sort((a, b) => a.start - b.start);
}

/** How long a node's entrance lasts, which its exits and swaps replay. */
const entranceOf = (n: FilmNode, film: Film) =>
  typeof n.enter === "object"
    ? (n.enter.duration ?? film.motion.enter.duration)
    : film.motion.enter.duration;
/** A node as a sheet's label names it. */
const nameOf = (n: FilmNode) =>
  n.type === "text"
    ? `"${n.text.length > 32 ? `${n.text.slice(0, 32)}…` : n.text}"`
    : n.type === "image" || n.type === "video"
      ? (n.src.split("/").pop() ?? n.type)
      : n.type === "component"
        ? n.component
        : n.type;
const enterAt = (n: FilmNode) =>
  n.enter === undefined ? 0 : typeof n.enter === "number" ? n.enter : n.enter.at;
const restOf = (n: FilmNode, film: Film) => {
  const d =
    typeof n.enter === "object"
      ? (n.enter.duration ?? film.motion.enter.duration)
      : film.motion.enter.duration;
  // A swapped word replays the entrance: it is at rest once the last one has landed.
  const steps = n.type === "text" && n.steps ? Math.max(...n.steps.map((s) => s.at)) + d : 0;
  const words = n.type === "text" && n.byWord ? (n.text.split(/\s+/).length - 1) * n.byWord : 0;
  const acts =
    n.type === "component" && n.acts
      ? Math.max(
          ...n.acts.map(
            (a) =>
              a.at +
              (a.do === "type" ||
              a.do === "write" ||
              a.do === "swap" ||
              a.do === "scroll" ||
              a.do === "edit" ||
              a.do === "add" ||
              a.do === "explode" ||
              a.do === "move" ||
              a.do === "script"
                ? a.duration
                : a.do === "lift"
                  ? (a.until ?? a.at) - a.at + a.duration
                  : a.do === "build"
                    ? 40
                    : a.do === "spin"
                      ? 0
                      : 12),
          ),
        )
      : 0;
  const count = n.type === "text" && n.count ? n.count.at + n.count.duration : 0;
  const becomes = n.type === "text" && n.becomes ? n.becomes.at + n.becomes.duration : 0;
  const path = n.path ? Math.max(...n.path.map((m) => m.at + m.duration)) : 0;
  return Math.max(enterAt(n) + d + words, steps, acts, count, path, becomes);
};

/**
 * A text's figure at `t` (0..1) of its count: the first number in it, from zero, in the same
 * format (its decimals and thousands separators); the words around it stay.
 */
export function countedText(text: string, t: number): string {
  const m = /\d[\d,]*(\.\d+)?/.exec(text);
  if (!m) return text;
  const raw = m[0];
  const value = Number(raw.replace(/,/g, ""));
  const decimals = m[1] ? m[1].length - 1 : 0;
  const now = value * Math.min(1, Math.max(0, t));
  let shown = now.toFixed(decimals);
  if (raw.includes(",")) {
    const [whole = "0", frac] = shown.split(".");
    shown = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (frac ? `.${frac}` : "");
  }
  return text.slice(0, m.index) + shown + text.slice(m.index + raw.length);
}

/** Where the camera is on a frame of the scene: its scale and the point it moves toward. */
export function cameraAt(
  shots: z.infer<typeof Shot>[] | undefined,
  frame: number,
  ease: (t: number) => number = (t) => t,
  size: { width: number; height: number } = FILM_SIZE,
): { scale: number; x: number; y: number } {
  const cx = size.width / 2;
  const cy = size.height / 2;
  let cur = { scale: 1, x: cx, y: cy };
  for (const s of [...(shots ?? [])].sort((a, b) => a.at - b.at)) {
    if (frame <= s.at) break;
    const t = ease(Math.min(1, (frame - s.at) / s.duration));
    const fx = s.focus?.x ?? cx;
    const fy = s.focus?.y ?? cy;
    cur = {
      scale: cur.scale + (s.scale - cur.scale) * t,
      x: cur.x + (fx - cur.x) * t,
      y: cur.y + (fy - cur.y) * t,
    };
  }
  return cur;
}

/** Where an element's path has taken it on `frame`: its offset from its frame, and its size. */
export function pathAt(
  path: z.input<typeof Path> | undefined,
  frame: number,
  ease: (t: number) => number = (t) => t,
): { x: number; y: number; scale: number } {
  let cur = { x: 0, y: 0, scale: 1 };
  for (const m of [...(path ?? [])].sort((a, b) => a.at - b.at)) {
    if (frame <= m.at) break;
    const t = ease(Math.min(1, (frame - m.at) / (m.duration ?? 24)));
    cur = {
      x: cur.x + ((m.x ?? 0) - cur.x) * t,
      y: cur.y + ((m.y ?? 0) - cur.y) * t,
      scale: cur.scale + ((m.scale ?? 1) - cur.scale) * t,
    };
  }
  return cur;
}

/** Every node under these, depth first. */
export function nodes(list: FilmNode[]): FilmNode[] {
  return list.flatMap((n) => (n.type === "box" ? [n, ...nodes(n.children)] : [n]));
}

// ── Checking against the page ─────────────────────────────────────────────────

/** What the extraction found, as the checks need it. */
export type FilmFacts = {
  reference: string;
  /** Every color the page uses, lowercase #rrggbb. */
  colors: string[];
  /** Families the extraction downloaded, with the weights each file covers. */
  fonts: { family: string; weights: [number, number] }[];
  /** Corner radii the page uses, in px. */
  radii: number[];
  /** Curves the page's CSS and animations use, normalized. */
  easings: string[];
  /** Files of the extraction, relative to its folder. */
  files: string[];
  /** The page's own components that have standalone HTML. */
  components: string[];
  /** Each component's fields (by placeholder or label) and buttons (by text), for its acts. */
  parts?: Record<string, { fields: string[]; buttons: string[]; lines?: string[] }>;
  /** All the page's text, as one string. */
  text: string;
  /**
   * Which ink the page sets on which ground, by how much text: white on orange, or black. A ground
   * is a color, or "media:<file>" for one of the extraction's pictures or videos.
   */
  pairs?: { text: string; ground: string; chars: number; area?: number }[];
  /** The page's quotes that come with a face: the person's photo or their company's logo. */
  quotes?: { text: string; name: string | null; face: string | null }[];
};

export type FilmError = { path: string; message: string };

const normCurve = (c: string) =>
  c
    .replace(/\s+/g, "")
    .replace(/(^|[,(])0\./g, "$1.")
    .toLowerCase();
export const normText = (t: string) =>
  t
    .normalize("NFKC")
    .replace(/[‘’′]/g, "'")
    .replace(/[“”″]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

export type FilmResult = { ok: true; film: Film } | { ok: false; errors: FilmError[] };

/** Parses a film and checks every value against what the page uses. */
export function validateFilm(
  input: unknown,
  facts?: FilmFacts,
  as: "film" | "sketch" = "film",
): FilmResult {
  const sketch = as === "sketch";
  const parsed = (sketch ? Sketch : Film).safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  }
  const film = parsed.data;
  const errors: FilmError[] = [
    ...checkScripts(film),
    ...checkTouch(film),
    ...checkClose(film),
    ...checkMotion(film),
    ...checkStructure(film),
    ...checkConcept(film),
    ...checkStyle(film, sketch),
    ...checkCarried(film),
    ...checkSound(film),
    ...(sketch ? checkSketch(film) : []),
  ];
  if (facts) errors.push(...checkFacts(film, facts), ...checkInk(film, facts));
  return errors.length > 0 ? { ok: false, errors } : { ok: true, film };
}

/** Words a script may not use: it runs without a clock, chance, the network or the page around it. */
/** The page around a script and the clock: barred where the script reaches for them by name. */
const SCRIPT_GLOBALS =
  /\b(window|document|globalThis|self|parent|top|frames|Date|performance|fetch|XMLHttpRequest|WebSocket|setTimeout|setInterval|requestAnimationFrame|navigator|location|localStorage|sessionStorage|indexedDB)\b/;
/** Ways out of the kit, chance and loops that may not end: barred anywhere, even said in a string. */
const SCRIPT_BARRED =
  /\b(eval|Function|constructor|prototype|__proto__|import|random|while|cookie)\b/;

/**
 * A script's code without what it only says: its strings, the text of its templates (their ${}
 * stays), its comments, the names of properties it reads (a.top) and of keys it sets ({ top: 0 }).
 * What is left are the names it reaches for.
 */
export function codeOnly(code: string): string {
  let out = "";
  let i = 0;
  const depth: number[] = [];
  while (i < code.length) {
    const c = code.charAt(i);
    const next = code.charAt(i + 1);
    if (c === "/" && next === "/") {
      while (i < code.length && code.charAt(i) !== "\n") i++;
    } else if (c === "/" && next === "*") {
      const end = code.indexOf("*/", i + 2);
      i = end < 0 ? code.length : end + 2;
    } else if (c === '"' || c === "'") {
      i++;
      while (i < code.length && code.charAt(i) !== c) i += code.charAt(i) === "\\" ? 2 : 1;
      i++;
      out += '""';
    } else if (c === "`" || (c === "}" && depth.length && depth[depth.length - 1] === 0)) {
      // Template text, up to its end or to the next ${, whose inside is code.
      if (c === "}") depth.pop();
      i++;
      while (i < code.length && code.charAt(i) !== "`") {
        if (code.charAt(i) === "\\") i += 2;
        else if (code.charAt(i) === "$" && code.charAt(i + 1) === "{") {
          depth.push(0);
          i += 2;
          break;
        } else i++;
      }
      if (code.charAt(i) === "`") i++;
      out += " ";
    } else {
      if (depth.length) {
        if (c === "{") depth[depth.length - 1] = (depth[depth.length - 1] ?? 0) + 1;
        if (c === "}") depth[depth.length - 1] = (depth[depth.length - 1] ?? 0) - 1;
      }
      out += c;
      i++;
    }
  }
  // A property read (a.top, a?.top) or a key set ({ top: 0 }) is a name, not a reach.
  return out
    .replace(/\??\.\s*[A-Za-z_$][\w$]*/g, ".x")
    .replace(/([{,]\s*)[A-Za-z_$][\w$]*(\s*:)/g, "$1x$2");
}

/** What keeps a script from running the same on every frame, before it runs. */
export function scriptProblem(code: string): string | null {
  const barred = SCRIPT_BARRED.exec(code) ?? SCRIPT_GLOBALS.exec(codeOnly(code));
  if (barred) {
    return `uses "${barred[1] ?? ""}": a script is a function of t and f over $, the same on every frame, without the clock, chance, the network, loops that may not end or the page around it.`;
  }
  try {
    // Compiled, never run here: the audit runs it in a page.
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    new Function("t", "f", "$", `"use strict";\n${code}`);
  } catch (e) {
    return `doesn't compile: ${e instanceof Error ? e.message : String(e)}.`;
  }
  return null;
}

/**
 * Text on a ground takes the ink the page sets on that ground. A page that writes white on its
 * orange never has dark words on it: a film doesn't either. Grounds the page never writes on are
 * left to the film.
 */
function checkInk(film: Film, facts: FilmFacts): FilmError[] {
  const pairs = facts.pairs ?? [];
  if (pairs.length === 0) return [];
  const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const near = (a: string, b: string) => {
    const [x, y] = [rgb(a), rgb(b)];
    return x.every((v, i) => Math.abs(v - (y[i] ?? 0)) <= 10);
  };
  const solid = (c: string | undefined) =>
    c && /^#[0-9a-f]{6}$/i.test(c.split("/")[0] ?? "") && !/\/0?\.[0-8]/.test(c)
      ? (c.split("/")[0] ?? "").toLowerCase()
      : null;
  const errors: FilmError[] = [];
  const same = (a: string, b: string) =>
    a.startsWith("media:") || b.startsWith("media:") ? a === b : near(a, b);
  const check = (path: string, ink: string | undefined, ground: string | null) => {
    const text = solid(ink);
    if (!text || !ground) return;
    const on = pairs.filter((p) => same(p.ground, ground));
    // A ground the page writes on: its inks are the ones that cover most of its text there, by
    // area, so a small label's ink is not the ink of the page's headlines on that ground.
    if (on.reduce((s, p) => s + p.chars, 0) < 20) return;
    const weight = (p: { chars: number; area?: number }) => p.area ?? p.chars;
    const total = on.reduce((s, p) => s + weight(p), 0);
    const used = on.filter((p) => weight(p) >= total * 0.1);
    if (used.some((p) => near(p.text, text))) return;
    errors.push({
      path,
      message: `On ${ground.startsWith("media:") ? `its ${ground.slice(6)}` : ground} the page writes in ${[...new Set(used.map((p) => p.text))].join(", ")}, never in ${text}: text on a ground takes the ink the page sets on it.`,
    });
  };
  film.scenes.forEach((scene, i) => {
    type Box = { x: number; y: number; w: number; h: number };
    const covers = (m: Box, t: Box) => {
      const w = Math.min(m.x + m.w, t.x + t.w) - Math.max(m.x, t.x);
      const h = Math.min(m.y + m.h, t.y + t.h) - Math.max(m.y, t.y);
      return w > 0 && h > 0 && w * h >= t.w * t.h * 0.5;
    };
    const walk = (list: FilmNode[], at: string, ground: string | null) => {
      // What lies under a text: the last picture or video before it that covers most of it.
      const under: { box: Box; ground: string }[] = [];
      list.forEach((n, k) => {
        const q = `${at}.${String(k)}`;
        if (n.type === "box") walk(n.children, `${q}.children`, solid(n.fill) ?? ground);
        if ((n.type === "video" || n.type === "image") && n.frame)
          under.push({ box: n.frame, ground: `media:${n.src}` });
        if (n.type !== "text") return;
        const media = n.frame
          ? under.filter((u) => n.frame && covers(u.box, n.frame)).pop()
          : undefined;
        const here = media?.ground ?? ground;
        check(`${q}.color`, n.color, here);
        n.steps?.forEach((st, j) => {
          check(`${q}.steps.${String(j)}.color`, st.color, here);
        });
      });
    };
    walk(scene.children, `scenes.${String(i)}.children`, solid(scene.fill));
  });
  return errors;
}

/**
 * A phone is touched, not clicked: nothing on a phone's screen is reached by a mouse pointer.
 * A press there is a tap (cursor: false), and a row is reordered without a pointer dragging it.
 */
/** The extraction's picture of one of its components: "components/ui-ax3.png". */
const COMPONENT_PICTURE = /^components\/[a-z]+-ax\d+\.png$/;

/**
 * The product moves: a camera pushing over something that stands still is a screenshot with a
 * zoom, not the product working. Every component does something once it is on screen (building
 * in is only how it arrives), and a component is shown as its HTML copy, never as its picture.
 */
function checkMotion(film: Film): FilmError[] {
  const errors: FilmError[] = [];
  const walk = (list: FilmNode[], at: string) => {
    list.forEach((n, k) => {
      const q = `${at}.${String(k)}`;
      if (n.type === "box") walk(n.children, `${q}.children`);
      if (n.type === "image" && COMPONENT_PICTURE.test(n.src))
        errors.push({
          path: `${q}.src`,
          message: `"${n.src}" is the picture of a component: on screen it is a screenshot, and moving the camera over it is a zoom on a screenshot. Show the component itself ("component": "${n.src.slice(11, -4)}") acting. If its copy came out broken, leave it out of the film.`,
        });
      if (n.type !== "component" || isButton(n.component)) return;
      if (!n.acts?.some((a) => a.do !== "build"))
        errors.push({
          path: q,
          message: `"${n.component}" ${n.acts?.length ? "only builds in" : "does nothing"}, then stands still: with the camera moving over it, it reads as a screenshot with a zoom. Make it do what it is built to do after it arrives: its "can" lists the acts it has something real for (edit, add, swap, lift, scroll, type, press, move, explode), and a script can move anything in it.`,
        });
    });
  };
  film.scenes.forEach((scene, i) => {
    walk(scene.children, `scenes.${String(i)}.children`);
  });
  return errors;
}

/** A component the extraction cut out as one of the page's buttons or links: "button-ax25". */
const isButton = (component: string) => /^button-/.test(component);

/**
 * A video can't be clicked: a button standing still on screen promises something the viewer
 * can't do. One of the page's buttons is shown only in a scene that presses it, and never in the
 * last scene, where the call to action is said in words (and the domain), not drawn as a button.
 */
function checkButtons(film: Film): FilmError[] {
  const last = film.scenes.length - 1;
  const errors: FilmError[] = [];
  film.scenes.forEach((scene, i) => {
    nodes(scene.children).forEach((n) => {
      if (n.type !== "component" || !isButton(n.component)) return;
      const at = `scenes.${String(i)}`;
      if (i === last && last > 0)
        errors.push({
          path: at,
          message: `The last scene shows the button "${n.component}": a video can't be clicked, so a button at the end looks like something to press that does nothing. Say the call to action in words (the page's own, with its domain), or close on the film's own payoff.`,
        });
      else if (!n.acts?.some((a) => a.do === "press"))
        errors.push({
          path: at,
          message: `"${n.component}" is one of the page's buttons, shown without being pressed: a button standing still in a video looks clickable and isn't. Show it only where the story presses it, or leave it out.`,
        });
    });
  });
  return errors;
}

/**
 * A film doesn't end on a button being pressed: it was how every film closed, the same ending
 * whatever the film said. The close comes out of this film's own story.
 */
function checkClose(film: Film): FilmError[] {
  const last = film.scenes.length - 1;
  const errors: FilmError[] = [...checkButtons(film)];
  const scene = film.scenes[last];
  if (!scene || last < 1) return errors;
  nodes(scene.children).forEach((n) => {
    if (n.type !== "component") return;
    n.acts?.forEach((a) => {
      if (a.do === "press")
        errors.push({
          path: `scenes.${String(last)}`,
          message: `The last scene presses "${a.button}": a film doesn't end on a button pressed, it is the ending every film had. Close on what this film was about: its figure landing, the thing it showed settling into the logo, its last line, the product at rest. A button can be pressed earlier, where the story needs it.`,
        });
    });
  });
  return errors;
}

function checkTouch(film: Film): FilmError[] {
  const errors: FilmError[] = [];
  const walk = (list: FilmNode[], at: string, phone: boolean) => {
    list.forEach((n, k) => {
      const q = `${at}.${String(k)}`;
      if (n.type === "box") walk(n.children, `${q}.children`, phone || n.device !== undefined);
      if (n.type !== "component" || !phone) return;
      n.acts?.forEach((a, j) => {
        if ((a.do === "press" || a.do === "move") && a.cursor)
          errors.push({
            path: `${q}.acts.${String(j)}.cursor`,
            message: `This is on a phone's screen, and a phone is touched, not clicked: no mouse pointer reaches it. Set cursor: false (${a.do === "press" ? "the button is tapped" : "the list reorders by itself"}).`,
          });
      });
    });
  };
  film.scenes.forEach((scene, i) => {
    walk(scene.children, `scenes.${String(i)}.children`, false);
  });
  return errors;
}

function checkScripts(film: Film): FilmError[] {
  const errors: FilmError[] = [];
  film.scenes.forEach((scene, i) => {
    nodes(scene.children).forEach((n, k) => {
      if (n.type !== "component") return;
      n.acts?.forEach((a, j) => {
        if (a.do !== "script") return;
        const problem = scriptProblem(a.code);
        if (problem)
          errors.push({
            path: `scenes.${String(i)}.children.${String(k)}.acts.${String(j)}.code`,
            message: `The script ${problem}`,
          });
      });
    });
  });
  return errors;
}

/** A sketch is one moment: short, and without the person's music. */
function checkSketch(film: Film): FilmError[] {
  const errors: FilmError[] = [];
  const frames = filmTimeline(film).duration;
  if (frames > SKETCH_FRAMES)
    errors.push({
      path: "scenes",
      message: `A sketch runs ${String(SKETCH_FRAMES / film.fps)} seconds at most: this one is ${(frames / film.fps).toFixed(1)} s. Show one moment of the film, not the film.`,
    });
  if (film.sound.music)
    errors.push({
      path: "sound.music",
      message: "A sketch has no music: the person's track goes in the film.",
    });
  return errors;
}

/** Sounds named by the film point at real scenes, frames and moments. */
function checkSound(film: Film): FilmError[] {
  const errors: FilmError[] = [];
  const scenes = new Map(film.scenes.map((s) => [s.id, s]));
  const ids = [...scenes.keys()].join(", ");
  const cues = film.sound.swap?.length ? filmCues(film) : [];
  film.sound.swap?.forEach((w, i) => {
    const p = `sound.swap.${String(i)}`;
    if (!scenes.has(w.scene)) {
      errors.push({ path: `${p}.scene`, message: `There is no scene "${w.scene}": ${ids}.` });
      return;
    }
    if (!cues.some((c) => c.scene === w.scene && c.kind === w.moment)) {
      const has = [...new Set(cues.filter((c) => c.scene === w.scene).map((c) => c.kind))];
      errors.push({
        path: `${p}.moment`,
        message: `"${w.scene}" has no ${w.moment} sound to change${has.length ? `; it has ${has.join(", ")}` : "; nothing in it sounds"}. Use add for a sound of its own.`,
      });
    }
  });
  film.sound.add?.forEach((a, i) => {
    const p = `sound.add.${String(i)}`;
    const scene = scenes.get(a.scene);
    if (!scene) {
      errors.push({ path: `${p}.scene`, message: `There is no scene "${a.scene}": ${ids}.` });
      return;
    }
    if (a.at >= scene.duration)
      errors.push({
        path: `${p}.at`,
        message: `"${a.scene}" is ${String(scene.duration)} frames long: the sound must start inside it.`,
      });
  });
  return errors;
}

function checkStructure(film: Film): FilmError[] {
  const errors: FilmError[] = [];
  // A film shows lines, not paragraphs: a long quote set large is a wall of text.
  film.scenes.forEach((s, i) => {
    nodes(s.children).forEach((n) => {
      if (n.type !== "text") return;
      const words = n.text.split(/\s+/).length;
      if (words > 24)
        errors.push({
          path: `scenes.${String(i)}`,
          message: `"${n.text.slice(0, 40)}…" is ${String(words)} words: a film shows a line, not a paragraph. Use the part of it that lands, 24 words at most.`,
        });
    });
  });
  const last = film.scenes.length - 1;
  const ids = new Set<string>();
  film.scenes.forEach((s, i) => {
    const p = `scenes.${String(i)}`;
    if (ids.has(s.id))
      errors.push({ path: `${p}.id`, message: `Two scenes are called "${s.id}".` });
    ids.add(s.id);
    if (i < last && !s.transition) {
      errors.push({
        path: `${p}.transition`,
        message:
          "Every scene but the last hands off with a transition: scroll, push, morph, grow, zoom, cover, iris, blinds, whip or deck.",
      });
    }
    if (i === last && s.transition) {
      errors.push({
        path: `${p}.transition`,
        message: "The last scene has nothing to hand off to.",
      });
    }
    const t = s.transition;
    if (t && t.duration > s.duration - 20) {
      errors.push({
        path: `${p}.transition.duration`,
        message: "The transition takes nearly the whole scene: make the scene longer.",
      });
    }
    const next = film.scenes[i + 1];
    if (t && next && t.duration > next.duration - 20) {
      errors.push({
        path: `${p}.transition.duration`,
        message: `The transition takes nearly all of "${next.id}": make it longer.`,
      });
    }
    const top = (scene: FilmScene, wanted: string) =>
      scene.children.find((n) => n.id === wanted && n.type === "box" && n.frame !== undefined);
    if (t?.kind === "morph" || t?.kind === "grow") {
      if (!top(s, t.from)) {
        errors.push({
          path: `${p}.transition.from`,
          message: `"${t.from}" must be a box at the top of "${s.id}", with a frame.`,
        });
      }
      if (t.to !== undefined && next && !top(next, t.to)) {
        errors.push({
          path: `${p}.transition.to`,
          message: `"${t.to}" must be a box at the top of "${next.id}", with a frame.`,
        });
      }
      // A grow is seen by its box's ground spreading: without one, onto the same ground, the
      // next scene just appears, a cut.
      const box = top(s, t.from);
      const bare = box?.type === "box" && !box.fill;
      if (t.kind === "grow" && bare && next && next.fill === s.fill) {
        errors.push({
          path: `${p}.transition`,
          message: `"${t.from}" has no fill, and "${next.id}" has the same ground as "${s.id}": the grow can't be seen, the next scene just appears. Give the box a fill of the page's, or hand off another way.`,
        });
      }
      // A morph shows the next box's content riding in: a build that waits for the landing
      // leaves an empty box travelling across the frame.
      const target = t.kind === "morph" && t.to && next ? top(next, t.to) : undefined;
      if (target && "children" in target) {
        nodes(target.children).forEach((n) => {
          if (n.type !== "component") return;
          n.acts?.forEach((a, j) => {
            if (a.do === "build" && a.at > 0) {
              errors.push({
                path: `${p}.transition.to: ${n.component}.acts.${String(j)}`,
                message: `${n.component} rides in the morph but builds on frame ${String(a.at)}: the box travels empty. Build it at 0, or arrive by another kind.`,
              });
            }
          });
        });
      }
    }
    nodes(s.children).forEach((n) => {
      if (enterAt(n) >= s.duration) {
        errors.push({ path: p, message: `${n.id ?? n.type} enters after "${s.id}" is over.` });
      }
      if (n.type === "component") {
        n.acts?.forEach((a, j) => {
          if (a.at >= s.duration) {
            errors.push({
              path: `${p}: ${n.component}.acts.${String(j)}`,
              message: `It happens after "${s.id}" is over.`,
            });
          }
        });
      }
    });
    // Morph and grow carry boxes by their frames: the camera rests on the whole frame then.
    const prev = i > 0 ? film.scenes[i - 1]?.transition : undefined;
    const shots = [...(s.camera ?? [])].sort((a, b) => a.at - b.at);
    if (shots.length > 0) {
      if (
        (prev?.kind === "morph" || prev?.kind === "grow") &&
        (shots[0]?.at ?? 0) < prev.duration
      ) {
        errors.push({
          path: `${p}.camera`,
          message: `"${s.id}" arrives by a ${prev.kind}: start the camera after it lands, on frame ${String(prev.duration)} or later.`,
        });
      }
      if (t?.kind === "morph" || t?.kind === "grow") {
        const last = shots.at(-1);
        if (last && (last.scale !== 1 || last.at + last.duration > s.duration - t.duration)) {
          errors.push({
            path: `${p}.camera`,
            message: `"${s.id}" leaves by a ${t.kind}: bring the camera back to scale 1 before frame ${String(s.duration - t.duration)}, or hand off with scroll or push.`,
          });
        }
      }
    }
  });
  return errors;
}

/** A family whose name says it is monospace. */
export const isMono = (family: string) =>
  /mono|code|courier|consol|menlo|fira ?code|plex mono|jetbrains|sf mono|monospace/i.test(family);

/** What each structure needs to be told at all: the film has to do what its concept says. */
function checkConcept(film: Film): FilmError[] {
  // A sketch of two or three scenes is not yet the film its concept tells.
  if (film.scenes.length < 4) return [];
  const all = film.scenes.flatMap((s) => nodes(s.children));
  const comps = all.filter(
    (n): n is Extract<FilmNode, { type: "component" }> => n.type === "component",
  );
  const acts = comps.flatMap((c) => c.acts ?? []);
  const kinds = film.scenes.map((s) => s.transition?.kind);
  const scenesActing = (f: (a: FilmAct) => boolean) =>
    film.scenes.filter((s) =>
      nodes(s.children).some((n) => n.type === "component" && (n.acts ?? []).some(f)),
    ).length;
  const need: Record<FilmStructure, [boolean, string]> = {
    "live-task": [
      comps.some(
        (c) =>
          (c.acts ?? []).filter((a) =>
            ["press", "type", "edit", "add", "swap", "move", "script"].includes(a.do),
          ).length >= 2,
      ),
      "a live task happens in the product: one component with at least two of press, type, edit, add, swap or script, one leading to the next",
    ],
    "zoom-through": [
      kinds.filter((k) => k === "zoom" || k === "iris" || k === "grow").length >= 2,
      "a zoom-through dives into each scene from a detail of the last: at least two handoffs by zoom, iris or grow",
    ],
    "the-number": [
      all.some((n) => n.type === "text" && n.count !== undefined),
      "the number has to count: a text with count, the page's figure, at the heart of the film",
    ],
    conversation: [
      // A script writes the page's own motion: a thread's messages arriving is one.
      scenesActing((a) => ["write", "type", "add", "script"].includes(a.do)) >= 2,
      "a conversation is lines arriving: components writing, typed into, adding rows or scripted in at least two scenes",
    ],
    "the-wall": [
      all.some((n) => n.type === "marquee" || n.type === "wall") ||
        film.scenes.some(
          (s) =>
            nodes(s.children).filter((n) => n.type === "image" || n.type === "component").length >=
            6,
        ),
      "the wall is many of the page's things at once: a marquee, or six or more of its pictures and components in one scene",
    ],
    "before-after": [
      acts.some((a) => a.do === "edit" || a.do === "swap" || a.do === "script") ||
        all.some((n) => n.type === "text" && (n.steps?.length ?? 0) > 0),
      "before and after needs the change itself: an edit or swap in a component, or words that swap",
    ],
    "builds-itself": [
      scenesActing((a) => ["build", "explode", "add", "script"].includes(a.do)) >= 2,
      "the product builds itself in at least two scenes: build, explode, add or script",
    ],
    "one-word": [
      all.some((n) => n.type === "text" && (n.steps?.length ?? 0) >= 3),
      "one word carries the film: a text whose word swaps at least three times",
    ],
  };
  const [ok, what] = need[film.concept.structure];
  return ok
    ? []
    : [{ path: "concept.structure", message: `"${film.concept.structure}": ${what}.` }];
}

/**
 * The one piece of the page a box holds (a component, a video, a picture), by what it is; null
 * if it holds anything else. Two boxes holding the same piece hold the same thing.
 */
export function pieceOf(box: FilmNode | undefined): string | null {
  if (box?.type !== "box") return null;
  const only = box.children.length === 1 ? box.children[0] : undefined;
  if (only?.type === "component") return `component:${only.component}`;
  if (only?.type === "video" || only?.type === "image") return `${only.type}:${only.src}`;
  return null;
}

/** The components and videos a scene shows, anywhere in it: what can carry on into the next. */
export const piecesIn = (scene: FilmScene) =>
  new Set(
    nodes(scene.children).flatMap((n) =>
      n.type === "component"
        ? [`component:${n.component}`]
        : n.type === "video"
          ? [`video:${n.src}`]
          : [],
    ),
  );

/**
 * A component or video that is on screen on both sides of a handoff is one thing: it carries
 * the film across (a morph from its box to its box), never cut away from and shown again.
 */
function checkCarried(film: Film): FilmError[] {
  const errors: FilmError[] = [];
  film.scenes.forEach((s, i) => {
    const next = film.scenes[i + 1];
    const t = s.transition;
    if (!next || !t) return;
    const shared = [...piecesIn(s)].filter((x) => piecesIn(next).has(x));
    if (!shared.length) return;
    const top = (scene: FilmScene, id: string | undefined) =>
      scene.children.find((n) => n.id === id && n.type === "box");
    const carried =
      t.kind === "morph" && pieceOf(top(s, t.from)) === pieceOf(top(next, t.to))
        ? pieceOf(top(s, t.from))
        : null;
    if (carried && shared.includes(carried)) return;
    const name = (shared[0] ?? "").replace(/^\w+:/, "");
    errors.push({
      path: `scenes.${String(i)}.transition`,
      message: `"${s.id}" and "${next.id}" both show ${name}: it carries the film across, not a ${t.kind}. Put it alone in a box with an id and a frame in each scene, and hand off with a morph from the one box to the other: it travels from where it is to where it goes next.`,
    });
  });
  return errors;
}

/**
 * The rules of the film's style, past the promo's. A sketch shows its style in one moment: what
 * a film must do several times, it does once.
 */
function checkStyle(film: Film, sketch = false): FilmError[] {
  const errors: FilmError[] = [];
  const style = film.style;
  const kinds = film.scenes.map((s) => s.transition?.kind).filter((k) => k !== undefined);
  const all = film.scenes.flatMap((s) => nodes(s.children));
  const texts = all.filter((n): n is Extract<FilmNode, { type: "text" }> => n.type === "text");
  const comps = all.filter(
    (n): n is Extract<FilmNode, { type: "component" }> => n.type === "component",
  );
  const acts = comps.flatMap((c) => c.acts ?? []);
  const say = (path: string, message: string) => errors.push({ path, message });
  const scenesWhere = (f: (s: FilmScene) => boolean) => film.scenes.filter(f).length;

  // In every style, the page's own material carries the film: type alone on a ground reads
  // as cheap however it moves.
  if (film.scenes.length >= 4) {
    const material = scenesWhere((s) =>
      nodes(s.children).some((n) =>
        ["component", "image", "video", "marquee", "wall"].includes(n.type),
      ),
    );
    const need = Math.max(2, Math.ceil(film.scenes.length / 3));
    if (material < need)
      say(
        "scenes",
        `The page's own pictures, videos and components carry a film, in any style: show them in at least ${String(need)} scenes (it does in ${String(material)}).`,
      );
    // What the page moves on its own (a canvas it draws on, a video it plays) acts too: a
    // person may pick no component at all.
    if (!acts.length && !all.some((n) => n.type === "video"))
      say(
        "scenes",
        "Something of the page's has to act, in any style: a component that builds, writes, gets typed into or pressed, or a graphic or video the page moves.",
      );
  }
  if (style === "editorial") {
    film.scenes.forEach((s, i) => {
      if (s.duration < 75)
        say(
          `scenes.${String(i)}.duration`,
          `Editorial scenes breathe: "${s.id}" is ${String(s.duration)} frames; give it at least 75.`,
        );
      const k = s.transition?.kind;
      if (k && ["whip", "blinds", "push", "zoom"].includes(k))
        say(
          `scenes.${String(i)}.transition`,
          `An editorial film hands off quietly: ${k} is too loud. Use cover, scroll, morph, grow, iris or deck.`,
        );
    });
    if (film.motion.enter.duration < 30)
      say("motion.enter.duration", "Editorial entrances are slow: 30 frames or more.");
  }
  if (style === "kinetic") {
    const moving = texts.filter((t) => (t.byWord ?? 0) > 0 || (t.steps?.length ?? 0) > 0);
    if (moving.length < (sketch ? 1 : 3))
      say(
        "scenes",
        sketch
          ? "A kinetic sketch is words moving: a text entering byWord or swapping steps."
          : `A kinetic film is its words moving: at least three texts entering byWord or swapping steps (it has ${String(moving.length)}).`,
      );
    film.scenes.forEach((s, i) => {
      if (s.duration > 120)
        say(
          `scenes.${String(i)}.duration`,
          `Kinetic scenes are short: "${s.id}" is ${String(s.duration)} frames; keep each to 120 or less.`,
        );
    });
    if (!sketch && !kinds.some((k) => k === "whip" || k === "blinds" || k === "push"))
      say(
        "scenes",
        "A kinetic film cuts on the beat: hand off at least once by whip, blinds or push.",
      );
  }
  if (style === "tour") {
    if (!acts.some((a) => a.do === "press" || a.do === "type" || a.do === "swap"))
      say(
        "scenes",
        "A tour uses the product: a component has to be typed into, pressed or changed (swap).",
      );
    const close = scenesWhere((s) => (s.camera ?? []).some((c) => c.scale >= 1.6));
    if (close < (sketch ? 1 : 2))
      say(
        "scenes",
        sketch
          ? "A tour goes close to what acts: the camera at scale 1.6 or more."
          : `A tour goes close to what acts: the camera at scale 1.6 or more in at least two scenes (it is in ${String(close)}).`,
      );
    const product = scenesWhere((s) =>
      nodes(s.children).some((n) => ["component", "image", "video"].includes(n.type)),
    );
    if (product * 2 < film.scenes.length)
      say(
        "scenes",
        "A tour is mostly product: at least half the scenes show a component, picture or video.",
      );
  }
  if (style === "terminal") {
    const mono = texts.filter((t) => isMono(t.font.family));
    const writes = acts.filter((a) => a.do === "write" || a.do === "type");
    if (mono.length + writes.length < (sketch ? 1 : 2))
      say(
        "scenes",
        sketch
          ? "A terminal sketch is a line being written: a text in the page's monospace face, or a component writing or typed into."
          : "A terminal film is lines being written: at least two texts in the page's monospace face, or components writing or typed into.",
      );
  }
  return errors;
}

function checkFacts(film: Film, facts: FilmFacts): FilmError[] {
  const errors: FilmError[] = [];
  const palette = new Set(facts.colors.map((c) => c.toLowerCase()));
  const radii = facts.radii;
  const files = new Set(facts.files);
  const components = new Set(facts.components);
  const page = normText(facts.text);
  const curves = new Set(facts.easings.map(normCurve));

  if (film.style === "terminal" && !facts.fonts.some((f) => isMono(f.family))) {
    errors.push({
      path: "style",
      message:
        "The page has no monospace face, and a terminal film needs one. Choose another style.",
    });
  }
  if (film.reference !== facts.reference) {
    errors.push({
      path: "reference",
      message: `This film says "${film.reference}", the extraction is "${facts.reference}".`,
    });
  }
  if (!curves.has(normCurve(film.motion.ease))) {
    errors.push({
      path: "motion.ease",
      message: `The page never uses ${film.motion.ease}. Its curves: ${facts.easings.slice(0, 8).join(", ")}.`,
    });
  }
  const color = (path: string, c: string | undefined) => {
    if (!c || c === "transparent") return;
    const hex = c.split("/")[0]?.toLowerCase() ?? "";
    if (!palette.has(hex))
      errors.push({ path, message: `The page doesn't use ${hex}. Use one of its colors.` });
  };
  const file = (path: string, f: string) => {
    if (!files.has(f)) errors.push({ path, message: `The extraction has no file ${f}.` });
  };
  // The page's figures, each as written: "66.4" is not found in "2026 64" or in a style sheet.
  const figuresOnPage = new Set(
    (facts.text.match(/\d[\d,]*(\.\d+)?/g) ?? []).map((f) => f.replace(/,/g, "")),
  );
  const says = (path: string, t: string) => {
    if (!page.includes(normText(t))) {
      errors.push({
        path,
        message: `The page doesn't say "${t}". Use its words as it writes them.`,
      });
      return;
    }
    for (const f of t.match(/\d[\d,]*(\.\d+)?/g) ?? []) {
      if (!figuresOnPage.has(f.replace(/,/g, "")))
        errors.push({
          path,
          message: `The page never gives the figure ${f}. Use its figures as it writes them.`,
        });
    }
  };

  // A quote is said by someone: where the page shows who, the film shows them too.
  film.scenes.forEach((s, i) => {
    const all = nodes(s.children);
    const srcs = new Set(all.flatMap((n) => (n.type === "image" ? [n.src] : [])));
    for (const t of all) {
      if (t.type !== "text" || t.text.split(/\s+/).length < 6) continue;
      const q = (facts.quotes ?? []).find((x) => normText(x.text).includes(normText(t.text)));
      if (q?.face && !srcs.has(q.face))
        errors.push({
          path: `scenes.${String(i)}`,
          message: `"${t.text.slice(0, 40)}…" is ${q.name ?? "someone"}'s quote: show who says it in the same scene, their face (${q.face})${q.name ? ` and their name` : ""}.`,
        });
    }
  });

  film.scenes.forEach((s, i) => {
    const p = `scenes.${String(i)}`;
    color(`${p}.fill`, s.fill);
    const walk = (list: FilmNode[], at: string) => {
      list.forEach((n, k) => {
        const q = `${at}.${String(k)}`;
        switch (n.type) {
          case "box":
            color(`${q}.fill`, n.fill);
            color(`${q}.border.color`, n.border?.color);
            if (n.device && !n.frame) {
              errors.push({
                path: `${q}.frame`,
                message: "A phone needs a frame: its size is the whole phone's.",
              });
            }
            {
              const r = n.radius;
              if (typeof r === "number" && r > 0 && !radii.some((x) => Math.abs(x - r) < 0.6)) {
                errors.push({
                  path: `${q}.radius`,
                  message: `The page's corners are ${radii.map(String).join(", ")}px and pill, not ${String(r)}px.`,
                });
              }
            }
            walk(n.children, `${q}.children`);
            break;
          case "text": {
            color(`${q}.color`, n.color);
            says(`${q}.text`, n.text);
            if (n.count && !/\d/.test(n.text)) {
              errors.push({
                path: `${q}.count`,
                message: `"${n.text}" has no figure to count.`,
              });
            }
            if (n.through) {
              file(`${q}.through`, n.through);
              if (!n.frame)
                errors.push({ path: `${q}.frame`, message: "Words seen through need a frame." });
              if (n.byWord || n.steps || n.count)
                errors.push({
                  path: `${q}.through`,
                  message: "Words seen through hold still as one shape: no byWord, steps or count.",
                });
            }
            if (n.becomes) {
              const b = n.becomes;
              const target = nodes(s.children).find(
                (c): c is Extract<FilmNode, { type: "component" }> =>
                  c.type === "component" && c.id === b.id,
              );
              if (!n.frame)
                errors.push({ path: `${q}.frame`, message: "Words that travel need a frame." });
              if (!target)
                errors.push({
                  path: `${q}.becomes.id`,
                  message: `Scene "${s.id}" has no component with id "${b.id}".`,
                });
              else {
                const lines = facts.parts?.[target.component]?.lines;
                if (lines && !lines.some((l) => normText(l) === normText(b.line)))
                  errors.push({
                    path: `${q}.becomes.line`,
                    message: `"${target.component}" has no line "${b.line}". Its lines: ${lines.slice(0, 16).join(" | ") || "none"}.`,
                  });
              }
            }
            n.steps?.forEach((st, j) => {
              says(`${q}.steps.${String(j)}.text`, st.text);
              color(`${q}.steps.${String(j)}.color`, st.color);
            });
            const face = facts.fonts.find((f) => f.family === n.font.family);
            if (!face) {
              errors.push({
                path: `${q}.font.family`,
                message: `The extraction has no "${n.font.family}". Its faces: ${[...new Set(facts.fonts.map((f) => f.family))].join(", ")}.`,
              });
            } else if (
              !facts.fonts.some(
                (f) =>
                  f.family === n.font.family &&
                  n.font.weight >= f.weights[0] &&
                  n.font.weight <= f.weights[1],
              )
            ) {
              errors.push({
                path: `${q}.font.weight`,
                message: `"${n.font.family}" was downloaded without weight ${String(n.font.weight)}.`,
              });
            }
            break;
          }
          case "image":
            file(`${q}.src`, n.src);
            break;
          case "video":
            file(`${q}.src`, n.src);
            break;
          case "component": {
            if (!components.has(n.component)) {
              errors.push({
                path: `${q}.component`,
                message: `The extraction has no component "${n.component}".`,
              });
            }
            const parts = facts.parts?.[n.component];
            n.respell?.forEach((w, j) => {
              const r = `${q}.respell.${String(j)}`;
              if (parts?.lines && !parts.lines.some((l) => normText(l) === normText(w.line))) {
                errors.push({
                  path: `${r}.line`,
                  message: `"${n.component}" has no line "${w.line}". Its lines: ${parts.lines.slice(0, 12).join(" | ") || "none"}.`,
                });
              }
              if (normText(w.as).toLowerCase() !== normText(w.line).toLowerCase()) {
                errors.push({
                  path: `${r}.as`,
                  message: `"${w.as}" isn't "${w.line}" with other capitals: respell changes capitals only, never the words.`,
                });
              }
            });
            n.acts?.forEach((a, j) => {
              const r = `${q}.acts.${String(j)}`;
              if (a.do === "type") {
                says(`${r}.text`, a.text);
                if (parts && !parts.fields.some((f) => normText(f) === normText(a.field))) {
                  errors.push({
                    path: `${r}.field`,
                    message: `"${n.component}" has no field "${a.field}". Its fields: ${parts.fields.join(", ") || "none"}.`,
                  });
                }
              } else if (a.do === "write") {
                if (parts?.lines && !parts.lines.some((l) => normText(l) === normText(a.text))) {
                  errors.push({
                    path: `${r}.text`,
                    message: `"${n.component}" has no line "${a.text}". Its lines: ${parts.lines.slice(0, 12).join(" | ") || "none"}.`,
                  });
                }
              } else if (a.do === "build" || a.do === "explode" || a.do === "script") {
                // Nothing to name: it builds or takes apart what it has. A script's words are read
                // from its frames by the audit that runs it.
              } else if (a.do === "edit" || a.do === "lift" || a.do === "add") {
                if (a.do === "edit") says(`${r}.to`, a.to);
                if (parts?.lines && !parts.lines.some((l) => normText(l) === normText(a.line))) {
                  errors.push({
                    path: `${r}.line`,
                    message: `"${n.component}" has no line "${a.line}". Its lines: ${parts.lines.slice(0, 16).join(" | ") || "none"}.`,
                  });
                }
              } else if (a.do === "move") {
                for (const [key, line] of [
                  ["line", a.line],
                  ["to", a.to],
                ] as const) {
                  if (parts?.lines && !parts.lines.some((l) => normText(l) === normText(line)))
                    errors.push({
                      path: `${r}.${key}`,
                      message: `"${n.component}" has no line "${line}". Its lines: ${parts.lines.slice(0, 16).join(" | ") || "none"}.`,
                    });
                }
              } else if (a.do === "spin" || a.do === "swap" || a.do === "scroll") {
                const named =
                  a.do === "spin"
                    ? [["near", a.near]]
                    : a.do === "scroll"
                      ? [["to", a.to]]
                      : [
                          ["to", a.to],
                          ["near", a.near],
                        ];
                for (const [key, line] of named) {
                  if (!line || !parts?.lines) continue;
                  if (!parts.lines.some((l) => normText(l) === normText(line))) {
                    errors.push({
                      path: `${r}.${key ?? ""}`,
                      message: `"${n.component}" has no line "${line}". Its lines: ${parts.lines.slice(0, 16).join(" | ") || "none"}.`,
                    });
                  }
                }
              } else if (
                parts &&
                !parts.buttons.some((b) => normText(b).includes(normText(a.button)))
              ) {
                errors.push({
                  path: `${r}.button`,
                  message: `"${n.component}" has no button "${a.button}". Its buttons: ${parts.buttons.join(", ") || "none"}.`,
                });
              }
            });
            break;
          }
          case "marquee":
            n.items.forEach((it, j) => {
              file(`${q}.items.${String(j)}`, it);
            });
            break;
          case "wall":
            if (!n.frame)
              errors.push({
                path: `${q}.frame`,
                message: "A wall needs a frame: the area it fills.",
              });
            n.items.forEach((it, j) => {
              if (it.includes("/")) file(`${q}.items.${String(j)}`, it);
              else if (!components.has(it))
                errors.push({
                  path: `${q}.items.${String(j)}`,
                  message: `The extraction has no component "${it}" (or give a picture's path).`,
                });
            });
            break;
        }
      });
    };
    walk(s.children, `${p}.children`);
  });
  return errors;
}
