/**
 * An error that already says what happened and what to do, in words for the person: it is passed
 * on as it is, never wrapped in a guess about what else could have gone wrong.
 */
export class PlainError extends Error {
  override name = "PlainError";
}
