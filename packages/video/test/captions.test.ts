import { describe, expect, it } from "vitest";
import { lineAt, type Without } from "../src/index.js";

const lines = [
  [
    { text: "Pay", from: 1, to: 1.4 },
    { text: "Taxes,", from: 1.4, to: 2 },
  ],
  [{ text: "today.", from: 2.2, to: 2.6 }],
  [
    { text: "on", from: 5, to: 5.3 },
    { text: "taxes", from: 5.3, to: 5.8 },
    { text: "and", from: 5.8, to: 6 },
  ],
];
const said = (second: number, without?: Without) =>
  lineAt(lines, second, without).map((w) => w.text);

describe("the captions of a video", () => {
  it("show the line being said, and a moment after it unless the next one starts", () => {
    expect(said(0.5)).toEqual([]);
    expect(said(1.2)).toEqual(["Pay", "Taxes,"]);
    expect(said(2.1)).toEqual(["Pay", "Taxes,"]);
    expect(said(2.2)).toEqual(["today."]);
    expect(said(2.9)).toEqual(["today."]);
    expect(said(3.1)).toEqual([]);
  });

  it("leave out what the film shows elsewhere, however it is written", () => {
    expect(said(1.5, ["TAXES"])).toEqual(["Pay"]);
    expect(said(2.3, ["today"])).toEqual([]);
    // In the middle of a line, it parts it.
    expect(said(5.1, ["taxes"])).toEqual(["on"]);
    expect(said(5.5, ["taxes"])).toEqual(["on"]);
    expect(said(5.9, ["taxes"])).toEqual(["and"]);
    // Only where it is shown: said again later, it is written.
    expect(said(1.5, [["taxes", 1, 2]])).toEqual(["Pay"]);
    expect(said(1.5, [["taxes", 5, 6]])).toEqual(["Pay", "Taxes,"]);
  });
});
