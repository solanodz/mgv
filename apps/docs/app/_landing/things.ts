/** Everything that floats. Whatever draws the flight has to know how to draw each of these. */
export type Maker =
  | "clapper"
  | "address"
  | "strip"
  | "letters"
  | "reel"
  | "page"
  | "pin"
  | "player"
  | "cursor"
  | "words"
  | "toggle"
  | "ampersand"
  | "swatches"
  | "invoice"
  | "picture"
  | "curve"
  | "story"
  | "bubble"
  | "dial"
  | "sketches"
  | "keyframe"
  | "megaphone"
  | "terminal"
  | "braces"
  | "check"
  | "lens"
  | "timeline";

/** The box a thing takes on the screen, from its middle, for each 1 of its width. */
export type Frame = { x: number; y: number; w: number; h: number };

export type Moment = {
  /** Where the camera is, in stops. */
  cam: number;
  /** Seconds, for what the things do by themselves. */
  time: number;
  /** Where the pointer is, from -1 to 1 across the screen, or null when there is none. */
  pointer: { x: number; y: number } | null;
  /** What was done to each by hand. */
  hand: (i: number) => Hand;
};

/**
 * What draws the things on a canvas. Where each one is, and what a hand does to it, is said here
 * and in `flight.tsx`; how it looks is only its own, so another look is another one of these.
 */
export type Drawing = {
  /** In the order of `things`. */
  frames: Frame[];
  size: (wide: number, tall: number) => void;
  /** Whether the page it is on is the light one. */
  dress: (light: boolean) => void;
  /** `still` is for who asked for less motion: each thing as it is once it did what it does. */
  draw: (now: Moment, still: boolean) => void;
  dispose: () => void;
};

/** Where something is on the screen at its own stop, from the middle, in % of it. */
type Place = { x: number; y: number };

export type Thing = Place & {
  make: Maker;
  /** What it is, for who can't see it. */
  name: string;
  /** The stop it is beside. */
  stop: number;
  /** How far past that stop it is, and how far from the camera when it goes through its place. */
  behind: number;
  depth: number;
  /** Its width there, in vw of a screen no wider than 16:10. */
  w: number;
  /** Its place on a phone, held upright; what has none is not there. */
  phone?: Place & { w: number };
};

/**
 * What floats along the flight, each beside what it is about. At the title, all of it: an address
 * goes in, its page comes apart, and a film comes out. Then what a page brings, what the person
 * decides, and what the agent writes and checks.
 */
export const things: Thing[] = [
  {
    make: "clapper",
    name: "Clapperboard",
    ...{ stop: 0, behind: 0, depth: 0.5, x: -39.5, y: -27, w: 12 },
    phone: { x: -34, y: -32.5, w: 22 },
  },
  {
    make: "address",
    name: "Address bar",
    ...{ stop: 0, behind: 0, depth: 0.85, x: -14, y: -33, w: 19 },
  },
  {
    make: "strip",
    name: "Film strip",
    ...{ stop: 0, behind: 0, depth: 0.95, x: 14.5, y: -32, w: 16 },
  },
  {
    make: "letters",
    name: "Type",
    ...{ stop: 0, behind: 0, depth: 0.62, x: 39, y: -29, w: 14 },
    phone: { x: 31, y: -32, w: 27 },
  },
  {
    make: "reel",
    name: "Film reel",
    ...{ stop: 0, behind: 0, depth: 0.72, x: -41, y: 17, w: 11 },
    phone: { x: -34, y: 41, w: 23 },
  },
  {
    make: "page",
    name: "Web page, in pieces",
    ...{ stop: 0, behind: 0, depth: 0.55, x: -27, y: 35, w: 11 },
  },
  {
    make: "pin",
    name: "Note",
    ...{ stop: 0, behind: 0, depth: 0.9, x: 0.5, y: 41, w: 6.5 },
  },
  {
    make: "player",
    name: "The film",
    ...{ stop: 0, behind: 0, depth: 0.6, x: 28, y: 35, w: 16 },
    phone: { x: 1, y: 40.5, w: 26 },
  },
  {
    make: "cursor",
    name: "Cursor",
    ...{ stop: 0, behind: 0, depth: 0.45, x: 42, y: 15, w: 9 },
    phone: { x: 36, y: 41, w: 15 },
  },

  {
    make: "words",
    name: "Its words",
    ...{ stop: 1, behind: 0.45, depth: 0.7, x: -33, y: -31.5, w: 14.5 },
    phone: { x: -23, y: -29, w: 42 },
  },
  {
    make: "toggle",
    name: "A component",
    ...{ stop: 1, behind: 0.6, depth: 0.7, x: 6, y: -34, w: 10 },
    phone: { x: 4, y: 25, w: 25 },
  },
  {
    make: "ampersand",
    name: "Its type",
    ...{ stop: 1, behind: 0.4, depth: 0.6, x: 36, y: -27, w: 10 },
    phone: { x: 30, y: -29, w: 25 },
  },
  {
    make: "swatches",
    name: "Its colors",
    ...{ stop: 1, behind: 0.5, depth: 0.7, x: -36, y: 27, w: 13 },
    phone: { x: -31, y: 31, w: 28 },
  },
  {
    make: "invoice",
    name: "A card of the page",
    ...{ stop: 1, behind: 0.55, depth: 0.8, x: -12, y: 38, w: 9 },
  },
  {
    make: "picture",
    name: "Its pictures",
    ...{ stop: 1, behind: 0.4, depth: 0.65, x: 34, y: 28, w: 12 },
    phone: { x: 32, y: 33, w: 26 },
  },

  {
    make: "curve",
    name: "How it moves",
    ...{ stop: 2, behind: 0.45, depth: 0.7, x: -35, y: -29, w: 12 },
    phone: { x: -30, y: -30, w: 30 },
  },
  {
    make: "story",
    name: "The story, beat by beat",
    ...{ stop: 2, behind: 0.6, depth: 0.75, x: -3, y: -30, w: 15 },
  },
  {
    make: "bubble",
    name: "What you ask for",
    ...{ stop: 2, behind: 0.5, depth: 0.65, x: 30, y: -30, w: 13 },
    phone: { x: 29, y: -29, w: 27 },
  },
  {
    make: "dial",
    name: "A dial",
    ...{ stop: 2, behind: 0.4, depth: 0.7, x: -39, y: 5, w: 10.5 },
    phone: { x: 3, y: 38, w: 21 },
  },
  {
    make: "sketches",
    name: "Two ways to choose from",
    ...{ stop: 2, behind: 0.45, depth: 0.6, x: -25, y: 34, w: 18 },
    phone: { x: -25, y: 27, w: 42 },
  },
  {
    make: "keyframe",
    name: "A keyframe",
    ...{ stop: 2, behind: 0.65, depth: 0.7, x: 11, y: 38, w: 11 },
  },
  {
    make: "megaphone",
    name: "Megaphone",
    ...{ stop: 2, behind: 0.4, depth: 0.55, x: 36, y: 22, w: 14 },
    phone: { x: 30, y: 29, w: 30 },
  },

  {
    make: "terminal",
    name: "Your agent, at work",
    ...{ stop: 3, behind: 0.45, depth: 0.7, x: -33, y: -31.5, w: 16 },
    phone: { x: -22, y: -29, w: 44 },
  },
  {
    make: "braces",
    name: "Code",
    ...{ stop: 3, behind: 0.6, depth: 0.75, x: 8, y: -34, w: 11 },
    phone: { x: 2, y: 40, w: 21 },
  },
  {
    make: "check",
    name: "A check, passed",
    ...{ stop: 3, behind: 0.45, depth: 0.6, x: 36, y: -29, w: 9.5 },
    phone: { x: 31, y: -29, w: 23 },
  },
  {
    make: "lens",
    name: "A lens, measuring",
    ...{ stop: 3, behind: 0.45, depth: 0.65, x: -34, y: 28, w: 11 },
    phone: { x: -30, y: 28, w: 27 },
  },
  {
    make: "timeline",
    name: "The timeline",
    ...{ stop: 3, behind: 0.45, depth: 0.7, x: 28, y: 33, w: 21 },
    phone: { x: 23, y: 26, w: 40 },
  },
];

/** How large something is, seen from the camera: 1 at its own place, and past it, ever larger. */
export const seen = (cam: number, at: number, depth: number) => {
  const away = depth + at - cam;
  return away < 0.03 ? 40 : depth / away;
};

/** What a hand did to a thing: how far it was carried, in px of the screen, and its size. */
export type Hand = { x: number; y: number; size: number };

/**
 * Where a thing is on a screen this large, in px from its middle, and how wide; or null when it is
 * not on this one. What is drawn and what a hand takes hold of are both placed by this.
 */
export function placed(thing: Thing, wide: number, tall: number, cam: number, hand: Hand) {
  const phone = wide < 640;
  const at = phone ? thing.phone : thing;
  if (!at) return null;
  const k = seen(cam, thing.stop + thing.behind, thing.depth);
  // Places are said as they look from the stop, which is nearer than the thing's own.
  const from = seen(thing.stop, thing.stop + thing.behind, thing.depth);
  const unit = (phone ? wide : Math.min(wide, tall * 1.6)) / 100;
  return {
    /** How near it is, and how much larger than from its stop. */
    k,
    zoom: k / from,
    x: (at.x / 100) * wide + hand.x,
    y: (at.y / 100) * tall + hand.y,
    w: at.w * unit * hand.size,
  };
}
