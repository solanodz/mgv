// A page is read into a folder of its own, and takes the place of the last reading only once it is
// whole: a page that is down today doesn't cost the person what was read of it yesterday.
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import { join } from "node:path";

export const READING_FOLDERS = ["screens", "components", "fonts", "images", "svgs", "videos"];
/** What else a reading writes. The rest of the folder is the person's: their videos, the brief. */
const READING_FILES = /^(dna\.json|text\.txt|logo\.[a-z0-9]+|board\.(html|png))$/;
const isReading = (name: string) => READING_FOLDERS.includes(name) || READING_FILES.test(name);

const MAKING = ".reading-";
/** Older than any reading can last: left there by a run that was cut short. */
const LEFT_BEHIND = 60 * 60_000;

/** A new folder next to where a reading goes, on the same disk, to make it in. */
export function readingFolder(dest: string): string {
  mkdirSync(dest, { recursive: true });
  for (const f of readdirSync(dest))
    if (
      f.startsWith(MAKING) &&
      new Date().getTime() - statSync(join(dest, f)).mtimeMs > LEFT_BEHIND
    )
      rmSync(join(dest, f), { recursive: true, force: true });
  const made = mkdtempSync(join(dest, MAKING));
  for (const d of READING_FOLDERS) mkdirSync(join(made, d));
  return made;
}

/** Puts a whole reading in the place of the one before. If a file can't be moved, nothing changes. */
export function takeReading(made: string, dest: string): void {
  const old = mkdtempSync(join(dest, `${MAKING}old-`));
  const undo: (() => void)[] = [];
  const move = (from: string, to: string) => {
    renameSync(from, to);
    undo.unshift(() => {
      renameSync(to, from);
    });
  };
  try {
    for (const f of readdirSync(dest)) if (isReading(f)) move(join(dest, f), join(old, f));
    for (const f of readdirSync(made)) if (isReading(f)) move(join(made, f), join(dest, f));
  } catch (e) {
    for (const back of undo) back();
    throw e;
  } finally {
    if (existsSync(join(dest, "dna.json")) || readdirSync(old).length === 0)
      rmSync(old, { recursive: true, force: true });
  }
}
