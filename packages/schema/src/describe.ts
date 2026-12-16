// A film told in words, scene by scene: what a person reads next to each clip on the Look page.
import { filmTimeline, nodes, type Film, type FilmNode, type FilmTransition } from "./film.js";

export type SceneTold = {
  id: string;
  index: number;
  /** Film frames it plays alone: from where its arrival starts to where its handoff starts. */
  from: number;
  to: number;
  /** What happens in it, one line per thing, in the order it happens. */
  lines: string[];
  /** How it hands off to the next scene, and the film frames of that handoff. */
  handoff: { kind: string; from: number; to: number; line: string } | null;
};

const quote = (t: string) => `"${t.length > 48 ? `${t.slice(0, 48)}…` : t}"`;
const enterAt = (n: FilmNode) =>
  n.enter === undefined ? 0 : typeof n.enter === "number" ? n.enter : n.enter.at;
const fileOf = (src: string) => src.split("/").pop() ?? src;

/** Where a point of the frame is, in words a person can find on screen. */
function placeOf(p: { x: number; y: number } | undefined, w: number, h: number): string {
  if (!p) return "the center";
  const col = p.x < w / 3 ? "left" : p.x > (2 * w) / 3 ? "right" : "";
  const row = p.y < h / 3 ? "top" : p.y > (2 * h) / 3 ? "bottom" : "";
  return row || col ? `the ${[row, col].filter(Boolean).join(" ")}` : "the center";
}

function handoffLine(t: FilmTransition, next: string, w: number, h: number): string {
  const into = `into "${next}"`;
  switch (t.kind) {
    case "morph":
      return `The box "${t.from}" travels and becomes "${t.to}" ${into}.`;
    case "grow":
      return `The box "${t.from}" grows until it is ${t.to ? `"${t.to}"` : "the whole frame"} ${into}.`;
    case "zoom":
      return `The camera dives into ${placeOf(t.focus, w, h)} and comes out ${into}.`;
    case "cover":
      return `The next scene slides ${t.direction} over this one, ${into}.`;
    case "iris":
      return `A circle opens from ${placeOf(t.focus, w, h)} ${into}.`;
    case "blinds":
      return `${String(t.slats)} slats close over the scene and open ${into}.`;
    case "whip":
      return `The camera whips ${t.direction} ${into}, blurred by the speed.`;
    case "deck":
      return `The next scene is dealt over this one like a card, ${into}.`;
    case "push":
      return `The next scene pushes this one out, ${into}.`;
    case "scroll":
      return `The page scrolls on ${into}.`;
    default:
      return `Hands off ${into}.`;
  }
}

/**
 * What a node does over its scene, as lines with the frame each starts on. The lines of a scene
 * are read in the order things happen, not node by node, so each names what it is about: a
 * component is "the component" while it is the scene's only one, and goes by its name otherwise.
 */
function nodeLines(n: FilmNode, alone: boolean): { at: number; line: string }[] {
  const out: { at: number; line: string }[] = [];
  const at = enterAt(n);
  if (n.type === "text") {
    const how = n.through
      ? `, with ${fileOf(n.through)} seen through its letters`
      : n.byWord
        ? ", word by word"
        : "";
    out.push({ at, line: `${quote(n.text)} enters${how}.` });
    for (const s of n.steps ?? [])
      out.push({ at: s.at, line: `${quote(n.text)} swaps to ${quote(s.text)}.` });
    if (n.count) out.push({ at: n.count.at, line: `${quote(n.text)} counts up to its value.` });
    if (n.becomes)
      out.push({
        at: n.becomes.at,
        line: `${quote(n.text)} travels into the component and lands as its line ${quote(n.becomes.line)}.`,
      });
  } else if (n.type === "image") {
    out.push({ at, line: `The picture ${fileOf(n.src)} enters.` });
  } else if (n.type === "video") {
    out.push({ at, line: `The video ${fileOf(n.src)} plays.` });
  } else if (n.type === "marquee") {
    out.push({ at, line: `A row of ${String(n.items.length)} pictures keeps moving.` });
  } else if (n.type === "wall") {
    out.push({
      at,
      line: `A wall of ${String(n.items.length)} of the page's things${n.tilt ? ", leaning back" : ""}${n.drift ? ", sliding" : ""}.`,
    });
  } else if (n.type === "component") {
    const who = alone ? "The component" : n.component;
    out.push({ at, line: `The component ${n.component} enters.` });
    for (const a of n.acts ?? []) {
      const line =
        a.do === "type"
          ? `${quote(a.text)} is typed into ${who.replace(/^The/, "the")}'s field ${quote(a.field)}.`
          : a.do === "write"
            ? `${who}'s line ${quote(a.text)} is written out.`
            : a.do === "build"
              ? `${who} builds itself, part by part.`
              : a.do === "press"
                ? `${who}'s button ${quote(a.button)} is pressed${a.cursor ? " by a pointer" : ""}.`
                : a.do === "scroll"
                  ? `${who} scrolls to ${quote(a.to)}.`
                  : a.do === "spin"
                    ? `The icon by ${quote(a.near)} keeps turning.`
                    : a.do === "swap"
                      ? `${who} changes state, to the one that says ${quote(a.to)}.`
                      : a.do === "edit"
                        ? `${who}'s line ${quote(a.line)} changes to ${quote(a.to)}.`
                        : a.do === "add"
                          ? `The row ${quote(a.line)} arrives.`
                          : a.do === "lift"
                            ? `The part with ${quote(a.line)} is lifted out, the rest dimmed${a.until === undefined ? "" : ", then set back"}.`
                            : a.do === "move"
                              ? `The row ${quote(a.line)} is dragged to where ${quote(a.to)} is.`
                              : `${who} comes apart in layers and back together.`;
      out.push({ at: a.at, line });
    }
  }
  if (n.exit !== undefined && n.type !== "box")
    out.push({
      at: n.exit,
      line: `${n.type === "text" ? quote(n.text) : `The ${n.type}`} leaves.`,
    });
  return out;
}

/** Each scene of a film in words, with the frames of its own stretch and of its handoff. */
export function describeFilm(film: Film): SceneTold[] {
  const { spans } = filmTimeline(film);
  const [w, h] =
    film.format === "9:16" ? [1080, 1920] : film.format === "1:1" ? [1080, 1080] : [1920, 1080];
  return spans.map((s) => {
    const all = nodes(s.scene.children);
    const alone = all.filter((n) => n.type === "component").length === 1;
    const told = all.flatMap((n) => nodeLines(n, alone));
    for (const c of s.scene.camera ?? []) {
      told.push({
        at: c.at,
        line:
          c.scale === 1
            ? "The camera pulls back to the whole frame."
            : `The camera moves in to ${String(c.scale)}x, toward ${placeOf(c.focus, w, h)}.`,
      });
    }
    told.sort((a, b) => a.at - b.at);
    const next = spans[s.index + 1];
    const out = s.out;
    return {
      id: s.scene.id,
      index: s.index,
      from: s.start,
      to: s.end - (out?.duration ?? 0),
      lines: told.map((t) => t.line),
      handoff:
        out && next
          ? {
              kind: out.kind,
              from: s.end - out.duration,
              to: s.end,
              line: handoffLine(out, next.scene.id, w, h),
            }
          : null,
    };
  });
}
