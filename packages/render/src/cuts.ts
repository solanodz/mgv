// What the person takes out of a video of someone talking: from the words they strike to the
// seconds that go, and the sound that is left, softened where it was cut.
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { RenderInternals } from "@remotion/renderer";

/** Seconds of the video, [from, to). */
export type Stretch = [from: number, to: number];

/**
 * The stretches that go with the words struck, by their place in the video, and with the pauses,
 * each by the word after it (the last one by how many words there are). A cut leaves the word
 * before its end and the one after its start, and joins what is a blink apart.
 * The page runs it as it is written: nothing outside of it can be used here.
 */
export function stretches(
  words: { from: number; to: number }[],
  struck: number[],
  pauses: number[],
  long: number,
): [number, number][] {
  const out: [number, number][] = [];
  const gone = new Set(struck);
  const last = words.length - 1;
  words.forEach((w, i) => {
    if (!gone.has(i) || gone.has(i - 1)) return;
    let j = i;
    while (gone.has(j + 1)) j++;
    const before = words[i - 1];
    const after = words[j + 1];
    out.push([
      before ? Math.min(w.from, before.to + 0.12) : 0,
      after ? Math.max(words[j]?.to ?? w.to, after.from - 0.08) : long,
    ]);
  });
  for (const k of pauses) {
    const before = words[k - 1];
    const after = words[k];
    const from = before ? before.to + (k > last ? 0.4 : 0.15) : 0;
    const to = after ? after.from - 0.15 : long;
    if (to - from > 0.1) out.push([from, to]);
  }
  out.sort((a, b) => a[0] - b[0]);
  const joined: [number, number][] = [];
  for (const [from, to] of out) {
    const one = joined[joined.length - 1];
    if (one && from - one[1] < 0.1) one[1] = Math.max(one[1], to);
    else if (to > from) joined.push([from, to]);
  }
  return joined;
}

/** How long the sound takes to go out before a cut, and to come back after it: too short to hear. */
const EASE = 0.01;

/**
 * Silences what was cut, in place. The sound reaches nothing exactly where a cut starts and comes
 * back from nothing where it ends, so the two sides meet without a click.
 */
export function soften(samples: Int16Array, channels: number, rate: number, cuts: Stretch[]) {
  const ease = Math.round(EASE * rate);
  const count = Math.floor(samples.length / channels);
  const turn = (i: number, by: number) => {
    if (i < 0 || i >= count) return;
    for (let c = 0; c < channels; c++)
      samples[i * channels + c] = Math.round((samples[i * channels + c] ?? 0) * by);
  };
  for (const [from, to] of cuts) {
    const [a, b] = [Math.round(from * rate), Math.min(count, Math.round(to * rate))];
    samples.fill(0, Math.max(0, a) * channels, Math.max(0, b) * channels);
    for (let k = 1; k <= ease; k++) {
      const by = (1 - Math.cos((Math.PI * (k - 1)) / ease)) / 2;
      turn(a - k, by);
      turn(b + k - 1, by);
    }
  }
}

/** Where the samples of a .wav are, and what they are. */
function readWav(file: Buffer) {
  let at = 12;
  let channels = 2;
  let rate = 48000;
  while (at + 8 <= file.length) {
    const id = file.toString("latin1", at, at + 4);
    const size = file.readUInt32LE(at + 4);
    if (id === "fmt ") {
      channels = file.readUInt16LE(at + 10);
      rate = file.readUInt32LE(at + 12);
    }
    // Written to the end of the file, whatever size it says.
    if (id === "data")
      return { channels, rate, from: at + 8, to: Math.min(file.length, at + 8 + size) };
    at += 8 + size + (size % 2);
  }
  throw new Error("There is no sound in that file.");
}

/** Writes a video's sound as a .wav as long as it was, silent in its cuts. False when it has none. */
export async function cutSound(video: string, cuts: Stretch[], out: string): Promise<boolean> {
  const raw = `${out}.raw.wav`;
  try {
    await RenderInternals.callFf({
      bin: "ffmpeg",
      args: [
        ...["-v", "error", "-y", "-i", video, "-map", "0:a:0", "-vn"],
        ...["-ac", "2", "-ar", "48000", "-c:a", "pcm_s16le", raw],
      ],
      indent: false,
      logLevel: "error",
      binariesDirectory: null,
      cancelSignal: undefined,
    });
    const file = readFileSync(raw);
    const { channels, rate, from, to } = readWav(file);
    // Copied so it starts on an even byte, as samples of two bytes must.
    const samples = new Int16Array(
      new Uint8Array(file.subarray(from, to - ((to - from) % 2))).buffer,
    );
    soften(samples, channels, rate, cuts);
    Buffer.from(samples.buffer).copy(file, from);
    writeFileSync(out, file);
    return true;
  } catch {
    return false;
  } finally {
    rmSync(raw, { force: true });
  }
}
