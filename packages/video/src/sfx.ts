// The film's sound effects: chosen from SFX Kit (CC0, https://github.com/wyzowl/sfx-kit), and a
// mouse and a keyboard recorded for real (CC0, see public/sfx/README.md), served at public/sfx/<id>.wav. Each sound's sync point is the part of it that meets a moment: its
// start ("action-start", "instant"), the peak of a move ("move-peak") or an arrival ("arrival").
import { filmCues, filmTimeline, type Film, type FilmCue, type SoundId } from "@repo/schema";

type Sfx = {
  duration: number;
  /** Seconds from the start of the file to its sync point. */
  at: number;
  meets: "action-start" | "arrival" | "instant" | "move-peak";
  /** The length of moment it fits, in seconds, when it runs with one. */
  fits?: [number, number];
};

export const SFX = {
  "whoosh-fast-soft": { duration: 0.25, at: 0.099, meets: "move-peak", fits: [0.12, 0.44] },
  "whoosh-medium-soft": { duration: 0.543, at: 0.229, meets: "move-peak", fits: [0.28, 0.81] },
  "whoosh-medium-medium": { duration: 0.517, at: 0.209, meets: "move-peak", fits: [0.28, 0.81] },
  "whoosh-slow-soft": { duration: 1.049, at: 0.452, meets: "move-peak", fits: [0.52, 1.5] },
  "whoosh-slow-medium": { duration: 1.002, at: 0.438, meets: "move-peak", fits: [0.52, 1.5] },
  "reverse-whoosh-short-soft": { duration: 0.509, at: 0.336, meets: "arrival", fits: [0.25, 0.34] },
  "reverse-whoosh-medium-soft": {
    duration: 0.861,
    at: 0.679,
    meets: "arrival",
    fits: [0.52, 0.71],
  },
  "move-zoom-in": { duration: 0.566, at: 0.489, meets: "arrival", fits: [0.38, 0.54] },
  "move-zoom-out": { duration: 0.547, at: 0, meets: "action-start", fits: [0.34, 0.48] },
  "transform-grow": { duration: 0.693, at: 0.003, meets: "action-start", fits: [0.54, 0.85] },
  "transform-morph": { duration: 0.803, at: 0.002, meets: "action-start", fits: [0.62, 0.97] },
  "swish-soft": { duration: 0.223, at: 0.085, meets: "move-peak" },
  "swish-medium": { duration: 0.201, at: 0.076, meets: "move-peak" },
  "zip-in-soft": { duration: 0.414, at: 0.294, meets: "arrival", fits: [0.23, 0.32] },
  "click-tap-soft": { duration: 0.016, at: 0.009, meets: "instant" },
  "impact-light-firm": { duration: 0.099, at: 0.011, meets: "instant" },
  "impact-medium-soft": { duration: 0.21, at: 0.013, meets: "instant" },
  "impact-deep-hard": { duration: 1.205, at: 0.01, meets: "instant" },
  "cinematic-drum-big": { duration: 2.178, at: 0.011, meets: "instant" },
  "cinematic-slam-big": { duration: 2.225, at: 0.011, meets: "instant" },
  "boom-hit-soft": { duration: 1.02, at: 0.031, meets: "instant" },
  "keyboard-letter-soft": { duration: 0.089, at: 0.009, meets: "instant" },
  "keyboard-letter-medium": { duration: 0.083, at: 0.009, meets: "instant" },
  "keyboard-letter-firm": { duration: 0.081, at: 0.009, meets: "instant" },
  "keyboard-space-soft": { duration: 0.116, at: 0.009, meets: "instant" },
  "keyboard-real-1": { duration: 0.171, at: 0.006, meets: "instant" },
  "keyboard-real-2": { duration: 0.125, at: 0.007, meets: "instant" },
  "keyboard-real-3": { duration: 0.149, at: 0.011, meets: "instant" },
  "keyboard-real-4": { duration: 0.138, at: 0.007, meets: "instant" },
  "keyboard-real-5": { duration: 0.157, at: 0.005, meets: "instant" },
  "keyboard-real-6": { duration: 0.175, at: 0.024, meets: "instant" },
  "keyboard-real-7": { duration: 0.167, at: 0.012, meets: "instant" },
  "keyboard-real-space": { duration: 0.135, at: 0.007, meets: "instant" },
  "click-mouse-real": { duration: 0.157, at: 0.002, meets: "instant" },
  "click-mouse-soft": { duration: 0.099, at: 0.009, meets: "instant" },
  "click-button-medium": { duration: 0.017, at: 0.009, meets: "instant" },
  "tone-step-1": { duration: 0.513, at: 0, meets: "instant" },
  "tone-step-2": { duration: 0.445, at: 0, meets: "instant" },
  "tone-step-3": { duration: 0.403, at: 0, meets: "instant" },
  "tone-step-4": { duration: 0.372, at: 0, meets: "instant" },
  "tone-step-5": { duration: 0.347, at: 0, meets: "instant" },
  "pop-small-in": { duration: 0.04, at: 0.01, meets: "instant" },
  "pop-medium-in": { duration: 0.06, at: 0.011, meets: "instant" },
  "data-countup-short": { duration: 0.621, at: 0, meets: "action-start", fits: [0.51, 0.72] },
  "data-countup-medium": { duration: 1.222, at: 0, meets: "action-start", fits: [1.01, 1.43] },
  "data-countup-long": { duration: 2.219, at: 0, meets: "action-start", fits: [1.84, 2.6] },
  "data-number-land": { duration: 0.233, at: 0.011, meets: "instant" },
  "riser-1s-soft": { duration: 1.19, at: 0.982, meets: "arrival", fits: [0.82, 1] },
  "riser-2s-soft": { duration: 2.189, at: 1.994, meets: "arrival", fits: [1.68, 2.06] },
  "shimmer-short-soft": { duration: 0.478, at: 0.012, meets: "instant" },
} satisfies Record<SoundId, Sfx>;
export type SfxId = SoundId;

/** A sound placed in the film: where its file starts, how fast it plays and how loud. */
export type Placed = { id: SfxId; from: number; rate: number; volume: number };

const FPS = 30;

/** Places a sound so its sync point meets the cue, fitting its length to the cue's when it runs with one. */
function place(id: SfxId, cue: { start: number; end: number }, volume = 1): Placed {
  const s: Sfx = SFX[id];
  const seconds = (cue.end - cue.start) / FPS;
  let rate = 1;
  if (s.fits && seconds > 0) {
    const [lo, hi] = s.fits;
    if (seconds < lo) rate = Math.min(1.25, lo / seconds);
    else if (seconds > hi) rate = Math.max(0.8, hi / seconds);
  }
  const moment =
    s.meets === "arrival"
      ? cue.end
      : s.meets === "move-peak"
        ? (cue.start + cue.end) / 2
        : cue.start;
  return { id, from: Math.round(moment - (s.at / rate) * FPS), rate, volume };
}

/** The air that fits a move of this many seconds. */
function whoosh(seconds: number, weight: "soft" | "medium"): SfxId {
  if (seconds <= 0.44) return "whoosh-fast-soft";
  if (seconds <= 0.81) return weight === "soft" ? "whoosh-medium-soft" : "whoosh-medium-medium";
  return weight === "soft" ? "whoosh-slow-soft" : "whoosh-slow-medium";
}

function handoff(cue: Extract<FilmCue, { kind: "handoff" }>): SfxId {
  const seconds = (cue.end - cue.start) / FPS;
  switch (cue.handoff) {
    case "zoom":
      return "move-zoom-in";
    case "iris":
      return "reverse-whoosh-medium-soft";
    case "morph":
      return "transform-morph";
    case "grow":
      return "transform-grow";
    case "cover":
    case "deck":
      return whoosh(seconds, "medium");
    case "whip":
      return "whoosh-fast-soft";
    default:
      return whoosh(seconds, "soft");
  }
}

// Keys of a real keyboard, recorded one by one: never the same one twice in a row, and each
// struck a little harder or softer, as fingers do.
const KEYS: SfxId[] = [
  "keyboard-real-1",
  "keyboard-real-2",
  "keyboard-real-3",
  "keyboard-real-4",
  "keyboard-real-5",
  "keyboard-real-6",
  "keyboard-real-7",
];
/** The keys' order, a fixed shuffle with no key twice in a row (nor across its ends). */
const ORDER = [2, 5, 0, 3, 6, 1, 4, 0, 5, 2, 6, 3, 1, 5, 4, 2, 0, 6];
/** How hard each key is struck, against the plan's loudest. */
const FORCE = [0.92, 0.78, 1, 0.84, 0.72, 0.95, 0.8, 0.88, 0.75, 0.97, 0.83, 0.9, 0.74];
/** The nth key sound of the film: the same film always sounds the same. */
function keyAt(n: number): { id: SfxId; volume: number } {
  return {
    id: KEYS[ORDER[n % ORDER.length] ?? 0] ?? "keyboard-real-1",
    volume: 0.9 * (FORCE[n % FORCE.length] ?? 0.85),
  };
}
const STEPS: SfxId[] = ["tone-step-1", "tone-step-2", "tone-step-3", "tone-step-4", "tone-step-5"];

/**
 * The film's effects, placed: the first landing of the film slams, later ones land lighter,
 * handoffs each have their own move, and two landings never sound within a few frames.
 */
export function soundPlan(film: Film): Placed[] {
  const out: Placed[] = [];
  // The sounds the film adds itself, at a frame of a scene, play whether or not effects do.
  const { spans } = filmTimeline(film);
  for (const a of film.sound.add ?? []) {
    const span = spans.find((s) => s.scene.id === a.scene);
    if (span)
      out.push(place(a.sound, { start: span.start + a.at, end: span.start + a.at }, a.volume));
  }
  if (!film.sound.effects) return out;
  // A moment's placed sound, or the one the film swaps in for that kind of moment in its scene.
  const swaps = new Map((film.sound.swap ?? []).map((w) => [`${w.scene}:${w.moment}`, w.sound]));
  const at = (c: FilmCue, id: SfxId, cue: { start: number; end: number }, volume: number) =>
    place(swaps.get(`${c.scene}:${c.kind}`) ?? id, cue, volume);
  let lastLand = -Infinity;
  let key = 0;
  for (const c of filmCues(film)) {
    switch (c.kind) {
      case "land": {
        // Words entering one by one tap lightly as each shows, every one of them.
        if (c.byWord && !(c.first && c.word === 0)) {
          const shows = c.start + Math.round((c.end - c.start) * 0.2);
          out.push(at(c, "click-tap-soft", { start: shows, end: shows }, 1));
          break;
        }
        // The sound meets the landing as it settles, not as it starts.
        const settle = { start: c.start, end: c.start + Math.round((c.end - c.start) * 0.5) };
        if (settle.end - lastLand < 6) break;
        lastLand = settle.end;
        if (c.first && c.word === 0)
          out.push(at(c, "cinematic-slam-big", { start: settle.end, end: settle.end }, 1));
        else out.push(at(c, "impact-medium-soft", { start: settle.end, end: settle.end }, 1));
        break;
      }
      case "swap":
        if (c.lands) {
          const f = c.start + Math.round((c.end - c.start) * 0.5);
          if (f - lastLand >= 6) {
            lastLand = f;
            out.push(at(c, "impact-light-firm", { start: f, end: f }, 1));
          }
        } else out.push(at(c, "swish-soft", c, 0.9));
        break;
      case "count":
        out.push(
          at(
            c,
            (c.end - c.start) / FPS < 0.9
              ? "data-countup-short"
              : (c.end - c.start) / FPS < 1.6
                ? "data-countup-medium"
                : "data-countup-long",
            c,
            0.9,
          ),
        );
        out.push(place("data-number-land", { start: c.end, end: c.end }, 1));
        break;
      case "handoff":
        out.push(at(c, handoff(c), c, 1));
        break;
      case "key": {
        const k = keyAt(key++);
        out.push(at(c, c.space ? "keyboard-real-space" : k.id, c, k.volume));
        break;
      }
      case "press":
        out.push(at(c, "click-mouse-real", c, 1));
        break;
      case "piece":
        out.push(at(c, STEPS[c.index] ?? "pop-small-in", c, 0.45));
        break;
    }
  }
  return out;
}
