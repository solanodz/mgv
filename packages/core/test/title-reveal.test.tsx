import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cubicBezier, staggeredProgress } from "../src/easing.js";
import { TitleReveal, titleRevealStagger, titleRevealWordStyle } from "../src/title-reveal.js";

const render = (progress: number, extra: Partial<Parameters<typeof TitleReveal>[0]> = {}) =>
  renderToStaticMarkup(
    <TitleReveal text="Custom software development" progress={progress} {...extra} />,
  );

describe("cubicBezier", () => {
  it("respects the endpoints and is monotonic", () => {
    const ease = cubicBezier([0.23, 1, 0.32, 1]);
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    let prev = 0;
    for (let x = 0.01; x < 1; x += 0.01) {
      const y = ease(x);
      expect(y).toBeGreaterThanOrEqual(prev);
      prev = y;
    }
  });

  it("a linear curve returns the identity", () => {
    const linear = cubicBezier([0, 0, 1, 1]);
    for (const x of [0.1, 0.25, 0.5, 0.9]) expect(linear(x)).toBeCloseTo(x, 5);
  });

  it("ease-out moves fast at the start", () => {
    expect(cubicBezier([0.23, 1, 0.32, 1])(0.2)).toBeGreaterThan(0.6);
  });
});

describe("staggeredProgress", () => {
  it("the first word starts at 0 and the last ends at 1", () => {
    const s = titleRevealStagger(3);
    expect(staggeredProgress(0, 0, 3, s)).toBe(0);
    expect(staggeredProgress(1, 2, 3, s)).toBe(1);
    expect(staggeredProgress(s, 1, 3, s)).toBe(0);
  });
});

describe("TitleReveal", () => {
  it("frame 0, middle and end", () => {
    expect(render(0)).toMatchSnapshot("progress 0");
    expect(render(0.5)).toMatchSnapshot("progress 0.5");
    expect(render(1)).toMatchSnapshot("progress 1");
  });

  it("is deterministic: same progress, same HTML", () => {
    for (const p of [0, 0.123, 0.5, 0.987, 1]) expect(render(p)).toBe(render(p));
  });

  it("at progress 0 nothing is visible and at 1 everything is in place", () => {
    expect(titleRevealWordStyle(0)).toMatchObject({ opacity: 0, filter: "blur(6px)" });
    expect(titleRevealWordStyle(1)).toMatchObject({
      opacity: 1,
      transform: "translateY(0em)",
      filter: "none",
    });
  });

  it("keeps the full phrase accessible", () => {
    const html = render(0.3);
    expect(html).toContain('aria-label="Custom software development"');
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(3);
  });

  it("tone accent paints only the last word", () => {
    expect(render(1, { tone: "accent" }).match(/var\(--accent\)/g)).toHaveLength(1);
  });

  it("video scale uses the video-display style", () => {
    expect(render(1, { scale: "video" })).toContain("font-size:144px");
  });
});
