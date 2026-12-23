import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cutSound, soften, stretches } from "../src/cuts.js";

/** Five words, half a second each: a second of silence before the first and after the third. */
const words = [
  { from: 1, to: 1.5 },
  { from: 1.5, to: 2 },
  { from: 2, to: 2.5 },
  { from: 3.5, to: 4 },
  { from: 4, to: 4.5 },
];
const close = (got: [number, number][]) => got.map((s) => s.map((n) => Math.round(n * 100) / 100));

describe("what goes with the words struck", () => {
  it("is nothing when nothing is", () => {
    expect(stretches(words, [], [], 6)).toEqual([]);
  });
  it("starts with a word and ends before the next one", () => {
    expect(close(stretches(words, [1], [], 6))).toEqual([[1.5, 2]]);
    // Said one after the other, they are one stretch, whatever order they were struck in.
    expect(close(stretches(words, [2, 1], [], 6))).toEqual([[1.5, 3.42]]);
    expect(close(stretches(words, [0, 4], [], 6))).toEqual([
      [0, 1.5],
      [4, 6],
    ]);
  });
  it("leaves a breath around a pause that goes", () => {
    expect(close(stretches(words, [], [3], 6))).toEqual([[2.65, 3.35]]);
    expect(close(stretches(words, [], [0, 5], 6))).toEqual([
      [0, 0.85],
      [4.9, 6],
    ]);
    // Too short to be one.
    expect(stretches(words, [], [1], 6)).toEqual([]);
  });
  it("is one stretch when they are side by side", () => {
    expect(close(stretches(words, [3], [3], 6))).toEqual([[2.62, 4]]);
  });
});

describe("the sound around a cut", () => {
  const rate = 48000;
  const loud = () => new Int16Array(rate * 2 * 2).fill(20000);
  it("goes to nothing at its start and comes back from nothing at its end", () => {
    const s = loud();
    soften(s, 2, rate, [[0.5, 1]]);
    const at = (seconds: number, by = 0) => s[(Math.round(seconds * rate) + by) * 2] ?? NaN;
    expect(at(0.4)).toBe(20000);
    expect(at(1.1)).toBe(20000);
    expect(at(0.75)).toBe(0);
    // Both sides meet at nothing: that is what makes no click.
    expect(Math.abs(at(0.5, -1))).toBeLessThan(10);
    expect(Math.abs(at(1))).toBeLessThan(10);
    let jump = 0;
    for (let i = 1; i < s.length / 2; i++)
      jump = Math.max(jump, Math.abs((s[i * 2] ?? 0) - (s[i * 2 - 2] ?? 0)));
    expect(jump).toBeLessThan(100);
  });
  it("holds at the ends of the video", () => {
    const s = loud();
    soften(s, 2, rate, [
      [0, 0.5],
      [1.5, 9],
    ]);
    expect(s[0]).toBe(0);
    expect(s.at(-1)).toBe(0);
    expect(s[rate * 2]).toBe(20000);
  });
  it("is written as long as it was, and not at all for a video without sound", async () => {
    const dir = mkdtempSync(join(tmpdir(), "cutside-sound-"));
    const wav = Buffer.alloc(44 + rate * 2);
    wav.write("RIFF", 0);
    wav.writeUInt32LE(36 + rate * 2, 4);
    wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(rate, 24);
    wav.writeUInt32LE(rate * 2, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(rate * 2, 40);
    for (let i = 0; i < rate; i++) wav.writeInt16LE(12000, 44 + i * 2);
    writeFileSync(join(dir, "talk.wav"), wav);
    const out = join(dir, "cut.wav");
    expect(await cutSound(join(dir, "talk.wav"), [[0.25, 0.5]], out)).toBe(true);
    const made = readFileSync(out);
    const from = made.indexOf("data") + 8;
    const at = (seconds: number) => made.readInt16LE(from + Math.round(seconds * rate) * 4);
    expect((made.length - from) / 4 / rate).toBeCloseTo(1, 2);
    expect(at(0.1)).toBeGreaterThan(5000);
    expect(at(0.3)).toBe(0);
    expect(at(0.9)).toBeGreaterThan(5000);
    writeFileSync(join(dir, "none.txt"), "not a video");
    expect(await cutSound(join(dir, "none.txt"), [[0, 1]], join(dir, "none.wav"))).toBe(false);
    expect(existsSync(join(dir, "none.wav"))).toBe(false);
  }, 30_000);
});
