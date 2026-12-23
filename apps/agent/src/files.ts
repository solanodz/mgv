// Files that hold what the person decided: written whole or not at all, and, when one can't be
// read, an error that says which and how it is made again.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { PlainError } from "@repo/render";

/** Writes a file at once: cut short, the one there before stays, never half of the new one. */
export function writeWhole(file: string, text: string): void {
  const part = `${file}.${randomBytes(4).toString("hex")}.part`;
  try {
    writeFileSync(part, text);
    renameSync(part, file);
  } finally {
    rmSync(part, { force: true });
  }
}

/** The same, leaving a file that already says this as it is: its date tells when it last changed. */
export function writeIfNew(file: string, text: string): void {
  if (!existsSync(file) || readFileSync(file, "utf8") !== text) writeWhole(file, text);
}

/**
 * Runs what makes a folder anew. If it fails or is stopped halfway, the folder is left as it was:
 * a draft the person can still open is worth more than half of the next one.
 */
export async function orAsBefore<T>(dir: string, run: () => Promise<T>): Promise<T> {
  const before = `${dir}.before`;
  // One left by a run that never came to its end is the whole one.
  if (existsSync(before)) rmSync(dir, { recursive: true, force: true });
  else if (existsSync(dir)) renameSync(dir, before);
  try {
    const made = await run();
    rmSync(before, { recursive: true, force: true });
    return made;
  } catch (e) {
    if (existsSync(before)) {
      rmSync(dir, { recursive: true, force: true });
      renameSync(before, dir);
    }
    throw e;
  }
}

/** What makes a page's reading again. */
export const DNA_AGAIN = "Read the page again with extract_reference.";

/** Reads a JSON file, or says which one is damaged and what makes it again. */
export function readJson(file: string, again: string): unknown {
  const text = readFileSync(file, "utf8");
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new PlainError(`${file} is damaged and can't be read. ${again}`);
  }
}
