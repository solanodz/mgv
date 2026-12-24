// Small changes to code already sent: the piece to find and what goes in its place, so a word
// or a frame number doesn't cost writing the whole file again.
import { z } from "zod";

export const Edit = z.strictObject({
  find: z
    .string()
    .min(1)
    .describe(
      "A piece of the code as it is now, copied exactly, spaces and line breaks included, and long enough to be there only once.",
    ),
  replace: z.string().describe("What goes in its place. Empty takes the piece out."),
});
export type Edit = z.infer<typeof Edit>;

type EditError = { path: string; message: string };

/**
 * Makes the edits in order, each on what the ones before it left. All of them or none: a piece
 * that isn't there, or is there more than once, says so by its place in the list.
 */
export function applyEdits(
  source: string,
  edits: Edit[],
): { ok: true; source: string } | { ok: false; errors: EditError[] } {
  const errors: EditError[] = [];
  let text = source;
  edits.forEach(({ find, replace }, i) => {
    const at = text.indexOf(find);
    const lines: number[] = [];
    for (let k = at; k !== -1; k = text.indexOf(find, k + 1))
      lines.push(text.slice(0, k).split("\n").length);
    if (lines.length === 1) {
      text = text.slice(0, at) + replace + text.slice(at + find.length);
      return;
    }
    errors.push({
      path: `edits.${String(i)}.find`,
      message: lines.length
        ? `This is there ${String(lines.length)} times (lines ${lines.slice(0, 8).join(", ")}): take in more of what is around the one you mean.`
        : "This isn't in the code as it is now: copy it exactly, spaces and line breaks included. An earlier edit in the list may have changed it.",
    });
  });
  return errors.length ? { ok: false, errors } : { ok: true, source: text };
}
