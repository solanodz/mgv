import { describe, expect, it } from "vitest";
import { contactFrames, formatErrors, validateScene } from "../src/index.js";

const parse = (input: unknown) => {
  const r = validateScene(input);
  if (!r.ok) throw new Error(formatErrors(r.errors));
  return r.scene;
};
const title = { component: "TitleReveal", props: { text: "Custom software" } };

describe("contactFrames", () => {
  it("picks each shot at rest, the middle of each cut, where each camera move lands, and the end", () => {
    const scene = parse({
      format: "16:9",
      shots: [
        { duration: 120, camera: [{ at: 70, focus: "center", zoom: 1.2 }], items: [title] },
        { duration: 90, cut: "fade", items: [title] },
      ],
    });
    expect(contactFrames(scene)).toEqual([
      { frame: 60, label: "Shot 1 at rest", kind: "rest" },
      { frame: 86, label: "Shot 1, camera move 1 lands", kind: "camera" },
      { frame: 114, label: "Cut into shot 2 (fade)", kind: "cut" },
      { frame: 168, label: "Shot 2 at rest", kind: "rest" },
      { frame: 197, label: "Last frame", kind: "last" },
    ]);
  });

  it("a slow drift is not a still of its own, and stills too close together collapse", () => {
    const scene = parse({
      format: "16:9",
      shots: [
        {
          duration: 62,
          camera: [{ at: 0, duration: 62, zoom: 1.05, ease: "linear" }],
          items: [title],
        },
      ],
    });
    expect(contactFrames(scene).map((f) => f.label)).toEqual(["Shot 1 at rest"]);
  });

  it("a flat timeline gets one still per layer at rest, before it starts to leave", () => {
    const scene = parse({ format: "16:9", timeline: [{ ...title, duration: 60 }] });
    expect(contactFrames(scene)).toEqual([
      { frame: 52, label: "TitleReveal at rest", kind: "rest" },
      { frame: 59, label: "Last frame", kind: "last" },
    ]);
  });
});
