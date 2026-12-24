import { describe, expect, it } from "vitest";
import { materialPage, proposalPage } from "../src/index.js";
import { differ, versusHtml } from "../src/versus.js";

describe("what changed between two drafts", () => {
  const size = 100;
  const film = (...shades: number[]) => Buffer.concat(shades.map((s) => Buffer.alloc(size * 3, s)));

  it("is another picture held for a moment, not the noise of the video", () => {
    const a = film(...Array<number>(30).fill(100));
    const noisy = Buffer.from(a.map((s, i) => s + (i % 2 ? 12 : -12)));
    expect(differ(a, noisy, size, { a: 0, b: 0 }, 30)).toBe(false);
    const flash = film(...Array<number>(29).fill(100), 200);
    expect(differ(a, flash, size, { a: 0, b: 0 }, 30)).toBe(false);
    const other = film(...Array<number>(10).fill(100), ...Array<number>(20).fill(200));
    expect(differ(a, other, size, { a: 0, b: 0 }, 30)).toBe(true);
    // The same scene, later in the film.
    expect(differ(a, other, size, { a: 0, b: 0 }, 10)).toBe(false);
    expect(differ(a, other, size, { a: 0, b: 10 }, 20)).toBe(true);
  });

  it("is a ground of another color too, even one as light as before", () => {
    const ground = (...rgb: number[]) =>
      Buffer.concat(Array<Buffer>(30 * size).fill(Buffer.from(rgb)));
    const at = { a: 0, b: 0 };
    const gray = ground(243, 244, 246);
    expect(differ(gray, ground(227, 220, 205), size, at, 30)).toBe(true);
    expect(differ(gray, ground(255, 255, 255), size, at, 30)).toBe(true);
    expect(differ(gray, ground(243, 244, 246), size, at, 30)).toBe(false);
  });

  it("is listed scene by scene, with the ones that are gone", () => {
    const html = versusHtml(
      {
        n: 1,
        file: "before.mp4",
        frames: 90,
        beats: [
          { id: "hook", from: 0, to: 30 },
          { id: "proof", from: 30, to: 90 },
        ],
        changes: { hook: "changed", ending: "new" },
      },
      {
        file: "draft.mp4",
        beats: [
          { id: "hook", from: 0, to: 30 },
          { id: "ending", from: 30, to: 60 },
        ],
      },
    );
    expect(html).toContain('data-is="changed"><b>hook</b>');
    expect(html).toContain('data-is="new"><b>ending</b>');
    expect(html).toContain('data-gone="proof"');
    expect(html).toContain("Draft 2");
  });
});

describe("the material page", () => {
  const item = (id: string, over = {}) => ({
    id,
    kind: "component" as const,
    label: id,
    size: "600x400",
    ...over,
  });
  const page = (items: ReturnType<typeof item>[]) =>
    materialPage({ name: "example", angle: "It says one thing.", faces: false, items });

  it("puts what goes with the message first, still theirs to use", () => {
    const html = page([item("card-a", { why: "The one link" }), item("card-b")]);
    expect(html).toContain("Goes with your message <span>1</span>");
    expect(html).toContain("The one link");
    expect(html.indexOf('data-id="card-a"')).toBeLessThan(html.indexOf('data-id="card-b"'));
    expect(html).not.toMatch(/<input type="checkbox"[^>]* checked/);
    expect(page([item("card-b")])).not.toContain("Goes with your message");
  });

  it("folds the small pieces, and can be looked through once there is a lot", () => {
    const many = Array.from({ length: 10 }, (_, k) => item(`card-${String(k)}`));
    const html = page([...many, item("tag", { size: "60x20" })]);
    expect(html).toContain('<div class="sift">');
    expect(html).toContain('<details class="kind small">');
    expect(page([item("card-a")])).not.toContain('<div class="sift">');
  });
});

describe("the sketches page", () => {
  it("shows a sketch whose clip is still being made, not to be picked yet", () => {
    const way = (id: string, over: object) => ({
      id,
      title: id,
      idea: "",
      style: "",
      structure: "",
      width: 1920,
      height: 1080,
      seconds: 3,
      scenes: [],
      poster: `${id}.png`,
      findings: [],
      clip: null,
      ...over,
    });
    const html = proposalPage({
      name: "example",
      message: "",
      faces: false,
      beats: [
        {
          id: "hook",
          role: "hook",
          shows: "It lands",
          ways: [way("made", { clip: "made.mp4" }), way("later", { coming: true })],
        },
      ],
    });
    expect(html).toMatch(/value="later" disabled/);
    expect(html).not.toMatch(/value="made" disabled/);
    expect(html).toContain("Still being made");
    expect(html).toContain("Your film so far");
  });
});
