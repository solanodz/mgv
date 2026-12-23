/**
 * The Cutside mark: the end of an address, `://`, that starts moving and becomes a play button.
 * Every piece leans the same way. Each is a polygon drawn with a round stroke of `MARK_ROUND`
 * in its own ink, which is what softens its corners.
 */
export type MarkPiece = {
  /** What it stands for; the pieces go in reading order. */
  part: "colon" | "slash" | "play";
  points: readonly (readonly [number, number])[];
};

/** How far the ink reaches past each polygon. */
export const MARK_ROUND = 1.5;

/** The box the ink fills, as x, y, width and height. */
export const MARK_BOX = [-8.5, 9.5, 70, 45] as const;

export const MARK: readonly MarkPiece[] = [
  // prettier-ignore
  { part: "colon", points: [[-1, 25], [4, 25], [2.5, 32], [-2.5, 32]] },
  // prettier-ignore
  { part: "colon", points: [[-5.5, 46], [-0.5, 46], [-2, 53], [-7, 53]] },
  // prettier-ignore
  { part: "slash", points: [[15, 11], [20, 11], [11, 53], [6, 53]] },
  // prettier-ignore
  { part: "slash", points: [[28, 11], [33, 11], [24, 53], [19, 53]] },
  // prettier-ignore
  { part: "play", points: [[41.5, 11], [60, 32], [32.5, 53]] },
];
