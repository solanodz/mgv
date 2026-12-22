// Where a vertical film may be published, and how much of it each app covers with its own things:
// the account's name, the description, the like and share buttons.
//
// These are for ordinary posts, and none is official: the three apps only publish theirs for ads,
// which cover more (up to 672 at the bottom). They come from people who measured the apps or keep a
// guide of them. Where they differ, the most any gives for ordinary posts, without what only one
// says far from the rest. To update one, change its numbers, its sources and its date: all else
// reads them.

/** The frame the measures are in. A film of another size gets the same parts of its own. */
const FRAME = { width: 1080, height: 1920 };

/** An app and what it covers from each side, in pixels of a 1080x1920 frame. */
export type PublishApp = {
  readonly name: string;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
  /** The column of buttons on the right: how wide, and from how far down it starts. */
  readonly buttons: { readonly width: number; readonly from: number } | null;
  /** Where the numbers come from, and when they were last checked. */
  readonly source: string;
  readonly checked: string;
};

export const publishApps = {
  instagram: {
    name: "Instagram Reels",
    // 250 filmscribe.ai and reelsafezone.com; 210 to 220 others. Left out: 297, only kreatli.com.
    top: 250,
    // 130 filmscribe.ai; 49 to 84 others.
    right: 130,
    // 422 kreatli.com; 420 filmscribe.ai and ignitesocialmedia.com; 310 to 320 others. Left out:
    // 461, only aicarousels.com.
    bottom: 422,
    // 65 krumzi.com and aicarousels.com; 49 to 60 others.
    left: 65,
    // 200 krumzi.com (from 1040) and markstudios.com (from 970), both measured on pictures of the
    // app. Left out: from 720, only reelsafezone.com.
    buttons: { width: 200, from: 970 },
    source: "Not official: filmscribe.ai, kreatli.com, krumzi.com, markstudios.com",
    checked: "2026-12-22",
  },
  tiktok: {
    name: "TikTok",
    // 240 krumzi.com, measured; 220 aividpipeline.com; 108 to 150 others.
    top: 240,
    // 150 aividpipeline.com; 140 filmscribe.ai; 120 others. Left out: 164, only postplanify.com,
    // which also says 120.
    right: 150,
    // 440 aividpipeline.com; 380 krumzi.com, measured; 320 others. Left out: the 484 filmscribe.ai
    // repeats, which cadenus.io traces to TikTok's files for ads.
    bottom: 440,
    // 65 krumzi.com; 40 to 60 others.
    left: 65,
    // 200 from 780 krumzi.com, measured; 180 from 840 socialync.io, measured.
    buttons: { width: 200, from: 780 },
    source: "Not official: krumzi.com, aividpipeline.com, filmscribe.ai, socialync.io",
    checked: "2026-12-22",
  },
  youtube: {
    name: "YouTube Shorts",
    // 182 reelsafezone.com; 180 filmscribe.ai and socialkit.tools. Left out: 380, only
    // reformat.video.
    top: 182,
    // 120 filmscribe.ai, socialkit.tools and reformat.video.
    right: 120,
    // 390 filmscribe.ai and socialkit.tools; 380 reformat.video. Left out: 461 (aicarousels.com)
    // and 480 (contentbanks.com), which don't say they are for ordinary Shorts.
    bottom: 390,
    // 60 filmscribe.ai and reformat.video; 45 to 48 others.
    left: 60,
    // 149 from 720 reelsafezone.com, the only one to say where they start.
    buttons: { width: 149, from: 720 },
    source: "Not official: filmscribe.ai, socialkit.tools, reformat.video, reelsafezone.com",
    checked: "2026-12-22",
  },
} as const satisfies Record<string, PublishApp>;

export type PublishAppId = keyof typeof publishApps;
export const PUBLISH_APP_IDS = Object.keys(publishApps) as PublishAppId[];

/** Whether these apps would show it whole: they are for vertical films, 9:16 or near it. */
export const fitsApps = (width: number, height: number): boolean => width / height <= 0.6;

/** The apps of a list that exist, once each and always in the same order. */
export const knownApps = (apps: readonly string[] | undefined): PublishAppId[] =>
  PUBLISH_APP_IDS.filter((id) => apps?.includes(id));

/** What is covered from each side of a film, in its own pixels; all 0 with no app. */
export type SafeArea = {
  /** The apps it is free in, by name. */
  apps: string[];
  top: number;
  right: number;
  bottom: number;
  left: number;
  /** Lower down the buttons take more of the right: this much of it, from this far down. */
  buttons: { width: number; from: number } | null;
};

/** The space that is free in every one of the apps at once. */
export function safeAreaFor(
  apps: readonly string[] | undefined,
  width: number,
  height: number,
): SafeArea {
  const chosen: PublishApp[] = fitsApps(width, height)
    ? knownApps(apps).map((id) => publishApps[id])
    : [];
  const x = (n: number) => Math.round((n / FRAME.width) * width);
  const y = (n: number) => Math.round((n / FRAME.height) * height);
  const most = (side: "top" | "right" | "bottom" | "left") =>
    Math.max(0, ...chosen.map((a) => a[side]));
  const columns = chosen.flatMap((a) => (a.buttons ? [a.buttons] : []));
  const wide = Math.max(0, ...columns.map((b) => b.width));
  return {
    apps: chosen.map((a) => a.name),
    top: y(most("top")),
    right: x(most("right")),
    bottom: y(most("bottom")),
    left: x(most("left")),
    // Within what is covered on the right anyway, the buttons take nothing more.
    buttons:
      wide > most("right")
        ? { width: x(wide), from: y(Math.min(...columns.map((b) => b.from))) }
        : null,
  };
}

/** A part of the film an app covers, and with what. */
export type Covered = {
  part: "top" | "bottom" | "left" | "right" | "buttons";
  x: number;
  y: number;
  w: number;
  h: number;
};

/** What one app covers of a film, as boxes that don't overlap, in the film's pixels. */
export function coveredBy(app: PublishAppId, width: number, height: number): Covered[] {
  const { top, right, bottom, left, buttons } = safeAreaFor([app], width, height);
  if (!fitsApps(width, height)) return [];
  const low = height - bottom;
  const column = buttons && buttons.from < low ? buttons : null;
  const all: Covered[] = [
    { part: "top", x: 0, y: 0, w: width, h: top },
    { part: "bottom", x: 0, y: low, w: width, h: bottom },
    { part: "left", x: 0, y: top, w: left, h: low - top },
    { part: "right", x: width - right, y: top, w: right, h: (column?.from ?? low) - top },
    ...(column
      ? [
          {
            part: "buttons" as const,
            x: width - column.width,
            y: column.from,
            w: column.width,
            h: low - column.from,
          },
        ]
      : []),
  ];
  return all.filter((b) => b.w > 0 && b.h > 0);
}
