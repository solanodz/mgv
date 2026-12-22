// What of a film falls where an app puts its own things: the words, the drawings and the small
// pictures a viewer has to see. What only fills the frame (the video, a gradient, a picture that
// reaches its edge) may be under them: it is there to be behind.
import {
  coveredBy,
  knownApps,
  publishApps,
  safeAreaFor,
  type Covered,
  type PublishAppId,
} from "@repo/tokens";
import { area, intersect, type Box } from "./code-inspect.js";

/** An app over something, and which of its parts are. */
export type Under = { app: PublishAppId; parts: Covered["part"][] };

type Frame = { w: number; h: number };

/** What each app covers: judged for every word of every frame, it is worked out once. */
const boxesOf = (apps: readonly string[], { w, h }: Frame) =>
  knownApps(apps).map((app) => ({ app, covered: coveredBy(app, w, h) }));

const found = (list: { app: PublishAppId; parts: Covered["part"][] }[]): Under[] =>
  list.filter((u) => u.parts.length > 0);

/** Letters at least this large, as a part of the frame's short side, can be read around a person. */
const LARGE = 0.1;

/**
 * The apps that cover some of a line of words, given as the rows it takes. A row's box is its
 * font's whole height: a quarter of it over or under the letters is room. Large words that go
 * behind a person are meant to be seen in part: under an app, only when it covers most of them.
 */
export function wordsUnder(
  { rows, behind = false, size }: { rows: Box[]; behind?: boolean; size: number },
  apps: readonly string[],
  frame: Frame,
): Under[] {
  const all = rows.reduce((sum, r) => sum + area(r), 0);
  const meant = behind && size >= Math.min(frame.w, frame.h) * LARGE;
  return found(
    boxesOf(apps, frame).map(({ app, covered }) => {
      const over = covered.map((c) => ({ part: c.part, both: rows.map((r) => intersect(r, c)) }));
      const share = over.flatMap((o) => o.both.map(area)).reduce((a, b) => a + b, 0) / all;
      if (meant && share < 0.5) return { app, parts: [] };
      const parts = over.filter(({ both }) =>
        both.some((b, i) => {
          const row = rows[i];
          return row && b.h > row.h * 0.25 && b.w > Math.max(3, row.h * 0.1);
        }),
      );
      return { app, parts: parts.map((o) => o.part) };
    }),
  );
}

/** More of the frame than this, or its edge, and it is what the film happens on. */
const GROUND = 0.35;

/** Whether something drawn or shown is there to be looked at, and not to fill the frame. */
export const isGround = (b: Box, frame: Frame): boolean =>
  area(b) > frame.w * frame.h * GROUND ||
  b.x <= 1 ||
  b.y <= 1 ||
  b.x + b.w >= frame.w - 1 ||
  b.y + b.h >= frame.h - 1;

/** The apps that cover a good part of a drawing, given as its strokes and shapes, or a picture. */
export function drawnUnder(shapes: Box[], apps: readonly string[], frame: Frame): Under[] {
  const seen = shapes.filter((s) => !isGround(s, frame));
  return found(
    boxesOf(apps, frame).map(({ app, covered }) => {
      const over = seen.filter(
        (s) => covered.reduce((sum, c) => sum + area(intersect(s, c)), 0) > area(s) * 0.25,
      );
      const parts = covered.filter((c) => over.some((s) => area(intersect(s, c)) > area(s) * 0.1));
      return { app, parts: parts.map((c) => c.part) };
    }),
  );
}

const PARTS: Record<Covered["part"], string> = {
  top: "the bar at the top",
  bottom: "the name and the description",
  left: "the left edge",
  right: "the right edge",
  buttons: "the buttons on the right",
};
const list = (words: string[]) =>
  words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1) ?? ""}`;

/** Said to the agent: whose things cover it, and the space the film has. */
export function safeMessage(under: Under[], apps: readonly string[], frame: Frame): string {
  const s = safeAreaFor(apps, frame.w, frame.h);
  const px = (n: number) => String(n);
  const column =
    s.buttons && s.buttons.from < frame.h - s.bottom
      ? `, and only up to x ${px(frame.w - s.buttons.width)} from y ${px(s.buttons.from)} down`
      : "";
  return `is covered on ${list(under.map((u) => `${publishApps[u.app].name} (${list(u.parts.map((p) => PARTS[p]))})`))}: bring it into the free space, x ${px(s.left)} to ${px(frame.w - s.right)} and y ${px(s.top)} to ${px(frame.h - s.bottom)}${column}. useSafeArea() of mgv:kit gives it.`;
}
