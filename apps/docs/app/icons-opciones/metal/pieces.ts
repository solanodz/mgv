import type { Maker } from "../../_landing/things";

/** The size of each photograph in `public/things`, in its own px: only what is in it, no margin. */
export const pieces: Record<Maker, readonly [w: number, h: number]> = {
  clapper: [427, 499],
  address: [463, 335],
  strip: [439, 394],
  letters: [470, 359],
  reel: [388, 404],
  page: [401, 396],
  pin: [299, 462],
  player: [417, 447],
  cursor: [358, 393],
  words: [470, 387],
  toggle: [403, 374],
  ampersand: [378, 459],
  swatches: [417, 448],
  invoice: [208, 356],
  picture: [264, 301],
  curve: [487, 466],
  story: [313, 311],
  bubble: [397, 369],
  dial: [403, 356],
  sketches: [348, 296],
  keyframe: [429, 410],
  megaphone: [401, 460],
  terminal: [410, 340],
  braces: [356, 420],
  check: [365, 365],
  lens: [401, 300],
  timeline: [623, 443],
};

/**
 * The clapperboard's upper bar is a photograph of its own, the same size, so it can clap. It turns
 * on this screw of the plate, from the photograph's middle, in px.
 */
export const bar = { file: "bar", pivot: [-157, -121] } as const;
