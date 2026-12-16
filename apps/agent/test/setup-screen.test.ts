import { describe, expect, it } from "vitest";
import { frame } from "../src/setup-screen.ts";

const at = (lit: number, depth = 1, wide = true) =>
  frame({ lit, angle: 1, depth, wide, version: "1.2.3", status: "Status", detail: "Detail" });
const cells = (lines: string[]) => lines.join("").split("███").length - 1;

describe("the setup screen", () => {
  it("lights the mark by as much as was downloaded", () => {
    expect(cells(at(0))).toBe(0);
    expect(cells(at(0.5))).toBe(18);
    expect(cells(at(1))).toBe(36);
  });
  it("fits the narrowest window each layout is drawn in", () => {
    for (const line of at(1)) expect(line.length).toBeLessThanOrEqual(72);
    for (const line of at(1, 1, false)) expect(line.length).toBeLessThanOrEqual(46);
  });
  it("has no color codes where the terminal has no color", () => {
    expect(at(0.5).join("")).not.toContain("\x1b");
    expect(at(0.5, 24).join("")).toContain("38;2;");
  });
});
