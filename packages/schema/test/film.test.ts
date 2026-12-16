import { describe, expect, it } from "vitest";
import {
  cameraAt,
  pathAt,
  countedText,
  filmCues,
  filmFrames,
  filmTimeline,
  filmSize,
  validateFilm,
  scriptProblem,
  type FilmFacts,
} from "../src/film.js";
import { describeFilm } from "../src/describe.js";

const facts: FilmFacts = {
  reference: "example",
  colors: ["#ffffff", "#ff5e1f", "#262626"],
  fonts: [{ family: "Bureau", weights: [400, 500] }],
  radii: [6, 16],
  easings: ["cubic-bezier(0.19, 1, 0.22, 1)", "ease-out"],
  files: ["images/globe.png", "svgs/01-40x40.svg"],
  components: ["card-ax1"],
  parts: {
    "card-ax1": {
      fields: ["Your email"],
      buttons: ["Start deploying"],
      lines: ["Queued", "Deployed"],
    },
  },
  text: "Region: Earth\nOne smart network for workloads + security — close to users.\nQueued Deployed",
};

const text = (t: string, extra: Record<string, unknown> = {}) => ({
  type: "text",
  text: t,
  font: { family: "Bureau", size: 96, weight: 500 },
  color: "#262626",
  ...extra,
});

const film = (over: Record<string, unknown> = {}) => ({
  kind: "film",
  concept: { idea: "A deploy goes from queued to deployed", structure: "before-after" },
  reference: "example",
  motion: { ease: "cubic-bezier(.19,1,.22,1)" },
  scenes: [
    {
      id: "one",
      duration: 120,
      children: [
        text("Region: Earth"),
        {
          type: "box",
          id: "card",
          frame: { x: 100, y: 700, w: 400, h: 200 },
          fill: "#ff5e1f",
          radius: 6,
          children: [],
        },
      ],
      transition: { kind: "grow", from: "card" },
    },
    {
      id: "two",
      duration: 100,
      fill: "#ff5e1f",
      children: [text("Queued", { steps: [{ at: 40, text: "Deployed", color: "#ffffff" }] })],
    },
  ],
  ...over,
});

describe("a film in words", () => {
  it("tells each scene in the order things happen, and each handoff with its own frames", () => {
    const r = validateFilm(film(), facts);
    if (!r.ok) throw new Error("the film should be valid");
    expect(describeFilm(r.film)).toEqual([
      {
        id: "one",
        index: 0,
        from: 0,
        to: 78,
        lines: ['"Region: Earth" enters.'],
        handoff: {
          kind: "grow",
          from: 78,
          to: 120,
          line: 'The box "card" grows until it is the whole frame into "two".',
        },
      },
      {
        id: "two",
        index: 1,
        from: 78,
        to: 178,
        lines: ['"Queued" enters.', '"Queued" swaps to "Deployed".'],
        handoff: null,
      },
    ]);
  });

  it("names what each line is about, so the lines of two things can be read mixed", () => {
    const scenes = (film().scenes as Record<string, unknown>[]).slice(0, 1);
    const r = validateFilm(
      film({
        scenes: [
          ...scenes,
          {
            id: "two",
            transition: { kind: "push" },
            duration: 100,
            children: [
              {
                type: "component",
                component: "card-ax1",
                acts: [
                  { do: "type", at: 10, field: "Your email", text: "close to users" },
                  { do: "press", at: 50, button: "Start" },
                ],
              },
            ],
          },
          { id: "end", duration: 60, children: [text("Region: Earth")] },
        ],
      }),
      facts,
    );
    if (!r.ok) throw new Error(r.errors.map((e) => e.message).join("\n"));
    expect(describeFilm(r.film)[1]?.lines).toEqual([
      "The component card-ax1 enters.",
      '"close to users" is typed into the component\'s field "Your email".',
      'The component\'s button "Start" is pressed by a pointer.',
    ]);
  });
});

describe("sketches", () => {
  const one = (over: Record<string, unknown> = {}) =>
    film({
      scenes: [
        {
          id: "moment",
          duration: 120,
          children: [text("Queued", { steps: [{ at: 40, text: "Deployed" }] })],
        },
      ],
      ...over,
    });

  it("are one or two scenes of a film, which a film itself can't be", () => {
    expect(validateFilm(one(), facts).ok).toBe(false);
    const r = validateFilm(one(), facts, "sketch");
    if (!r.ok) throw new Error(r.errors.map((e) => e.message).join("\n"));
    expect(filmTimeline(r.film).duration).toBe(120);
    expect(describeFilm(r.film)).toHaveLength(1);
    expect(filmFrames(r.film).some((f) => f.label === "moment at rest")).toBe(true);
    // Two scenes hand off like a film's.
    expect(validateFilm(film(), facts, "sketch").ok).toBe(true);
    const three = [...(film().scenes as Record<string, unknown>[])];
    three.splice(1, 0, { ...three[0], id: "middle" });
    expect(validateFilm(film({ scenes: three }), facts, "sketch").ok).toBe(false);
  });

  it("run six seconds at most, without music, and still say only what the page says", () => {
    const long = validateFilm(
      one({ scenes: [{ id: "moment", duration: 200, children: [text("Queued")] }] }),
      facts,
      "sketch",
    );
    expect(long.ok ? [] : long.errors.map((e) => e.message)).toEqual([
      "A sketch runs 6 seconds at most: this one is 6.7 s. Show one moment of the film, not the film.",
    ]);
    const music = validateFilm(one({ sound: { music: "/tmp/track.mp3" } }), facts, "sketch");
    expect(music.ok ? [] : music.errors.map((e) => e.path)).toEqual(["sound.music"]);
    const invented = validateFilm(
      one({ scenes: [{ id: "moment", duration: 90, children: [text("Ten times faster")] }] }),
      facts,
      "sketch",
    );
    expect(invented.ok).toBe(false);
  });

  it("show their style once, where a film shows it several times", () => {
    const still = one({
      style: "kinetic",
      scenes: [{ id: "moment", duration: 90, children: [text("Queued")] }],
    });
    const r = validateFilm(still, facts, "sketch");
    expect(r.ok ? [] : r.errors.map((e) => e.message)).toEqual([
      "A kinetic sketch is words moving: a text entering byWord or swapping steps.",
    ]);
    // One word swapping is enough for a sketch; a film needs three and a cut on the beat.
    expect(validateFilm(one({ style: "kinetic" }), facts, "sketch").ok).toBe(true);
  });
});

describe("films", () => {
  it("overlap their scenes by the transition between them", () => {
    const r = validateFilm(film(), facts);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const { spans, duration } = filmTimeline(r.film);
    expect(spans.map((s) => [s.start, s.end])).toEqual([
      [0, 120],
      [78, 178],
    ]);
    expect(duration).toBe(178);
    expect(filmFrames(r.film).map((f) => f.label)).toEqual([
      "one at rest",
      "one grows into the next scene",
      'two: "Deployed" swapped in',
      "two at rest",
    ]);
  });

  it("show on the sheet each word that swaps, enters late or leaves", () => {
    const r = validateFilm(
      film({
        scenes: [
          {
            id: "words",
            duration: 120,
            children: [
              text("Queued", { exit: 40 }),
              text("Deployed", { enter: { at: 44 }, steps: [{ at: 80, text: "Queued" }] }),
            ],
            transition: { kind: "push", direction: "left", duration: 20 },
          },
          { id: "end", duration: 60, children: [text("Region: Earth")] },
        ],
      }),
      facts,
    );
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    const labels = filmFrames(r.film).map((f) => f.label);
    expect(labels).toEqual(
      expect.arrayContaining([
        'words: "Queued" leaving',
        'words: "Deployed" entering',
        'words: "Queued" swapped in',
      ]),
    );
  });

  it("say only what the page says, in its colors, faces, corners and curves", () => {
    const r = validateFilm(
      film({
        motion: { ease: "cubic-bezier(0.5, 0, 0.5, 1)" },
        scenes: [
          {
            id: "one",
            duration: 120,
            fill: "#00ff00",
            children: [
              text("The fastest network on Earth"),
              text("Region: Earth", { font: { family: "Inter", size: 96 } }),
              {
                type: "box",
                id: "card",
                frame: { x: 0, y: 0, w: 10, h: 10 },
                radius: 9,
                children: [],
              },
              { type: "image", src: "images/missing.png" },
            ],
            transition: { kind: "scroll" },
          },
          {
            id: "two",
            duration: 100,
            children: [
              text("Region: Earth", { font: { family: "Bureau", size: 96, weight: 700 } }),
            ],
          },
        ],
      }),
      facts,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    const paths = r.errors.map((e) => e.path);
    expect(paths).toEqual(
      expect.arrayContaining([
        "motion.ease",
        "scenes.0.fill",
        "scenes.0.children.0.text",
        "scenes.0.children.1.font.family",
        "scenes.0.children.2.radius",
        "scenes.0.children.3.src",
        "scenes.1.children.0.font.weight",
      ]),
    );
  });

  it("hand off between every two scenes, through boxes that exist", () => {
    const cut = film();
    const [first, second] = cut.scenes as Record<string, unknown>[];
    const noHandoff = validateFilm({
      ...cut,
      scenes: [{ ...first, transition: undefined }, second],
    });
    expect(noHandoff.ok).toBe(false);
    const ghost = validateFilm({
      ...cut,
      scenes: [{ ...first, transition: { kind: "morph", from: "card", to: "nope" } }, second],
    });
    expect(!ghost.ok && ghost.errors.map((e) => e.path)).toEqual(["scenes.0.transition.to"]);
  });

  it("move an element along its path, each move from where the last one left it", () => {
    const path = [
      { at: 10, x: 200, y: 100, duration: 20 },
      { at: 40, x: 200, y: 300, scale: 0.8, duration: 10 },
    ];
    expect(pathAt(path, 0)).toEqual({ x: 0, y: 0, scale: 1 });
    expect(pathAt(path, 20)).toEqual({ x: 100, y: 50, scale: 1 });
    expect(pathAt(path, 30)).toEqual({ x: 200, y: 100, scale: 1 });
    expect(pathAt(path, 45)).toMatchObject({ x: 200, y: 200, scale: 0.9 });
    expect(pathAt(path, 90)).toMatchObject({ x: 200, y: 300, scale: 0.8 });
    expect(pathAt(undefined, 90)).toEqual({ x: 0, y: 0, scale: 1 });
  });

  it("show where a path arrives on the sheet, and sound its clicks as presses", () => {
    const f = validateFilm(
      film({
        scenes: [
          {
            id: "one",
            duration: 120,
            children: [
              {
                type: "image",
                src: "svgs/01-40x40.svg",
                frame: { x: 100, y: 100, w: 40, h: 40 },
                path: [
                  { at: 20, x: 200, y: 50, duration: 20 },
                  { at: 40, x: 200, y: 50, scale: 0.85, duration: 5 },
                  { at: 45, x: 200, y: 50, scale: 1, duration: 5 },
                ],
              },
            ],
            transition: { kind: "push" },
          },
          { id: "two", duration: 60, children: [text("Region: Earth")] },
        ],
      }),
      facts,
    );
    if (!f.ok) throw new Error(JSON.stringify(f.errors));
    const frames = filmFrames(f.film);
    expect(frames.filter((s) => s.label.includes("arrives")).map((s) => s.frame)).toEqual([40]);
    expect(frames.find((s) => s.label.endsWith("at rest"))?.frame).toBeGreaterThanOrEqual(54);
    expect(
      filmCues(f.film)
        .filter((c) => c.kind === "press")
        .map((c) => c.start),
    ).toEqual([40]);
  });

  it("check a spin and a swap against the component's lines, and show the swap on the sheet", () => {
    const withActs = (acts: unknown[]) =>
      validateFilm(
        film({
          scenes: [
            {
              id: "one",
              duration: 90,
              children: [{ type: "component", component: "card-ax1", acts }],
              transition: { kind: "push" },
            },
            { id: "two", duration: 60, children: [text("Region: Earth")] },
          ],
        }),
        {
          ...facts,
          parts: { "card-ax1": { fields: [], buttons: [], lines: ["Queued", "Deployed"] } },
        },
      );
    const ok = withActs([
      { do: "spin", at: 0, near: "Queued" },
      { do: "swap", at: 20, to: "Deployed", near: "Queued" },
    ]);
    if (!ok.ok) throw new Error(JSON.stringify(ok.errors));
    expect(filmFrames(ok.film).map((s) => s.label)).toContain(
      'one: "Queued" changed to "Deployed"',
    );
    expect(filmFrames(ok.film).find((s) => s.label.includes("changed"))?.frame).toBe(32);
    const bad = withActs([{ do: "swap", at: 20, to: "Live" }]);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors[0]?.message).toMatch(/no line "Live"/);
  });

  it("give a phone a frame, and scroll a component to one of its lines", () => {
    const one = (children: unknown[]) =>
      validateFilm(
        film({
          scenes: [
            { id: "one", duration: 90, children, transition: { kind: "push" } },
            { id: "two", duration: 60, children: [text("Region: Earth")] },
          ],
        }),
        facts,
      );
    const screen = {
      type: "component",
      component: "card-ax1",
      acts: [{ do: "scroll", at: 10, to: "Queued" }],
    };
    const ok = one([
      {
        type: "box",
        device: { model: "iphone" },
        frame: { x: 700, y: 60, w: 460, h: 950 },
        children: [screen],
      },
    ]);
    if (!ok.ok) throw new Error(JSON.stringify(ok.errors));
    const phone = ok.film.scenes[0]?.children[0];
    expect(phone?.type === "box" && phone.device).toEqual({ model: "iphone", island: true });
    expect(filmFrames(ok.film).map((s) => s.label)).toContain('one: scrolled to "Queued"');
    const bad = one([{ type: "box", device: { model: "iphone" }, children: [screen] }]);
    expect(!bad.ok && bad.errors.map((e) => e.message).join(" ")).toMatch(/A phone needs a frame/);
    const lost = one([
      { type: "component", component: "card-ax1", acts: [{ do: "scroll", at: 10, to: "Nowhere" }] },
    ]);
    expect(lost.ok).toBe(false);
  });

  it("move the camera from where it was, and keep it still while a morph or grow carries a box", () => {
    const shots = [
      { at: 10, duration: 20, scale: 2, focus: { x: 400, y: 300 } },
      { at: 60, duration: 20, scale: 1, focus: { x: 960, y: 540 } },
    ];
    expect(cameraAt(shots, 0)).toMatchObject({ scale: 1, x: 960, y: 540 });
    expect(cameraAt(shots, 30)).toMatchObject({ scale: 2, x: 400, y: 300 });
    expect(cameraAt(shots, 70)).toMatchObject({ scale: 1.5, x: 680, y: 420 });

    const base = film();
    const [first, second] = base.scenes as Record<string, unknown>[];
    // "two" arrives by a grow: its camera waits for the handoff to land.
    const early = validateFilm(
      { ...base, scenes: [first, { ...second, camera: [{ at: 0, scale: 1.4 }] }] },
      facts,
    );
    expect(!early.ok && early.errors.map((e) => e.path)).toEqual(["scenes.1.camera"]);
    // "one" leaves by a grow: its camera is back at 1 before it starts.
    const held = validateFilm(
      { ...base, scenes: [{ ...first, camera: [{ at: 10, scale: 1.4 }] }, second] },
      facts,
    );
    expect(!held.ok && held.errors.map((e) => e.path)).toEqual(["scenes.0.camera"]);
    const back = validateFilm(
      {
        ...base,
        scenes: [
          {
            ...first,
            camera: [
              { at: 0, duration: 20, scale: 1.4 },
              { at: 30, duration: 20, scale: 1 },
            ],
          },
          { ...second, camera: [{ at: 50, scale: 1.4 }] },
        ],
      },
      facts,
    );
    expect(back.ok).toBe(true);
  });

  it("type the page's words into a component's own fields and press its own buttons", () => {
    const withActs = (acts: unknown[]) =>
      film({
        scenes: [
          ...(film().scenes as Record<string, unknown>[]).slice(0, 1),
          {
            id: "two",
            transition: { kind: "push" },
            duration: 100,
            children: [{ type: "component", component: "card-ax1", acts }],
          },
          { id: "end", duration: 60, children: [text("Region: Earth")] },
        ],
      });
    expect(
      validateFilm(
        withActs([
          { do: "type", at: 10, field: "Your email", text: "close to users" },
          { do: "press", at: 50, button: "Start" },
        ]),
        facts,
      ).ok,
    ).toBe(true);
    const wrong = validateFilm(
      withActs([
        { do: "type", at: 10, field: "Name", text: "hello@ours.com" },
        { do: "press", at: 50, button: "Buy now" },
      ]),
      facts,
    );
    expect(!wrong.ok && wrong.errors.map((e) => e.path)).toEqual([
      "scenes.1.children.0.acts.0.text",
      "scenes.1.children.0.acts.0.field",
      "scenes.1.children.0.acts.1.button",
    ]);
  });

  it("write out a component's own lines, build it, and hand off by zoom, cover or iris", () => {
    const base = film();
    const [first] = base.scenes as Record<string, unknown>[];
    const scene = (transition: unknown, acts: unknown[]) =>
      film({
        scenes: [
          { ...first, transition },
          {
            id: "two",
            duration: 100,
            children: [{ type: "component", component: "card-ax1", acts }],
          },
        ],
      });
    for (const kind of ["zoom", "cover", "iris"]) {
      expect(
        validateFilm(
          scene({ kind }, [
            { do: "build", at: 0 },
            { do: "write", at: 20, text: "Queued" },
          ]),
          facts,
        ).ok,
      ).toBe(true);
    }
    const wrong = validateFilm(
      scene({ kind: "zoom" }, [{ do: "write", at: 20, text: "Shipped" }]),
      facts,
    );
    expect(!wrong.ok && wrong.errors.map((e) => e.path)).toEqual([
      "scenes.1.children.0.acts.0.text",
    ]);
  });

  it("count a figure up in its own format, and only a text that has one", () => {
    expect(countedText("85,000+ companies", 0)).toBe("0+ companies");
    expect(countedText("85,000+ companies", 0.5)).toBe("42,500+ companies");
    expect(countedText("growing 3.2x faster", 1)).toBe("growing 3.2x faster");
    expect(countedText("growing 3.2x faster", 0.5)).toBe("growing 1.6x faster");
    const base = film();
    const [first, second] = base.scenes as Record<string, unknown>[];
    const counted = validateFilm(
      {
        ...base,
        scenes: [{ ...first, children: [text("Region: Earth", { count: { at: 0 } })] }, second],
      },
      facts,
    );
    expect(!counted.ok && counted.errors.map((e) => e.path)).toContain("scenes.0.children.0.count");
  });

  it("respell a component's line in other capitals, never in other words", () => {
    const one = (respell: unknown[]) =>
      validateFilm(
        film({
          scenes: [
            {
              id: "one",
              duration: 90,
              children: [
                {
                  type: "component",
                  component: "card-ax1",
                  respell,
                  acts: [{ do: "lift", at: 20, line: "Queued" }],
                },
              ],
              transition: { kind: "push" },
            },
            { id: "two", duration: 60, children: [text("Region: Earth")] },
          ],
        }),
        facts,
      );
    expect(one([{ line: "Queued", as: "QUEUED" }]).ok).toBe(true);
    const words = one([{ line: "Queued", as: "Started" }]);
    expect(!words.ok && words.errors.map((e) => e.message).join(" ")).toMatch(/capitals only/);
    expect(one([{ line: "Nowhere", as: "NOWHERE" }]).ok).toBe(false);
  });

  it("sound each key with its letter, never faster than a typist", () => {
    const keys = (line: string, duration: number) => {
      const r = validateFilm(
        film({
          scenes: [
            {
              id: "one",
              duration: 90,
              children: [
                {
                  type: "component",
                  component: "card-ax1",
                  acts: [{ do: "write", at: 10, text: line, duration }],
                },
              ],
              transition: { kind: "push" },
            },
            { id: "two", duration: 60, children: [text("Region: Earth")] },
          ],
        }),
        facts,
      );
      if (!r.ok) throw new Error(JSON.stringify(r.errors));
      return filmCues(r.film)
        .filter((c) => c.kind === "key")
        .map((c) => c.start);
    };
    // Slow writing: one key per letter, on the frame the renderer shows it.
    expect(keys("Queued", 30)).toEqual([13, 18, 23, 28, 33, 38]);
    // Fast writing: every other frame at most, from the first letter to the last.
    const fast = keys("Queued", 6);
    expect(fast[0]).toBe(11);
    expect(fast.at(-1)).toBe(16);
    expect(fast.slice(1).every((f, i) => f - (fast[i] ?? 0) >= 1)).toBe(true);
    expect(fast.slice(1, -1).every((f, i) => f - (fast[i] ?? 0) >= 2)).toBe(true);
  });

  it("mark the soundtrack on what the film does", () => {
    const base = film();
    const [first] = base.scenes as Record<string, unknown>[];
    const r = validateFilm(
      {
        ...base,
        scenes: [
          {
            ...first,
            children: [text("Region: Earth", { enter: { at: 0, scale: 1.6, duration: 20 } })],
            transition: { kind: "zoom", duration: 30 },
          },
          {
            id: "two",
            transition: { kind: "push" },
            duration: 100,
            children: [
              {
                type: "component",
                component: "card-ax1",
                acts: [
                  { do: "write", at: 10, text: "Queued" },
                  { do: "press", at: 60, button: "Start deploying" },
                ],
              },
            ],
          },
          { id: "end", duration: 60, children: [text("Region: Earth")] },
        ],
      },
      facts,
    );
    if (!r.ok) throw new Error("invalid");
    const cues = filmCues(r.film);
    const kinds = (k: string) => cues.filter((c) => c.kind === k);
    expect(kinds("land")).toEqual([
      { kind: "land", start: 0, end: 20, first: true, word: 0, byWord: false, scene: "one" },
    ]);
    expect(kinds("handoff")).toHaveLength(2);
    expect(kinds("key")).toHaveLength("Queued".length);
    expect(kinds("press")).toHaveLength(1);
    expect(r.film.sound).toEqual({ effects: true });
    const music = validateFilm({ ...base, sound: { music: "/music/track.pdf" } }, facts);
    expect(!music.ok && music.errors.map((e) => e.path)).toEqual(["sound.music"]);
  });

  it("frame a film in its format", () => {
    expect(filmSize({ format: "9:16" })).toEqual({ width: 1080, height: 1920 });
    expect(filmSize({})).toEqual({ width: 1920, height: 1080 });
    // A focus left out is the middle of the format's frame.
    const shots = [{ at: 0, duration: 10, scale: 2 }];
    expect(cameraAt(shots, 5, (t) => t, { width: 1080, height: 1920 })).toEqual({
      scale: 1.5,
      x: 540,
      y: 960,
    });
    const vertical = validateFilm({ ...film(), format: "9:16" }, facts);
    expect(vertical.ok && vertical.film.format).toBe("9:16");
  });

  it("hold a film to the rules of its style", () => {
    const paths = (over: Record<string, unknown>, f: FilmFacts = facts) => {
      const r = validateFilm({ ...film(), ...over }, f);
      return r.ok ? [] : r.errors.map((e) => e.message);
    };
    expect(paths({ style: "promo" })).toEqual([]);
    // The base film has a 100-frame scene and a 30-frame entrance: editorial wants both slower.
    expect(
      paths({ style: "editorial", motion: { ease: "ease-out", enter: { duration: 20 } } }),
    ).toEqual([expect.stringContaining("Editorial entrances")]);
    expect(paths({ style: "kinetic" }).join(" ")).toMatch(/at least three texts/);
    expect(paths({ style: "tour" }).join(" ")).toMatch(/typed into, pressed or changed/);
    expect(paths({ style: "terminal" }).join(" ")).toMatch(/no monospace face/);
    const mono = {
      ...facts,
      fonts: [...facts.fonts, { family: "Bureau Mono", weights: [400, 400] as [number, number] }],
    };
    expect(paths({ style: "terminal" }, mono).join(" ")).not.toMatch(/no monospace face/);
  });

  it("refuse a film of type alone, in any style", () => {
    const words = (id: string) => ({
      id,
      duration: 60,
      children: [text("Region: Earth")],
      transition: { kind: "push" },
    });
    const scenes = ["a", "b", "c", "d"].map(words);
    delete (scenes[3] as { transition?: unknown }).transition;
    const r = validateFilm({ ...film(), scenes }, facts);
    expect(!r.ok && r.errors.map((e) => e.message).join(" ")).toMatch(/carry a film/);
  });

  it("carry a component on screen on both sides of a handoff across it, never cut away", () => {
    const card = (id: string, x: number) => ({
      type: "box",
      id,
      frame: { x, y: 300, w: 600, h: 400 },
      children: [{ type: "component", component: "card-ax1" }],
    });
    const scenes = (transition: Record<string, unknown>) => [
      { id: "one", duration: 100, children: [card("card-a", 100)], transition },
      { id: "two", duration: 100, children: [card("card-b", 1200), text("Region: Earth")] },
    ];
    const cut = validateFilm({ ...film(), scenes: scenes({ kind: "push" }) }, facts);
    expect(!cut.ok && cut.errors.map((e) => e.message).join(" ")).toMatch(
      /carries the film across/,
    );
    const carried = validateFilm(
      { ...film(), scenes: scenes({ kind: "morph", from: "card-a", to: "card-b" }) },
      facts,
    );
    expect(carried.ok || carried.errors.map((e) => e.message).join(" ")).not.toMatch(
      /carries the film across/,
    );
  });

  it("take what the page moves on its own as acting, when no component is in the film", () => {
    const scene = (id: string, child: unknown) => ({
      id,
      duration: 60,
      children: [child, text("Region: Earth")],
      transition: { kind: "push" },
    });
    const picture = { type: "image", src: "images/globe.png" };
    const sky = { type: "video", src: "videos/sky.mp4" };
    const withVideo = { ...facts, files: [...facts.files, "videos/sky.mp4"] };
    const still = ["a", "b", "c", "d"].map((id) => scene(id, picture));
    delete (still[3] as { transition?: unknown }).transition;
    const r = validateFilm({ ...film(), scenes: still }, withVideo);
    expect(!r.ok && r.errors.map((e) => e.message).join(" ")).toMatch(/has to act/);
    const moving = [scene("a", sky), ...still.slice(1)];
    const m = validateFilm({ ...film(), scenes: moving }, withVideo);
    expect(m.ok || m.errors.map((e) => e.message).join(" ")).not.toMatch(/has to act/);
  });

  it("refuse a paragraph, and a quote without the face of who says it", () => {
    const long = "One smart network for workloads + security — close to users. ".repeat(3).trim();
    const wall = film();
    const [, w1] = wall.scenes as { children: unknown[] }[];
    if (w1) w1.children = [text(long)];
    const r = validateFilm(wall, { ...facts, text: facts.text + "\n" + long });
    expect(!r.ok && r.errors.map((e) => e.message).join(" ")).toMatch(/not a paragraph/);

    const quoted = {
      ...facts,
      quotes: [{ text: facts.text, name: "Ada", face: "images/globe.png" }],
    };
    const bare = film();
    const [, b1] = bare.scenes as { children: unknown[] }[];
    if (b1) b1.children = [text("One smart network for workloads + security")];
    const without = validateFilm(bare, quoted);
    expect(!without.ok && without.errors.map((e) => e.message).join(" ")).toMatch(/Ada's quote/);
    b1?.children.push({
      type: "image",
      src: "images/globe.png",
      frame: { x: 100, y: 100, w: 80, h: 80 },
    });
    expect(validateFilm(bare, quoted).ok).toBe(true);
  });

  it("edit, add and lift a component's own lines, take it apart, and show each on the sheet", () => {
    const comp = (acts: unknown[]) =>
      film({
        scenes: [
          {
            id: "one",
            duration: 150,
            children: [{ type: "component", component: "card-ax1", acts }],
            transition: { kind: "push", direction: "left", duration: 20 },
          },
          { id: "two", duration: 60, children: [text("Region: Earth")] },
        ],
      });
    const r = validateFilm(
      comp([
        { do: "add", at: 10, line: "Queued" },
        { do: "lift", at: 30, line: "Queued", until: 60 },
        { do: "edit", at: 80, line: "Queued", to: "Deployed" },
        { do: "explode", at: 30, duration: 60 },
      ]),
      facts,
    );
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    const labels = filmFrames(r.film).map((f) => f.label);
    expect(labels).toEqual(
      expect.arrayContaining([
        'one: "Queued" added',
        'one: "Queued" lifted out',
        'one: "Queued" edited to "Deployed"',
        "one: card-ax1 taken apart",
      ]),
    );
    const bad = validateFilm(
      comp([
        { do: "edit", at: 10, line: "Queued", to: "Shipped" },
        { do: "lift", at: 30, line: "Nowhere" },
      ]),
      facts,
    );
    expect(bad.ok).toBe(false);
    if (bad.ok) return;
    expect(bad.errors.map((e) => e.path)).toEqual([
      "scenes.0.children.0.acts.0.to",
      "scenes.0.children.0.acts.1.line",
    ]);
  });

  it("tell what the concept says: a film of the number has a figure counting", () => {
    const scene = (id: string) => ({
      id,
      duration: 60,
      children: [text("Region: Earth"), { type: "image", src: "images/globe.png" }],
      transition: { kind: "push", direction: "left", duration: 12 },
    });
    const r = validateFilm(
      film({
        concept: { idea: "One network close to every user", structure: "the-number" },
        scenes: [scene("a"), scene("b"), scene("c"), { ...scene("d"), transition: undefined }],
      }),
      facts,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.map((e) => e.path)).toContain("concept.structure");
  });

  it("move a row, fill a wall, show a video through words and turn words into a line", () => {
    const r = validateFilm(
      film({
        scenes: [
          {
            id: "one",
            duration: 150,
            children: [
              text("Deployed", {
                frame: { x: 100, y: 100, w: 800, h: 200 },
                becomes: { id: "card", line: "Deployed", at: 20 },
              }),
              {
                type: "component",
                id: "card",
                component: "card-ax1",
                acts: [{ do: "move", at: 60, line: "Queued", to: "Deployed" }],
              },
            ],
            transition: { kind: "push", direction: "left", duration: 20 },
          },
          {
            id: "two",
            duration: 60,
            children: [
              text("Region: Earth", {
                frame: { x: 100, y: 100, w: 1600, h: 300 },
                through: "images/globe.png",
              }),
              {
                type: "wall",
                frame: { x: 0, y: 400, w: 1920, h: 600 },
                items: ["card-ax1", "images/globe.png", "card-ax1", "images/globe.png"],
                cell: { w: 400, h: 260 },
              },
            ],
          },
        ],
      }),
      facts,
    );
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    const labels = filmFrames(r.film).map((f) => f.label);
    expect(labels).toEqual(
      expect.arrayContaining([
        'one: "Queued" moved to "Deployed"',
        'one: "Deployed" becoming "Deployed"',
      ]),
    );
    const bad = validateFilm(
      film({
        scenes: [
          {
            id: "one",
            duration: 100,
            children: [
              text("Deployed", { becomes: { id: "nothing", line: "Deployed", at: 20 } }),
              text("Queued", { through: "videos/none.mp4", byWord: 4 }),
              {
                type: "wall",
                items: ["card-ax9", "images/globe.png", "a/b.png", "card-ax1"],
                cell: { w: 200, h: 200 },
              },
            ],
            transition: { kind: "push", direction: "left", duration: 20 },
          },
          { id: "two", duration: 60, children: [text("Region: Earth")] },
        ],
      }),
      facts,
    );
    expect(bad.ok).toBe(false);
    if (bad.ok) return;
    expect(bad.errors.map((e) => e.path)).toEqual([
      "scenes.0.children.0.frame",
      "scenes.0.children.0.becomes.id",
      "scenes.0.children.1.through",
      "scenes.0.children.1.frame",
      "scenes.0.children.1.through",
      "scenes.0.children.2.frame",
      "scenes.0.children.2.items.0",
      "scenes.0.children.2.items.2",
    ]);
  });
});

describe("scripts", () => {
  it("runs the same on every frame, or is refused before it runs", () => {
    expect(scriptProblem("$.set($.root, { opacity: t });")).toBeNull();
    expect(
      scriptProblem("const k = $.span(10, 30); $.set($.text('Queued'), { scale: 1 + 0.1 * k });"),
    ).toBeNull();
    expect(scriptProblem("$.set($.root, { opacity: Math.random() });")).toContain('"random"');
    expect(scriptProblem("$.set($.root, { opacity: Date.now() % 2 });")).toContain('"Date"');
    expect(scriptProblem("document.body.remove();")).toContain('"document"');
    expect(scriptProblem("fetch('https://example.com');")).toContain('"fetch"');
    expect(scriptProblem("while (true) {}")).toContain('"while"');
    expect(scriptProblem("$.set($.root, {")).toContain("doesn't compile");
  });
});

describe("touch", () => {
  const onPhone = (press: Record<string, unknown>) =>
    film({
      scenes: [
        {
          id: "one",
          duration: 120,
          children: [
            {
              type: "box",
              id: "phone",
              frame: { x: 760, y: 140, w: 388, h: 800 },
              device: { model: "iphone", island: false },
              children: [
                {
                  type: "component",
                  id: "screen",
                  component: "card-ax1",
                  frame: { x: 0, y: 0, w: 366, h: 780 },
                  acts: [{ do: "press", at: 40, button: "Start deploying", ...press }],
                },
              ],
            },
          ],
        },
        film().scenes[1],
      ],
    });
  const touched = (r: ReturnType<typeof validateFilm>) =>
    r.ok ? [] : r.errors.filter((e) => e.message.includes("touched, not clicked"));

  it("a phone is tapped, never reached by a mouse pointer", () => {
    expect(touched(validateFilm(onPhone({}), facts))).toMatchObject([
      { path: "scenes.0.children.0.children.0.acts.0.cursor" },
    ]);
    expect(touched(validateFilm(onPhone({ cursor: false }), facts))).toEqual([]);
  });
});

describe("script words", () => {
  it("only names the script reaches for are barred, not words it says or keys it sets", () => {
    expect(scriptProblem("$.set($.root, { top: `${4 * t}px`, inset: 'auto' });")).toBeNull();
    expect(
      scriptProblem("const s = $.text('self-serve'); $.set(s, { opacity: t }); // top"),
    ).toBeNull();
    expect(
      scriptProblem("const b = $.box($.root); $.set($.root, { translate: `0 ${b.top}px` });"),
    ).toBeNull();
    expect(scriptProblem("$.set($.root, { opacity: `${top.length}` });")).toContain('"top"');
    expect(scriptProblem("$.set($.root, { opacity: self.x });")).toContain('"self"');
    // A way out of the kit is barred however it is written.
    expect(scriptProblem("$['constructor'];")).toContain('"constructor"');
    expect(scriptProblem("$.root.constructor;")).toContain('"constructor"');
  });
});

describe("ink on a ground", () => {
  const inks: FilmFacts = {
    ...facts,
    pairs: [
      { text: "#ffffff", ground: "#ff5e1f", chars: 1800 },
      { text: "#262626", ground: "#ff5e1f", chars: 60 },
      { text: "#262626", ground: "#ffffff", chars: 1700 },
      { text: "#ffffff", ground: "media:images/globe.png", chars: 200 },
    ],
  };
  const inkErrors = (f: Record<string, unknown>) => {
    const r = validateFilm(f, inks, "sketch");
    return r.ok ? [] : r.errors.filter((e) => e.message.includes("ink")).map((e) => e.path);
  };

  it("refuses an ink the page never sets on that ground", () => {
    // The page writes white on its orange: dark text on orange is refused, its white step is not.
    expect(inkErrors(film())).toEqual(["scenes.1.children.0.color"]);
  });

  it("keeps the page's own ink, and an ink the page uses only a little", () => {
    const white = film();
    const scenes = white.scenes as { children: Record<string, unknown>[] }[];
    (scenes[1] as { children: Record<string, unknown>[] }).children[0] = text("Queued", {
      color: "#ffffff",
    });
    expect(inkErrors(white)).toEqual([]);
    // Below a tenth of what the page writes on a ground, an ink is not the page's.
    const few = {
      ...inks,
      pairs: (inks.pairs ?? []).map((p) => (p.chars === 60 ? { ...p, chars: 200 } : p)),
    };
    const r = validateFilm(film(), few, "sketch");
    expect(r.ok ? [] : r.errors.filter((e) => e.message.includes("ink"))).toEqual([]);
  });

  it("reads the ground under a text from the picture it sits on", () => {
    const over = film();
    const scenes = over.scenes as { children: unknown[] }[];
    (scenes[0] as { children: unknown[] }).children.unshift({
      type: "image",
      src: "images/globe.png",
      frame: { x: 0, y: 0, w: 1920, h: 1080 },
    });
    (scenes[0] as { children: unknown[] }).children[1] = text("Region: Earth", {
      frame: { x: 160, y: 200, w: 1600, h: 200 },
    });
    expect(inkErrors(over)).toContain("scenes.0.children.1.color");
  });
});

describe("the close", () => {
  it("doesn't end on a button pressed", () => {
    const pressed = film({
      scenes: [
        ...(film().scenes as Record<string, unknown>[]).slice(0, 1),
        {
          id: "two",
          duration: 100,
          children: [
            {
              type: "component",
              component: "card-ax1",
              acts: [{ do: "press", at: 50, button: "Start deploying" }],
            },
          ],
        },
      ],
    });
    const r = validateFilm(pressed, facts);
    expect(r.ok ? [] : r.errors.map((e) => e.path)).toContain("scenes.1");
  });

  const motionErrors = (f: unknown) => {
    const r = validateFilm(f);
    return r.ok ? [] : r.errors.filter((e) => /screenshot/.test(e.message)).map((e) => e.path);
  };
  const withNode = (node: Record<string, unknown>) => {
    const scenes = structuredClone(film().scenes) as { children: unknown[] }[];
    (scenes[0] as { children: unknown[] }).children.push(node);
    return film({ scenes });
  };

  it("refuses a component that only arrives and then stands still", () => {
    const built = withNode({
      type: "component",
      component: "ui-ax3",
      acts: [{ do: "build", at: 0, duration: 20 }],
    });
    expect(motionErrors(built)).toEqual(["scenes.0.children.2"]);
    expect(motionErrors(withNode({ type: "component", component: "ui-ax3" }))).toEqual([
      "scenes.0.children.2",
    ]);
    const acting = withNode({
      type: "component",
      component: "ui-ax3",
      acts: [
        { do: "build", at: 0, duration: 20 },
        { do: "lift", at: 30, line: "Queued" },
      ],
    });
    expect(motionErrors(acting)).toEqual([]);
  });

  it("refuses a component's picture standing in for the component", () => {
    const picture = withNode({ type: "image", src: "components/media-ax4.png" });
    expect(motionErrors(picture)).toEqual(["scenes.0.children.2.src"]);
    // Pictures the page itself carries inside a component stay pictures.
    expect(
      motionErrors(withNode({ type: "image", src: "components/asset-b648f6335e.png" })),
    ).toEqual([]);
  });

  const withButton = (scene: number, acts: Record<string, unknown>[]) => {
    const scenes = structuredClone(film().scenes) as { children: unknown[] }[];
    (scenes[scene] as { children: unknown[] }).children.push({
      type: "component",
      component: "button-ax25",
      acts,
    });
    return film({ scenes });
  };
  const buttonErrors = (f: unknown) => {
    const r = validateFilm(f);
    return r.ok ? [] : r.errors.filter((e) => e.message.includes("button-ax25")).map((e) => e.path);
  };

  it("doesn't show one of the page's buttons in the last scene, pressed or not", () => {
    expect(buttonErrors(withButton(1, [{ do: "build", at: 0, duration: 20 }]))).toEqual([
      "scenes.1",
    ]);
  });

  it("shows a button earlier only where the story presses it", () => {
    expect(buttonErrors(withButton(0, [{ do: "build", at: 0, duration: 20 }]))).toEqual([
      "scenes.0",
    ]);
    expect(buttonErrors(withButton(0, [{ do: "press", at: 20, button: "Get started" }]))).toEqual(
      [],
    );
  });
});
