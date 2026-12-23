import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { AbsoluteFill, Easing, Img, interpolate, useCurrentFrame } from "remotion";
import { acme } from "./acme";
import { asIs, FPS, type Looks, type PieceId, type SceneId, type Timed } from "./point-plan";

/**
 * The film the landing lets people change: a Remotion composition, written as the tool's films
 * are, of a made-up page that sells chairs and chases its invoices. Every thing in it is a
 * `Piece`, so what a note does to one happens in the film itself, at every frame of it.
 */
export type FilmProps = { plan: Timed[]; looks: Looks; settling: boolean };

const INK = "#111111";
const CREAM = "#fff2df";
const ORANGE = "#f08a3c";
const NAVY = "#2d4c60";
const MUSTARD = "#cbb21a";
const PINK = "#eab4b6";

const EXPO = Easing.bezier(0.16, 1, 0.3, 1);
const MOVE = Easing.bezier(0.77, 0, 0.175, 1);
const BACK = Easing.bezier(0.34, 1.4, 0.64, 1);
const SLOW = Easing.bezier(0.33, 1, 0.68, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const go = (t: number, from: number, to: number, easing = EXPO) =>
  interpolate(t, [from, to], [0, 1], { ...clamp, easing });
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

const Change = createContext<{ looks: Looks; settling: boolean }>({ looks: {}, settling: false });
const Local = createContext({ from: 0, speed: 1 });
/** Seconds into the scene. */
const useT = () => {
  const { from, speed } = useContext(Local);
  return ((useCurrentFrame() - from) / FPS) * speed;
};

/** Text that reads on a color. */
const inkOn = (color: string) =>
  [INK, NAVY, "#d8432f", "#2f9e5b"].includes(color) ? "#ffffff" : INK;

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
  const { dx, dy, size, turn, color, gone } = looks[id] ?? asIs;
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
          ...(fill ? { background: fill, color: inkOn(fill) } : color ? { color } : {}),
          ...(settling
            ? {
                transition:
                  "transform 900ms cubic-bezier(0.77, 0, 0.175, 1), color 600ms ease, background-color 600ms ease, opacity 500ms ease",
              }
            : {}),
        }}
      >
        {children}
      </div>
    </div>
  );
}

const display = (size: number): CSSProperties => ({
  fontFamily: "var(--font-display)",
  fontWeight: 700,
  fontSize: size,
  lineHeight: 1,
  letterSpacing: "-0.012em",
  whiteSpace: "nowrap",
});
const label = (size: number): CSSProperties => ({
  fontFamily: "var(--font-sans)",
  fontWeight: 500,
  fontSize: size,
  lineHeight: 1.25,
  letterSpacing: "-0.01em",
  whiteSpace: "nowrap",
});

/** Lines that come up out of themselves, word by word. */
function Rise({ lines, at }: { lines: string[]; at: number }) {
  const t = useT();
  let n = 0;
  return lines.map((line) => (
    <div
      key={line}
      style={{
        overflow: "hidden",
        padding: "0.06em 0.06em 0.16em",
        margin: "-0.06em -0.06em -0.12em",
      }}
    >
      {line.split(" ").map((word) => {
        const k = go(t, at + n * 0.08, at + n++ * 0.08 + 0.9);
        return (
          <span
            key={word}
            style={{
              display: "inline-block",
              whiteSpace: "pre",
              transform: `translateY(${String((1 - k) * 118)}%) rotate(${String((1 - k) * 5)}deg)`,
              transformOrigin: "0 100%",
            }}
          >
            {word}{" "}
          </span>
        );
      })}
    </div>
  ));
}

const Tick = ({ size, k = 1 }: { size: number; k?: number }) => (
  <svg
    viewBox="0 0 24 24"
    style={{ width: size, height: size, fill: "none", stroke: "currentColor", strokeWidth: 3 }}
  >
    <path
      d="M5.5 12.6l4.3 4.3 8.7-9.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      pathLength={1}
      strokeDasharray="1 1"
      strokeDashoffset={1 - k}
    />
  </svg>
);

const cover: CSSProperties = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
  display: "block",
};

function Sold() {
  const t = useT();
  const drop = go(t, 0.75, 1.5, BACK);
  return (
    <AbsoluteFill style={{ background: NAVY }}>
      <Piece id="chair" style={{ inset: 0, overflow: "hidden" }}>
        <Img
          src={acme.photos.chair}
          style={{
            ...cover,
            transform: `scale(${String(mix(1.14, 1.02, go(t, 0, 3.6, SLOW)))})`,
            transformOrigin: "68% 55%",
          }}
        />
      </Piece>
      <Piece id="sold" style={{ left: 110, top: 600, color: "#ffffff", ...display(186) }}>
        <Rise lines={["You sold", "the chair."]} at={0.35} />
      </Piece>
      <Piece
        id="tag"
        ground="#ffffff"
        style={{
          left: 1500,
          top: 216,
          width: 318,
          height: 132,
          borderRadius: 66,
          transformOrigin: "20% 0",
          transform: `translateY(${String((1 - drop) * -120)}px) scale(${String(drop)}) rotate(${String(Math.sin(t * 2.6) * 5 * Math.exp(-t * 0.35) + 4)}deg)`,
        }}
      >
        <div style={{ ...display(84), lineHeight: "128px", textAlign: "center" }}>$4,200</div>
      </Piece>
    </AbsoluteFill>
  );
}

function Unpaid() {
  const t = useT();
  const up = go(t, 0.25, 1.25);
  const days = Math.round(31 * go(t, 0.9, 2.5, MOVE));
  const late = go(t, 0.8, 1.5);
  return (
    <AbsoluteFill style={{ background: ORANGE, color: INK }}>
      <Piece id="nobody" style={{ left: 110, top: 130, ...display(196) }}>
        <Rise lines={["Nobody", "paid."]} at={0.3} />
      </Piece>
      <Piece
        id="late"
        style={{
          left: 110,
          top: 850,
          ...display(112),
          opacity: late,
          transform: `translateY(${String((1 - late) * 60)}px)`,
        }}
      >
        <span style={{ fontVariantNumeric: "tabular-nums" }}>{days}</span>
        {days === 1 ? " day late" : " days late"}
      </Piece>
      <Piece
        id="invoice"
        ground="#ffffff"
        style={{
          left: 1064,
          top: 118,
          width: 720,
          height: 844,
          borderRadius: 48,
          transform: `translateY(${String((1 - up) * 1100)}px) rotate(${String(mix(16, -3, up) + Math.sin(t * 1.4) * 0.5)}deg)`,
        }}
      >
        <div style={{ padding: 40 }}>
          <div style={{ height: 390, borderRadius: 24, overflow: "hidden" }}>
            <Img
              src={acme.photos.chair}
              style={{ ...cover, objectPosition: "74% 30%", transform: "scale(1.02)" }}
            />
          </div>
          <div
            style={{
              ...label(44),
              display: "flex",
              justifyContent: "space-between",
              marginTop: 40,
            }}
          >
            {acme.card.name}
            <span style={{ color: "#d8432f" }}>Due</span>
          </div>
          <div style={{ ...label(38), opacity: 0.55, marginTop: 6 }}>Side chair × 6</div>
        </div>
        <Piece id="amount" style={{ left: 40, bottom: 44, ...display(178) }}>
          $4,200
        </Piece>
      </Piece>
    </AbsoluteFill>
  );
}

const mails = [
  {
    id: "mail1",
    day: "Day 1",
    says: "Your invoice is ready.",
    ground: NAVY,
    x: 110,
    y: 512,
    w: 800,
  },
  {
    id: "mail2",
    day: "Day 8",
    says: "A small reminder: $4,200.",
    ground: PINK,
    x: 480,
    y: 688,
    w: 920,
  },
  {
    id: "mail3",
    day: "Day 31",
    says: "Still $4,200. Still polite.",
    ground: ORANGE,
    x: 890,
    y: 864,
    w: 920,
  },
] as const;
function Chase() {
  const t = useT();
  return (
    <AbsoluteFill style={{ background: CREAM, color: INK }}>
      <Piece id="asks" style={{ left: 110, top: 92, ...display(160) }}>
        <Rise lines={["So the invoice", "asks again."]} at={0.35} />
      </Piece>
      {mails.map(({ id, day, says, ground, x, y, w }, i) => {
        const k = go(t, 0.9 + i * 0.5, 1.7 + i * 0.5);
        return (
          <Piece
            key={id}
            id={id}
            ground={ground}
            style={{
              left: x,
              top: y,
              width: w,
              height: 154,
              borderRadius: "77px 77px 77px 20px",
              opacity: go(t, 0.9 + i * 0.5, 1.1 + i * 0.5),
              transformOrigin: "0 100%",
              transform: `translateY(${String((1 - k) * 130)}px) scale(${String(mix(0.72, 1, k))}) rotate(${String((1 - k) * -7)}deg)`,
            }}
          >
            <div
              style={{
                ...label(54),
                height: "100%",
                padding: "0 56px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              {says}
              <span style={{ fontSize: 34, opacity: 0.7 }}>{day}</span>
            </div>
          </Piece>
        );
      })}
    </AbsoluteFill>
  );
}

function Paid() {
  const t = useT();
  const pop = go(t, 0.75, 1.35, BACK);
  return (
    <AbsoluteFill style={{ background: MUSTARD, color: INK }}>
      <Piece id="lamp" style={{ left: 1100, top: 0, width: 820, height: 1080, overflow: "hidden" }}>
        <Img
          src={acme.photos.lamp}
          style={{
            ...cover,
            transform: `scale(${String(mix(1.2, 1.02, go(t, 0, 3, SLOW)))})`,
          }}
        />
      </Piece>
      <Piece id="paid" style={{ left: 92, top: 380, ...display(410) }}>
        <Rise lines={["Paid."]} at={0.25} />
      </Piece>
      <Piece
        id="tick"
        ground={INK}
        style={{
          left: 110,
          top: 120,
          width: 210,
          height: 210,
          borderRadius: 105,
          transform: `scale(${String(pop)})`,
        }}
      >
        <div style={{ height: "100%", display: "grid", placeItems: "center" }}>
          <Tick size={130} k={go(t, 1, 1.5)} />
        </div>
      </Piece>
    </AbsoluteFill>
  );
}

const cards = [
  { id: "card1", src: acme.photos.chair, at: "76% 40%", name: "Invoice 0142", sum: "$4,200" },
  { id: "card2", src: acme.photos.lamp, at: "50% 50%", name: "Invoice 0143", sum: "$890" },
  { id: "card3", src: acme.photos.vase, at: "50% 50%", name: "Invoice 0144", sum: "$260" },
] as const;
function Everyone() {
  const t = useT();
  return (
    <AbsoluteFill style={{ background: PINK, color: INK }}>
      <Piece id="every" style={{ left: 110, top: 96, ...display(176) }}>
        <Rise lines={["Every one of them."]} at={0.3} />
      </Piece>
      {cards.map(({ id, src, at, name, sum }, i) => {
        const k = go(t, 0.4 + i * 0.12, 1.4 + i * 0.12);
        const paid = go(t, 1.3 + i * 0.22, 1.75 + i * 0.22, BACK);
        return (
          <Piece
            key={id}
            id={id}
            ground="#ffffff"
            style={{
              left: 110 + i * 580,
              top: 356,
              width: 540,
              height: 610,
              borderRadius: 40,
              transform: `translateY(${String((1 - k) * (760 + i * 120))}px) rotate(${String((1 - k) * (8 - i * 8))}deg)`,
            }}
          >
            <div style={{ padding: 24 }}>
              <div style={{ height: 400, borderRadius: 22, overflow: "hidden" }}>
                <Img src={src} style={{ ...cover, objectPosition: at }} />
              </div>
            </div>
            <div style={{ position: "absolute", left: 34, bottom: 30 }}>
              <div style={{ ...label(32), opacity: 0.6 }}>{name}</div>
              <div style={{ ...display(84), marginTop: 4 }}>{sum}</div>
            </div>
            <div
              style={{
                position: "absolute",
                right: 32,
                bottom: 38,
                width: 80,
                height: 80,
                borderRadius: 40,
                display: "grid",
                placeItems: "center",
                background: "#2f9e5b",
                color: "#ffffff",
                transform: `scale(${String(paid)})`,
              }}
            >
              <Tick size={50} />
            </div>
          </Piece>
        );
      })}
    </AbsoluteFill>
  );
}

function Ending() {
  const t = useT();
  const bar = go(t, 1.1, 1.8, MOVE);
  const button = go(t, 1.6, 2.4);
  return (
    <AbsoluteFill style={{ background: INK, color: "#ffffff" }}>
      <Piece id="themselves" style={{ left: 110, top: 200, ...display(200) }}>
        <Rise lines={["Invoices", "that chase"]} at={0.35} />
        <div style={{ position: "relative", width: "fit-content", marginTop: 14 }}>
          <div
            style={{
              position: "absolute",
              inset: "4px -28px -24px",
              borderRadius: 28,
              background: ORANGE,
              transformOrigin: "0 50%",
              transform: `scaleX(${String(bar)})`,
            }}
          />
          <div style={{ position: "relative", color: bar > 0.5 ? INK : undefined }}>
            <Rise lines={["themselves."]} at={0.55} />
          </div>
        </div>
      </Piece>
      <Piece
        id="link"
        ground="#ffffff"
        style={{
          left: 1420,
          top: 800,
          width: 390,
          height: 136,
          borderRadius: 68,
          opacity: button,
          transform: `translateY(${String((1 - button) * 80)}px)`,
        }}
      >
        <div style={{ ...label(58), lineHeight: "134px", textAlign: "center" }}>acme.dev</div>
      </Piece>
    </AbsoluteFill>
  );
}

const drawn: Record<SceneId, () => ReactNode> = {
  sold: Sold,
  unpaid: Unpaid,
  chase: Chase,
  paid: Paid,
  everyone: Everyone,
  ending: Ending,
};
/** How each comes in over the one before it: no cuts. `k` goes from 0 to 1. */
const comes: Record<SceneId, (k: number) => CSSProperties> = {
  sold: (k) => ({ transform: `translateY(${String((1 - k) * 100)}%)` }),
  // Out of the price tag.
  unpaid: (k) => ({ clipPath: `circle(${String(k * 1700)}px at 1660px 282px)` }),
  chase: (k) => ({ transform: `translateY(${String((1 - k) * 100)}%)` }),
  // Out of the last message.
  paid: (k) => ({
    clipPath: `inset(${String(mix(864, 0, k))}px ${String(mix(110, 0, k))}px ${String(mix(62, 0, k))}px ${String(mix(890, 0, k))}px round ${String(mix(77, 0, k))}px)`,
  }),
  everyone: (k) => ({ transform: `translateX(${String((1 - k) * 100)}%)` }),
  ending: (k) => ({ clipPath: `inset(${String((1 - k) * 100)}% 0 0 0)` }),
};
const ENTER = 0.7;

function Shot({ scene, first, last }: { scene: Timed; first: boolean; last: boolean }) {
  const frame = useCurrentFrame();
  const { id, from, to, speed } = scene;
  // It stays under the next one until that one covers it.
  if (frame < from || (!last && frame >= to + ENTER * FPS)) return null;
  const k = first ? 1 : go((frame - from) / FPS, 0, ENTER, MOVE);
  const Draw = drawn[id];
  return (
    <Local value={{ from, speed }}>
      <AbsoluteFill data-scene={id} style={k < 1 ? comes[id](k) : {}}>
        <Draw />
      </AbsoluteFill>
    </Local>
  );
}

export function PointFilm({ plan, looks, settling }: FilmProps) {
  return (
    <Change value={{ looks, settling }}>
      <AbsoluteFill style={{ background: NAVY, overflow: "hidden" }}>
        {plan.map((s, i) => (
          <Shot key={s.id} scene={s} first={i === 0} last={i === plan.length - 1} />
        ))}
      </AbsoluteFill>
    </Change>
  );
}
