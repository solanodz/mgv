/**
 * The sound effects a film can use, and what each is for. These are the only sounds there are:
 * the renderer ships exactly these files, and a film naming any other is refused. Most films
 * never name one; they are placed on what the film does. An agent names one to change the sound
 * of a moment or to add one where nothing happens on its own.
 */
export const SOUNDS = {
  "whoosh-fast-soft": "Air past the camera: a quick move or whip, under half a second.",
  "whoosh-medium-soft": "A soft pass of air: a move or handoff of about half a second.",
  "whoosh-medium-medium": "A fuller pass of air: a move or handoff of about half a second.",
  "whoosh-slow-soft": "A slow soft sweep: a move or handoff of about a second.",
  "whoosh-slow-medium": "A slow full sweep: a move or handoff of about a second.",
  "reverse-whoosh-short-soft": "Air drawn in, ending on an arrival: something closing in fast.",
  "reverse-whoosh-medium-soft": "Air drawn in, ending on an arrival: an iris or a slower close.",
  "move-zoom-in": "A push in that lands: the camera diving into the next scene.",
  "move-zoom-out": "A pull out from the start of the move.",
  "transform-grow": "Something growing to fill the frame.",
  "transform-morph": "One shape becoming another.",
  "swish-soft": "A light swish: words or a state swapped in place.",
  "swish-medium": "A firmer swish: a quick swap or flick.",
  "zip-in-soft": "A short zip that arrives: a small thing sliding into place.",
  "click-tap-soft": "A tiny tap: each word of a line showing, small reveals.",
  "impact-light-firm": "A light hit: a swapped word or a small landing.",
  "impact-medium-soft": "A soft hit: words landing after the first.",
  "impact-deep-hard": "A deep hard hit: one big moment, such as the logo at the end.",
  "cinematic-drum-big": "A big drum: an opening or a reveal that should feel large.",
  "cinematic-slam-big": "A big slam: the film's first line landing.",
  "boom-hit-soft": "A soft low boom: a calm but weighty arrival.",
  "keyboard-letter-soft": "One soft key: light typing.",
  "keyboard-letter-medium": "One key: typing.",
  "keyboard-letter-firm": "One firm key: emphatic typing.",
  "keyboard-space-soft": "The space bar, soft.",
  "keyboard-real-1": "A real keyboard key (typing uses all seven in turn).",
  "keyboard-real-2": "A real keyboard key.",
  "keyboard-real-3": "A real keyboard key.",
  "keyboard-real-4": "A real keyboard key.",
  "keyboard-real-5": "A real keyboard key.",
  "keyboard-real-6": "A real keyboard key.",
  "keyboard-real-7": "A real keyboard key.",
  "keyboard-real-space": "A real keyboard's space bar.",
  "click-mouse-real": "A real mouse click: a pointer pressing a button.",
  "click-mouse-soft": "A soft mouse click.",
  "click-button-medium": "A crisp UI button click.",
  "tone-step-1": "The first of five rising tones: pieces arriving one after another.",
  "tone-step-2": "The second rising tone.",
  "tone-step-3": "The third rising tone.",
  "tone-step-4": "The fourth rising tone.",
  "tone-step-5": "The fifth rising tone.",
  "pop-small-in": "A small pop: a little piece appearing.",
  "pop-medium-in": "A fuller pop: a card or badge appearing.",
  "data-countup-short": "Ticking for a figure counting up in under a second.",
  "data-countup-medium": "Ticking for a figure counting up in about a second and a half.",
  "data-countup-long": "Ticking for a figure counting up in about two seconds.",
  "data-number-land": "A figure settling on its final number.",
  "riser-1s-soft": "A one-second rise that ends on an arrival: building to a reveal.",
  "riser-2s-soft": "A two-second rise that ends on an arrival: building to the closing.",
  "shimmer-short-soft": "A short shimmer: something new or polished appearing.",
} as const;

export type SoundId = keyof typeof SOUNDS;
export const SOUND_IDS = Object.keys(SOUNDS) as [SoundId, ...SoundId[]];

/** The moments of a film that get a sound of their own, by what happens. */
export const SOUND_MOMENTS = ["land", "swap", "count", "handoff", "key", "press", "piece"] as const;
export type SoundMoment = (typeof SOUND_MOMENTS)[number];

/** The catalog as an agent reads it. */
export const soundCatalog = () => Object.entries(SOUNDS).map(([sound, use]) => ({ sound, use }));
