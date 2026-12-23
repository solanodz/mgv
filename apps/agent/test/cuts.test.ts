import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeSounds, proposeCuts, secondsOf, soundFile, tidyCuts } from "../src/cuts.ts";

/** Words said one after another; "|2" is a silence of that many seconds. */
const say = (text: string) => {
  let at = 0;
  return text.split(" ").flatMap((t) => {
    if (t.startsWith("|")) {
      at += Number(t.slice(1));
      return [];
    }
    const from = at;
    at += 0.3;
    return [{ text: t, from, to: at }];
  });
};
const found = (text: string, after = 0, timed: "word" | "line" = "word") => {
  const words = say(text);
  return proposeCuts(words, (words.at(-1)?.to ?? 0) + after, timed).map((c) =>
    c.kind === "pause"
      ? `pause ${String(c.pause)}`
      : `${c.kind}: ${c.words.map((i) => words[i]?.text ?? "").join(" ")}`,
  );
};

describe("what Cutside proposes to cut", () => {
  it("is nothing from someone who just talks", () => {
    expect(found("We help you open a company. |0.5 It takes a week, no more.", 0.5)).toEqual([]);
  });
  it("is the long silences, at the ends too", () => {
    expect(found("|1 We help you |0.9 open it.", 2)).toEqual(["pause 0", "pause 3", "pause 5"]);
  });
  it("is the fillers, in the languages people make them", () => {
    expect(found("Bueno, eh, trabajamos con ehm gente")).toEqual(["filler: eh,", "filler: ehm"]);
    expect(found("So um uh we do Hmm, taxes")).toEqual(["filler: um uh", "filler: Hmm,"]);
    // A word in one language is no filler for sounding like one.
    expect(found("É um bom dia para uma empresa em casa")).toEqual([]);
    expect(found("Este lugar y este… otro")).toEqual(["filler: este…"]);
    expect(found("Eres de ese lugar y me llamo Emma")).toEqual([]);
  });
  it("is what is said twice, the first time of it", () => {
    expect(found("We open the the company")).toEqual(["repeat: the"]);
    expect(found("en la, en la casa de mi madre")).toEqual(["repeat: en la,"]);
    // What was hummed in between goes with it, once.
    expect(found("we can um we can help")).toEqual(["repeat: we can um"]);
    expect(found("Los que trab- trabajan desde casa")).toEqual(["repeat: trab-"]);
    expect(found("the the the end")).toEqual(["repeat: the", "repeat: the"]);
  });
  it("is not what people say twice on purpose", () => {
    expect(found("no, no, that is very very good, sí sí")).toEqual([]);
    expect(found("call 5 5 5 now")).toEqual([]);
    // Too far apart to be a slip.
    expect(found("we grow |2 grow with you")).toEqual(["pause 2"]);
  });
  it("of lines timed whole, is only the silences", () => {
    expect(found("um we |1 we we", 0, "line")).toEqual(["pause 2"]);
  });
});

describe("the cuts as they are kept", () => {
  it("are in order, joined, in the video and on whole frames", () => {
    expect(
      tidyCuts(
        [
          [5, 9],
          [1.01, 1.52],
          [1.5, 2],
        ],
        6,
      ),
    ).toEqual([
      [1, 2],
      [5, 6],
    ]);
    const [cut] = tidyCuts([[1.234, 2.345]], 6);
    for (const edge of cut ?? [])
      expect(Math.abs(edge * 30 - Math.round(edge * 30))).toBeLessThan(0.001);
    // Less than a frame is nothing.
    expect(tidyCuts([[1, 1.01]], 6)).toEqual([]);
    expect(
      secondsOf([
        [1, 2.5],
        [3, 4],
      ]),
    ).toBe(2.5);
  });
  it("have a sound of their own each, and the old ones go", async () => {
    const dir = mkdtempSync(join(tmpdir(), "cutside-cuts-"));
    mkdirSync(join(dir, "footage"));
    const made: string[] = [];
    const make = (_: string, __: unknown, out: string) => {
      made.push(out);
      writeFileSync(out, "sound");
      return Promise.resolve(true);
    };
    const src = "footage/talk.mp4";
    await makeSounds(dir, [{ src, cuts: [] }], make);
    expect(made).toEqual([]);
    await makeSounds(dir, [{ src, cuts: [[1, 2]] }], make);
    await makeSounds(dir, [{ src, cuts: [[1, 2]] }], make);
    expect(made).toHaveLength(1);
    await makeSounds(dir, [{ src, cuts: [[1, 3]] }], make);
    expect(existsSync(join(dir, soundFile(src, [[1, 3]])))).toBe(true);
    expect(readdirSync(join(dir, "transcripts"))).toHaveLength(1);
  });
});
