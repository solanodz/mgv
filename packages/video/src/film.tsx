import { Audio, Video } from "@remotion/media";
import {
  filmSize,
  cameraAt,
  pathAt,
  countedText,
  filmTimeline,
  pieceOf,
  normText,
  type Film,
  type FilmAct,
  type FilmBox,
  type FilmNode,
  type FilmScene,
  type FilmSpan,
  type Scene,
} from "@repo/schema";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  Sequence,
  cancelRender,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Inspector } from "./inspect.js";
import { motionScripts } from "./kit.js";
import { soundPlan } from "./sfx.js";

/** The most frames a build takes to bring in its pieces, before the last one settles. */
const BUILD_SPAN = 48;

/**
 * Plays a film (see @repo/schema's film.ts): scenes built from a page's extraction, each handing
 * off to the next with a scroll, a push, a morph or a grow. The extraction's folder is served
 * at public/films/<reference>/: its dna.json lists the faces to load, and its components/
 * hold the page's own parts as standalone HTML.
 */

type Size = { width: number; height: number };
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
type Ease = (t: number) => number;

/** A CSS curve as an easing: cubic-bezier(…), the keywords, or linear. */
export function curve(css: string): Ease {
  const m = /cubic-bezier\(([^)]+)\)/.exec(css);
  if (m?.[1]) {
    const [a = 0, b = 0, c = 1, d = 1] = m[1].split(",").map(Number);
    return Easing.bezier(a, b, c, d);
  }
  const named: Record<string, [number, number, number, number]> = {
    ease: [0.25, 0.1, 0.25, 1],
    "ease-in": [0.42, 0, 1, 1],
    "ease-out": [0, 0, 0.58, 1],
    "ease-in-out": [0.42, 0, 0.58, 1],
  };
  const n = named[css.trim()];
  return n ? Easing.bezier(...n) : (t) => t;
}

/** `#rrggbb` or `#rrggbb/alpha` as CSS. */
export function css(color: string | undefined): string | undefined {
  if (!color) return undefined;
  if (color === "transparent") return color;
  const [hex = "#000000", alpha] = color.split("/");
  if (alpha === undefined) return hex;
  const v = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `rgba(${String(v(1))}, ${String(v(3))}, ${String(v(5))}, ${alpha})`;
}

type FilmCtx = {
  film: Film;
  base: string;
  ease: Ease;
  move: Ease;
  fragments: Record<string, string>;
};
const Ctx = createContext<FilmCtx | null>(null);
const useFilm = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("A film node outside a film.");
  return c;
};
const file = (base: string, f: string) => staticFile(`${base}/${f}`);

// ── Loading the page's faces and components ───────────────────────────────────

type DnaFace = {
  family: string;
  weight: string;
  style: string;
  file: string;
  unicodeRange?: string;
};

function usePageAssets(film: Film): Record<string, string> | null {
  const [fragments, setFragments] = useState<Record<string, string> | null>(null);
  const [handle] = useState(() => delayRender(`Loading ${film.reference}'s faces and components`));
  useEffect(() => {
    const base = `films/${film.reference}`;
    const used = new Set<string>();
    const walk = (list: FilmNode[]) => {
      for (const n of list) {
        if (n.type === "component") used.add(n.component);
        if (n.type === "box") walk(n.children);
      }
    };
    film.scenes.forEach((s) => {
      walk(s.children);
    });
    void (async () => {
      try {
        const read = async (path: string) => {
          const r = await fetch(file(base, path));
          if (!r.ok) throw new Error(`Missing ${path} (${String(r.status)})`);
          return r;
        };
        const dna = (await (await read("dna.json")).json()) as {
          fonts: DnaFace[];
        };
        await Promise.all(
          dna.fonts.map(async (f) => {
            const face = new FontFace(f.family, `url("${file(base, f.file)}")`, {
              weight: f.weight,
              style: f.style,
              ...(f.unicodeRange ? { unicodeRange: f.unicodeRange } : {}),
            });
            document.fonts.add(await face.load());
          }),
        );
        const out: Record<string, string> = {};
        await Promise.all(
          [...used].map(async (c) => {
            const html = await (await read(`components/${c}.html`)).text();
            const body = /<body[^>]*>([\s\S]*)<\/body>/.exec(html)?.[1] ?? "";
            // Its pictures sit next to its HTML: point them at where the film serves them.
            out[c] = body
              .replace(
                /src="(?![a-z]+:|\/)([^"]+)"/g,
                (_, f: string) => `src="${file(base, `components/${f}`)}"`,
              )
              .replace(
                /url\((&quot;|["']?)(asset-(?:(?!&quot;|["')]).)+)\1\)/g,
                (_, q: string, f: string) => `url(${q}${file(base, `components/${f}`)}${q})`,
              );
          }),
        );
        // Every picture the components show, loaded before any frame is taken: one still
        // arriving would leave a frame without it, and the film would flicker.
        const pictures = new Set<string>();
        for (const html of Object.values(out)) {
          for (const m of html.matchAll(
            /src="([^"]+)"|url\((?:&quot;|["'])?((?:(?!&quot;|["')]).)+)/g,
          )) {
            const u = (m[1] ?? m[2] ?? "").replace(/&amp;/g, "&");
            if (u && !u.startsWith("data:") && !/\.(woff2?|ttf|otf)$/.test(u)) pictures.add(u);
          }
        }
        await Promise.all(
          [...pictures].map((u) => {
            const img = new Image();
            img.src = u;
            return img.decode().catch(() => undefined);
          }),
        );
        setFragments(out);
      } catch (err) {
        cancelRender(err instanceof Error ? err : new Error(String(err)));
      }
    })();
  }, [film]);
  useEffect(() => {
    if (fragments) continueRender(handle);
  }, [fragments, handle]);
  return fragments;
}

// ── Motion of one node ────────────────────────────────────────────────────────

type EnterSpec = Exclude<FilmNode["enter"], undefined>;
type Pose = {
  opacity: number;
  x: number;
  y: number;
  blur: number;
  scale: number;
  rx: number;
  ry: number;
};

/** Where an entrance has got to on frame `f`: from its start pose to rest. */
function entrance(f: number, e: EnterSpec, d: Film["motion"]["enter"], ease: Ease): Pose {
  const c = typeof e === "number" ? { at: e } : e;
  const dur = c.duration ?? d.duration;
  const t = interpolate(f, [c.at, c.at + dur], [0, 1], { ...clamp, easing: ease });
  const s0 = c.scale ?? d.scale;
  return {
    opacity: t,
    x: (1 - t) * (c.x ?? 0),
    y: (1 - t) * (c.y ?? d.y),
    blur: (1 - t) * (c.blur ?? d.blur),
    scale: s0 + (1 - s0) * t,
    rx: (1 - t) * (c.rotateX ?? 0),
    ry: (1 - t) * (c.rotateY ?? 0),
  };
}

/** A turn in depth, seen from a camera in front of the frame. */
const tilt = (rx: number, ry: number) =>
  Math.abs(rx) > 0.01 || Math.abs(ry) > 0.01
    ? `perspective(1800px) rotateX(${String(rx)}deg) rotateY(${String(ry)}deg) `
    : "";

const atOf = (e: EnterSpec | undefined) => (e === undefined ? 0 : typeof e === "number" ? e : e.at);

function useMotion(n: FilmNode, inherited: number | undefined, scene: FilmScene): CSSProperties {
  const f = useCurrentFrame();
  const { film, ease, move } = useFilm();
  const d = film.motion.enter;
  const e = n.enter ?? inherited;
  let opacity = n.opacity ?? 1;
  let y = 0;
  let x = 0;
  let blur = 0;
  let scale = 1;
  let rotate = 0;
  let rx = 0;
  let ry = 0;
  if (e !== undefined) {
    const pose = entrance(f, e, d, ease);
    opacity *= pose.opacity;
    y += pose.y;
    x += pose.x;
    blur += pose.blur;
    scale *= pose.scale;
    rx += pose.rx;
    ry += pose.ry;
  }
  if (n.exit !== undefined) {
    const u = interpolate(f, [n.exit, n.exit + Math.round(d.duration * 0.6)], [0, 1], {
      ...clamp,
      easing: Easing.bezier(0.4, 0, 1, 1),
    });
    opacity *= 1 - u;
    y -= u * d.y;
    blur += u * d.blur;
  }
  if (n.loop) {
    const { kind, amount, period } = n.loop;
    if (kind === "bob") y += Math.sin((f / period) * Math.PI * 2) * amount;
    if (kind === "drift") {
      scale *=
        1 +
        (amount / 100) *
          (1 - interpolate(f, [0, scene.duration], [0, 1], { ...clamp, easing: ease }));
    }
    if (kind === "spin") rotate += (f / 30) * amount;
  }
  if (n.path) {
    const p = pathAt(n.path, f, move);
    x += p.x;
    y += p.y;
    scale *= p.scale;
  }
  return {
    opacity,
    transform: `${tilt(rx, ry)}translate(${String(x)}px, ${String(y)}px) scale(${String(scale)}) rotate(${String(rotate)}deg)`,
    filter: blur > 0.05 ? `blur(${String(blur)}px)` : undefined,
  };
}

const placed = (n: FilmNode): CSSProperties =>
  n.frame
    ? { position: "absolute", left: n.frame.x, top: n.frame.y, width: n.frame.w, height: n.frame.h }
    : { position: "relative" };

// ── Nodes ─────────────────────────────────────────────────────────────────────

const JUSTIFY = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  between: "space-between",
} as const;
const ALIGN = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  stretch: "stretch",
} as const;

type BoxLook = {
  [K in "fill" | "border" | "radius" | "padding" | "clip" | "layout"]?: FilmBox[K] | undefined;
};

export function boxStyle(b: BoxLook, size?: { w: number; h: number }): CSSProperties {
  const pad =
    b.padding === undefined
      ? undefined
      : typeof b.padding === "number"
        ? b.padding
        : `${String(b.padding[0])}px ${String(b.padding[1])}px`;
  const pill = size ? Math.min(size.w, size.h) / 2 : 9999;
  return {
    background: css(b.fill),
    border: b.border ? `${String(b.border.width)}px solid ${css(b.border.color) ?? ""}` : undefined,
    borderRadius: b.radius === "pill" ? pill : b.radius,
    padding: pad,
    overflow: b.clip ? "hidden" : undefined,
    display: "flex",
    flexDirection: b.layout?.direction ?? "column",
    gap: b.layout?.gap,
    alignItems: ALIGN[b.layout?.align ?? "start"],
    justifyContent: JUSTIFY[b.layout?.justify ?? "start"],
    boxSizing: "border-box",
  };
}

/** An iPhone's proportions, by its width: a titanium edge, a thin black bezel, the screen. */
export function phoneGeometry(w: number) {
  const edge = w * 0.011;
  const bezel = w * 0.017;
  const inset = edge + bezel;
  const screen = w - inset * 2;
  // The screen's corner is about 13.7% of its width; the body's follows it out.
  const screenRadius = screen * 0.137;
  return { edge, bezel, inset, screen, screenRadius, radius: screenRadius + inset };
}

const TITANIUM = "linear-gradient(145deg, #6b6b70 0%, #2b2b2e 38%, #4b4b50 62%, #26262a 100%)";

/**
 * A phone drawn in code, no picture: the body, its buttons, the bezel, the screen its children
 * sit on (placed from the screen's corner, cut to its corners) and, unless the screen brings its
 * own, the Dynamic Island.
 */
function Phone({
  style,
  w,
  h,
  island,
  children,
}: {
  style: CSSProperties;
  w: number;
  h: number;
  island: boolean;
  children: ReactNode;
}) {
  const g = phoneGeometry(w);
  const button = (side: "left" | "right", top: number, height: number): CSSProperties => ({
    position: "absolute",
    [side]: -w * 0.009,
    top: h * top,
    width: w * 0.012,
    height: h * height,
    borderRadius: w * 0.006,
    background: TITANIUM,
  });
  return (
    <div style={{ ...style, overflow: "visible" }}>
      <div style={button("left", 0.18, 0.034)} />
      <div style={button("left", 0.245, 0.062)} />
      <div style={button("left", 0.325, 0.062)} />
      <div style={button("right", 0.27, 0.098)} />
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: g.radius,
          background: TITANIUM,
          boxShadow:
            "0 48px 96px rgba(0,0,0,0.20), 0 16px 32px rgba(0,0,0,0.12), inset 0 0 0 1px rgba(255,255,255,0.18)",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: g.edge,
          borderRadius: g.radius - g.edge,
          background: "#050505",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: g.inset,
          borderRadius: g.screenRadius,
          overflow: "hidden",
          background: "#000",
          isolation: "isolate",
        }}
      >
        {children}
        {/* Glass: a faint sheen from the top left. */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            background:
              "linear-gradient(155deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 35%)",
          }}
        />
      </div>
      {island ? (
        <div
          style={{
            position: "absolute",
            left: (w - w * 0.27) / 2,
            top: g.inset + w * 0.028,
            width: w * 0.27,
            height: w * 0.078,
            borderRadius: w,
            background: "#000",
          }}
        />
      ) : null}
    </div>
  );
}

function Children({
  list,
  box,
  scene,
  hidden,
}: {
  list: FilmNode[];
  box?: FilmBox;
  scene: FilmScene;
  hidden?: Set<string> | undefined;
}) {
  const at =
    box?.enter === undefined ? 0 : typeof box.enter === "number" ? box.enter : box.enter.at;
  return (
    <>
      {list.map((n, i) => (
        <NodeView
          key={n.id ?? `${n.type}-${String(i)}`}
          node={n}
          scene={scene}
          inherited={box?.stagger !== undefined ? at + i * box.stagger : undefined}
          hidden={hidden}
        />
      ))}
    </>
  );
}

function NodeView({
  node: n,
  scene,
  inherited,
  hidden,
}: {
  node: FilmNode;
  scene: FilmScene;
  inherited?: number | undefined;
  hidden?: Set<string> | undefined;
}): ReactElement | null {
  // Words that enter one by one carry the entrance themselves; the line only places them.
  const byWord = n.type === "text" && n.byWord !== undefined;
  const motion = useMotion(
    byWord ? { ...n, enter: undefined } : n,
    byWord ? undefined : inherited,
    scene,
  );
  const { base, fragments, film, ease } = useFilm();
  const f = useCurrentFrame();
  const uid = useId().replace(/:/g, "");
  if (n.id && hidden?.has(n.id)) return null;
  const style: CSSProperties = { ...placed(n), ...motion };
  switch (n.type) {
    case "box":
      if (n.device && n.frame) {
        return (
          <Phone style={style} w={n.frame.w} h={n.frame.h} island={n.device.island}>
            <Children list={n.children} box={n} scene={scene} />
          </Phone>
        );
      }
      return (
        <div style={{ ...style, ...boxStyle(n, n.frame) }}>
          <Children list={n.children} box={n} scene={scene} />
        </div>
      );
    case "text": {
      if (n.through && n.frame) {
        return <Through n={n} style={style} src={file(base, n.through)} clip={`through-${uid}`} />;
      }
      const shownText = textView(n, style, f, ease, film, inherited);
      return n.becomes ? (
        <Becoming spec={n.becomes} frame={f}>
          {shownText}
        </Becoming>
      ) : (
        shownText
      );
    }
    case "wall":
      return <WallView n={n} style={style} frame={f} base={base} fragments={fragments} />;
    case "image": {
      const masks = {
        none: undefined,
        radial: "radial-gradient(closest-side, #000 82%, transparent 100%)",
        "fade-x": "linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent)",
        "fade-y": "linear-gradient(180deg, transparent, #000 12%, #000 88%, transparent)",
      } as const;
      return (
        <div style={{ ...style, display: "grid", placeItems: "center" }}>
          <Img
            src={file(base, n.src)}
            style={{
              width: n.w ?? n.frame?.w ?? "auto",
              height: n.h ?? n.frame?.h ?? "auto",
              objectFit: n.fit,
              filter: n.invert ? `invert(${String(n.invert)})` : undefined,
              mixBlendMode: n.blend,
              maskImage: masks[n.mask],
            }}
          />
        </div>
      );
    }
    case "video":
      return (
        <div
          style={{
            ...style,
            overflow: "hidden",
            ...(n.frame ? {} : { position: "absolute", inset: 0 }),
          }}
        >
          <Video
            src={file(base, n.src)}
            loop
            muted
            trimBefore={n.start > 0 ? Math.round(n.start * 30) : undefined}
            objectFit="cover"
            style={{ width: "100%", height: "100%" }}
          />
        </div>
      );
    case "component":
      return (
        <div data-component="Component" data-cam-id={n.component} data-node-id={n.id} style={style}>
          <Acted
            html={respelled(fragments[n.component] ?? "", n.respell)}
            zoom={n.scale}
            acts={n.acts}
            frame={f}
          />
        </div>
      );
    case "marquee": {
      const width = n.items.length * n.itemWidth;
      const travel = f * n.speed;
      const offset = -(((travel % width) + width) % width);
      return (
        <div
          style={{ ...style, height: n.height, overflow: "hidden", width: n.frame?.w ?? "100%" }}
        >
          <div
            style={{
              position: "absolute",
              display: "flex",
              transform: `translateX(${String(offset)}px)`,
            }}
          >
            {[...n.items, ...n.items].map((src, i) => (
              <div
                key={i}
                style={{
                  width: n.itemWidth,
                  height: n.height,
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <Img
                  src={file(base, src)}
                  style={{
                    width: n.itemWidth * 0.66,
                    height: n.height * 0.7,
                    objectFit: "contain",
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      );
    }
  }
}

/** A text as it shows on a frame: its words, swapped, counted or entering one by one. */
function textView(
  n: Extract<FilmNode, { type: "text" }>,
  style: CSSProperties,
  f: number,
  ease: Ease,
  film: Film,
  inherited: number | undefined,
): ReactElement {
  const step = [...(n.steps ?? [])].reverse().find((s) => f >= s.at);
  const said = step?.text ?? n.text;
  // A figure counts on the page's own entrance curve, so it lands rather than stops.
  const shown = n.count
    ? countedText(
        said,
        ease(interpolate(f, [n.count.at, n.count.at + n.count.duration], [0, 1], clamp)),
      )
    : said;
  return (
    <div
      data-component="Text"
      data-cam-id={n.id ?? shown.slice(0, 24)}
      style={{
        ...style,
        fontFamily: `"${n.font.family}"`,
        fontSize: n.font.size,
        fontWeight: n.font.weight,
        letterSpacing: `${String(n.font.tracking)}em`,
        lineHeight: n.font.leading,
        color: css(step?.color ?? n.color),
        textAlign: n.align,
        fontVariantNumeric: n.count ? "tabular-nums" : undefined,
        width: n.width ?? n.frame?.w,
        maxWidth: n.width,
        whiteSpace: "pre-line",
        textWrap: "balance",
      }}
    >
      {n.byWord === undefined ? (
        shown
      ) : (
        <Words
          text={shown}
          start={
            step
              ? typeof n.enter === "object"
                ? { ...n.enter, at: step.at }
                : { at: step.at }
              : (n.enter ?? inherited ?? 0)
          }
          every={n.byWord}
          frame={f}
          enter={film.motion.enter}
          ease={ease}
        />
      )}
    </div>
  );
}

/** A line whose words enter one at a time, `every` frames apart. */
function Words({
  text,
  start,
  every,
  frame,
  enter,
  ease,
}: {
  text: string;
  start: EnterSpec;
  every: number;
  frame: number;
  enter: Film["motion"]["enter"];
  ease: Ease;
}) {
  const at = atOf(start);
  const words = text.split(/(\s+)/);
  // The index of each word among the words, skipping the spaces between them.
  const order = words.map((_, i) => Math.floor(i / 2));
  return (
    <>
      {words.map((w, i) => {
        if (/^\s+$/.test(w)) return w.includes("\n") ? <br key={i} /> : " ";
        const k = order[i] ?? 0;
        const own: EnterSpec =
          typeof start === "number" ? at + k * every : { ...start, at: at + k * every };
        const p = entrance(frame, own, enter, ease);
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              opacity: p.opacity,
              transform: `${tilt(p.rx, p.ry)}translate(${String(p.x)}px, ${String(p.y)}px) scale(${String(p.scale)})`,
              filter: p.blur > 0.05 ? `blur(${String(p.blur)}px)` : undefined,
            }}
          >
            {w}
          </span>
        );
      })}
    </>
  );
}

const PRESS = 16;

/** The motion kit the agent's scripts run with (see kit.ts). */
const SCRIPTS = motionScripts();

/**
 * One of the page's components, with what happens in it: it builds itself, a line of it is
 * written out, a field typed into, a button pressed. Every frame sets the parts from scratch,
 * so any frame renders the same on its own.
 */
function Acted({
  html,
  zoom,
  acts,
  frame,
}: {
  html: string;
  zoom: number;
  acts: FilmAct[] | undefined;
  frame: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const outer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    // A line in other capitals takes the room it had, so nothing around it moves or wraps.
    for (const el of root.querySelectorAll<HTMLElement>("[data-ax-respell]:not([data-ax-fit])")) {
      el.dataset.axFit = "";
      const width = () => el.getBoundingClientRect().width;
      const as = el.textContent;
      el.textContent = el.dataset.axRespell ?? as;
      const was = width();
      el.textContent = as;
      // Tighter by a hair until it fits (in em, so the camera's scale doesn't matter).
      let lo = 0;
      let hi = 0.08;
      if (width() > was) {
        for (let i = 0; i < 12; i++) {
          const mid = (lo + hi) / 2;
          el.style.letterSpacing = `${String(-mid)}em`;
          if (width() > was) lo = mid;
          else hi = mid;
        }
        el.style.letterSpacing = `${String(-hi)}em`;
      }
    }
    if (!acts) return;
    // What the component's scripts touched on the frame before goes back first, so the acts
    // below find the page's own parts.
    const written = acts.filter((a): a is Extract<FilmAct, { do: "script" }> => a.do === "script");
    if (written.length > 0) SCRIPTS.reset(root);
    outer.current?.querySelectorAll("[data-ax-cursor]").forEach((el) => {
      el.remove();
    });
    const moved: [HTMLElement, Extract<FilmAct, { do: "move" }>][] = [];
    for (const a of acts) {
      if (a.do === "build") {
        const lift = Easing.bezier(0.23, 1, 0.32, 1);
        // However many pieces it has, the build lands within two seconds: a whole product window
        // of a few hundred pieces, two frames apart, would still be arriving when its scene ends.
        const all = pieces(root);
        const every = Math.min(a.every, BUILD_SPAN / Math.max(1, all.length));
        all.forEach((el, i) => {
          const t = interpolate(frame, [a.at + i * every, a.at + i * every + 12], [0, 1], {
            ...clamp,
            easing: lift,
          });
          // The copy carries each element's own styles inline, so a piece arrives at what the
          // page gave it: one it keeps hidden (a tooltip, a menu) stays hidden.
          const own = ownStyle(el);
          const full = own.opacity === "" ? 1 : Number(own.opacity);
          el.style.opacity = t >= 1 ? own.opacity : String(t * (Number.isFinite(full) ? full : 1));
          el.style.translate = t >= 1 ? own.translate : `0 ${String((1 - t) * 10)}px`;
          el.style.filter = t >= 1 ? own.filter : `blur(${String((1 - t) * 3)}px)`;
        });
      } else if (a.do === "write") {
        const node = findLine(root, a.text);
        if (!node) continue;
        const full = (node.axText ??= node.data);
        const t = interpolate(frame, [a.at, a.at + a.duration], [0, 1], clamp);
        const shown = Math.round(t * full.length);
        node.data = full.slice(0, shown);
        // What is still to be written keeps its place, unseen, so the line never rewraps and
        // nothing after it moves as it grows; what follows it in its line (a mention, a link)
        // shows once the writing reaches it.
        const own = (el: ChildNode | null, key: "axCaret" | "axRest") =>
          el instanceof HTMLElement && el.dataset[key] !== undefined ? el : null;
        let bar = own(node.nextSibling, "axCaret");
        let rest = own(bar ? bar.nextSibling : node.nextSibling, "axRest");
        if (shown < full.length) {
          if (!rest) {
            rest = document.createElement("span");
            rest.dataset.axRest = "";
            rest.style.visibility = "hidden";
            (bar ?? node).after(rest);
          }
          rest.textContent = full.slice(shown);
        } else if (rest) {
          rest.remove();
          rest = null;
        }
        // Everything after it in its line waits, also what follows the tokens it sits in (the
        // comma after a string in code), up to the line's block.
        const waiting = shown < full.length;
        // Returns false once it reaches the end of the line (a line break in code, a <br>).
        const wait = (from: ChildNode): boolean => {
          for (let el = from.nextSibling; el; el = el.nextSibling) {
            if (el instanceof Text && el.data.includes("\n")) {
              // Words before the break on this line still wait; the next lines don't.
              const [head = ""] = el.data.split("\n");
              if (head.trim() !== "") {
                const t = el;
                t.splitText(head.length);
                const wrap = document.createElement("span");
                wrap.dataset.axLoose = "";
                t.replaceWith(wrap);
                wrap.append(t);
                original(wrap);
                wrap.style.visibility = waiting ? "hidden" : "";
              }
              return false;
            }
            if (el instanceof HTMLElement && el.tagName === "BR") return false;
            // Loose words (the period after a mention) go in a span of their own, the same
            // words in the same place.
            if (el instanceof Text && el.data.trim() !== "") {
              const wrap = document.createElement("span");
              wrap.dataset.axLoose = "";
              el.replaceWith(wrap);
              wrap.append(el);
              el = wrap;
            }
            if (!(el instanceof HTMLElement)) continue;
            original(el);
            el.style.visibility = waiting ? "hidden" : (styleOf(el, "visibility") ?? "");
          }
          return true;
        };
        if (wait(rest ?? bar ?? node)) {
          for (
            let up = node.parentElement;
            up && up !== root && getComputedStyle(up).display.startsWith("inline");
            up = up.parentElement
          ) {
            if (!wait(up)) break;
          }
        }
        // The caret shows while writing and blinks a little after, then goes. It takes no room.
        const since = frame - (a.at + a.duration);
        const caret = frame >= a.at && (since < 0 || (since < 24 && since % 16 < 8));
        if (caret && !bar) {
          bar = document.createElement("span");
          bar.dataset.axCaret = "";
          bar.style.cssText =
            "display:inline-block;width:0.07em;height:1.1em;margin-left:0.04em;margin-right:-0.11em;vertical-align:text-bottom;background:currentColor";
          node.after(bar);
        } else if (!caret && bar) bar.remove();
      } else if (a.do === "type") {
        const field = findField(root, a.field);
        if (!field) continue;
        const t = interpolate(frame, [a.at, a.at + a.duration], [0, 1], clamp);
        const shown = a.text.slice(0, Math.round(t * a.text.length));
        field.value = shown;
        field.setAttribute("value", shown);
      } else if (a.do === "spin") {
        const icon = iconBy(root, a.near);
        if (!icon) continue;
        // Turns from the start: a loader is never caught still.
        icon.style.rotate = `${String(((Math.max(0, frame - a.at) / 30) * a.speed) % 360)}deg`;
      } else if (a.do === "swap") {
        swapAt(root, a, frame);
      } else if (a.do === "scroll") {
        scrollTo(root, a, frame);
      } else if (a.do === "edit") {
        editAt(root, a, frame);
      } else if (a.do === "add") {
        addAt(root, a, frame);
      } else if (a.do === "explode") {
        explodeAt(root, a, frame);
      } else if (a.do === "move") {
        const row = moveAt(root, a, frame);
        if (row) moved.push([row, a]);
      } else if (a.do === "lift") {
        // Drawn over the component once every other act has set its parts.
      } else if (a.do === "script") {
        // Run together below, once the acts above have set their parts.
      } else {
        const button = findButton(root, a.button);
        if (!button) continue;
        // Down fast, back up slower: the press reads, and nothing bounces.
        const down = interpolate(frame, [a.at, a.at + 4], [0, 1], clamp);
        const up = interpolate(frame, [a.at + 7, a.at + PRESS], [0, 1], {
          ...clamp,
          easing: Easing.bezier(0.23, 1, 0.32, 1),
        });
        const depth = down * (1 - up);
        button.style.transform = depth > 0 ? `scale(${String(1 - 0.08 * depth)})` : "";
        button.style.filter = depth > 0 ? `brightness(${String(1 - 0.22 * depth)})` : "";
      }
    }
    // The scripts an agent wrote for this component, on top of the acts: a lift below copies
    // what they show.
    if (written.length > 0) {
      for (const e of SCRIPTS.run(root, written, frame)) {
        console.error(`script ${String(e.index)} failed on frame ${String(frame)}: ${e.message}`);
      }
    }
    if (outer.current) {
      outer.current.querySelectorAll("[data-ax-lift]").forEach((el) => {
        el.remove();
      });
      for (const a of acts) if (a.do === "lift") liftAt(outer.current, root, a, frame, zoom);
      pointAt(outer.current, root, acts, frame, zoom);
      for (const [row, a] of moved) dragPointer(outer.current, row, a, frame, zoom);
    }
  }, [acts, frame, html, zoom]);
  return (
    <div ref={outer} style={{ position: "relative" }}>
      {/* Zoom on an inner box: on the placed one it would scale its position too. */}
      <div ref={ref} style={{ zoom }} dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

/**
 * Words as windows: the page's video or picture fills the frame and shows only through the
 * letters, set in the page's face with an SVG clip so the face it downloaded is the one used.
 */
function Through({
  n,
  style,
  src,
  clip,
}: {
  n: Extract<FilmNode, { type: "text" }>;
  style: CSSProperties;
  src: string;
  clip: string;
}) {
  const w = n.frame?.w ?? 0;
  const h = n.frame?.h ?? 0;
  const lines = n.text.split("\n");
  const lh = n.font.size * n.font.leading;
  const top = (h - lines.length * lh) / 2;
  const x = n.align === "center" ? w / 2 : n.align === "right" ? w : 0;
  const anchor = n.align === "center" ? "middle" : n.align === "right" ? "end" : "start";
  const video = /\.(mp4|webm|mov)$/i.test(src);
  return (
    <div data-component="Text" data-cam-id={n.id ?? n.text.slice(0, 24)} style={style}>
      <svg width={0} height={0} style={{ position: "absolute" }} aria-hidden>
        <defs>
          <clipPath id={clip} clipPathUnits="userSpaceOnUse">
            <text
              fontFamily={`"${n.font.family}"`}
              fontSize={n.font.size}
              fontWeight={n.font.weight}
              textAnchor={anchor}
              dominantBaseline="central"
              style={{ letterSpacing: `${String(n.font.tracking)}em` }}
            >
              {lines.map((l, i) => (
                <tspan key={i} x={x} y={top + lh * (i + 0.5)}>
                  {l}
                </tspan>
              ))}
            </text>
          </clipPath>
        </defs>
      </svg>
      <div style={{ position: "absolute", inset: 0, clipPath: `url(#${clip})` }}>
        {video ? (
          <Video src={src} loop muted objectFit="cover" style={{ width: "100%", height: "100%" }} />
        ) : (
          <Img src={src} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        )}
      </div>
    </div>
  );
}

/**
 * Words travelling into a component's line: from where they stand they fly and shrink onto the
 * line, which shows as they land, so the headline becomes the product's own words.
 */
function Becoming({
  spec,
  frame,
  children,
}: {
  spec: NonNullable<Extract<FilmNode, { type: "text" }>["becomes"]>;
  frame: number;
  children: ReactElement;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const w = ref.current;
    if (!w) return;
    w.style.transform = "";
    w.style.opacity = "";
    const scene = w.closest<HTMLElement>("[data-film-scene]");
    const comp = scene?.querySelector<HTMLElement>(`[data-node-id="${spec.id}"]`);
    const node = comp ? findLine(comp, spec.line) : null;
    const line = node?.parentElement;
    const end = spec.at + spec.duration;
    const lands = spec.at + Math.round(spec.duration * 0.85);
    if (line)
      line.style.visibility = frame < lands ? "hidden" : (styleOf(line, "visibility") ?? "");
    const words = w.firstElementChild;
    if (!scene || !node || !words || frame < spec.at) return;
    const k = scene.getBoundingClientRect().width / (scene.offsetWidth || 1);
    const glyphs = (el: Node) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return r.getBoundingClientRect();
    };
    const from = glyphs(words);
    const to = glyphs(node);
    const box = w.getBoundingClientRect();
    if (from.height === 0) return;
    const t = interpolate(frame, [spec.at, end], [0, 1], {
      ...clamp,
      easing: Easing.bezier(0.65, 0, 0.35, 1),
    });
    const scale = 1 + (to.height / from.height - 1) * t;
    w.style.transformOrigin = `${String((from.left - box.left) / k)}px ${String((from.top - box.top) / k)}px`;
    w.style.transform = `translate(${String(((to.left - from.left) / k) * t)}px, ${String(((to.top - from.top) / k) * t)}px) scale(${String(scale)})`;
    w.style.opacity = String(1 - interpolate(frame, [lands, end], [0, 1], clamp));
  }, [frame, spec]);
  return (
    <div ref={ref} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {children}
    </div>
  );
}

/** One of the page's components, still, fitted into a cell by its own size. */
function Fitted({ html, w, h }: { html: string; w: number; h: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.zoom = "1";
    const nw = el.scrollWidth || 1;
    const nh = el.scrollHeight || 1;
    el.style.zoom = String(Math.min(w / nw, h / nh));
  }, [html, w, h]);
  return (
    <div ref={ref} style={{ width: "max-content" }} dangerouslySetInnerHTML={{ __html: html }} />
  );
}

/**
 * Many of the page's things at once: its components and pictures in a grid, leaning back in
 * depth when tilted, sliding on so the camera travels it. A wall that slides repeats itself.
 */
function WallView({
  n,
  style,
  frame,
  base,
  fragments,
}: {
  n: Extract<FilmNode, { type: "wall" }>;
  style: CSSProperties;
  frame: number;
  base: string;
  fragments: Record<string, string>;
}) {
  const rows = Math.ceil(n.items.length / n.columns);
  const height = rows * (n.cell.h + n.gap);
  const travel = frame * n.drift;
  const offset = n.drift === 0 ? 0 : -(((travel % height) + height) % height);
  const items = n.drift === 0 ? n.items : [...n.items, ...n.items];
  return (
    <div style={{ ...style, overflow: "hidden", perspective: 1800 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${String(n.columns)}, ${String(n.cell.w)}px)`,
          gap: n.gap,
          justifyContent: "center",
          transformOrigin: "50% 0",
          transform: `rotateX(${String(n.tilt)}deg) translateY(${String(offset)}px)`,
        }}
      >
        {items.map((it, i) => (
          <div
            key={i}
            style={{
              width: n.cell.w,
              height: n.cell.h,
              display: "grid",
              placeItems: "center",
              overflow: "hidden",
            }}
          >
            {it.includes("/") ? (
              <Img
                src={file(base, it)}
                style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
              />
            ) : (
              <Fitted html={fragments[it] ?? ""} w={n.cell.w} h={n.cell.h} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * A row dragged to another place in its list: it lifts, travels to the place of the row named
 * "to", and the rows between make way. Returns where a pointer holding it would be.
 */
function moveAt(
  root: HTMLElement,
  a: Extract<FilmAct, { do: "move" }>,
  frame: number,
): HTMLElement | null {
  const row = rowOf(root, a.line);
  const target = rowOf(root, a.to);
  const list = row?.parentElement;
  if (!row || !target || row === target || !list || target.parentElement !== list) return null;
  const sibs = [...list.children].filter((c): c is HTMLElement => c instanceof HTMLElement);
  for (const el of sibs) restore(el, ["translate", "scale", "filter", "position", "z-index"]);
  const i = sibs.indexOf(row);
  const j = sibs.indexOf(target);
  // Along the list's own direction: a column moves down, a row of chips moves across.
  const across = Math.abs(target.offsetTop - row.offsetTop) < 2;
  const pos = (el: HTMLElement) => (across ? el.offsetLeft : el.offsetTop);
  const size = (el: HTMLElement) => (across ? el.offsetWidth : el.offsetHeight);
  const next = sibs[i + (j > i ? 1 : -1)];
  if (!next) return null;
  const gap = j > i ? pos(next) - (pos(row) + size(row)) : pos(row) - (pos(next) + size(next));
  const travel =
    j > i ? pos(target) + size(target) - (pos(row) + size(row)) : pos(target) - pos(row);
  const shift = (j > i ? -1 : 1) * (size(row) + gap);
  const t = interpolate(frame, [a.at, a.at + a.duration], [0, 1], {
    ...clamp,
    easing: Easing.bezier(0.65, 0, 0.35, 1),
  });
  const held =
    interpolate(frame, [a.at - 4, a.at + 4], [0, 1], clamp) *
    (1 - interpolate(frame, [a.at + a.duration - 2, a.at + a.duration + 8], [0, 1], clamp));
  const along = (d: number) => (across ? `${String(d)}px 0` : `0 ${String(d)}px`);
  sibs.forEach((el, k) => {
    if (k === i) return;
    if ((j > i && k > i && k <= j) || (j < i && k >= j && k < i))
      el.style.translate = along(shift * t);
  });
  if (frame >= a.at - 4) {
    row.style.position = "relative";
    row.style.zIndex = "2";
    row.style.translate = along(travel * t);
    row.style.scale = String(1 + 0.03 * held);
    row.style.filter =
      held > 0.01
        ? `drop-shadow(0 ${String(12 * held)}px ${String(24 * held)}px rgba(0,0,0,${String(0.4 * held)}))`
        : "";
  }
  return row;
}

/** A pointer that comes to a dragged row, holds it down while it travels, and lets go. */
function dragPointer(
  box: HTMLElement,
  row: HTMLElement,
  a: Extract<FilmAct, { do: "move" }>,
  frame: number,
  zoom: number,
) {
  if (!a.cursor || frame < a.at - TRAVEL || frame > a.at + a.duration + 24) return;
  const o = box.getBoundingClientRect();
  const k = o.width / (box.offsetWidth || 1);
  const r = row.getBoundingClientRect();
  const tx = (r.left + r.width * 0.3 - o.left) / k;
  const ty = (r.top + r.height * 0.55 - o.top) / k;
  const come = interpolate(frame, [a.at - TRAVEL, a.at - 4], [0, 1], {
    ...clamp,
    easing: Easing.bezier(0.77, 0, 0.175, 1),
  });
  const shown =
    interpolate(frame, [a.at - TRAVEL, a.at - TRAVEL + 6], [0, 1], clamp) *
    (1 - interpolate(frame, [a.at + a.duration + 12, a.at + a.duration + 24], [0, 1], clamp));
  const down =
    interpolate(frame, [a.at - 4, a.at], [0, 1], clamp) *
    (1 - interpolate(frame, [a.at + a.duration, a.at + a.duration + 4], [0, 1], clamp));
  const size = 1.6 * Math.sqrt(Math.max(1, zoom));
  const el = document.createElement("div");
  el.dataset.axCursor = "";
  el.innerHTML = ARROW;
  el.style.cssText = `position:absolute;left:0;top:0;pointer-events:none;z-index:10;opacity:${String(shown)};transform:translate(${String(tx + (1 - come) * 420)}px, ${String(ty + (1 - come) * 240)}px) scale(${String(size * (1 - 0.14 * down))});transform-origin:0 0;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.35))`;
  box.appendChild(el);
}

/** Puts back what the page's own style says for these properties, or nothing. */
function restore(el: HTMLElement, props: string[]) {
  for (const p of props) el.style.setProperty(p, styleOf(el, p) ?? "");
}

const settle = Easing.bezier(0.23, 1, 0.32, 1);

/**
 * The part a line belongs to: climbing from the line, the first box that is one of several in
 * a container clearly taller than itself. A list's row, a card in a column, a button in a bar.
 */
function rowOf(root: HTMLElement, line: string): HTMLElement | null {
  let el = findLine(root, line)?.parentElement ?? null;
  // The film's own wrapper around an edited line is not the row.
  if (el?.dataset.axEdit !== undefined) el = el.parentElement;
  while (el && el !== root) {
    const up: HTMLElement | null = el.parentElement;
    if (!up || up === root) return el;
    if (
      up.children.length >= 2 &&
      (up.offsetHeight >= el.offsetHeight * 1.8 ||
        (up.offsetWidth >= el.offsetWidth * 1.8 && drawn(el)))
    ) {
      return el;
    }
    el = up;
  }
  return el === root ? null : el;
}

/** Whether a box is drawn as a thing of its own: a fill, a border or a shadow. */
function drawn(el: HTMLElement): boolean {
  const st = getComputedStyle(el);
  const seen = (c: string) => !/^transparent$|rgba\([^)]*,\s*0\)$/.test(c.trim());
  if (seen(st.backgroundColor)) return true;
  if (parseFloat(st.borderTopWidth) > 0 && seen(st.borderTopColor)) return true;
  return (st.boxShadow.match(/rgba?\([^)]*\)/g) ?? []).some(seen);
}

/**
 * The part to lift for a line: its row, or, when the row is only a line of text inside a card,
 * the nearest card around it that is still one part of the component, not most of it.
 */
function partOf(root: HTMLElement, line: string): HTMLElement | null {
  const row = rowOf(root, line);
  if (!row || drawn(row)) return row;
  let el = row.parentElement;
  for (let i = 0; el && el !== root && i < 4; i++, el = el.parentElement) {
    if (el.offsetHeight > root.offsetHeight * 0.45 || el.offsetWidth > root.offsetWidth * 0.9)
      break;
    if (drawn(el)) return el;
  }
  return row;
}

/** The first figure in a text, and how it is written. */
function figureIn(t: string): { at: number; text: string; value: number } | null {
  const m = /\d[\d,]*(\.\d+)?/.exec(t);
  if (!m) return null;
  return { at: m.index, text: m[0], value: Number(m[0].replace(/,/g, "")) };
}

/**
 * A line edited in place: the old words lift out and the new ones rise into their spot, in the
 * line's own style. Figures on both sides roll from one value to the other instead.
 */
function editAt(root: HTMLElement, a: Extract<FilmAct, { do: "edit" }>, frame: number) {
  const node = findLine(root, a.line);
  if (!node) return;
  const was = (node.axText ??= node.data);
  let wrap = node.parentElement;
  if (wrap?.dataset.axEdit === undefined) {
    const span = document.createElement("span");
    span.dataset.axEdit = "";
    span.style.display = "inline-block";
    node.replaceWith(span);
    span.append(node);
    wrap = span;
  }
  const t = interpolate(frame, [a.at, a.at + a.duration], [0, 1], { ...clamp, easing: settle });
  const from = figureIn(was);
  const to = figureIn(a.to);
  if (from && to) {
    const v = from.value + (to.value - from.value) * t;
    const decimals = to.text.split(".")[1]?.length ?? 0;
    const shown = v.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      useGrouping: to.text.includes(","),
    });
    node.data = t <= 0 ? was : a.to.slice(0, to.at) + shown + a.to.slice(to.at + to.text.length);
    wrap.style.transform = "";
    wrap.style.opacity = "";
    wrap.style.filter = "";
    return;
  }
  // Out through the first half, in through the second: the eye reads one change, not two texts.
  const first = t < 0.5;
  const k = first ? t * 2 : (1 - t) * 2;
  node.data = first ? was : a.to;
  wrap.style.transform = k > 0 ? `translateY(${String((first ? -0.45 : 0.45) * k)}em)` : "";
  wrap.style.opacity = k > 0 ? String(1 - k) : "";
  wrap.style.filter = k > 0.02 ? `blur(${String(3 * k)}px)` : "";
}

/**
 * A row arriving: before the act it isn't there; it opens its place, pushing the rows after
 * it, then drops in.
 */
function addAt(root: HTMLElement, a: Extract<FilmAct, { do: "add" }>, frame: number) {
  const row = rowOf(root, a.line);
  if (!row) return;
  const props = [
    "height",
    "overflow",
    "opacity",
    "translate",
    "filter",
    "margin-top",
    "margin-bottom",
  ];
  restore(row, props);
  if (frame >= a.at + a.duration) return;
  const h = row.offsetHeight;
  const st = getComputedStyle(row);
  const open = interpolate(frame, [a.at, a.at + a.duration * 0.6], [0, 1], {
    ...clamp,
    easing: Easing.bezier(0.65, 0, 0.35, 1),
  });
  const show = interpolate(frame, [a.at + a.duration * 0.35, a.at + a.duration], [0, 1], {
    ...clamp,
    easing: settle,
  });
  row.style.height = `${String(h * open)}px`;
  row.style.overflow = "hidden";
  row.style.marginTop = `${String(parseFloat(st.marginTop) * open)}px`;
  row.style.marginBottom = `${String(parseFloat(st.marginBottom) * open)}px`;
  row.style.opacity = String(show);
  row.style.translate = `0 ${String(-10 * (1 - show))}px`;
  row.style.filter = show < 1 ? `blur(${String(4 * (1 - show))}px)` : "";
}

/** The parts a component is made of: below its wrappers, the boxes that each hold a share. */
function layersOf(root: HTMLElement): { chain: HTMLElement[]; layers: HTMLElement[] } {
  const chain: HTMLElement[] = [];
  let el: HTMLElement = root;
  for (;;) {
    chain.push(el);
    const area = el.offsetWidth * el.offsetHeight || 1;
    const big = [...el.children].filter(
      (c): c is HTMLElement =>
        c instanceof HTMLElement && (c.offsetWidth * c.offsetHeight) / area > 0.03,
    );
    if (big.length === 1 && big[0]) {
      el = big[0];
      continue;
    }
    return { chain, layers: big };
  }
}

/**
 * The component taken apart: it tips back into depth and its parts float apart, one above the
 * next, then settle back together, flat.
 */
function explodeAt(root: HTMLElement, a: Extract<FilmAct, { do: "explode" }>, frame: number) {
  const { chain, layers } = layersOf(root);
  const part = Math.round(a.duration * 0.35);
  const ease = Easing.bezier(0.65, 0, 0.35, 1);
  const k =
    interpolate(frame, [a.at, a.at + part], [0, 1], { ...clamp, easing: ease }) *
    (1 -
      interpolate(frame, [a.at + a.duration - part, a.at + a.duration], [0, 1], {
        ...clamp,
        easing: ease,
      }));
  for (const el of chain) restore(el, ["transform-style", "overflow"]);
  for (const el of layers) restore(el, ["transform", "filter"]);
  root.style.transform = "";
  if (k <= 0) return;
  root.style.transformOrigin = "50% 50%";
  root.style.transform = `perspective(2400px) rotateX(${String(52 * k)}deg) rotateZ(${String(-28 * k)}deg) scale(${String(1 - 0.18 * k)})`;
  for (const el of chain) {
    el.style.transformStyle = "preserve-3d";
    el.style.overflow = "visible";
  }
  layers.forEach((el, i) => {
    el.style.transform = `translateZ(${String(i * a.depth * k)}px)`;
    el.style.filter = `drop-shadow(0 ${String(18 * k)}px ${String(28 * k)}px rgba(0,0,0,${String(0.35 * k)}))`;
  });
}

/** The nearest background a box is drawn on, its own or an ancestor's. */
function groundOf(el: HTMLElement | null): string {
  for (let e = el; e; e = e.parentElement) {
    const bg = getComputedStyle(e).backgroundColor;
    if (bg && bg !== "transparent" && !/rgba\(.*,\s*0\)$/.test(bg)) return bg;
  }
  return "transparent";
}

/**
 * A part lifted out: a copy of its row rises over the component, larger, with a shadow, while
 * the rest dims behind it; its own place stays empty. It settles back at "until".
 */
function liftAt(
  box: HTMLElement,
  root: HTMLElement,
  a: Extract<FilmAct, { do: "lift" }>,
  frame: number,
  zoom: number,
) {
  const row = partOf(root, a.line);
  if (!row) return;
  restore(row, ["visibility"]);
  const up = interpolate(frame, [a.at, a.at + a.duration], [0, 1], { ...clamp, easing: settle });
  const down =
    a.until === undefined
      ? 0
      : interpolate(frame, [a.until, a.until + a.duration], [0, 1], { ...clamp, easing: settle });
  const k = up * (1 - down);
  if (k <= 0) return;
  const o = box.getBoundingClientRect();
  const scale = o.width / (box.offsetWidth || 1);
  const r = row.getBoundingClientRect();
  // Match the card's own rounded box for the dimming scrim instead of an unrounded outer wrapper.
  let surface: HTMLElement = root;
  while (
    surface.children.length === 1 &&
    surface.firstElementChild instanceof HTMLElement &&
    getComputedStyle(surface).borderRadius === "0px" &&
    !drawn(surface)
  ) {
    surface = surface.firstElementChild;
  }
  const c = surface.getBoundingClientRect();
  const radius = getComputedStyle(surface).borderRadius.replace(
    /(\d+(?:\.\d+)?)px/g,
    (_, n: string) => `${String(parseFloat(n) * zoom)}px`,
  );
  const scrim = document.createElement("div");
  scrim.dataset.axLift = "";
  scrim.style.cssText = `position:absolute;left:${String((c.left - o.left) / scale)}px;top:${String((c.top - o.top) / scale)}px;width:${String(c.width / scale)}px;height:${String(c.height / scale)}px;border-radius:${radius};background:rgba(0,0,0,${String(0.55 * k)});pointer-events:none;z-index:4`;
  box.appendChild(scrim);
  const st = getComputedStyle(row);
  // A row with no box of its own gets air around it, so its words don't touch the edge.
  const hasBox = drawn(row);
  const pad = hasBox ? 0 : 10;
  const bw = Math.ceil(r.width / (scale * zoom));
  const bh = Math.ceil(r.height / (scale * zoom));
  const holder = document.createElement("div");
  holder.dataset.axLift = "";
  const w = bw * zoom + 2 * pad * zoom;
  const h = bh * zoom + 2 * pad * zoom;
  holder.style.cssText = `position:absolute;left:${String((r.left - o.left) / scale - pad * zoom)}px;top:${String((r.top - o.top) / scale - pad * zoom)}px;width:${String(w)}px;height:${String(h)}px;z-index:5;pointer-events:none;transform-origin:50% 50%;transform:translateY(${String(-0.08 * h * k)}px) scale(${String(1 + (a.scale - 1) * k)});filter:drop-shadow(0 ${String(16 * k)}px ${String(32 * k)}px rgba(0,0,0,${String(0.45 * k)}))`;
  const inner = document.createElement("div");
  inner.style.cssText = `zoom:${String(zoom)};box-sizing:content-box;padding:${String(pad)}px;width:${String(bw)}px;height:${String(bh)}px;color:${st.color};font-family:${st.fontFamily};font-size:${st.fontSize};font-weight:${st.fontWeight};line-height:${st.lineHeight};letter-spacing:${st.letterSpacing};background:${groundOf(row)};border-radius:${st.borderRadius === "0px" ? "10px" : st.borderRadius};overflow:${hasBox ? "visible" : "hidden"}`;
  const copy = row.cloneNode(true) as HTMLElement;
  copy.style.margin = "0";
  inner.appendChild(copy);
  holder.appendChild(inner);
  box.appendChild(holder);
  row.style.visibility = "hidden";
}

const TRAVEL = 32;
const ARROW =
  '<svg viewBox="0 0 20 28" width="20" height="28" style="display:block;overflow:visible"><path d="M1 1 L1 22 L6.5 16.5 L10.5 26 L14 24.5 L10 15.5 L17.5 15.5 Z" fill="#fff" stroke="#000" stroke-width="1.4" stroke-linejoin="round"/></svg>';

/**
 * A pointer for the press under way: it comes in from below right, settles on the button,
 * clicks with the press, and goes. Drawn outside the component's zoom, at the scene's scale.
 */
function pointAt(
  box: HTMLElement,
  root: HTMLElement,
  acts: FilmAct[],
  frame: number,
  zoom: number,
) {
  const press = acts.find(
    (a): a is Extract<FilmAct, { do: "press" }> =>
      a.do === "press" && a.cursor && frame >= a.at - TRAVEL && frame <= a.at + 30,
  );
  if (!press) return;
  const button = findButton(root, press.button);
  if (!button) return;
  const o = box.getBoundingClientRect();
  const k = o.width / (box.offsetWidth || 1);
  const r = button.getBoundingClientRect();
  const tx = (r.left + r.width * 0.55 - o.left) / k;
  const ty = (r.top + r.height * 0.55 - o.top) / k;
  // It moves across the frame, so it accelerates and settles rather than snapping there.
  const t = interpolate(frame, [press.at - TRAVEL, press.at - 3], [0, 1], {
    ...clamp,
    easing: Easing.bezier(0.77, 0, 0.175, 1),
  });
  // A pointer reads at about the size of the component's text: larger with the component.
  const size = 1.6 * Math.sqrt(Math.max(1, zoom));
  const shown =
    interpolate(frame, [press.at - TRAVEL, press.at - TRAVEL + 6], [0, 1], clamp) *
    (1 - interpolate(frame, [press.at + 18, press.at + 30], [0, 1], clamp));
  const click =
    interpolate(frame, [press.at, press.at + 3], [0, 1], clamp) *
    (1 - interpolate(frame, [press.at + 5, press.at + 12], [0, 1], clamp));
  const el = document.createElement("div");
  el.dataset.axCursor = "";
  el.innerHTML = ARROW;
  el.style.cssText = `position:absolute;left:0;top:0;pointer-events:none;z-index:10;opacity:${String(shown)};transform:translate(${String(tx + (1 - t) * 420)}px, ${String(ty + (1 - t) * 240)}px) scale(${String(size * (1 - 0.14 * click))});transform-origin:0 0;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.35))`;
  box.appendChild(el);
}

/** The icon a line sits by: the element just before its text, as a loader before "Working". */
function iconBy(root: HTMLElement, line: string): HTMLElement | null {
  const node = findLine(root, line);
  for (let n = node?.previousSibling; n; n = n.previousSibling) {
    if (n instanceof HTMLElement || n instanceof SVGElement) return n as HTMLElement;
  }
  return null;
}

/**
 * Brings a line into view the way the page's own list moves: the tall content the component
 * clips slides up, eased, until the line sits in the middle of what shows. The header and
 * fields around it stay.
 */
function scrollTo(root: HTMLElement, a: Extract<FilmAct, { do: "scroll" }>, frame: number) {
  const line = findLine(root, a.to)?.parentElement;
  if (!line) return;
  let clip: HTMLElement | null = null;
  for (let el = line.parentElement; el && el !== root.parentElement; el = el.parentElement) {
    if (getComputedStyle(el).overflowY !== "visible") {
      clip = el;
      break;
    }
  }
  if (!clip) return;
  // What moves: the outermost box around the line that is taller than the window.
  let mover: HTMLElement | null = null;
  for (let el: HTMLElement | null = line; el && el !== clip; el = el.parentElement) {
    if (el.offsetHeight > clip.offsetHeight) mover = el;
  }
  if (!mover) return;
  mover.style.transform = "";
  const c = clip.getBoundingClientRect();
  const k = c.height / (clip.offsetHeight || 1);
  const l = line.getBoundingClientRect();
  const m = mover.getBoundingClientRect();
  const want = (l.top + l.height / 2 - (c.top + c.height / 2)) / k;
  const most = Math.max(0, (m.bottom - c.bottom) / k);
  const shift = Math.min(Math.max(0, want), most);
  const t = interpolate(frame, [a.at, a.at + a.duration], [0, 1], {
    ...clamp,
    easing: Easing.bezier(0.65, 0, 0.35, 1),
  });
  mover.style.transform = `translateY(${String(-shift * t)}px)`;
}

/** A place where the page stacks states: a grid whose children share its first cell. */
function stackOf(el: Element): HTMLElement[] | null {
  if (!(el instanceof HTMLElement) || getComputedStyle(el).display !== "grid") return null;
  const kids = [...el.children].filter((c): c is HTMLElement => {
    if (!(c instanceof HTMLElement)) return false;
    const st = getComputedStyle(c);
    return st.gridRowStart === "1" && st.gridColumnStart === "1";
  });
  return kids.length >= 2 ? kids : null;
}

/**
 * A state change as the page makes it: in the row that holds the line, every stack turns to
 * the state that holds `to` (by its place in the stack), the old one sinking out and the new
 * one rising in. Before the act every stack shows the other state.
 */
function swapAt(root: HTMLElement, a: Extract<FilmAct, { do: "swap" }>, frame: number) {
  const lines = (want: string) => {
    const out: Text[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (normText((n as Text).data) === normText(want)) out.push(n as Text);
    }
    return out;
  };
  const targets = lines(a.to);
  if (targets.length === 0) return;
  let row: Element = root;
  let target: Text | undefined = targets[0];
  if (a.near) {
    const near = findLine(root, a.near);
    // The row: the nearest box around the line that also holds what it changes to.
    for (let el = near?.parentElement ?? null; el && el !== root; el = el.parentElement) {
      const t = targets.find((x) => el.contains(x));
      if (t) {
        row = el;
        target = t;
        break;
      }
    }
  }
  if (!target) return;
  // Which state of its stack holds the line: every stack of the row turns to that one.
  let index = -1;
  for (let el = target.parentElement; el && el !== row.parentElement; el = el.parentElement) {
    const kids = el.parentElement ? stackOf(el.parentElement) : null;
    if (kids) {
      index = kids.indexOf(el);
      break;
    }
  }
  if (index < 0) return;
  const t = interpolate(frame, [a.at, a.at + a.duration], [0, 1], {
    ...clamp,
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const before = index === 0 ? 1 : 0;
  const stacksIn = (r: Element) =>
    [r, ...r.querySelectorAll("*")]
      .map(stackOf)
      .filter((k): k is HTMLElement[] => k !== null && k.length > index);
  for (const kids of stacksIn(row)) {
    kids.forEach((k, i) => {
      original(k);
      const shown = i === index ? t : i === before ? 1 - t : 0;
      k.style.opacity = String(shown);
      k.style.transform = `translateY(${String((1 - shown) * 3)}px)`;
      // Clear any blur captured from a crossfading state on the page so the swapped-in state is sharp.
      const origFilter = styleOf(k, "filter");
      if (origFilter && /blur\(/.test(origFilter) && Number(styleOf(k, "opacity") ?? "1") < 0.5) {
        k.style.filter = shown >= 0.99 ? "none" : `blur(${String((1 - shown) * 4)}px)`;
      }
    });
  }
  // A row that changes state can change its words' color too (a solved ticket greys out): its
  // texts take the colors of a sibling row the page shows in the state before, then of one in
  // the state after, as the page drew them.
  const shows = (r: Element, i: number) =>
    stacksIn(r).some((kids) => {
      const k = kids[i];
      return k !== undefined && Number(styleOf(k, "opacity") ?? "1") >= 0.5;
    });
  const siblings = [...(row.parentElement?.children ?? [])].filter(
    (r) => r.tagName === row.tagName && r.children.length === row.children.length,
  );
  const from = siblings.find((r) => shows(r, before) && !shows(r, index));
  const to = siblings.find((r) => shows(r, index));
  if (!from || !to) return;
  const own = textsOf(row);
  const a0 = textsOf(from);
  const a1 = textsOf(to);
  if (a0.length !== own.length || a1.length !== own.length) return;
  own.forEach((el, i) => {
    const c0 = colorOf(a0[i]);
    const c1 = colorOf(a1[i]);
    if (!c0 || !c1) return;
    original(el);
    const c = t <= 0 ? c0 : t >= 1 ? c1 : `color-mix(in srgb, ${c1} ${String(t * 100)}%, ${c0})`;
    // The page may paint text with its fill color, which wins over color: both change.
    el.style.color = c;
    el.style.webkitTextFillColor = c;
  });
}

/** An element's style as the page drew it, kept before the film changes anything on it. */
function original(el: HTMLElement): string {
  return (el.dataset.axStyle ??= el.getAttribute("style") ?? "");
}

/** One property of the style the page drew it with. */
function styleOf(el: HTMLElement | undefined, name: string): string | undefined {
  if (!el) return undefined;
  const m = new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`).exec(original(el));
  return m?.[1]?.trim();
}

/** The color the page drew a text in: its own, or the one it inherits, without the film's. */
function colorOf(el: HTMLElement | undefined): string | undefined {
  if (!el) return undefined;
  const own = styleOf(el, "-webkit-text-fill-color") ?? styleOf(el, "color");
  if (own) return own;
  const set = [el.style.color, el.style.webkitTextFillColor] as const;
  el.style.color = "";
  el.style.webkitTextFillColor = "";
  const inherited = getComputedStyle(el).webkitTextFillColor || getComputedStyle(el).color;
  [el.style.color, el.style.webkitTextFillColor] = set;
  return inherited;
}

/** A row's own words, outside its stacks, in reading order. */
function textsOf(row: Element): HTMLElement[] {
  return [...row.querySelectorAll<HTMLElement>("*")].filter(
    (el) =>
      [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim() !== "") &&
      ![...row.querySelectorAll("*")].some(
        (s) => s.contains(el) && s !== el && stackOf(s)?.some((k) => k.contains(el)),
      ),
  );
}

/** A component's markup with some of its lines in other capitals: only the text changes, so
 * each keeps its own element and style (a mention stays a blue badge). */
function respelled(html: string, respell: { line: string; as: string }[] | undefined): string {
  if (!respell?.length) return html;
  return html.replace(/>([^<]+)</g, (whole, text: string) => {
    const w = respell.find((r) => normText(r.line) === normText(text));
    if (!w) return whole;
    const was = text.trim().replace(/"/g, "&quot;");
    return `>${text.replace(text.trim(), `<span data-ax-respell="${was}">${w.as.trim()}</span>`)}<`;
  });
}

/** The text node that holds this line, remembering what it held before it was written out. */
function findLine(root: HTMLElement, text: string): (Text & { axText?: string }) | null {
  const want = normText(text);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const node = n as Text & { axText?: string };
    if (normText(node.axText ?? node.data) === want) return node;
  }
  return null;
}

/** What the page gave an element, read once before any act touches it. */
const OWN = new WeakMap<Element, { opacity: string; translate: string; filter: string }>();
function ownStyle(el: HTMLElement) {
  let own = OWN.get(el);
  if (!own) {
    own = { opacity: el.style.opacity, translate: el.style.translate, filter: el.style.filter };
    OWN.set(el, own);
  }
  return own;
}

/** A component's pieces in reading order: what holds text, and its pictures and icons. */
function pieces(root: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = [];
  const walk = (el: Element) => {
    for (const c of el.children) {
      if (!(c instanceof HTMLElement || c instanceof SVGElement)) continue;
      const tag = c.tagName.toLowerCase();
      // Its own words: also a line being written (empty for now), and the film's own spans in
      // it (what is still to be written, words after it, other capitals, a line being edited),
      // so the pieces and their order stay the page's on every frame.
      const ownText = [...c.childNodes].some(
        (n) =>
          (n.nodeType === 3 &&
            ((n.textContent ?? "").trim() !== "" || (n as Text & { axText?: string }).axText)) ||
          (n instanceof HTMLElement &&
            (n.dataset.axRest !== undefined ||
              n.dataset.axLoose !== undefined ||
              n.dataset.axRespell !== undefined ||
              n.dataset.axEdit !== undefined)),
      );
      if (tag === "svg" || tag === "img" || tag === "input" || tag === "button" || ownText) {
        out.push(c as HTMLElement);
      } else walk(c);
    }
  };
  walk(root);
  return out.slice(0, 60);
}

function findField(root: HTMLElement, name: string): HTMLInputElement | HTMLTextAreaElement | null {
  const want = normText(name);
  for (const el of root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    "input, textarea",
  )) {
    const label = el.id
      ? root.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent
      : null;
    const names = [el.placeholder, el.getAttribute("aria-label"), el.name, label];
    if (names.some((x) => x && normText(x) === want)) return el;
  }
  return null;
}

function findButton(root: HTMLElement, text: string): HTMLElement | null {
  const want = normText(text);
  const all = [
    ...root.querySelectorAll<HTMLElement>("button, a, [role=button], input[type=submit]"),
  ].map((el) => ({
    el,
    own: normText(el instanceof HTMLInputElement ? el.value : el.textContent),
  }));
  // The button named exactly, before one whose name only holds it ("Opus 5" is not "Opus 5.5").
  return (all.find((b) => b.own === want) ?? all.find((b) => b.own.includes(want)))?.el ?? null;
}

// ── Scenes and handoffs ───────────────────────────────────────────────────────

type Layer = {
  transform?: string;
  origin?: string | undefined;
  opacity?: number | undefined;
  filter?: string | undefined;
  /** 0..1: the scene's content lifts, blurs and fades. */
  leave?: number;
  /** Opacity of the scene's ground. */
  ground?: number;
  clip?: string;
  hidden: Set<string>;
  z: number;
};

/**
 * A turn too small to see, on everything a scene shows. While a frame is square to the screen
 * a browser sets each line of text on whole pixels, so under a camera move, a handoff or a lift
 * the lines hop a pixel one after another instead of scaling as one. Turned by a hair, nothing
 * is square to the screen and every line is drawn where the scale puts it. The turn is about
 * the center and comes with the hair of scale that keeps the corners covered. A draft is
 * rendered at half size, where it takes twice the turn to count.
 */
function steady({ width, height }: Size): string {
  const density = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const turn = 0.03 / Math.min(1, density);
  const cover = 1 + ((turn * Math.PI) / 180) * (width / height);
  return `translate(${String(width / 2)}px, ${String(height / 2)}px) rotate(${String(turn)}deg) scale(${String(cover)}) translate(${String(-width / 2)}px, ${String(-height / 2)}px)`;
}

/** The camera's transform: the focus brought toward the center, the frame always covered. */
function cameraTransform(
  scene: FilmScene,
  frame: number,
  move: Ease,
  { width: W, height: H }: Size,
): string | undefined {
  if (!scene.camera?.length) return undefined;
  const c = cameraAt(scene.camera, frame, move, { width: W, height: H });
  if (Math.abs(c.scale - 1) < 0.001 && c.x === W / 2 && c.y === H / 2) return undefined;
  const tx = Math.min(0, Math.max(W - W * c.scale, W / 2 - c.x * c.scale));
  const ty = Math.min(0, Math.max(H - H * c.scale, H / 2 - c.y * c.scale));
  return `translate(${String(tx)}px, ${String(ty)}px) scale(${String(c.scale)})`;
}

function SceneView({ scene, layer }: { scene: FilmScene; layer: Layer }) {
  const l = layer.leave ?? 0;
  const { move } = useFilm();
  const size = useVideoConfig();
  const camera = cameraTransform(scene, useCurrentFrame(), move, size);
  return (
    <AbsoluteFill
      style={{
        transform: layer.transform,
        transformOrigin: layer.origin,
        clipPath: layer.clip,
        opacity: layer.opacity,
        filter: layer.filter,
        zIndex: layer.z,
      }}
    >
      <AbsoluteFill style={{ background: css(scene.fill), opacity: layer.ground ?? 1 }} />
      <AbsoluteFill
        data-film-scene={scene.id}
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          opacity: 1 - l,
          transformOrigin: "0 0",
          transform: [l > 0 ? `translateY(${String(-l * 30)}px)` : "", camera ?? "", steady(size)]
            .join(" ")
            .trim(),
          filter: l > 0.02 ? `blur(${String(l * 6)}px)` : undefined,
        }}
      >
        <Children list={scene.children} scene={scene} hidden={layer.hidden} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

type R = { x: number; y: number; w: number; h: number; r: number };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const rectOf = (b: FilmNode | undefined, size: Size): R => {
  const fr = b?.frame ?? { x: 0, y: 0, w: size.width, h: size.height };
  const radius = b?.type === "box" ? b.radius : 0;
  return { ...fr, r: radius === "pill" ? Math.min(fr.w, fr.h) / 2 : (radius ?? 0) };
};
const topBox = (scene: FilmScene | undefined, id: string | undefined) =>
  id === undefined
    ? undefined
    : (scene?.children.find((n) => n.id === id && n.type === "box") as
        ({ type: "box" } & FilmBox) | undefined);

/**
 * A box's content riding along with it in a morph or a grow: laid out at the box's own size,
 * then scaled with the travelling box, so the thing that moves is the thing that was there.
 */
function Carried({
  box,
  at,
  now,
  fit,
  opacity,
  blur,
  span,
}: {
  box: FilmBox;
  at: R;
  now: R;
  fit: "contain" | "cover";
  opacity: number;
  blur: number;
  span: FilmSpan;
}) {
  const sx = now.w / at.w;
  const sy = now.h / at.h;
  const k = fit === "contain" ? Math.min(sx, sy) : Math.max(sx, sy);
  if (opacity <= 0.001) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: (now.w - at.w * k) / 2,
        top: (now.h - at.h * k) / 2,
        width: at.w,
        height: at.h,
        transformOrigin: "0 0",
        transform: `scale(${String(k)})`,
        ...boxStyle({ ...box, fill: undefined, border: undefined, radius: undefined }),
        opacity,
        filter: blur > 0.05 ? `blur(${String(blur)}px)` : undefined,
      }}
    >
      <Sequence from={span.start} layout="none">
        <Children list={box.children} box={box} scene={span.scene} />
      </Sequence>
    </div>
  );
}

/** The shared box of a morph or a grow, travelling from one scene's frame to the next one's. */
function Lifted({
  a,
  b,
  t,
  from,
  to,
  kind,
}: {
  a: FilmSpan;
  b: FilmSpan;
  t: number;
  from: FilmBox;
  to?: FilmBox | undefined;
  kind: "morph" | "grow";
}) {
  const size = useVideoConfig();
  const ra = rectOf(from as FilmNode, size);
  const rb = rectOf(to as FilmNode | undefined, size);
  const r = {
    x: mix(ra.x, rb.x, t),
    y: mix(ra.y, rb.y, t),
    w: mix(ra.w, rb.w, t),
    h: mix(ra.h, rb.h, t),
    r: mix(ra.r, rb.r, t),
  };
  const fade = (x: number, [s, e]: [number, number]) => interpolate(x, [s, e], [0, 1], clamp);
  // A grow hands its ground to the scene revealed inside; a morph crossfades the two grounds.
  // A grow gives way early, so the scene inside is seen arriving, not a smear.
  const groundA = kind === "grow" ? 1 - fade(t, [0.2, 0.6]) : 1 - fade(t, [0.3, 0.8]);
  const groundB = kind === "grow" ? 0 : fade(t, [0.3, 0.8]);
  // The same piece on both sides is one thing travelling: it never blurs or dips. The next
  // scene's copy waits under it and the travelling one gives way once it has landed.
  const same =
    kind === "morph" &&
    pieceOf(from as FilmNode) !== null &&
    pieceOf(from as FilmNode) === pieceOf(to as FilmNode | undefined);
  const borderOf = (x: FilmBox | undefined) =>
    x?.border ? `inset 0 0 0 ${String(x.border.width)}px ${css(x.border.color) ?? ""}` : undefined;
  const shell: CSSProperties = {
    position: "absolute",
    left: r.x,
    top: r.y,
    width: r.w,
    height: r.h,
    borderRadius: r.r,
    overflow: "hidden",
    zIndex: 50,
  };
  return (
    <div style={shell}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: css(from.fill),
          opacity: groundA,
          boxShadow: borderOf(from),
        }}
      />
      {to && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: css(to.fill),
            opacity: groundB,
            boxShadow: borderOf(to),
          }}
        />
      )}
      {to && same && (
        <Carried box={to} at={rb} now={r} fit="contain" opacity={1} blur={0} span={b} />
      )}
      <Carried
        box={from}
        at={ra}
        now={r}
        fit={kind === "morph" ? "contain" : "cover"}
        opacity={
          same
            ? 1 - fade(t, [0.7, 0.95])
            : kind === "morph"
              ? 1 - fade(t, [0.38, 0.62])
              : 1 - fade(t, [0.05, 0.4])
        }
        blur={same ? 0 : kind === "morph" ? fade(t, [0.38, 0.62]) * 1.5 : fade(t, [0.05, 0.4]) * 4}
        span={a}
      />
      {to && kind === "morph" && !same && (
        <Carried
          box={to}
          at={rb}
          now={r}
          fit="contain"
          opacity={fade(t, [0.42, 0.68])}
          blur={(1 - fade(t, [0.42, 0.68])) * 2}
          span={b}
        />
      )}
    </div>
  );
}

export function FilmComposition({
  film,
  inspect = false,
  music,
}: {
  film: Film;
  inspect?: boolean;
  /** The person's music for the film, a file under public/ (the film's sound.music, served). */
  music?: string | undefined;
}): ReactElement {
  const size = filmSize(film);
  const { width: W, height: H } = size;
  const fragments = usePageAssets(film);
  const f = useCurrentFrame();
  const { spans, duration } = filmTimeline(film);
  const ease = curve(film.motion.ease);
  const move = curve(film.motion.move);
  const ctx: FilmCtx = {
    film,
    base: `films/${film.reference}`,
    ease,
    move,
    fragments: fragments ?? {},
  };

  const layers = new Map<number, Layer>();
  const lifted: ReactNode[] = [];
  spans.forEach((s, i) => {
    layers.set(i, { hidden: new Set(), z: i * 2 });
  });
  spans.forEach((a, i) => {
    const t = a.out;
    const b = spans[i + 1];
    if (!t || !b) return;
    const start = a.end - t.duration;
    if (f < start || f >= a.end) return;
    const p = interpolate(f, [start, a.end], [0, 1], { ...clamp, easing: move });
    const la = layers.get(i);
    const lb = layers.get(i + 1);
    if (!la || !lb) return;
    if (t.kind === "scroll") {
      const dir = t.direction === "up" ? -1 : 1;
      la.transform = `translateY(${String(dir * p * H)}px)`;
      lb.transform = `translateY(${String(-dir * (1 - p) * H)}px)`;
    } else if (t.kind === "push") {
      const dir = t.direction === "left" ? -1 : 1;
      la.transform = `translateX(${String(dir * p * W)}px)`;
      lb.transform = `translateX(${String(-dir * (1 - p) * W)}px)`;
    } else if (t.kind === "zoom") {
      // Through the focus: this scene rushes past, the next one grows out of that point.
      const focus = t.focus ?? { x: W / 2, y: H / 2 };
      const origin = `${String(focus.x)}px ${String(focus.y)}px`;
      la.origin = origin;
      la.transform = `scale(${String(1 + 2.2 * p * p)})`;
      la.filter = `blur(${String(14 * p)}px)`;
      la.opacity = 1 - interpolate(p, [0.35, 0.75], [0, 1], clamp);
      // The next scene keeps the camera's forward motion: it arrives from closer than it rests,
      // never smaller than the frame, so its edges are never seen.
      lb.origin = origin;
      lb.transform = `scale(${String(mix(1.6, 1, p))})`;
      lb.filter = p < 0.98 ? `blur(${String(10 * (1 - p))}px)` : undefined;
      lb.opacity = interpolate(p, [0.2, 0.6], [0, 1], clamp);
    } else if (t.kind === "cover") {
      // The next scene comes over this one like a sheet; this one sinks back and darkens.
      const r = 40 * (1 - p);
      la.filter = `brightness(${String(1 - 0.45 * p)})`;
      if (t.direction === "up") {
        la.transform = `translateY(${String(-0.12 * p * H)}px)`;
        lb.transform = `translateY(${String((1 - p) * H)}px)`;
      } else {
        la.transform = `translateX(${String(-0.12 * p * W)}px)`;
        lb.transform = `translateX(${String((1 - p) * W)}px)`;
      }
      lb.clip = `inset(0 round ${String(r)}px)`;
    } else if (t.kind === "iris") {
      // A circle from the focus, out to the farthest corner.
      const fx = t.focus?.x ?? W / 2;
      const fy = t.focus?.y ?? H / 2;
      const far = Math.max(
        Math.hypot(fx, fy),
        Math.hypot(W - fx, fy),
        Math.hypot(fx, H - fy),
        Math.hypot(W - fx, H - fy),
      );
      lb.clip = `circle(${String(far * p)}px at ${String(fx)}px ${String(fy)}px)`;
      la.origin = `${String(fx)}px ${String(fy)}px`;
      la.transform = `scale(${String(1 + 0.12 * p)})`;
      la.filter = `blur(${String(4 * p)}px)`;
      lb.origin = `${String(fx)}px ${String(fy)}px`;
      lb.transform = `scale(${String(mix(1.12, 1, p))})`;
    } else if (t.kind === "blinds") {
      // Slats close over this scene from the top of each, one after another down the frame.
      // On plain time, each slat on its own curve: the film's move curve would rush the middle
      // of the handoff and the slats would read as a cut.
      const lin = interpolate(f, [start, a.end], [0, 1], clamp);
      const n = t.slats;
      const h = H / n;
      const spread = 0.55;
      const pts: string[] = ["0px 0px"];
      for (let k = 0; k < n; k++) {
        const local = interpolate(lin, [(k / n) * spread, (k / n) * spread + 1 - spread], [0, 1], {
          ...clamp,
          easing: move,
        });
        const y0 = k * h;
        const y1 = y0 + h * local;
        pts.push(`0px ${String(y0)}px`, `${String(W)}px ${String(y0)}px`);
        pts.push(`${String(W)}px ${String(y1)}px`, `0px ${String(y1)}px`);
      }
      lb.clip = `polygon(${pts.join(", ")})`;
      la.filter = `brightness(${String(1 - 0.25 * p)})`;
    } else if (t.kind === "whip") {
      // Both scenes on one strip that whips past; the speed blurs it most in the middle.
      const dir = t.direction === "left" ? -1 : 1;
      const blur = 28 * Math.sin(Math.PI * p);
      la.transform = `translateX(${String(dir * p * W)}px)`;
      lb.transform = `translateX(${String(-dir * (1 - p) * W)}px)`;
      la.filter = `blur(${String(blur)}px)`;
      lb.filter = blur > 0.3 ? `blur(${String(blur)}px)` : undefined;
    } else if (t.kind === "deck") {
      // This scene sinks back and darkens like the card under a deck; the next is dealt on top,
      // straight up from below.
      la.origin = `${String(W / 2)}px ${String(H * 0.3)}px`;
      la.transform = `scale(${String(1 - 0.12 * p)}) translateY(${String(-0.04 * p * H)}px)`;
      la.filter = `brightness(${String(1 - 0.3 * p)})`;
      lb.origin = `${String(W / 2)}px ${String(H)}px`;
      lb.transform = `translateY(${String((1 - p) * H * 1.05)}px)`;
      lb.clip = `inset(0 round ${String(36 * (1 - p))}px)`;
    } else {
      const from = topBox(a.scene, t.from);
      const to = topBox(b.scene, t.to);
      if (!from) return;
      la.hidden.add(t.from);
      // A morph draws the next box itself; a grow reveals it in place.
      if (t.kind === "morph" && t.to) lb.hidden.add(t.to);
      const inset = (r: { x: number; y: number; w: number; h: number; rad: number }) =>
        `inset(${String(r.y)}px ${String(W - r.x - r.w)}px ${String(H - r.y - r.h)}px ${String(r.x)}px round ${String(r.rad)}px)`;
      if (t.kind === "morph") {
        // This scene's content gives way; the next scene's ground spreads out from the
        // travelling box, so two grounds never mix into a third color.
        const r0 = rectOf(from, size);
        const r1 = rectOf(to, size);
        const q = interpolate(p, [0.35, 1], [0, 1], { ...clamp, easing: (x: number) => x * x * x });
        const box = {
          x: mix(r0.x, r1.x, p),
          y: mix(r0.y, r1.y, p),
          w: mix(r0.w, r1.w, p),
          h: mix(r0.h, r1.h, p),
          rad: mix(r0.r, r1.r, p),
        };
        lb.clip = inset({
          x: mix(box.x, 0, q),
          y: mix(box.y, 0, q),
          w: mix(box.w, W, q),
          h: mix(box.h, H, q),
          rad: mix(box.rad, 0, q),
        });
        la.leave = interpolate(p, [0, 0.5], [0, 1], clamp);
      } else {
        // The next scene is revealed inside the growing box.
        const r0 = rectOf(from, size);
        const r1 = rectOf(to, size);
        const r = {
          x: mix(r0.x, r1.x, p),
          y: mix(r0.y, r1.y, p),
          w: mix(r0.w, r1.w, p),
          h: mix(r0.h, r1.h, p),
          rad: mix(r0.r, r1.r, p),
        };
        lb.clip = inset(r);
        la.leave = interpolate(p, [0.1, 0.7], [0, 1], clamp);
      }
      lifted.push(
        <Lifted key={`lift-${String(i)}`} a={a} b={b} t={p} from={from} to={to} kind={t.kind} />,
      );
    }
  });

  return (
    <Ctx.Provider value={ctx}>
      <AbsoluteFill style={{ background: css(film.scenes[0]?.fill), overflow: "hidden" }}>
        {fragments &&
          spans.map((s, i) => {
            const layer = layers.get(i);
            if (!layer) return null;
            return (
              <Sequence
                key={s.scene.id}
                from={s.start}
                durationInFrames={s.end - s.start}
                layout="none"
              >
                <SceneView scene={s.scene} layer={layer} />
              </Sequence>
            );
          })}
        {lifted}
      </AbsoluteFill>
      {music && (
        <Audio
          src={staticFile(music)}
          // In over half a second, out over the last second and a half.
          volume={(v: number) =>
            0.55 *
            interpolate(v, [0, 15, duration - 45, duration], [0, 1, 1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          }
        />
      )}
      {!inspect &&
        soundPlan(film).map((p, i) => (
          <Sequence key={i} from={p.from} layout="none">
            <Audio src={staticFile(`sfx/${p.id}.wav`)} playbackRate={p.rate} volume={p.volume} />
          </Sequence>
        ))}
      {inspect && fragments && <Inspector scene={{ format: film.format } as Scene} />}
    </Ctx.Provider>
  );
}
