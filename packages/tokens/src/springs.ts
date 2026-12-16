// Springs shared between Motion (`type: "spring"`) and Remotion (`spring({ config })`).
// The artifact format has no family for springs: these values mirror the "Springs" table
// in the brand guide. TODO(brand): validate these values by watching them in video.

export interface SpringConfig {
  readonly mass: number;
  readonly stiffness: number;
  readonly damping: number;
}

export const springs = {
  /** Critically damped, no bounce. Default for enters on web and video. */
  base: { mass: 1, stiffness: 170, damping: 26 },
  /** Slow and soft. Backgrounds, DeviceMockup, large elements. */
  soft: { mass: 1, stiffness: 120, damping: 24 },
  /** Fast, barely noticeable bounce. CTA press, gestures, celebrations. */
  snappy: { mass: 1, stiffness: 300, damping: 30 },
} as const satisfies Record<string, SpringConfig>;

export type SpringName = keyof typeof springs;
