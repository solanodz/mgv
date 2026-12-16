// What the extraction measures inside the page. Each function here runs in the browser through
// page.evaluate: no imports, no closures over module scope.

/** Tokens, type, backgrounds, media, libraries and component candidates. Marks candidates with data-ax-id. */
export function inventory() {
  type RGBA = { r: number; g: number; b: number; a: number };
  // (The same helper lives in snapshot(): each runs in the page on its own.)
  // An svg's look often lives in the page's CSS (classes, currentColor): a copy keeps it only
  // if each node carries its computed paint and type, written where it differs from its parent.
  const inlineSvg = (src: Element, out: Element, parent: CSSStyleDeclaration | null) => {
    const INHERIT = [
      "fill",
      "fill-opacity",
      "fill-rule",
      "stroke",
      "stroke-width",
      "stroke-opacity",
      "stroke-dasharray",
      "stroke-dashoffset",
      "stroke-linecap",
      "stroke-linejoin",
      "color",
      "font-family",
      "font-size",
      "font-weight",
      "font-style",
      "letter-spacing",
      "text-anchor",
      "paint-order",
      "visibility",
    ];
    const OWN: [string, string][] = [
      ["opacity", "1"],
      ["stop-color", "rgb(0, 0, 0)"],
      ["stop-opacity", "1"],
      ["dominant-baseline", "auto"],
      ["mix-blend-mode", "normal"],
    ];
    const s = getComputedStyle(src);
    const decl: string[] = [];
    for (const p of INHERIT) {
      const v = s.getPropertyValue(p);
      if (v && (!parent || parent.getPropertyValue(p) !== v)) decl.push(`${p}:${v}`);
    }
    for (const [p, d] of OWN) {
      const v = s.getPropertyValue(p);
      if (v && v !== d) decl.push(`${p}:${v}`);
    }
    if (s.display === "none") decl.push("display:none");
    out.removeAttribute("class");
    const own = out.getAttribute("style");
    if (decl.length || own) out.setAttribute("style", [own, ...decl].filter(Boolean).join(";"));
    const from = [...src.children];
    const to = [...out.children];
    from.forEach((c, i) => {
      const o = to[i];
      if (o) inlineSvg(c, o, s);
    });
  };
  // Any CSS color (rgb, lab, oklch, color(), …) as sRGB: the browser paints it on one pixel.
  const pixel = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const parsed = new Map<string, RGBA | null>();
  const parse = (c: string): RGBA | null => {
    if (!c || c === "transparent" || c === "none") return null;
    const known = parsed.get(c);
    if (known !== undefined) return known;
    let out: RGBA | null = null;
    const m = /^rgba?\(([^)]+)\)$/.exec(c);
    if (m?.[1]) {
      const [r = 0, g = 0, b = 0, a = 1] = m[1]
        .split(/[ ,/]+/)
        .filter(Boolean)
        .map(Number);
      out = { r, g, b, a };
    } else if (pixel) {
      pixel.clearRect(0, 0, 1, 1);
      pixel.fillStyle = "#000";
      pixel.fillStyle = c;
      pixel.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0, a = 0] = pixel.getImageData(0, 0, 1, 1).data;
      out = { r, g, b, a: Math.round((a / 255) * 100) / 100 };
    }
    parsed.set(c, out);
    return out;
  };
  const hex = (c: RGBA) =>
    "#" + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  const vh = innerHeight;
  const all = [...document.querySelectorAll<HTMLElement>("body *")];
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none";
  };
  const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
  const top = <T extends string>(m: Map<T, number>, n: number) =>
    [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
  const text = (el: Element) =>
    ((el as HTMLElement).innerText || el.textContent || "").replace(/\s+/g, " ").trim();
  const sig = (el: Element) => {
    const c =
      typeof el.className === "string" ? el.className.split(/\s+/).filter(Boolean).slice(0, 2) : [];
    return el.tagName.toLowerCase() + (c.length ? "." + c.join(".") : "");
  };

  const bg = new Map<string, number>();
  const ink = new Map<string, number>();
  const border = new Map<string, number>();
  const gradients = new Map<string, number>();
  const radii = new Map<string, number>();
  const shadows = new Map<string, number>();
  const transitions = new Map<string, number>();
  const blurs = new Map<string, number>();
  const typeMap = new Map<string, { count: number; sample: string; tag: string }>();
  const bgImages = new Set<string>();

  for (const el of all) {
    if (!visible(el)) continue;
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const area = Math.min(r.width, innerWidth) * Math.min(r.height, vh * 3);
    const b = parse(s.backgroundColor);
    if (b && b.a > 0.05) add(bg, hex(b) + (b.a < 1 ? `/${b.a.toFixed(2)}` : ""), area);
    if (s.backgroundImage !== "none") {
      if (s.backgroundImage.includes("gradient"))
        add(gradients, s.backgroundImage.slice(0, 400), area);
      for (const m of s.backgroundImage.matchAll(/url\("?([^")]+)"?\)/g))
        if (m[1]) bgImages.add(m[1]);
    }
    if (parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== "none") {
      const c = parse(s.borderTopColor);
      if (c && c.a > 0.05)
        add(border, `${s.borderTopWidth} ${hex(c)}${c.a < 1 ? `/${c.a.toFixed(2)}` : ""}`, 1);
    }
    const rad = parseFloat(s.borderTopLeftRadius);
    if (rad > 0)
      add(
        radii,
        rad >= Math.min(r.height, r.width) / 2 - 1 ? "pill" : `${String(Math.round(rad))}px`,
        1,
      );
    if (s.boxShadow !== "none") add(shadows, s.boxShadow.slice(0, 300), 1);
    if (s.backdropFilter && s.backdropFilter !== "none")
      add(blurs, `backdrop ${s.backdropFilter}`, 1);
    if (s.filter !== "none") add(blurs, `filter ${s.filter}`, 1);
    if (s.transitionDuration !== "0s" && s.transitionProperty !== "none")
      add(
        transitions,
        `${s.transitionProperty} ${s.transitionDuration} ${s.transitionTimingFunction}`.slice(
          0,
          200,
        ),
        1,
      );
    // Type: only elements that set text themselves.
    const own = [...el.childNodes].some(
      (n) => n.nodeType === 3 && (n.textContent ?? "").trim().length > 1,
    );
    if (own) {
      const c = parse(s.color);
      const chars = text(el).length;
      if (c && c.a > 0.3) add(ink, hex(c), chars);
      const key = [
        s.fontFamily.split(",")[0]?.replace(/["']/g, "").trim(),
        s.fontSize,
        s.fontWeight,
        s.lineHeight,
        s.letterSpacing,
        s.textTransform,
        s.fontStyle,
      ].join("|");
      const t = typeMap.get(key);
      if (t) t.count += chars;
      else
        typeMap.set(key, {
          count: chars,
          sample: text(el).slice(0, 80),
          tag: el.tagName.toLowerCase(),
        });
    }
  }
  const type = [...typeMap.entries()]
    .map(([k, v]) => {
      const [family, size, weight, lineHeight, letterSpacing, transform, style] = k.split("|");
      return {
        family,
        size: parseFloat(size ?? "0"),
        weight: Number(weight),
        lineHeight,
        letterSpacing,
        transform,
        style,
        chars: v.count,
        sample: v.sample,
        tag: v.tag,
      };
    })
    .sort((a, b) => b.size - a.size || b.chars - a.chars)
    .filter((t) => t.chars > 3)
    .slice(0, 24);

  // Sections: the page's big horizontal bands, top to bottom, with what's behind them.
  const sections: {
    top: number;
    height: number;
    bg: string;
    image: string | null;
    video: boolean;
    canvas: boolean;
    heading: string;
  }[] = [];
  const bands = all.filter((el) => {
    const r = el.getBoundingClientRect();
    return (
      r.width >= innerWidth * 0.9 &&
      r.height >= 240 &&
      (el.tagName === "SECTION" ||
        el.parentElement === document.body ||
        el.parentElement?.tagName === "MAIN" ||
        el.tagName === "FOOTER" ||
        el.tagName === "HEADER")
    );
  });
  for (const el of bands.slice(0, 30)) {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    const b = parse(s.backgroundColor);
    sections.push({
      top: Math.round(r.top + scrollY),
      height: Math.round(r.height),
      bg: b && b.a > 0.05 ? hex(b) : "transparent",
      image: s.backgroundImage !== "none" ? s.backgroundImage.slice(0, 300) : null,
      video: el.querySelector("video") !== null,
      canvas: el.querySelector("canvas") !== null,
      heading: text(el.querySelector("h1, h2, h3") ?? el).slice(0, 80),
    });
  }

  // Media.
  const images = [...document.images]
    .filter((i) => visible(i) && i.naturalWidth > 0)
    .map((i) => {
      const r = i.getBoundingClientRect();
      return {
        src: i.currentSrc || i.src,
        w: Math.round(r.width),
        h: Math.round(r.height),
        natural: [i.naturalWidth, i.naturalHeight],
        alt: i.alt.slice(0, 80),
        top: Math.round(r.top + scrollY),
        inHeader: i.closest("header, nav") !== null,
      };
    });
  const svgs = new Map<string, { markup: string; w: number; h: number; count: number }>();
  for (const svg of document.querySelectorAll("svg")) {
    if (!visible(svg) || svg.parentElement?.closest("svg")) continue;
    const r = svg.getBoundingClientRect();
    const clone = svg.cloneNode(true) as SVGElement;
    const color = getComputedStyle(svg).color;
    inlineSvg(svg, clone, null);
    clone.setAttribute("color", color);
    const markup = clone.outerHTML.replace(/currentColor/g, color);
    if (markup.length > 60_000) continue;
    const k = markup.slice(0, 2000);
    const hit = svgs.get(k);
    if (hit) hit.count += 1;
    else svgs.set(k, { markup, w: Math.round(r.width), h: Math.round(r.height), count: 1 });
  }
  const videos = [...document.querySelectorAll("video")].map((v) => ({
    src: v.currentSrc || v.src || v.querySelector("source")?.src || "",
    poster: v.poster,
    autoplay: v.autoplay,
    loop: v.loop,
    muted: v.muted,
    w: Math.round(v.getBoundingClientRect().width),
    h: Math.round(v.getBoundingClientRect().height),
    natural: [v.videoWidth, v.videoHeight],
    seconds: Number.isFinite(v.duration) ? Math.round(v.duration * 10) / 10 : null,
  }));
  const w = window as unknown as Record<string, unknown>;
  const libs = {
    gsap: "gsap" in w || "TweenMax" in w,
    framerMotion:
      document.querySelector(
        "[data-framer-appear-id], [data-projection-id], [data-framer-name]",
      ) !== null,
    framerSite: document.querySelector("[data-framer-name], #__framer-badge-container") !== null,
    webflow: document.documentElement.hasAttribute("data-wf-page"),
    lottie:
      document.querySelector(
        "lottie-player, dotlottie-player, [data-lottie], [data-animation-type='lottie']",
      ) !== null,
    spline: document.querySelector("spline-viewer, canvas[data-engine*='spline']") !== null,
    three: "THREE" in w || document.querySelector("canvas[data-engine*='three']") !== null,
    canvases: document.querySelectorAll("canvas").length,
    videos: videos.length,
    lenis: document.documentElement.classList.contains("lenis"),
    tailwind: [...document.querySelectorAll("[class]")]
      .slice(0, 400)
      .some((e) => /\b(px|py|mt|gap|text|bg)-\S+/.test(e.getAttribute("class") ?? "")),
  };

  // Component candidates, by kind. One of each look, so the list is a vocabulary, not a census.
  type Cand = {
    id: string;
    kind: string;
    look: string;
    text: string;
    w: number;
    h: number;
    top: number;
  };
  const cands: Cand[] = [];
  const looks = new Set<string>();
  let n = 0;
  const mark = (el: Element, kind: string, look: string, max: number) => {
    if (cands.filter((c) => c.kind === kind).length >= max) return;
    if (looks.has(kind + look)) return;
    // A product window holds smaller components of its own: those are still taken on their own.
    if (el.hasAttribute("data-ax-id") || el.closest("[data-ax-id]:not([data-ax-ui])")) return;
    looks.add(kind + look);
    const r = el.getBoundingClientRect();
    const id = `ax${String(n++)}`;
    el.setAttribute("data-ax-id", id);
    if (kind === "ui") el.setAttribute("data-ax-ui", "");
    cands.push({
      id,
      kind,
      look,
      text: text(el).slice(0, 120),
      w: Math.round(r.width),
      h: Math.round(r.height),
      top: Math.round(r.top + scrollY),
    });
  };
  const lookOf = (s: CSSStyleDeclaration) =>
    [
      s.backgroundColor,
      s.color,
      s.borderTopLeftRadius,
      s.borderTopWidth,
      s.borderTopColor,
      s.boxShadow.slice(0, 40),
      s.backgroundImage.slice(0, 40),
    ].join("|");
  const header = document.querySelector("header, nav");
  if (header && visible(header)) mark(header, "nav", "nav", 1);
  /** Short visible lines under `el`: the labels, rows and names a product window is made of. */
  const shortLines = (el: Element) => {
    let k = 0;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      const v = (t.textContent ?? "").trim();
      if (v.length > 0 && v.length <= 40 && t.parentElement?.getClientRects().length) k++;
    }
    return k;
  };
  const windows: Element[] = [];
  for (const el of all) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    const t = text(el);
    const b = parse(s.backgroundColor);
    const filled = (b && b.a > 0.1) || s.backgroundImage !== "none";
    const bordered = parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== "none";
    const rad = parseFloat(s.borderTopLeftRadius);
    const tag = el.tagName;
    // A product window: the app drawn in HTML (a sidebar, lists, rows), framed, with many short
    // lines. Taken whole, the outermost one, so a film can bring the product itself to life.
    if (
      r.width >= 420 &&
      r.height >= 220 &&
      r.width <= innerWidth * 0.95 &&
      (filled || bordered || s.boxShadow !== "none") &&
      rad > 0 &&
      !windows.some((w) => w.contains(el)) &&
      el.querySelectorAll("*").length >= 60 &&
      shortLines(el) >= 10
    ) {
      windows.push(el);
      mark(
        el,
        "ui",
        `${String(Math.round(r.width / 100))}x${String(Math.round(r.height / 100))}`,
        4,
      );
    }
    if (
      (tag === "A" || tag === "BUTTON" || el.getAttribute("role") === "button") &&
      r.height >= 26 &&
      r.height <= 84 &&
      t.length > 0 &&
      t.length <= 36 &&
      (filled || bordered) &&
      // A skip link ("Skip to content") is for keyboards, shown only when focused: not a button.
      !/^skip\b/i.test(t) &&
      r.width < innerWidth * 0.9
    )
      mark(el, "button", lookOf(s), 6);
    else if (
      r.height >= 16 &&
      r.height <= 36 &&
      t.length > 1 &&
      t.length <= 28 &&
      rad >= r.height / 2 - 1 &&
      (filled || bordered) &&
      tag !== "A" &&
      tag !== "BUTTON"
    )
      mark(el, "badge", lookOf(s), 4);
    else if ((tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") && r.width > 120)
      mark(el, "input", lookOf(s), 3);
    else if (tag === "PRE" && r.height > 60) mark(el, "code", "code", 2);
    else if (el.getAttribute("role") === "tablist") mark(el.parentElement ?? el, "tabs", "tabs", 2);
    else if (
      tag === "DETAILS" ||
      (el.hasAttribute("aria-expanded") && t.length > 8 && r.width > 300)
    )
      mark(el.parentElement ?? el, "accordion", "accordion", 1);
    else if (
      tag === "BLOCKQUOTE" ||
      (/[“"]/.test(t.slice(0, 2)) && t.length > 60 && t.length < 600 && (filled || bordered))
    )
      mark(el, "testimonial", lookOf(s), 3);
    else if (tag === "FORM" && r.width > 200) mark(el, "form", "form", 2);
    else if (
      (filled || bordered || s.boxShadow !== "none") &&
      rad > 0 &&
      r.width >= 200 &&
      r.width <= 900 &&
      r.height >= 120 &&
      r.height <= 900 &&
      t.length > 20 &&
      el.querySelector("h2, h3, h4, p, strong")
    )
      mark(el, /\$\s?\d|\/\s?mo|per month/i.test(t) ? "pricing" : "card", lookOf(s), 8);
    else if (tag === "IMG" && r.width >= 480 && r.height >= 260)
      mark(el, "media", String(Math.round(r.width / 100)), 4);
    else if (tag === "VIDEO" && r.width >= 320) mark(el, "video", "video", 2);
    else if (tag === "CANVAS" && r.width >= 320) mark(el, "canvas", "canvas", 2);
    // A row of logos: four or more images or svgs of similar height side by side.
    const kids = [...el.children].filter((k) => visible(k) && k.querySelector("img, svg"));
    if (kids.length >= 4 && r.width > innerWidth * 0.5 && r.height < 200) {
      const hs = kids.map((k) => k.getBoundingClientRect().height);
      if (
        Math.max(...hs) - Math.min(...hs) < 24 &&
        kids[0] &&
        kids[1] &&
        Math.abs(kids[0].getBoundingClientRect().top - kids[1].getBoundingClientRect().top) < 10
      )
        mark(el, "logos", "logos", 2);
    }
    // A stat: a short, large number with a label nearby.
    if (/^[^a-z]{0,2}\d[\d.,]*\s?(%|\+|x|k|m|b|ms|s)?$/i.test(t) && parseFloat(s.fontSize) >= 32)
      mark(el.parentElement ?? el, "stat", "stat", 3);
  }

  return {
    title: document.title,
    lang: document.documentElement.lang,
    colors: {
      backgrounds: top(bg, 14).map(([c, a]) => ({ color: c, area: Math.round(a) })),
      text: top(ink, 10).map(([c, n]) => ({ color: c, chars: n })),
      borders: top(border, 8).map(([c, n]) => ({ border: c, count: n })),
      gradients: top(gradients, 8).map(([g, a]) => ({ css: g, area: Math.round(a) })),
    },
    type,
    radii: top(radii, 10).map(([r, n]) => ({ radius: r, count: n })),
    shadows: top(shadows, 8).map(([s, n]) => ({ shadow: s, count: n })),
    effects: top(blurs, 8).map(([e, n]) => ({ effect: e, count: n })),
    transitions: top(transitions, 12).map(([t, n]) => ({ transition: t, count: n })),
    sections,
    media: {
      images: images.slice(0, 80),
      backgroundImages: [...bgImages].slice(0, 40),
      svgs: [...svgs.values()].sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 60),
      videos,
    },
    libs,
    candidates: cands,
    pageHeight: document.documentElement.scrollHeight,
    sig: sig(document.body),
  };
}

/**
 * The element as standalone HTML: each node carries the computed styles that differ from a
 * plain element of its tag, so it renders the same outside the page. Images keep absolute URLs.
 */
export function snapshot(id: string) {
  const PROPS = [
    "display",
    "position",
    "top",
    "right",
    "bottom",
    "left",
    "z-index",
    "isolation",
    "box-sizing",
    "width",
    "height",
    "min-width",
    "min-height",
    "max-width",
    "max-height",
    "margin-top",
    "margin-right",
    "margin-bottom",
    "margin-left",
    "padding-top",
    "padding-right",
    "padding-bottom",
    "padding-left",
    "flex-direction",
    "flex-wrap",
    "flex-grow",
    "flex-shrink",
    "flex-basis",
    "justify-content",
    "align-items",
    "align-self",
    "align-content",
    "gap",
    "row-gap",
    "column-gap",
    "order",
    "grid-template-columns",
    "grid-template-rows",
    "grid-column",
    "grid-row",
    "grid-auto-flow",
    "color",
    "background-color",
    "background-image",
    "background-size",
    "background-position",
    "background-repeat",
    "background-clip",
    "background-origin",
    "background-blend-mode",
    // Masks fade a list out at its edge and cut a glint down to a border; without them the layer
    // they cut paints whole (a white sheen over a sidebar, a list that never fades).
    "mask-image",
    "mask-size",
    "mask-position",
    "mask-repeat",
    "mask-origin",
    "mask-clip",
    "mask-composite",
    "mask-mode",
    "-webkit-mask-image",
    "-webkit-mask-size",
    "-webkit-mask-position",
    "-webkit-mask-repeat",
    "-webkit-mask-origin",
    "-webkit-mask-clip",
    "-webkit-mask-composite",
    "border-top-width",
    "border-right-width",
    "border-bottom-width",
    "border-left-width",
    "border-top-style",
    "border-right-style",
    "border-bottom-style",
    "border-left-style",
    "border-top-color",
    "border-right-color",
    "border-bottom-color",
    "border-left-color",
    "border-top-left-radius",
    "border-top-right-radius",
    "border-bottom-left-radius",
    "border-bottom-right-radius",
    "box-shadow",
    "opacity",
    "overflow",
    "overflow-x",
    "overflow-y",
    "transform",
    "translate",
    "rotate",
    "scale",
    "filter",
    "backdrop-filter",
    "mix-blend-mode",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "line-height",
    "letter-spacing",
    "text-align",
    "text-transform",
    "text-decoration-line",
    "white-space",
    "word-break",
    "text-wrap",
    "-webkit-background-clip",
    "-webkit-text-fill-color",
    "fill",
    "stroke",
    "stroke-width",
    "object-fit",
    "object-position",
    "grid-template-areas",
    "grid-auto-columns",
    "grid-auto-rows",
    "justify-items",
    "justify-self",
    "visibility",
    "clip-path",
    "aspect-ratio",
    "vertical-align",
    "cursor",
    "list-style-type",
  ];
  const root = document.querySelector(`[data-ax-id="${id}"]`);
  if (!root) return null;
  // Defaults come from a blank frame, so the page's own resets (box-sizing, margins, fonts) are
  // not mistaken for the browser's and dropped.
  const frame = document.createElement("iframe");
  frame.style.cssText =
    "position:absolute;left:-99999px;top:0;width:800px;height:600px;visibility:hidden";
  document.body.appendChild(frame);
  const blank = frame.contentDocument;
  const blankWin = frame.contentWindow;
  if (!blank || !blankWin) return null;
  const defaults = new Map<string, CSSStyleDeclaration>();
  const base = (tag: string) => {
    let d = defaults.get(tag);
    if (!d) {
      const el = blank.createElement(tag);
      blank.body.appendChild(el);
      d = blankWin.getComputedStyle(el);
      defaults.set(tag, d);
    }
    return d;
  };
  const plain = () => base("span");
  // Inherited properties are compared with the parent (the root writes all of them), the rest
  // with a plain element of the same tag.
  const INHERITED = new Set([
    "color",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "line-height",
    "letter-spacing",
    "text-align",
    "text-transform",
    "white-space",
    "word-break",
    "text-wrap",
    "cursor",
    "list-style-type",
    "visibility",
    "-webkit-text-fill-color",
    "fill",
    "stroke",
    "stroke-width",
  ]);
  const declOf = (
    s: CSSStyleDeclaration,
    d: CSSStyleDeclaration,
    parent: CSSStyleDeclaration | null,
  ) => {
    const decl: string[] = [];
    for (const p of PROPS) {
      const v = s.getPropertyValue(p);
      if (!v) continue;
      const ref = INHERITED.has(p)
        ? parent
          ? parent.getPropertyValue(p)
          : null
        : d.getPropertyValue(p);
      // A tag with its own default (strong is bold, th centered) doesn't inherit it: the
      // page's value is written even when it matches the parent's.
      const own = INHERITED.has(p) && d.getPropertyValue(p) !== plain().getPropertyValue(p);
      if (v !== ref || own) decl.push(`${p}:${v}`);
    }
    // A side's width, style and color go together: a page that sets every border solid with
    // no width (as Tailwind does) would otherwise draw the default medium border everywhere.
    for (const side of ["top", "right", "bottom", "left"]) {
      const parts = ["width", "style", "color"].map((k) => `border-${side}-${k}`);
      if (!parts.some((p) => decl.some((d) => d.startsWith(`${p}:`)))) continue;
      for (const p of parts) {
        if (!decl.some((d) => d.startsWith(`${p}:`))) decl.push(`${p}:${s.getPropertyValue(p)}`);
      }
    }
    return decl;
  };
  // ::before and ::after become spans with their text and styles: quote marks, dots, glows.
  const pseudo = (src: Element, which: "::before" | "::after", parent: CSSStyleDeclaration) => {
    const s = getComputedStyle(src, which);
    const content = s.content;
    if (!content || content === "none" || content === "normal") return null;
    const span = document.createElement("span");
    const text = content
      .replace(/^open-quote$/, "\u201C")
      .replace(/^close-quote$/, "\u201D")
      .replace(/^["']|["']$/g, "");
    if (!/^(url|counter|attr)\(/.test(text)) span.textContent = text;
    const decl = declOf(s, base("span"), parent);
    span.setAttribute("style", decl.join(";"));
    return span;
  };
  // An svg's look often lives in the page's CSS (classes, currentColor): a copy keeps it only
  // if each node carries its computed paint and type, written where it differs from its parent.
  const inlineSvg = (src: Element, out: Element, parent: CSSStyleDeclaration | null) => {
    const INHERIT = [
      "fill",
      "fill-opacity",
      "fill-rule",
      "stroke",
      "stroke-width",
      "stroke-opacity",
      "stroke-dasharray",
      "stroke-dashoffset",
      "stroke-linecap",
      "stroke-linejoin",
      "color",
      "font-family",
      "font-size",
      "font-weight",
      "font-style",
      "letter-spacing",
      "text-anchor",
      "paint-order",
      "visibility",
    ];
    const OWN: [string, string][] = [
      ["opacity", "1"],
      ["stop-color", "rgb(0, 0, 0)"],
      ["stop-opacity", "1"],
      ["dominant-baseline", "auto"],
      ["mix-blend-mode", "normal"],
    ];
    const s = getComputedStyle(src);
    const decl: string[] = [];
    for (const p of INHERIT) {
      const v = s.getPropertyValue(p);
      if (v && (!parent || parent.getPropertyValue(p) !== v)) decl.push(`${p}:${v}`);
    }
    for (const [p, d] of OWN) {
      const v = s.getPropertyValue(p);
      if (v && v !== d) decl.push(`${p}:${v}`);
    }
    if (s.display === "none") decl.push("display:none");
    out.removeAttribute("class");
    const own = out.getAttribute("style");
    if (decl.length || own) out.setAttribute("style", [own, ...decl].filter(Boolean).join(";"));
    const from = [...src.children];
    const to = [...out.children];
    from.forEach((c, i) => {
      const o = to[i];
      if (o) inlineSvg(c, o, s);
    });
  };
  let nodes = 0;
  let pictures = 0;
  const rootBox = root.getBoundingClientRect();
  const placeholders: string[] = [];
  const copy = (src: Element, parent: CSSStyleDeclaration | null): Node | null => {
    // A product window runs to a few thousand nodes; past that a copy is too heavy to play.
    if (nodes++ > 4000) return null;
    const s = getComputedStyle(src);
    if (s.display === "none") return null;
    if (src.tagName === "CANVAS" || src.tagName === "VIDEO") {
      // Their pixels don't survive a copy: an image stands in, filled with a picture of them.
      const img = document.createElement("img");
      // A 2D canvas hands over its pixels, transparency included; others get a picture taken.
      let data: string | null = null;
      if (src instanceof HTMLCanvasElement) {
        try {
          data = src.toDataURL("image/png");
          const probe = document.createElement("canvas");
          probe.width = 16;
          probe.height = 16;
          const ctx = probe.getContext("2d");
          ctx?.drawImage(src, 0, 0, 16, 16);
          const px = ctx?.getImageData(0, 0, 16, 16).data;
          if (!px?.some((v, i) => i % 4 === 3 && v > 0)) data = null;
        } catch {
          data = null;
        }
      }
      if (data) img.setAttribute("src", data);
      else {
        const n = String(pictures++);
        src.setAttribute("data-ax-pic", n);
        img.setAttribute("data-ax-pic", n);
      }
      img.setAttribute("style", [...declOf(s, base("img"), parent), "object-fit:cover"].join(";"));
      return img;
    }
    const out = src.cloneNode(false) as Element;
    out.removeAttribute("class");
    out.removeAttribute("data-ax-id");
    out.removeAttribute("data-ax-r");
    for (const a of [...out.attributes])
      if (/^on|^data-|^aria-|^style$/.test(a.name)) out.removeAttribute(a.name);
    let decl = declOf(s, base(src.tagName.toLowerCase()), parent);
    // Fixed to the window on the page, the copy would pin it to another window: it sits where
    // it was within the component instead.
    if (s.position === "fixed" && src !== root) {
      const at = src.getBoundingClientRect();
      decl = decl.filter((d) => !/^(position|top|right|bottom|left):/.test(d));
      decl.push(
        "position:absolute",
        `top:${String(Math.round(at.top - rootBox.top))}px`,
        `left:${String(Math.round(at.left - rootBox.left))}px`,
      );
    }
    // A label that sits on one line on the page (a chip, a tab, a row's name) keeps to one line
    // in the copy: its box is pinned to the page's width, and the copy's text can come out a
    // hair wider, which would wrap it.
    const oneLine = [...src.childNodes].some((c) => {
      const t = (c.textContent ?? "").trim();
      if (c.nodeType !== 3 || t.length === 0 || t.length > 40) return false;
      const range = document.createRange();
      range.selectNodeContents(c);
      const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
      return lines.size === 1;
    });
    if (oneLine && s.whiteSpace === "normal") decl.push("white-space:nowrap");
    if (decl.length) out.setAttribute("style", decl.join(";"));
    // A placeholder's look lives in ::placeholder, which no inline style reaches: a rule does.
    if (
      (src instanceof HTMLInputElement || src instanceof HTMLTextAreaElement) &&
      src.placeholder
    ) {
      const ph = getComputedStyle(src, "::placeholder");
      const n = String(placeholders.length);
      out.setAttribute("data-ax-ph", n);
      placeholders.push(
        `[data-ax-ph="${n}"]::placeholder{color:${ph.color};opacity:${ph.opacity};-webkit-text-fill-color:${ph.getPropertyValue("-webkit-text-fill-color") || ph.color}}`,
      );
    }
    if (src instanceof HTMLImageElement) out.setAttribute("src", src.currentSrc || src.src);
    if (src instanceof HTMLImageElement) out.removeAttribute("srcset");
    if (src instanceof HTMLAnchorElement) out.removeAttribute("href");
    if (src.tagName === "svg" || src.closest("svg")) {
      // Keep svg internals as they are, with their computed color.
      const svg = src.cloneNode(true) as Element;
      svg.setAttribute("style", decl.join(";"));
      [...src.children].forEach((c, i) => {
        const o = svg.children[i];
        if (o) inlineSvg(c, o, s);
      });
      return svg;
    }
    const before = pseudo(src, "::before", s);
    if (before) out.appendChild(before);
    for (const child of src.childNodes) {
      if (child.nodeType === 3) out.appendChild(child.cloneNode());
      else if (child.nodeType === 1) {
        const c = copy(child as Element, s);
        if (c) out.appendChild(c);
      }
    }
    const after = pseudo(src, "::after", s);
    if (after) out.appendChild(after);
    return out;
  };
  const tree = copy(root, null) as Element | null;
  if (!tree) {
    frame.remove();
    return null;
  }
  // A product window often has a panel laid over it from outside its own tree (a chat or a
  // composer floating across its corner). The picture shows it, so the copy carries it too,
  // where it sits over the window and clipped by it.
  if (root.hasAttribute("data-ax-ui")) {
    const box = rootBox;
    const taken: Element[] = [];
    for (const el of document.querySelectorAll("body *")) {
      if (root.contains(el) || el.contains(root) || taken.some((t) => t.contains(el))) continue;
      const b = el.getBoundingClientRect();
      if (b.width < 160 || b.height < 80) continue;
      const w = Math.min(b.right, box.right) - Math.max(b.left, box.left);
      const h = Math.min(b.bottom, box.bottom) - Math.max(b.top, box.top);
      if (w <= 0 || h <= 0 || (w * h) / (b.width * b.height) < 0.4) continue;
      const s = getComputedStyle(el);
      if (s.visibility === "hidden" || parseFloat(s.opacity) < 0.05) continue;
      // Over the window, not under it: what the page shows at the middle of the overlap is it.
      const x = Math.max(b.left, box.left) + w / 2;
      const y = Math.max(b.top, box.top) + h / 2;
      const top = document.elementFromPoint(x, y);
      if (!top || !el.contains(top)) continue;
      const c = copy(el, getComputedStyle(el.parentElement ?? root)) as HTMLElement | null;
      if (!c) continue;
      c.setAttribute(
        "style",
        (c.getAttribute("style") ?? "").replace(
          /(^|;)(margin|top|left|right|bottom|position|transform|translate|inset)[^;]*/g,
          "",
        ) +
          `;position:absolute;left:${String(Math.round(b.left - box.left))}px;top:${String(Math.round(b.top - box.top))}px;width:${String(Math.round(b.width))}px;height:${String(Math.round(b.height))}px;z-index:10`,
      );
      tree.appendChild(c);
      taken.push(el);
    }
  }
  frame.remove();
  // The root sits where it is, not where its parent put it, nor where an entrance had moved
  // it when the page was read (a reveal caught halfway leaves a translate behind).
  tree.setAttribute(
    "style",
    (tree.getAttribute("style") ?? "").replace(
      /(^|;)(margin|top|left|right|bottom|position|transform|translate|scale|rotate)[^;]*/g,
      "",
    ) + ";position:relative",
  );
  // The root is where its absolute and fixed children are measured from, as on the page.
  const r = root.getBoundingClientRect();
  const bgOf = (el: Element | null): string => {
    for (let e = el; e; e = e.parentElement) {
      const c = getComputedStyle(e).backgroundColor;
      if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c;
    }
    return "rgb(255, 255, 255)";
  };
  return {
    html: tree.outerHTML + (placeholders.length ? `<style>${placeholders.join("")}</style>` : ""),
    width: Math.round(r.width),
    height: Math.round(r.height),
    ground: bgOf(root.parentElement),
    nodes,
    pictures,
  };
}

/** The styles a hover changes, read before and after (the node side moves the mouse). */
export function hoverStyles(id: string) {
  const el = document.querySelector(`[data-ax-id="${id}"]`);
  if (!el) return null;
  const s = getComputedStyle(el);
  const pick = [
    "background-color",
    "color",
    "border-top-color",
    "box-shadow",
    "transform",
    "translate",
    "rotate",
    "scale",
    "opacity",
    "filter",
    "background-image",
    "text-decoration-line",
  ];
  return Object.fromEntries(pick.map((p) => [p, s.getPropertyValue(p)]));
}

/** Running animations right now: CSS animations, transitions and Web Animations (Framer, GSAP's WAAPI). */
export function runningAnimations() {
  const sig = (el: Element | null) => {
    if (!el) return "";
    const c =
      typeof el.className === "string" ? el.className.split(/\s+/).filter(Boolean).slice(0, 2) : [];
    return el.tagName.toLowerCase() + (c.length ? "." + c.join(".") : "");
  };
  return document
    .getAnimations()
    .slice(0, 200)
    .map((a) => {
      const effect = a.effect as KeyframeEffect | null;
      const timing = effect?.getTiming();
      const frames = effect?.getKeyframes() ?? [];
      return {
        type: a.constructor.name,
        name:
          "animationName" in a
            ? (a as CSSAnimation).animationName
            : "transitionProperty" in a
              ? (a as CSSTransition).transitionProperty
              : a.id || "",
        target: sig(effect?.target ?? null),
        duration: typeof timing?.duration === "number" ? timing.duration : 0,
        delay: timing?.delay ?? 0,
        easing: timing?.easing ?? "",
        iterations: timing?.iterations === Infinity ? "infinite" : (timing?.iterations ?? 1),
        direction: timing?.direction ?? "normal",
        keyframes: frames.slice(0, 6).map((f) => {
          const o: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(f))
            if (!["composite", "computedOffset"].includes(k) && v !== null && v !== undefined)
              o[k] = v;
          return o;
        }),
      };
    });
}

/** Where elements below the fold start before they scroll into view: the page's reveal. */
export function revealStates() {
  const out: {
    key: string;
    opacity: string;
    transform: string;
    filter: string;
    clip: string;
    top: number;
  }[] = [];
  // First call: mark every element below the first screen that starts hidden, displaced, blurred
  // or clipped. Later calls read the marked ones again.
  let els = [...document.querySelectorAll("[data-ax-r]")];
  if (els.length === 0) {
    els = [...document.querySelectorAll("body *")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.top + scrollY < innerHeight || r.width < 8 || r.height < 8) return false;
        const s = getComputedStyle(el);
        return (
          parseFloat(s.opacity) < 0.99 ||
          s.transform !== "none" ||
          s.filter !== "none" ||
          s.clipPath !== "none"
        );
      })
      .slice(0, 800);
  }
  els.forEach((el, i) => {
    if (!el.getAttribute("data-ax-r")) el.setAttribute("data-ax-r", String(i));
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    out.push({
      key: el.getAttribute("data-ax-r") ?? String(i),
      opacity: s.opacity,
      transform: s.transform,
      filter: s.filter,
      clip: s.clipPath,
      top: Math.round(r.top + scrollY),
    });
  });
  return out;
}

/**
 * Which ink the page sets on which ground: text on orange may be white on one page and black on
 * another. A ground is the solid color under a text, or the picture or video it sits on
 * ("media:<src>"), read from what is really under the text's middle. Gradients say nothing.
 */
export async function inkOnGrounds() {
  type RGBA = { r: number; g: number; b: number; a: number };
  const parse = (c: string): RGBA | null => {
    const m = /rgba?\(([^)]+)\)/.exec(c);
    if (!m?.[1]) return null;
    const [r = 0, g = 0, b = 0, a = 1] = m[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    return { r, g, b, a };
  };
  const hex = (c: RGBA) =>
    "#" + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  const pageGround = (() => {
    for (const e of [document.body, document.documentElement]) {
      const c = parse(getComputedStyle(e).backgroundColor);
      if (c && c.a > 0.9) return hex(c);
    }
    return "#ffffff";
  })();
  const mediaIn = new Map<Element, Element[]>();
  const mediaOf = (a: Element) => {
    let m = mediaIn.get(a);
    if (!m) {
      m = [...a.querySelectorAll("video, img, canvas")];
      mediaIn.set(a, m);
    }
    return m;
  };
  const srcOf = (m: Element): string | null => {
    if (m instanceof HTMLVideoElement)
      return m.currentSrc || m.src || m.querySelector("source")?.src || null;
    if (m instanceof HTMLImageElement) return m.currentSrc || m.src || null;
    return null;
  };
  /**
   * What a text sits on, from the layout: climbing from it, the first ancestor that either holds,
   * before the text, a picture or video under the text's middle, or paints a ground of its own.
   */
  const groundUnder = (el: Element, x: number, y: number): string | null => {
    for (let a: Element | null = el; a && a !== document.documentElement; a = a.parentElement) {
      // The last one in the page is painted on top: a video over its poster.
      for (const m of [...mediaOf(a)].reverse()) {
        if (m.contains(el) || el.contains(m)) continue;
        // Painted under the text: before it in the page, and under its middle.
        if (!(m.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
        const r = m.getBoundingClientRect();
        if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
        if (
          getComputedStyle(m).visibility === "hidden" ||
          parseFloat(getComputedStyle(m).opacity) < 0.5
        )
          continue;
        const src = srcOf(m);
        return src ? `media:${src}` : null;
      }
      const st = getComputedStyle(a);
      if (st.backgroundImage !== "none") {
        const url = /url\("?([^")]+)"?\)/.exec(st.backgroundImage)?.[1];
        return url ? `media:${new URL(url, location.href).href}` : null;
      }
      const c = parse(st.backgroundColor);
      if (c && c.a > 0.9) return hex(c);
    }
    return pageGround;
  };
  const texts = [...document.querySelectorAll("body *")].filter((el) => {
    const own = [...el.childNodes].some(
      (n) => n.nodeType === 3 && (n.textContent ?? "").trim().length > 1,
    );
    if (!own) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  const top = (el: Element) => el.getBoundingClientRect().top + scrollY;
  texts.sort((a, b) => top(a) - top(b));
  const pairs = new Map<string, { chars: number; area: number }>();
  for (const el of texts) {
    const st = getComputedStyle(el);
    const c = parse(st.color);
    if (!c || c.a <= 0.3 || st.visibility === "hidden") continue;
    const r = el.getBoundingClientRect();
    const ground = groundUnder(el, r.left + r.width / 2, r.top + r.height / 2);
    if (!ground) continue;
    const key = `${hex(c)} ${ground}`;
    const chars = (el.textContent || "").trim().length;
    // How much of the ground the ink covers: a headline counts for more than a small label.
    const size = parseFloat(st.fontSize) / 16;
    const was = pairs.get(key) ?? { chars: 0, area: 0 };
    pairs.set(key, { chars: was.chars + chars, area: was.area + chars * size * size });
  }
  scrollTo(0, 0);
  await new Promise((r) => setTimeout(r, 50));
  return [...pairs.entries()]
    .sort((a, b) => b[1].area - a[1].area)
    .slice(0, 32)
    .map(([k, n]) => {
      const i = k.indexOf(" ");
      return {
        text: k.slice(0, i),
        ground: k.slice(i + 1),
        chars: n.chars,
        area: Math.round(n.area),
      };
    });
}
