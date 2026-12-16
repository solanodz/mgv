import { TitleReveal as Core } from "@repo/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TITLE_REVEAL_DURATION_FRAMES, TitleReveal } from "../src/index.js";

const text = "Custom software";

describe("TitleReveal web", () => {
  it("lasts the same as in video", () => {
    expect(TITLE_REVEAL_DURATION_FRAMES).toBe(45);
  });

  it("controlled renders exactly the core with that progress", () => {
    for (const p of [0, 0.5, 1]) {
      expect(
        renderToStaticMarkup(<TitleReveal text={text} trigger="controlled" progress={p} />),
      ).toBe(`<div>${renderToStaticMarkup(<Core text={text} progress={p} />)}</div>`);
    }
  });

  it("on the server it starts hidden but with accessible text", () => {
    const html = renderToStaticMarkup(<TitleReveal text={text} />);
    expect(html).toContain(`aria-label="${text}"`);
    expect(html).toContain("opacity:0");
  });
});

describe("generated adapters", () => {
  it("controlled renders the core with web scale", async () => {
    const { Counter } = await import("../src/index.js");
    const { Counter: CounterCore } = await import("@repo/core");
    expect(renderToStaticMarkup(<Counter value={42} trigger="controlled" progress={1} />)).toBe(
      `<div>${renderToStaticMarkup(<CounterCore value={42} progress={1} />)}</div>`,
    );
  });

  it("the background fills its container", async () => {
    const { Background } = await import("../src/index.js");
    expect(renderToStaticMarkup(<Background />)).toMatch(
      /^<div style="position:absolute;inset:0">/,
    );
  });
});
