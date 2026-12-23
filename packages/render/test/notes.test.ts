import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { notesScript } from "../src/notes.js";

/** What the page offers to copy when it can't send: the script's own code, on a page of nothing. */
function offered(notes: object[]) {
  const script = notesScript({
    stamp: "ab",
    fps: 30,
    frames: 60,
    width: 1920,
    height: 1080,
    layers: [] as never,
    scenes: [],
    stops: [],
    publish: "",
  });
  const from = script.indexOf("const offer = (body) => {");
  const to = script.indexOf("const post = async", from);
  expect(from).toBeGreaterThan(0);
  const area = { value: "" };
  const said: string[] = [];
  runInNewContext(`let alone = false;\n${script.slice(from, to)}\noffer(body);`, {
    body: { notes },
    copy: { hidden: true, querySelector: (q: string) => (q === "textarea" ? area : {}) },
    say: (line: string) => said.push(line),
    count: () => undefined,
    secs: (f: number) => `${String(f)}f`,
    layersAt: () => [{ name: "the card" }],
    named: (l: { name: string }) => l.name,
    changed: () => false,
    saying: () => "",
    spanName: () => "the hook",
    stretch: () => "0f to 10f",
  });
  return { text: area.value, said };
}

describe("notes the page can't send", () => {
  it("are all there to copy: about a moment, a scene and a thing", () => {
    const { text, said } = offered([
      { frame: 5, point: null, text: "Slower here" },
      { frame: 0, point: null, text: "Cut it", span: { from: 0, to: 10 } },
      { frame: 7, point: null, text: "Bigger", picks: [{ layer: 0 }] },
    ]);
    expect(text).toContain("1. At 5f (frame 5): Slower here");
    expect(text).toContain("on the hook, from 0f to 10f: Cut it");
    expect(text).toContain("on the card: Bigger");
    expect(said).toEqual([expect.stringContaining("can't reach your agent")]);
  });
});
