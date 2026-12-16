/**
 * The motion kit: what a "script" act gets to move one of the page's components with.
 *
 * A script is a few lines an agent writes for one component: the body of a function of the act's
 * progress `t` (0 to 1), the scene's frame `f` and the kit `$`, run on every frame over the
 * component's HTML copy. Every frame starts from what the page gave the component: whatever the
 * kit touched the frame before is put back first, so any frame renders the same on its own, as a
 * video frame must, and a still of the middle of a script is the middle of the script.
 *
 * Everything lives inside one function with no imports and no closures, so its source can run as
 * is in a bare page too (the audit that checks scripts loads it there).
 */
export function motionScripts() {
  type Box = { x: number; y: number; w: number; h: number };
  type Props = Record<string, string | number>;
  type State = {
    styles: Map<Element, string | null>;
    attrs: Map<Element, Map<string, string | null>>;
    inner: Map<Element, string>;
    made: Set<Element>;
  };

  const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
  const bezier = (x1: number, y1: number, x2: number, y2: number) => (t: number) => {
    if (t <= 0 || t >= 1) return clamp01(t);
    let lo = 0;
    let hi = 1;
    let u = t;
    for (let i = 0; i < 24; i++) {
      u = (lo + hi) / 2;
      const x = 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u ** 2 * x2 + u ** 3;
      if (x < t) lo = u;
      else hi = u;
    }
    return 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u ** 2 * y2 + u ** 3;
  };
  const curve = (css: string) => {
    const m = /cubic-bezier\(([^)]+)\)/.exec(css);
    if (!m?.[1]) return css === "linear" ? (t: number) => clamp01(t) : bezier(0.25, 0.1, 0.25, 1);
    const [a = 0, b = 0, c = 1, d = 1] = m[1].split(",").map(Number);
    return bezier(a, b, c, d);
  };
  const ease = {
    out: bezier(0.23, 1, 0.32, 1),
    inOut: bezier(0.77, 0, 0.175, 1),
    soft: bezier(0.4, 0, 0.2, 1),
    linear: (t: number) => clamp01(t),
    curve,
  };

  /** The kit of one component, kept on its root across frames. */
  function kitOf(root: HTMLElement) {
    const holder = root as HTMLElement & { axKit?: ReturnType<typeof make> };
    holder.axKit ??= make(root);
    return holder.axKit;
  }

  function make(root: HTMLElement) {
    const state: State = { styles: new Map(), attrs: new Map(), inner: new Map(), made: new Set() };
    let frame = 0;
    const keep = (el: Element) => {
      if (!state.styles.has(el)) state.styles.set(el, el.getAttribute("style"));
    };
    const scale = () => {
      const r = root.getBoundingClientRect();
      return root.offsetWidth > 0 ? r.width / root.offsetWidth : 1;
    };
    const visibleText = (el: Element) => el.textContent.replace(/\s+/g, " ").trim();
    const norm = (s: string) => s.replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
    const $ = {
      /** The component's root element. */
      root,
      ease,
      /** Progress 0..1 between two frames of the scene, eased (out by default). */
      span(a: number, b: number, e: (t: number) => number = ease.out) {
        return e(clamp01((frame - a) / Math.max(1, b - a)));
      },
      mix(a: number, b: number, k: number) {
        return a + (b - a) * k;
      },
      /** A number in 0..1 that is the same for the same seed on every frame. */
      noise(seed: number) {
        const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
        return x - Math.floor(x);
      },
      /** The smallest element whose text holds these words, or null. */
      text(words: string, within: Element = root): HTMLElement | null {
        const want = norm(words);
        let best: HTMLElement | null = null;
        for (const el of within.querySelectorAll<HTMLElement>("*")) {
          if (el.closest("[data-ax-made]")) continue;
          if (norm(el.textContent).includes(want) && (!best || best.contains(el))) best = el;
        }
        return best;
      },
      all(selector: string, within: Element = root): HTMLElement[] {
        return [...within.querySelectorAll<HTMLElement>(selector)].filter(
          (el) => !el.closest("[data-ax-made]"),
        );
      },
      one(selector: string, within: Element = root): HTMLElement | null {
        return $.all(selector, within)[0] ?? null;
      },
      /** Where an element is, in the component's own pixels (from its top left). */
      box(el: Element): Box {
        const o = root.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        const s = scale();
        return {
          x: (r.left - o.left) / s,
          y: (r.top - o.top) / s,
          w: r.width / s,
          h: r.height / s,
        };
      },
      /** Inline styles for this frame; the page's own are back on the next. */
      set(el: Element | null | undefined, props: Props) {
        if (!(el instanceof HTMLElement || el instanceof SVGElement)) return;
        keep(el);
        // A page's own transition would ease what the script sets over real time: every frame
        // shows exactly what the script says, the same however it is rendered.
        el.style.setProperty("transition", "none", "important");
        for (const [k, v] of Object.entries(props)) {
          // camelCase to the CSS name; webkitTextFillColor is -webkit-text-fill-color.
          const name = k.startsWith("--")
            ? k
            : k
                .replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
                .replace(/^(webkit|moz|ms)-/, "-$1-");
          el.style.setProperty(name, String(v));
        }
      },
      /** An attribute for this frame (an SVG path's d, a circle's r). */
      attr(el: Element | null | undefined, name: string, value: string | number) {
        if (!el) return;
        let own = state.attrs.get(el);
        if (!own) state.attrs.set(el, (own = new Map<string, string | null>()));
        if (!own.has(name)) own.set(name, el.getAttribute(name));
        el.setAttribute(name, String(value));
      },
      /** Other words in an element for this frame: the page's own words only. */
      say(el: Element | null | undefined, words: string) {
        if (!el) return;
        if (!state.inner.has(el)) state.inner.set(el, el.innerHTML);
        el.textContent = words;
      },
      /** An element's inside rebuilt for this frame: its own words split into pieces to move. */
      html(el: Element | null | undefined, markup: string) {
        if (!el) return;
        if (!state.inner.has(el)) state.inner.set(el, el.innerHTML);
        el.innerHTML = markup;
      },
      /** A copy of one of the component's elements, for this frame, placed by the caller. */
      clone(el: Element, parent: Element = root): HTMLElement {
        const copy = el.cloneNode(true) as HTMLElement;
        copy.dataset.axMade = "";
        parent.appendChild(copy);
        state.made.add(copy);
        return copy;
      },
      /** A plain shape for this frame: a line, a ring, a highlight, in the page's colours. */
      shape(css: string, parent: Element = root): HTMLElement {
        const el = document.createElement("div");
        el.dataset.axMade = "";
        el.style.cssText = `position:absolute;pointer-events:none;${css}`;
        if (parent === root && getComputedStyle(root).position === "static") {
          $.set(root, { position: "relative" });
        }
        parent.appendChild(el);
        state.made.add(el);
        return el;
      },
      /** A line's figures rolled toward their value: k = 0 shows zeros, 1 the page's figures. */
      count(words: string, k: number) {
        return words.replace(/\d[\d,.]*/g, (n) => {
          const plain = n.replace(/,/g, "");
          const dot = plain.indexOf(".");
          const decimals = dot >= 0 ? plain.length - dot - 1 : 0;
          const v = Number(plain) * clamp01(k);
          const s = v.toFixed(decimals);
          return n.includes(",") ? s.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : s;
        });
      },
      /** The text an element shows. */
      words: visibleText,
    };
    const restore = () => {
      for (const el of state.made) el.remove();
      state.made.clear();
      for (const [el, html] of state.inner) el.innerHTML = html;
      state.inner.clear();
      for (const [el, own] of state.attrs) {
        for (const [name, v] of own) {
          if (v === null) el.removeAttribute(name);
          else el.setAttribute(name, v);
        }
      }
      state.attrs.clear();
      for (const [el, css] of state.styles) {
        if (css === null) el.removeAttribute("style");
        else el.setAttribute("style", css);
      }
      state.styles.clear();
    };
    return {
      $,
      restore,
      at(f: number) {
        frame = f;
      },
    };
  }

  /**
   * What a script may not reach: the clock, chance, the network, the page around it. (eval can't
   * be a parameter in strict code; the film's check refuses the word instead.)
   */
  const SHADOWED = [
    "window",
    "document",
    "globalThis",
    "self",
    "parent",
    "top",
    "frames",
    "Date",
    "performance",
    "fetch",
    "XMLHttpRequest",
    "WebSocket",
    "setTimeout",
    "setInterval",
    "requestAnimationFrame",
    "navigator",
    "location",
    "localStorage",
    "sessionStorage",
    "indexedDB",
    "Function",
    "Math",
  ];
  const calm = Object.freeze(
    Object.fromEntries(
      Object.getOwnPropertyNames(Math)
        .filter((k) => k !== "random")
        .map((k) => [k, (Math as unknown as Record<string, unknown>)[k]]),
    ),
  );
  const compiled = new Map<string, (...args: unknown[]) => unknown>();

  /** Compiles a script's code, or says why it can't. */
  function compile(code: string): ((...args: unknown[]) => unknown) | string {
    const known = compiled.get(code);
    if (known) return known;
    try {
      // eslint-disable-next-line @typescript-eslint/no-implied-eval
      const fn = new Function("t", "f", "$", ...SHADOWED, `"use strict";\n${code}`) as (
        ...args: unknown[]
      ) => unknown;
      compiled.set(code, fn);
      return fn;
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
  }

  /**
   * Runs one frame of a component's scripts. Puts back what they touched on the frame before,
   * then runs each with its progress. Returns the errors, by script.
   */
  function run(
    root: HTMLElement,
    scripts: { at: number; duration: number; code: string }[],
    f: number,
  ): { index: number; message: string }[] {
    const kit = kitOf(root);
    kit.restore();
    kit.at(f);
    const errors: { index: number; message: string }[] = [];
    scripts.forEach((s, index) => {
      const fn = compile(s.code);
      if (typeof fn === "string") {
        errors.push({ index, message: fn });
        return;
      }
      const t = clamp01((f - s.at) / Math.max(1, s.duration));
      try {
        fn(t, f, kit.$, ...SHADOWED.map((name) => (name === "Math" ? calm : undefined)));
      } catch (e) {
        errors.push({ index, message: e instanceof Error ? e.message : String(e) });
      }
    });
    return errors;
  }

  /** Puts back everything the scripts touched: the component as the page gave it. */
  function reset(root: HTMLElement) {
    kitOf(root).restore();
  }

  return { run, reset, compile, SHADOWED };
}

/** The kit's source, to run it in a bare page: `(${MOTION_SCRIPTS})()`. */
export const MOTION_SCRIPTS = motionScripts.toString();

/** Names a script may not use: it runs without them. */
export const SCRIPT_SHADOWED = motionScripts().SHADOWED;
