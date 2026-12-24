// The drafts the person has seen: the last two are kept whole, video and code, so that the next
// one can be looked at against the one before it and a scene can be brought back from it. A draft
// the agent made and fixed before showing it isn't one of them.
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import type { DraftBefore } from "@repo/render";
import { writeWhole } from "./files.ts";

export type SeenDraft = DraftBefore & { stamp: string; source: string };
type Kept = Pick<SeenDraft, "n" | "stamp" | "frames" | "beats">;

/** The one they are on and the one before it. */
const KEPT = 2;
const dirOf = (workDir: string, name: string) => join(workDir, name, "seen");

/** The drafts they saw, the last one first. */
export function seenDrafts(workDir: string, name: string): SeenDraft[] {
  const at = dirOf(workDir, name);
  if (!existsSync(at)) return [];
  return readdirSync(at)
    .flatMap((d): SeenDraft[] => {
      const file = join(at, d, "draft.mp4");
      const source = join(at, d, "film.tsx");
      try {
        const k = JSON.parse(readFileSync(join(at, d, "seen.json"), "utf8")) as Kept;
        return existsSync(file) && existsSync(source) ? [{ ...k, file, source }] : [];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.n - a.n);
}

/** Keeps the draft that has just come up in front of them; the same one again changes nothing. */
export function keepSeen(
  workDir: string,
  name: string,
  draft: { stamp: string; file: string; source: string; frames: number; beats: Kept["beats"] },
) {
  const before = seenDrafts(workDir, name);
  if (before.some((d) => d.stamp === draft.stamp)) return;
  if (!existsSync(draft.file) || !existsSync(draft.source)) return;
  const n = (before[0]?.n ?? 0) + 1;
  const to = join(dirOf(workDir, name), String(n));
  const part = `${to}.part`;
  rmSync(part, { recursive: true, force: true });
  rmSync(to, { recursive: true, force: true });
  mkdirSync(part, { recursive: true });
  copyFileSync(draft.file, join(part, "draft.mp4"));
  copyFileSync(draft.source, join(part, "film.tsx"));
  const kept: Kept = { n, stamp: draft.stamp, frames: draft.frames, beats: draft.beats };
  writeWhole(join(part, "seen.json"), JSON.stringify(kept, null, 2) + "\n");
  renameSync(part, to);
  for (const old of before.slice(KEPT - 1))
    rmSync(join(dirOf(workDir, name), String(old.n)), { recursive: true, force: true });
}

/** The draft they saw before the one with this stamp. */
export const seenBefore = (workDir: string, name: string, stamp: string): SeenDraft | null =>
  seenDrafts(workDir, name).find((d) => d.stamp !== stamp) ?? null;
