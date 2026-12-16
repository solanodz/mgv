import { describe, expect, it } from "vitest";
import {
  components,
  planScene,
  contrastRatio,
  formatErrors,
  ROLES,
  sceneAssets,
  sceneDuration,
  unsourcedClaims,
  validateScene,
  type ComponentMeta,
} from "../src/index.js";

const valid = {
  format: "16:9",
  timeline: [{ component: "TitleReveal", from: 0, props: { text: "Custom software" } }],
};

describe("validateScene", () => {
  it("accepts a minimal scene and fills in the defaults", () => {
    const r = validateScene(valid);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.scene.fps).toBe(30);
    expect(r.scene.theme).toBe("dark");
    expect(r.scene.timeline[0]?.props).toEqual({
      text: "Custom software",
      variant: "blur",
      align: "center",
      tone: "default",
    });
    expect(sceneDuration(r.scene)).toBe(75);
    expect(r.scene.timeline[0]?.transitionOut).toBe("fade");
  });

  it("returns readable errors with the field and what was expected", () => {
    const r = validateScene({
      format: "4:3",
      timeline: [
        {
          component: "TitleReveal",
          from: -1,
          props: { text: "one two three four five six seven eight nine" },
        },
      ],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    const byPath = Object.fromEntries(r.errors.map((e) => [e.path, e.message]));
    expect(Object.keys(byPath).sort()).toEqual([
      "format",
      "timeline.0.from",
      "timeline.0.props.text",
    ]);
    expect(byPath["timeline.0.props.text"]).toBe("Max 8 words.");
    expect(byPath.format).toMatch(/16:9/);
  });

  it("rejects unknown components", () => {
    const r = validateScene({ ...valid, timeline: [{ component: "Nope", from: 0, props: {} }] });
    expect(r.ok).toBe(false);
  });

  it("validates minimum durations and transitions", () => {
    const r = validateScene({
      format: "9:16",
      timeline: [
        { component: "Counter", from: 0, duration: 20, props: { value: 10 } },
        { component: "Background", from: 0, duration: 10, transitionIn: "wipe", props: {} },
      ],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(formatErrors(r.errors)).toBe(
      [
        "- timeline.0.duration: Counter lasts 20 frames; it needs at least 45 for the enter animation to finish.",
        "- timeline.1.duration: The transitions add up to 19 frames but the item lasts 10.",
      ].join("\n"),
    );
  });

  it("rejects unsafe asset paths and lists the assets used", () => {
    const bad = validateScene({
      format: "1:1",
      timeline: [{ component: "LogoReveal", from: 0, props: { src: "../secret.png" } }],
    });
    expect(bad.ok).toBe(false);
    const ok = validateScene({
      format: "1:1",
      audio: { src: "music/track.mp3" },
      timeline: [{ component: "DeviceMockup", from: 0, props: { src: "shots/app.png" } }],
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(sceneAssets(ok.scene)).toEqual([
        { path: "audio.src", src: "music/track.mp3" },
        { path: "timeline.0.props.src", src: "shots/app.png" },
      ]);
    }
  });

  it("the registry has one schema per component", () => {
    expect(Object.keys(components)).toHaveLength(47);
  });
});

const errorsOf = (input: unknown) => {
  const r = validateScene(input);
  return r.ok ? [] : r.errors;
};

describe("vocabulary", () => {
  const metas: ComponentMeta[] = Object.values(components);

  it("every component plays one part, and only what fills the frame is a backdrop or an overlay", () => {
    for (const meta of metas) {
      expect(ROLES, meta.name).toContain(meta.role);
      const behindOrOver = meta.role === "backdrop" || meta.role === "overlay";
      expect(behindOrOver, meta.name).toBe(meta.layout === "fill");
    }
    const support = metas.filter((m) => m.role === "support").map((m) => m.name);
    expect(support.sort()).toEqual(["Badge", "Highlight", "Loader", "Marquee", "Subtitle"]);
  });

  it("no component takes a free style value: props are content or a choice", () => {
    const style =
      /^(colors?|background|fill|stroke|font(Size|Family|Weight)?|eas(e|ing)|duration|delay|x|y|width|height|opacity|style|className|zIndex)$/;
    for (const meta of metas) {
      const shape = (meta.props as unknown as { shape: Record<string, unknown> }).shape;
      for (const prop of Object.keys(shape)) expect(prop, meta.name).not.toMatch(style);
    }
  });

  it("refuses emoji in any text, and keeps signs and symbols", () => {
    const withText = (text: string) => ({
      format: "16:9",
      timeline: [{ component: "TitleReveal", props: { text } }],
    });
    expect(errorsOf(withText("Shipped \u{1F680}"))).toEqual([
      {
        path: "timeline.0.props.text",
        message: "No emoji in a video: use an icon from the set or plain words.",
      },
    ]);
    expect(errorsOf(withText("Saved \u2764\uFE0F"))).toHaveLength(1);
    expect(errorsOf(withText("Acme\u2122 \u00A9 2026 \u25B2 12%"))).toEqual([]);
    const nested = {
      format: "16:9",
      shots: [
        {
          duration: 90,
          items: [
            { component: "FeatureList", props: { items: ["Fast", "Typed \u2728", "Tested"] } },
          ],
        },
      ],
    };
    expect(errorsOf(nested).map((e) => e.path)).toEqual(["shots.0.items.0.props.items.1"]);
  });

  it("refuses an accent that can't be read on the theme's background, and says which way to go", () => {
    const withAccent = (theme: string, accent: string) => ({ ...valid, theme, accent });
    expect(errorsOf(withAccent("dark", "#1d4ed8"))).toEqual([
      {
        path: "accent",
        message:
          "Contrast against the dark background is 2.9:1; it needs 4.5:1. Use a lighter color.",
      },
    ]);
    expect(errorsOf(withAccent("light", "#c8f13a"))[0]?.message).toContain("Use a darker color.");
    // The accents the brand guide lists as tested, each in its theme.
    for (const accent of ["#ff6a2b", "#c8f13a", "#6ea2ff"]) {
      expect(errorsOf(withAccent("dark", accent)), accent).toEqual([]);
    }
    for (const accent of ["#c2410c", "#4d7c0f", "#1d4ed8"]) {
      expect(errorsOf(withAccent("light", accent)), accent).toEqual([]);
    }
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
  });

  it("a figure or a quote without a source is listed, and a source clears it", () => {
    const scene = (source?: string) => ({
      format: "16:9",
      timeline: [{ component: "TitleReveal", props: { text: "Custom software" } }],
      shots: [
        {
          duration: 120,
          items: [
            { component: "Counter", source, props: { value: 41, label: "projects shipped" } },
            { component: "Badge", props: { label: "New" } },
          ],
        },
      ],
    });
    const open = validateScene(scene());
    const sourced = validateScene(scene("Internal delivery log, 2024"));
    expect(open.ok && sourced.ok).toBe(true);
    if (!open.ok || !sourced.ok) return;
    expect(unsourcedClaims(open.scene)).toEqual([
      { path: "shots.0.items.0", component: "Counter", claim: "figure" },
    ]);
    expect(unsourcedClaims(sourced.scene)).toEqual([]);
    const claims = Object.values(components as Record<string, ComponentMeta>)
      .filter((m) => m.claim)
      .map((m) => `${m.name}:${m.claim ?? ""}`);
    expect(claims.sort()).toEqual([
      "AvatarStack:figure",
      "Counter:figure",
      "Quote:quote",
      "Rating:figure",
      "Stat:figure",
    ]);
  });

  it("a subtitle fits in two lines of 42 characters", () => {
    const withSubtitle = (text: string) => ({
      format: "16:9",
      timeline: [{ component: "Subtitle", props: { text } }],
    });
    expect(errorsOf(withSubtitle("For the web and for video, from the same code."))).toEqual([]);
    expect(errorsOf(withSubtitle("a".repeat(85)))).toEqual([
      { path: "timeline.0.props.text", message: "Max 84 characters: two lines of 42." },
    ]);
  });
});

describe("brand", () => {
  const base = {
    format: "16:9",
    shots: [{ items: [{ component: "CTA", props: { label: "Get started" } }] }],
  };
  it("takes a brand from the kit by name, in either theme", () => {
    for (const theme of ["dark", "light"])
      expect(validateScene({ ...base, theme, brand: "sample" }).ok).toBe(true);
  });
  it("refuses a brand that doesn't exist and says how to add one", () => {
    const r = validateScene({ ...base, brand: "acme" });
    expect(r.ok ? "" : r.errors[0]?.message).toMatch(
      /no brand "acme".*pnpm --filter @repo\/tokens brand/,
    );
  });
  it("refuses a bare accent next to a brand", () => {
    const r = validateScene({ ...base, brand: "sample", accent: "#5b8def" });
    expect(r.ok ? [] : r.errors.map((e) => e.path)).toEqual(["accent"]);
  });
});

describe("a shot's own theme", () => {
  const title = { component: "TitleReveal", props: { text: "Custom software" } };
  it("a change of theme is a change of world: auto cuts to it with zoom, and back", () => {
    const r = validateScene({
      format: "16:9",
      shots: [
        { duration: 90, items: [title] },
        { duration: 90, theme: "light", items: [title] },
        { duration: 90, theme: "light", items: [title] },
        { duration: 90, items: [title] },
      ],
    });
    if (!r.ok) throw new Error(formatErrors(r.errors));
    const plan = planScene(r.scene);
    expect(plan.shots.map((s) => s.cutIn?.kind ?? null)).toEqual([null, "zoom", "content", "zoom"]);
    expect(plan.shots.map((s) => s.theme ?? null)).toEqual([null, "light", "light", null]);
  });
});
