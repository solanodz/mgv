/**
 * What the film of "Point at what you'd change" is made of, apart from how it is drawn
 * (point-film.tsx): its scenes, the things in them that can be picked, and what a note on one does.
 */
export const FPS = 60;
export const W = 1920;
export const H = 1080;

export type SceneId = "sold" | "unpaid" | "chase" | "paid" | "everyone" | "ending";
export const scenes: { id: SceneId; secs: number }[] = [
  { id: "sold", secs: 3 },
  { id: "unpaid", secs: 3.4 },
  { id: "chase", secs: 3.8 },
  { id: "paid", secs: 2.8 },
  { id: "everyone", secs: 3.2 },
  { id: "ending", secs: 3.6 },
];

export type Timed = { id: SceneId; from: number; to: number; speed: number };
/** The scenes a draft has, one after another. */
export function planOf(speeds: Partial<Record<SceneId, number>>, out: SceneId[]): Timed[] {
  let at = 0;
  return scenes
    .filter((s) => !out.includes(s.id))
    .map(({ id, secs }) => {
      const speed = speeds[id] ?? 1;
      const from = at;
      at += Math.round((secs * FPS) / speed);
      return { id, from, to: at, speed };
    });
}
export const sceneAt = (plan: Timed[], frame: number) =>
  plan.find((s) => frame < s.to) ?? plan[plan.length - 1];

/** What was done to a thing: moved in px of the film, against its own size, in degrees. */
export type Look = {
  dx: number;
  dy: number;
  size: number;
  turn: number;
  color?: string;
  gone?: boolean;
};
export const asIs: Look = { dx: 0, dy: 0, size: 1, turn: 0 };
export type Looks = Partial<Record<PieceId, Look>>;
export const onto = (was: Look | undefined, by: Look): Look => ({
  ...(was ?? asIs),
  ...by,
  dx: (was?.dx ?? 0) + by.dx,
  dy: (was?.dy ?? 0) + by.dy,
  size: (was?.size ?? 1) * by.size,
  turn: (was?.turn ?? 0) + by.turn,
});
export const changed = (l: Look) => l.dx !== 0 || l.dy !== 0 || l.size !== 1 || l.turn !== 0;

export type Kind = "words" | "Picture" | "shape";
/** Each thing as the tool names it, with a note to start from. */
export const pieces = {
  chair: { name: "Picture", kind: "Picture", ask: "Closer. Bigger in the frame." },
  sold: { name: "“You sold the chair.”", kind: "words", ask: "Bigger. I want this read first." },
  tag: { name: "“$4,200”", kind: "shape", ask: "Make it orange" },
  nobody: { name: "“Nobody paid.”", kind: "words", ask: "Make it white" },
  invoice: { name: "Invoice", kind: "shape", ask: "Make it black" },
  amount: { name: "“$4,200”", kind: "words", ask: "Bigger. It is what they owe." },
  late: { name: "“31 days late”", kind: "words", ask: "Make it pink" },
  asks: { name: "“So the invoice asks again.”", kind: "words", ask: "Make it blue" },
  mail1: { name: "Message", kind: "shape", ask: "Make it black" },
  mail2: { name: "Message", kind: "shape", ask: "Smaller" },
  mail3: { name: "Message", kind: "shape", ask: "Bigger. This is the last one." },
  lamp: { name: "Picture", kind: "Picture", ask: "Bigger" },
  paid: { name: "“Paid.”", kind: "words", ask: "Make it white" },
  tick: { name: "Shape", kind: "shape", ask: "Make it orange" },
  every: { name: "“Every one of them.”", kind: "words", ask: "Smaller" },
  card1: { name: "Card", kind: "shape", ask: "Bigger" },
  card2: { name: "Card", kind: "shape", ask: "Make it yellow" },
  card3: { name: "Card", kind: "shape", ask: "Make it black" },
  themselves: { name: "“Invoices that chase themselves.”", kind: "words", ask: "Bigger" },
  link: { name: "Button", kind: "shape", ask: "Make it orange" },
} satisfies Record<string, { name: string; kind: Kind; ask: string }>;
export type PieceId = keyof typeof pieces;
export const isPiece = (id: string): id is PieceId => id in pieces;

export const colors: Record<string, string> = {
  black: "#111111",
  white: "#ffffff",
  orange: "#f08a3c",
  blue: "#2d4c60",
  navy: "#2d4c60",
  yellow: "#d8bf22",
  pink: "#eab4b6",
  cream: "#fff2df",
  red: "#d8432f",
  green: "#2f9e5b",
};

export type Asked = {
  look: Partial<Pick<Look, "color" | "gone">> & { size?: number; dx?: number; dy?: number };
  /** Of the scene. */
  speed?: number;
  out?: boolean;
  did: string[];
};
/**
 * The short asks this page can answer by itself. In the tool, the person's own agent reads the
 * note, whatever it says; nothing here may suggest one read this.
 */
export function understood(text: string, on: "piece" | "scene"): Asked | null {
  const t = text.toLowerCase();
  const has = (re: RegExp) => re.test(t);
  const did: string[] = [];
  const look: Asked["look"] = {};
  const all: Asked = { look, did };
  const gone = has(/\b(remove|delete|hide|take (it|this) out|without)\b/);
  if (on === "piece") {
    if (gone) {
      look.gone = true;
      return { look, did: ["It is out of the film."] };
    }
    const color = Object.keys(colors).find((c) => new RegExp(`\\b${c}\\b`).test(t));
    if (color && colors[color]) {
      look.color = colors[color];
      did.push(`It is ${color} now.`);
    }
    if (has(/\b(huge|giant|twice|double)\b/)) look.size = 1.6;
    else if (has(/\b(big|bigger|larger|closer)\b/)) look.size = 1.25;
    else if (has(/\b(small|smaller|tiny)\b/)) look.size = 0.75;
    if (look.size) did.push(`It is ${look.size > 1 ? "bigger" : "smaller"} now.`);
    if (has(/\bleft\b/)) look.dx = -160;
    if (has(/\bright\b/)) look.dx = 160;
    if (has(/\b(up|higher)\b/)) look.dy = -110;
    if (has(/\b(down|lower)\b/)) look.dy = 110;
    if (look.dx || look.dy) did.push("It moved where you said.");
  } else if (gone) {
    return { look, out: true, did: ["The scene is out of the film."] };
  }
  if (has(/\b(faster|quicker|shorter|speed)\b/)) {
    all.speed = 1.5;
    did.push("The scene is faster now.");
  } else if (has(/\b(slower|longer|hold)\b/)) {
    all.speed = 0.7;
    did.push("The scene lasts longer now.");
  }
  return did.length ? all : null;
}

const part = (v: number) => `${String(Math.round(v * 100))}%`;
/** What was done to a thing, in the tool's words. */
export const went = ({ dx, dy, size, turn }: Look) =>
  [
    [
      dx ? `${String(Math.abs(dx))} px ${dx > 0 ? "right" : "left"}` : "",
      dy ? `${String(Math.abs(dy))} px ${dy > 0 ? "down" : "up"}` : "",
    ]
      .filter(Boolean)
      .join(" and "),
    size !== 1 ? `${part(size)} of its size` : "",
    turn ? `turned ${String(Math.abs(turn))}° to the ${turn < 0 ? "left" : "right"}` : "",
  ]
    .filter(Boolean)
    .join(", ");
/** The same, short enough to follow the pointer: with a size or a turn, that is what matters. */
export const brief = ({ dx, dy, size, turn }: Look) =>
  [
    dx && size === 1 && !turn ? `${dx > 0 ? "→" : "←"} ${String(Math.abs(dx))}` : "",
    dy && size === 1 && !turn ? `${dy > 0 ? "↓" : "↑"} ${String(Math.abs(dy))}` : "",
    size !== 1 ? part(size) : "",
    turn ? `${turn < 0 ? "↺" : "↻"} ${String(Math.abs(turn))}°` : "",
  ]
    .filter(Boolean)
    .join("  ");
