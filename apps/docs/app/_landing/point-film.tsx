import { MARK, MARK_BOX } from "@repo/tokens";
import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { asIs, FPS, H, W, type Looks, type PieceId, type SceneId, type Timed } from "./point-plan";
import { roomFor, Squares, Thing, Tone } from "./point-thing";
import { pageWords } from "./product";

/**
 * The film the landing lets people change: a Remotion composition, written as the tool's films
 * are, of this very page. It has its words, its type, the hero's things and its button, on its
 * black and its white. Every thing in it is a `Piece`, so what a note does to one happens in the
 * film itself, at every frame of it.
 */
export type FilmProps = { plan: Timed[]; looks: Looks; settling: boolean };

const BLACK = "#000000";
const WHITE = "#ffffff";
const CARD = "#f2f2f2";
/** What is left from an edge of the frame to what is in it. */
const EDGE = 96;

const EXPO = Easing.bezier(0.16, 1, 0.3, 1);
const MOVE = Easing.bezier(0.77, 0, 0.175, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const go = (t: number, from: number, to: number, easing = EXPO) =>
  interpolate(t, [from, to], [0, 1], { ...clamp, easing });
const even = (t: number, from: number, to: number) => interpolate(t, [from, to], [0, 1], clamp);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

const Change = createContext<{ looks: Looks; settling: boolean }>({ looks: {}, settling: false });
const Local = createContext({ from: 0, speed: 1, enter: 1 });
/** Seconds into the scene. */
const useT = () => {
  const { from, speed } = useContext(Local);
  return ((useCurrentFrame() - from) / FPS) * speed;
};

const isLight = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.3 + g * 0.59 + b * 0.11 > 140;
};

/**
 * Something that can be picked. The outer box is where the film puts it, and what the tool
 * measures; the inner one is what the person did to it.
 */
function Piece({
  id,
  ground,
  style,
  children,
}: {
  id: PieceId;
  /** The color it is painted in. Without one, a new color is its ink. */
  ground?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const { looks, settling } = useContext(Change);
  const around = useContext(Tone);
  const { dx, dy, size, turn, color, lit, gone } = looks[id] ?? asIs;
  const fill = ground ? (color ?? ground) : undefined;
  return (
    <div data-piece={id} style={{ position: "absolute", ...style }}>
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: "inherit",
          transform: `translate(${String(dx)}px, ${String(dy)}px) rotate(${String(turn)}deg) scale(${String(size)})`,
          opacity: gone ? 0 : 1,
          ...(fill
            ? { background: fill, color: isLight(fill) ? BLACK : WHITE }
            : color
              ? { color }
              : {}),
          ...(settling
            ? {
                transition:
                  "transform 900ms cubic-bezier(0.77, 0, 0.175, 1), color 600ms ease, background-color 600ms ease, opacity 500ms ease",
              }
            : {}),
        }}
      >
        <Tone
          value={{
            light: fill ? isLight(fill) : around.light,
            lit,
            color: fill ? undefined : color,
          }}
        >
          {children}
        </Tone>
      </div>
    </div>
  );
}

/** The page's headings. */
const display = (size: number): CSSProperties => ({
  fontFamily: "var(--font-display)",
  fontWeight: 700,
  fontSize: size,
  lineHeight: 0.96,
  letterSpacing: "-0.045em",
  whiteSpace: "nowrap",
});
const label = (size: number): CSSProperties => ({
  fontFamily: "var(--font-sans)",
  fontWeight: 500,
  fontSize: size,
  lineHeight: 1.3,
  letterSpacing: "-0.01em",
  whiteSpace: "nowrap",
});

/** Lines that come up out of themselves, word by word, as the page's title does. */
function Rise({ lines, at, apart = 0.08 }: { lines: string[]; at: number; apart?: number }) {
  const t = useT();
  let n = 0;
  return lines.map((line) => (
    <div
      key={line}
      style={{
        overflow: "hidden",
        padding: "0.06em 0.06em 0.2em",
        margin: "0 -0.06em -0.26em",
      }}
    >
      {line.split(" ").map((word, i) => {
        const from = at + n++ * apart;
        return (
          <span
            key={`${word}${String(i)}`}
            style={{
              display: "inline-block",
              whiteSpace: "pre",
              transform: `translateY(${String((1 - go(t, from, from + 1)) * 122)}%)`,
            }}
          >
            {i ? " " : ""}
            {word}
          </span>
        );
      })}
    </div>
  ));
}

/** What a scene stands on. It comes over the last one in squares, but for those that open. */
function Scene({ color, children }: { color: string; children: ReactNode }) {
  const { enter } = useContext(Local);
  const light = isLight(color);
  return (
    <Tone value={{ light }}>
      <AbsoluteFill style={{ color: light ? BLACK : WHITE }}>
        <Squares color={color} k={enter} />
        {children}
      </AbsoluteFill>
    </Tone>
  );
}

// ── Your page goes in.
const BAR = roomFor("address", 11);
const bar = { left: W - EDGE - BAR.width, top: H - EDGE - BAR.height };
function Page() {
  const t = useT();
  return (
    <Scene color={BLACK}>
      <Piece id="address" style={{ ...bar, ...BAR }}>
        <Thing
          make="address"
          cell={11}
          // The address is typed, and has loaded when the next scene opens out of it.
          t={Math.min(5, t * 1.45)}
          come={0.3 + 0.7 * even(t, 0, 0.9)}
          sweep={t - 1.9}
        />
      </Piece>
      <Piece id="goes" style={{ left: EDGE, top: 88, ...display(256) }}>
        {/* There from the first frame, which is what is seen until it plays. */}
        <Rise lines={["Your page", "goes in."]} at={-2} />
      </Piece>
    </Scene>
  );
}

// ── Its words, its type, its colors and a component of it, and nothing else.
const TILE = 408;
const GAP = 24;
const cards = [
  { id: "words", make: "words", cell: 4, from: 1.5 },
  { id: "type", make: "ampersand", cell: 5, from: 0 },
  { id: "colors", make: "swatches", cell: 4, from: 0 },
  { id: "parts", make: "toggle", cell: 5, from: 0 },
] as const;
function Pieces() {
  const t = useT();
  return (
    <Scene color={WHITE}>
      <Piece id="its" style={{ left: EDGE, top: 112, ...display(172) }}>
        <Rise lines={["Its words.", "Its type.", "Its colors."]} at={0.35} apart={0.12} />
      </Piece>
      <Piece id="nothing" style={{ left: EDGE, bottom: 116, color: "#525252", ...display(84) }}>
        <Rise lines={["Nothing else."]} at={1.7} />
      </Piece>
      {cards.map(({ id, make, cell, from }, i) => {
        const at = 0.4 + i * 0.16;
        const k = go(t, at, at + 1);
        const room = roomFor(make, cell);
        return (
          <Piece
            key={id}
            id={id}
            ground={CARD}
            style={{
              left: W - EDGE - TILE * 2 - GAP + (i % 2) * (TILE + GAP),
              top: (H - TILE * 2 - GAP) / 2 + Math.floor(i / 2) * (TILE + GAP),
              width: TILE,
              height: TILE,
              borderRadius: 44,
              transform: `translateY(${String((1 - k) * 1000)}px)`,
            }}
          >
            <div
              style={{
                position: "absolute",
                left: Math.round((TILE - room.width) / 2),
                top: Math.round((TILE - room.height) / 2),
                ...room,
              }}
            >
              <Thing
                make={make}
                cell={cell}
                t={from + t}
                come={even(t, at + 0.15, at + 0.95)}
                sweep={t - 1.5 - i * 0.3}
              />
            </div>
          </Piece>
        );
      })}
    </Scene>
  );
}

// ── You direct it.
const floats = [
  { id: "curve", make: "curve", cell: 5, x: EDGE, y: 84 },
  { id: "bubble", make: "bubble", cell: 5, x: W - EDGE - 380, y: 92 },
  { id: "sketches", make: "sketches", cell: 4, x: EDGE, y: 744 },
  { id: "dial", make: "dial", cell: 5, x: W - EDGE - 320, y: 684 },
] as const;
function Direct() {
  const t = useT();
  return (
    <Scene color={BLACK}>
      {floats.map(({ id, make, cell, x, y }, i) => (
        <Piece
          key={id}
          id={id}
          style={{
            left: x,
            top: y + Math.round(Math.sin(t * 1.3 + i * 2.1) * 9),
            ...roomFor(make, cell),
          }}
        >
          <Thing
            make={make}
            cell={cell}
            t={t}
            come={even(t, 0.35 + i * 0.12, 1.35 + i * 0.12)}
            sweep={t - 1.4 - i * 0.4}
          />
        </Piece>
      ))}
      <Piece
        id="direct"
        style={{ left: W / 2, top: 262, translate: "-50% 0", textAlign: "center", ...display(264) }}
      >
        <Rise lines={["You", "direct it."]} at={0.4} />
      </Piece>
    </Scene>
  );
}

// ── Your agent builds it.
function Build() {
  const t = useT();
  const said = go(t, 1.4, 2.2);
  const room = roomFor("terminal", 9);
  return (
    <Scene color={WHITE}>
      <Piece id="builds" style={{ left: EDGE, top: 112, ...display(196) }}>
        <Rise lines={["Your", "agent", "builds it."]} at={0.4} />
      </Piece>
      <Piece
        id="measured"
        style={{
          left: EDGE,
          bottom: 116,
          color: "#424242",
          ...label(54),
          opacity: said,
          transform: `translateY(${String((1 - said) * 40)}px)`,
        }}
      >
        In code, with every
        <br />
        frame measured.
      </Piece>
      <Piece
        id="terminal"
        style={{ left: W - EDGE - room.width, top: Math.round((H - room.height) / 2), ...room }}
      >
        <Thing
          make="terminal"
          cell={9}
          t={Math.min(6.5, t * 1.9)}
          come={even(t, 0.35, 1.3)}
          sweep={t - 1.7}
        />
      </Piece>
    </Scene>
  );
}

// ── A film that moves.
function Film() {
  const t = useT();
  const room = roomFor("strip", 10, 2.3);
  return (
    <Scene color={BLACK}>
      <Piece id="strip" style={{ left: Math.round((W - room.width) / 2), top: 396, ...room }}>
        <Thing make="strip" cell={10} detail={2.3} t={t} come={even(t, 0.2, 1.1)} sweep={t - 1.2} />
      </Piece>
      <Piece id="moves" style={{ left: W / 2, top: 100, translate: "-50% 0", ...display(212) }}>
        <Rise lines={["A film that moves."]} at={0.35} />
      </Piece>
    </Scene>
  );
}

// ── The page's title and its button.
const [markX, markY, markW, markH] = MARK_BOX;
function Ending() {
  const t = useT();
  const button = go(t, 1.35, 2.15);
  return (
    <Scene color={WHITE}>
      <Piece
        id="mark"
        style={{ left: (W - 98) / 2, top: 150, width: 98, height: 120, color: BLACK }}
      >
        <svg
          viewBox={[markX, markY, markW, markH].map(String).join(" ")}
          // The tool's own icons are drawn as lines, and its styles reach in here.
          style={{
            display: "block",
            width: "100%",
            height: "100%",
            overflow: "visible",
            fill: "currentColor",
            stroke: "none",
          }}
        >
          {MARK.map((piece) => {
            const k = go(t, 0.35, 0.95);
            // It comes in whole, and then it is cut.
            const shut = 1 - go(t, 1.05, 1.6);
            const [dx, dy] = piece.whole;
            return (
              <polygon
                key={piece.part}
                points={piece.points.map((p) => p.join(",")).join(" ")}
                transform={`translate(${String(dx * shut - (1 - k) * 60)} ${String(dy * shut)})`}
                opacity={Math.min(1, k * 1.6)}
              />
            );
          })}
        </svg>
      </Piece>
      <Piece
        id="title"
        style={{ left: W / 2, top: 372, translate: "-50% 0", textAlign: "center", ...display(188) }}
      >
        <Rise lines={titleLines} at={0.55} />
      </Piece>
      <Piece
        id="button"
        ground={BLACK}
        style={{
          left: (W - 640) / 2,
          top: 826,
          width: 640,
          height: 128,
          borderRadius: 64,
          opacity: Math.min(1, button * 2),
          transform: `translateY(${String((1 - button) * 70)}px)`,
        }}
      >
        <div
          style={{
            ...label(48),
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 24,
          }}
        >
          {pageWords.action}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              width: 44,
              height: 44,
              transform: `translateX(${String((1 - go(t, 1.7, 2.5)) * -30)}px)`,
            }}
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </div>
      </Piece>
    </Scene>
  );
}
/** The title as the page breaks it. */
const titleLines = pageWords.title.replace(" with", "\nwith").split("\n");

const drawn: Record<SceneId, () => ReactNode> = {
  page: Page,
  pieces: Pieces,
  direct: Direct,
  build: Build,
  film: Film,
  ending: Ending,
};
/** Those that open out of something, instead of coming in squares. `k` goes from 0 to 1. */
const opens: Partial<Record<SceneId, (k: number) => CSSProperties>> = {
  // Out of the address.
  pieces: (k) => ({
    clipPath: `inset(${String(mix(bar.top, 0, k))}px ${String(mix(EDGE, 0, k))}px ${String(mix(EDGE, 0, k))}px ${String(mix(bar.left, 0, k))}px round ${String(mix(90, 0, k))}px)`,
  }),
  // A white frame that opens from the middle.
  ending: (k) => ({
    clipPath: `inset(${String(mix(H / 2, 0, k))}px ${String(mix(W / 2, 0, k))}px)`,
  }),
};
const ENTER = 0.7;

function Shot({ scene, first, last }: { scene: Timed; first: boolean; last: boolean }) {
  const frame = useCurrentFrame();
  const { id, from, to, speed } = scene;
  // It stays under the next one until that one covers it.
  if (frame < from || (!last && frame >= to + ENTER * FPS)) return null;
  const at = (frame - from) / FPS;
  const open = first ? undefined : opens[id];
  const k = open ? go(at, 0, ENTER, MOVE) : 1;
  const enter = first || open ? 1 : even(at, 0, ENTER * 0.8);
  const Draw = drawn[id];
  return (
    <Local value={{ from, speed, enter }}>
      <AbsoluteFill data-scene={id} style={open && k < 1 ? open(k) : {}}>
        <Draw />
      </AbsoluteFill>
    </Local>
  );
}

export function PointFilm({ plan, looks, settling }: FilmProps) {
  return (
    <Change value={{ looks, settling }}>
      <AbsoluteFill style={{ background: BLACK, overflow: "hidden" }}>
        {plan.map((s, i) => (
          <Shot key={s.id} scene={s} first={i === 0} last={i === plan.length - 1} />
        ))}
      </AbsoluteFill>
    </Change>
  );
}
