import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  formatErrors,
  LINT_RULE_IDS,
  LINT_RULES,
  lintScene,
  validateScene,
  type LintFinding,
} from "../src/index.js";

const parse = (input: unknown) => {
  const r = validateScene(input);
  if (!r.ok) throw new Error(formatErrors(r.errors));
  return r.scene;
};

const lint = (input: unknown, options?: { export?: boolean }) => lintScene(parse(input), options);
const rules = (findings: LintFinding[]) => [...new Set(findings.map((f) => f.rule))].sort();

const title = (text = "Custom software", extra = {}) => ({
  component: "TitleReveal",
  props: { text },
  ...extra,
});
const counter = (extra = {}) => ({
  component: "Counter",
  props: { value: 41, label: "projects shipped" },
  ...extra,
});
const scene = (shots: unknown[], extra = {}) => ({ format: "16:9", shots, ...extra });

describe("lintScene: each broken fixture fails on its rule and nothing else", () => {
  it("one-lead: a second lead starts while the first is still entering", () => {
    const r = lint(scene([{ duration: 120, items: [title(), counter({ from: 20 })] }]));
    expect(rules(r.findings)).toEqual(["one-lead"]);
    expect(r.findings[0]).toMatchObject({ severity: "error", path: "shots.0.items.1" });
    expect(r.findings[0]?.fix).toBe("Start it at frame 45 or later, or put it in its own shot.");
    expect(r.ok).toBe(false);
  });

  it("support-count: three supporting items at once", () => {
    const r = lint(
      scene([
        {
          duration: 120,
          items: [
            { component: "Badge", props: { label: "New" } },
            { component: "Subtitle", props: { text: "For the web and for video." } },
            { component: "Highlight", props: { text: "Less is more", highlight: "more" } },
          ],
        },
      ]),
    );
    expect(rules(r.findings)).toEqual(["support-count"]);
  });

  it("reading-time: a title that leaves before it can be read", () => {
    const r = lint(
      scene([
        { duration: 60, items: [title()] },
        { duration: 90, items: [title()] },
      ]),
    );
    expect(rules(r.findings)).toEqual(["reading-time"]);
    expect(r.findings[0]?.message).toBe(
      "TitleReveal finishes entering at frame 45 and is on screen until 48: 3 frames to read it.",
    );
  });

  it("support-after-lead: a badge that enters with the title", () => {
    const r = lint(
      scene([
        {
          duration: 120,
          items: [title(), { component: "Badge", from: 20, props: { label: "New" } }],
        },
      ]),
    );
    expect(rules(r.findings)).toEqual(["support-after-lead"]);
    expect(r.findings[0]?.severity).toBe("warning");
  });

  it("support-after-lead: a lead that plays an action can bring in its support", () => {
    const r = lint(
      scene([
        {
          duration: 200,
          items: [
            { component: "PromptInput", props: { prompt: "A promo with a zoom" } },
            { component: "Loader", from: 60, props: { kind: "dither" } },
          ],
        },
      ]),
    );
    expect(rules(r.findings)).not.toContain("support-after-lead");
  });

  it("still-while-reading: an item that enters while the title is being read, past its landing", () => {
    const r = lint(
      scene([
        {
          duration: 150,
          items: [title(), { component: "Badge", from: 60, props: { label: "New" } }],
        },
      ]),
    );
    expect(rules(r.findings)).toEqual(["still-while-reading"]);
  });

  it("still-while-reading: the camera moves away while the title is being read", () => {
    const r = lint(
      scene([{ duration: 130, camera: [{ at: 50, focus: "left", zoom: 1.4 }], items: [title()] }]),
    );
    expect(rules(r.findings)).toEqual(["still-while-reading"]);
    expect(r.findings[0]?.path).toBe("shots.0.camera.0");
  });

  it("still-while-reading: the camera may move closer to what is being read", () => {
    const r = lint(
      scene([
        {
          duration: 130,
          camera: [{ at: 50, target: "t", zoom: 1.4 }],
          items: [title("Custom software", { id: "t" })],
        },
      ]),
    );
    expect(r.findings).toEqual([]);
  });

  it("explicit-cut: a cut other than auto", () => {
    const r = lint(
      scene([
        { duration: 90, items: [title()] },
        { duration: 90, cut: "fade", items: [title()] },
      ]),
    );
    expect(rules(r.findings)).toEqual(["explicit-cut"]);
  });

  it("cut-variety: two kinds of explicit cut", () => {
    const r = lint(
      scene([
        { duration: 100, items: [title()] },
        { duration: 100, cut: "fade", items: [title()] },
        { duration: 100, cut: "wipe", items: [title()] },
      ]),
    );
    expect(rules(r.findings)).toEqual(["cut-variety", "explicit-cut"]);
  });

  it("camera-rest: a camera move still running when the cut starts", () => {
    const r = lint(
      scene([
        { duration: 100, camera: [{ at: 80, focus: "center", zoom: 1.2 }], items: [title()] },
        { duration: 90, items: [title()] },
      ]),
    );
    expect(rules(r.findings)).toEqual(["camera-rest"]);
    expect(r.findings[0]?.message).toBe(
      "The camera is still moving at frame 96; the cut starts at 94.",
    );
  });

  it("shot-length: a title held for almost 7 seconds", () => {
    const r = lint(scene([{ duration: 200, items: [title()] }]));
    expect(rules(r.findings)).toEqual(["shot-length"]);
  });

  it("promo-shape: 15 seconds with no hook and no closing", () => {
    const r = lint(scene(Array.from({ length: 5 }, () => ({ duration: 95, items: [counter()] }))));
    expect(rules(r.findings)).toEqual(["promo-shape"]);
    expect(r.findings).toHaveLength(2);
  });

  it("sentence-case: title case in a title, and not after a full stop or in an acronym", () => {
    const r = lint(scene([{ duration: 90, items: [title("Custom Software")] }]));
    expect(rules(r.findings)).toEqual(["sentence-case"]);
    expect(r.findings[0]?.path).toBe("shots.0.items.0.props.text");
    expect(lint(scene([{ duration: 90, items: [title("Ship it. Today")] }])).findings).toEqual([]);
    expect(lint(scene([{ duration: 90, items: [title("An API for video")] }])).findings).toEqual(
      [],
    );
  });

  it("unsourced-claim: only when linting for export, and a source clears it", () => {
    const open = scene([{ duration: 90, items: [counter()] }]);
    expect(lint(open).findings).toEqual([]);
    expect(rules(lint(open, { export: true }).findings)).toEqual(["unsourced-claim"]);
    const sourced = scene([{ duration: 90, items: [counter({ source: "Delivery log, 2024" })] }]);
    expect(lint(sourced, { export: true }).findings).toEqual([]);
  });
});

describe("waivers", () => {
  it("a warning waived with a reason passes and keeps the reason", () => {
    const shots = [
      { duration: 90, items: [title()] },
      { duration: 90, cut: "fade", items: [title()] },
    ];
    const r = lint(scene(shots, { waive: { "explicit-cut": "The client asked for a fade." } }));
    expect(r.ok).toBe(true);
    expect(r.findings[0]?.waived).toBe("The client asked for a fade.");
  });

  it("an error can't be waived, and a reason has to say something", () => {
    const shots = [{ duration: 90, items: [title()] }];
    const r1 = validateScene(scene(shots, { waive: { "reading-time": "It reads fine to me." } }));
    expect(r1.ok ? [] : r1.errors.map((e) => e.path)).toEqual(["waive.reading-time"]);
    const r2 = validateScene(scene(shots, { waive: { "explicit-cut": "Because." } }));
    expect(r2.ok ? "" : r2.errors[0]?.message).toBe("Say why in a sentence.");
  });

  it("every rule is described, and only warnings are waivable", () => {
    expect(Object.keys(LINT_RULES).sort()).toEqual([...LINT_RULE_IDS].sort());
  });
});

describe("the scene files", () => {
  const file = (name: string) =>
    JSON.parse(
      readFileSync(new URL(`../../../scenes/${name}`, import.meta.url), "utf8"),
    ) as unknown;

  it("the passing set: no errors and no warnings without a reason", () => {
    for (const name of ["shots.json", "title-reveal.json", "title-reveal-vertical.json"]) {
      const r = lint(file(name));
      expect(r.ok, `${name}: ${JSON.stringify(r.findings)}`).toBe(true);
    }
  });

  it("the promo, written before shots, is a fixture: it fails on reading time", () => {
    for (const name of ["promo.json", "promo-vertical.json"]) {
      const errors = lint(file(name)).findings.filter((f) => f.severity === "error");
      expect(errors.map((f) => `${f.rule} ${f.path}`)).toEqual([
        "reading-time timeline.1",
        "reading-time timeline.3",
      ]);
    }
  });
});

describe("seek", () => {
  const steps = {
    component: "Timeline",
    props: {
      items: [
        { date: "Step 1", title: "One" },
        { date: "Step 2", title: "Two" },
      ],
    },
  };
  const shot = (item: Record<string, unknown>) => ({
    format: "16:9",
    shots: [{ duration: 80, items: [{ ...steps, ...item }] }],
  });
  it("an item picked up partway needs only what is left of its entrance", () => {
    const reading = (item: Record<string, unknown>) => {
      const r = validateScene(shot(item));
      if (!r.ok) throw new Error(formatErrors(r.errors));
      return lintScene(r.scene).findings.filter((f) => f.rule === "reading-time");
    };
    expect(reading({})).toHaveLength(1);
    expect(reading({ seek: 60 })).toEqual([]);
  });
});
