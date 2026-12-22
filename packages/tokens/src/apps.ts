// Where a vertical film may be published, and how much of it each app covers with its own things:
// the account's name, the description, the like and share buttons.
//
// None of the three says it for ordinary posts: what they publish is for ads, which cover more.
// Those are the measures here, the cautious ones, except where it says otherwise. To update one, change its numbers, its source and its date: all else reads them.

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
    // Official, for ads: 14% of the top, 35% of the bottom and 6% of each side.
    // https://www.facebook.com/business/ads-guide/update/video/instagram-reels
    top: 269,
    right: 65,
    bottom: 672,
    left: 65,
    // Not official: measured on Meta's own pictures of an ordinary Reel. Others say 84 to 173 wide.
    // https://www.krumzi.com/tools/safe-zone-checker/instagram-reels
    buttons: { width: 200, from: 1040 },
    source: "Meta's Ads Guide; the buttons, measured by krumzi.com",
    checked: "2026-12-22",
  },
  tiktok: {
    name: "TikTok",
    // TikTok's template for ads, as read by others: it gives it only as files, not opened here.
    // Its bottom is that of ordinary posts, chosen by the person: 440, the most of the 320 to 440
    // found by those who measured them. The 660 of ads leaves captions on the face of who talks.
    // The rest of ordinary posts, by the same: 108 to 220, 60 and 120 to 164.
    // https://clear-cortex.com/insights/tiktok-safe-zones
    // https://www.socialync.io/tools/safe-zones/tiktok
    top: 240,
    right: 120,
    bottom: 440,
    left: 120,
    buttons: { width: 300, from: 840 },
    source:
      "TikTok's ad template, as read by clear-cortex.com and socialync.io; the bottom, ordinary posts",
    checked: "2026-12-22",
  },
  youtube: {
    name: "YouTube Shorts",
    // Official, for ads: measured on Google's own template, 48 on the left.
    // https://support.google.com/google-ads/answer/13547298
    // The left is the 60 others found on ordinary Shorts. They don't agree on its top (180 to 380).
    // https://filmscribe.ai/en/tools/youtube-shorts-safe-zone
    top: 288,
    right: 192,
    bottom: 672,
    left: 60,
    // Its column is the whole right side.
    buttons: null,
    source: "Google Ads' vertical template; the left, filmscribe.ai",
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
