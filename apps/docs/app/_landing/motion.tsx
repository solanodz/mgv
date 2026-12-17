"use client";
import type { CSSProperties, ReactNode } from "react";

/**
 * The film the page shows being made: motion graphics of a made-up page, acme.dev, drawn live.
 * Everything is a pure function of `t` (ms), and every size is a share of the frame's width, so
 * the same film plays large on the stage and small in a thumbnail. Each beat hands on to the next
 * with something that stays on screen: there is no cut in it, not even where it loops. Its text
 * can't be selected, as in a video.
 */
export const acme = {
  url: "acme.dev",
  line: ["Invoices that", "chase themselves"],
  card: { name: "Invoice 0142", total: 4200, rows: ["Sent", "Reminded", "Paid"] },
  // acme.dev doesn't exist. Its pictures are from Unsplash: the README credits them.
  photos: { chair: "/acme/chair.webp", lamp: "/acme/lamp.webp", vase: "/acme/vase.webp" },
} as const;

/** When each beat starts. The last number is where the film starts again. */
export const BEATS = { type: 0, color: 3000, act: 3800, carry: 7600, end: 10600 } as const;

export const clamp = (x: number) => Math.min(1, Math.max(0, x));
const arrive = (x: number) => 1 - (1 - x) ** 4;
const cross = (x: number) => (x < 0.5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2);
const leave = (x: number) => x ** 3;
/** 0 to 1 between two moments. */
const p = (t: number, from: number, to: number, ease = arrive) =>
  ease(clamp((t - from) / (to - from)));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** A share of the frame's width. */
const u = (n: number) => `${n.toFixed(3)}cqw`;

const PAPER = "#f7f6f2";
const INK = "#0e0e0c";
const ACCENT = "#6fb7f5";

const display = (size: number): CSSProperties => ({
  fontSize: u(size),
  lineHeight: 1,
  letterSpacing: "-0.04em",
});

/** A word that rises out of its own line, and leaves by the top of it. */
function Word({ up, out = 0, children }: { up: number; out?: number; children: ReactNode }) {
  return (
    <span className="-mx-[0.06em] -my-[0.14em] inline-block overflow-hidden px-[0.06em] py-[0.14em] align-top whitespace-pre">
      <span
        className="inline-block"
        style={{ transform: `translateY(${String((1 - up) * 130 - out * 130)}%)` }}
      >
        {children}
      </span>
    </span>
  );
}

function Tick({ k, size }: { k: number; size: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full"
      style={{
        width: u(size),
        height: u(size),
        background: INK,
        transform: `scale(${String(k)})`,
      }}
    >
      <svg viewBox="0 0 24 24" className="size-[62%]" fill="none" stroke={PAPER} strokeWidth="3.5">
        <path
          d="M5 12.5l4.5 4.5L19 7.5"
          pathLength={1}
          strokeDasharray="1 1.2"
          strokeDashoffset={1 - k}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/** A rectangle of the frame, in shares of its width, and the roundness of its corners. */
type Rect = { x: number; y: number; w: number; h: number; r: number };
const between = (a: Rect, b: Rect, k: number): Rect => ({
  x: mix(a.x, b.x, k),
  y: mix(a.y, b.y, k),
  w: mix(a.w, b.w, k),
  h: mix(a.h, b.h, k),
  r: mix(a.r, b.r, k),
});
const placed = ({ x, y, w, h, r }: Rect): CSSProperties => ({
  left: u(x),
  top: u(y),
  width: u(w),
  height: u(h),
  borderRadius: u(r),
});

/** A picture of the page. `open` uncovers it from its left edge, settling as it does. */
function Photo({
  src,
  at,
  open = 1,
  children,
}: {
  src: string;
  at: Rect;
  open?: number;
  children?: ReactNode;
}) {
  if (open <= 0) return null;
  return (
    <div
      className="absolute overflow-hidden"
      style={{
        ...placed(at),
        clipPath:
          open < 1 ? `inset(0 ${String((1 - open) * 100)}% 0 0 round ${u(at.r)})` : undefined,
      }}
    >
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: `url(${src})`,
          transform: `scale(${String(1.35 - 0.35 * open)})`,
        }}
      />
      {children}
    </div>
  );
}

/** The headline's three lines: where each sits and how tall it is. */
const LINE = { size: 13, left: 6, top: 6.2, step: 15 };
const lines = [["Invoices"], ["that", "chase"], ["themselves"]] as const;

/** Where the pictures sit in the headline, after the words of their line. */
const inLine = {
  chair: { x: 58.6, y: 6.9, w: 35.4, h: 12.4, r: 6.2 },
  lamp: { x: 69.6, y: 21.9, w: 11.6, h: 12.4, r: 5.8 },
  vase: { x: 82.4, y: 21.9, w: 11.6, h: 12.4, r: 5.8 },
} satisfies Record<string, Rect>;

/** The headline: its words rise, pictures open inside its lines, and a bar under the last word
 * floods the frame. */
function Headline({ t }: { t: number }) {
  if (t > BEATS.act + 400) return null;
  const bar = p(t, 1500, 2050, cross);
  const flood = p(t, BEATS.color, BEATS.act + 100, cross);
  return (
    <div className="absolute inset-0 font-display font-bold" style={{ color: PAPER }}>
      {lines.map((line, l) => (
        <p
          key={l}
          className="absolute whitespace-nowrap"
          style={{
            ...display(LINE.size),
            left: u(LINE.left),
            top: u(LINE.top + l * LINE.step),
            zIndex: l === 2 ? 0 : 1,
          }}
        >
          {line.map((w, i) => {
            // Its place among all the words, counted over the lines before it.
            const n = lines.slice(0, l).reduce((sum, x) => sum + x.length, i);
            const from = 100 + n * 150;
            const away = BEATS.color - 60 + n * 60;
            const marked = l === 2;
            return (
              <span key={w} className="relative inline-block">
                {marked ? (
                  <span
                    className="absolute"
                    style={{
                      inset: `${u(-0.2)} ${u(-1.2)} ${u(-1.6)} ${u(-0.8)}`,
                      borderRadius: u(1.2),
                      background: ACCENT,
                      clipPath: flood > 0 ? undefined : `inset(0 ${String((1 - bar) * 100)}% 0 0)`,
                      boxShadow: `0 0 0 ${u(flood * 110)} ${ACCENT}`,
                    }}
                  />
                ) : null}
                <span className="relative" style={marked && bar > 0.5 ? { color: INK } : undefined}>
                  <Word up={p(t, from, from + 800)} out={p(t, away, away + 420, leave)}>
                    {w}
                  </Word>
                </span>
                {i < line.length - 1 ? <span className="inline-block w-[0.24em]" /> : null}
              </span>
            );
          })}
        </p>
      ))}
    </div>
  );
}

/** When each row of the main invoice arrives, and when the two beside it are paid. */
const rowAt = (i: number) => BEATS.act + 950 + i * 750;
const PAID = { lamp: BEATS.act + 1500, vase: BEATS.act + 2200, chair: rowAt(2) + 150 };

/** The invoice as tall as what is in it: each row that arrives makes its own room. */
function mainCard(t: number): Rect {
  const rows = acme.card.rows.reduce((sum, _, i) => sum + p(t, rowAt(i) - 120, rowAt(i) + 430), 0);
  const h = 32.4 + rows * 4.4;
  const deal = p(t, BEATS.act - 350, BEATS.act + 650);
  return { x: 29, y: mix(60, (56.25 - h) / 2, deal), w: 42, h, r: 2.2 };
}
const sides = [
  { photo: "lamp", name: "Invoice 0141", total: "$890", x: 4, lag: 120 },
  { photo: "vase", name: "Invoice 0143", total: "$260", x: 74, lag: 240 },
] as const;
function sideCard(t: number, side: (typeof sides)[number]): Rect {
  const deal = p(t, BEATS.act - 350 + side.lag, BEATS.act + 650 + side.lag);
  return { x: side.x, y: mix(60, 12.6, deal), w: 22, h: 31, r: 2 };
}
/** The picture's place on a card. */
const onCard = (card: Rect, pad: number, h: number): Rect => ({
  x: card.x + pad,
  y: card.y + pad,
  w: card.w - pad * 2,
  h,
  r: card.r - 0.7,
});

const cardStyle: CSSProperties = {
  background: PAPER,
  color: INK,
  boxShadow: `0 ${u(1.2)} ${u(4)} rgb(14 14 12 / 0.16)`,
};

/** "Due" rolls over to "Paid". */
function Status({ paid, size }: { paid: number; size: number }) {
  return (
    <span
      className="relative overflow-hidden"
      style={{ fontSize: u(size), width: u(size * 2.4), height: u(size * 1.4) }}
    >
      {["Due", "Paid"].map((s, i) => (
        <span
          key={s}
          className="absolute inset-x-0 top-0 text-right"
          style={{
            transform: `translateY(${String((i - paid) * 110)}%)`,
            opacity: i ? 1 : 0.5,
            lineHeight: u(size * 1.4),
          }}
        >
          {s}
        </span>
      ))}
    </span>
  );
}

/** Three invoices, redrawn to do what they do: they are sent, they remind, they get paid. */
function Cards({ t }: { t: number }) {
  if (t < BEATS.act - 400 || t > BEATS.carry + 900) return null;
  const main = mainCard(t);
  const count = Math.round((acme.card.total / 10) * p(t, BEATS.act + 100, BEATS.act + 1200)) * 10;
  return (
    <>
      {sides.map((side) => {
        const paid = p(t, PAID[side.photo], PAID[side.photo] + 450, cross);
        return (
          <div
            key={side.name}
            className="absolute"
            style={{ ...placed(sideCard(t, side)), ...cardStyle }}
          >
            <div
              className="absolute flex items-center justify-between font-medium"
              style={{ left: u(1.6), right: u(1.6), top: u(20.8), fontSize: u(1.6) }}
            >
              {side.name}
              <Status paid={paid} size={1.6} />
            </div>
            <div
              className="absolute flex items-center justify-between font-display font-bold"
              style={{ ...display(4.6), left: u(1.6), right: u(1.6), top: u(24.4) }}
            >
              {side.total}
              <Tick k={p(t, PAID[side.photo] + 200, PAID[side.photo] + 650)} size={2.8} />
            </div>
          </div>
        );
      })}
      <div
        className="absolute overflow-hidden"
        style={{ ...placed(main), ...cardStyle, boxShadow: cardStyle.boxShadow }}
      >
        <div className="absolute" style={{ left: u(2.2), right: u(2.2), top: u(19.6) }}>
          <div
            className="flex items-center justify-between font-medium"
            style={{ fontSize: u(2.1) }}
          >
            {acme.card.name}
            <Status paid={p(t, PAID.chair, PAID.chair + 450, cross)} size={2.1} />
          </div>
          <p
            className="font-display font-bold tabular-nums"
            style={{ ...display(7), marginTop: u(0.7), marginBottom: u(1.3) }}
          >
            ${count.toLocaleString("en-US")}
          </p>
          {acme.card.rows.map((row, i) => {
            const k = p(t, rowAt(i), rowAt(i) + 550);
            return (
              <div
                key={row}
                className="flex items-center justify-between"
                style={{
                  fontSize: u(2.1),
                  height: u(4.4),
                  borderTop: `${u(0.14)} solid rgb(14 14 12 / ${String(0.14 * k)})`,
                  opacity: k,
                  transform: `translateY(${u((1 - k) * 1.6)})`,
                }}
              >
                {row}
                <Tick k={p(t, rowAt(i) + 180, rowAt(i) + 600)} size={2.5} />
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

const FRAME: Rect = { x: 0, y: 0, w: 100, h: 56.25, r: 0 };

/**
 * The pictures are what never leaves: each opens inside the headline, flies to its invoice, and
 * the chair's grows into the last scene, where its full stop closes over the film.
 */
function Photos({ t }: { t: number }) {
  const fly = (lag: number) => p(t, BEATS.color + 120 + lag, BEATS.act + 350 + lag, cross);
  const grow = p(t, BEATS.carry - 100, BEATS.carry + 750, cross);
  const full = grow >= 1;
  const close = p(t, BEATS.end - 800, BEATS.end - 60, cross);
  return (
    <>
      {full
        ? null
        : sides.map((side, i) => (
            <Photo
              key={side.photo}
              src={acme.photos[side.photo]}
              open={p(t, 1000 + i * 140, 1750 + i * 140, cross)}
              at={between(
                inLine[side.photo],
                onCard(sideCard(t, side), 1.2, 18.4),
                fly(90 + i * 90),
              )}
            />
          ))}
      <Photo
        src={acme.photos.chair}
        open={p(t, 550, 1350, cross)}
        at={between(between(inLine.chair, onCard(mainCard(t), 1.4, 17), fly(0)), FRAME, grow)}
      >
        {t > BEATS.carry + 200 ? (
          <p
            className="absolute flex items-baseline font-display font-bold"
            style={{ ...display(27), left: u(4.4), bottom: u(2.6), color: PAPER }}
          >
            <Word up={p(t, BEATS.carry + 400, BEATS.carry + 1200)}>Paid</Word>
            <span
              className="rounded-full"
              style={{
                width: u(4.6),
                height: u(4.6),
                marginLeft: u(1),
                background: close > 0 ? INK : PAPER,
                transform: `scale(${String(p(t, BEATS.carry + 950, BEATS.carry + 1350))})`,
                boxShadow: `0 0 0 ${u(close * 125)} ${INK}`,
              }}
            />
          </p>
        ) : null}
      </Photo>
    </>
  );
}

/** The whole film at `t`, filling its parent: give it a 16:9 box. */
export function Film({ t }: { t: number }) {
  const at = t % BEATS.end;
  // Each beat leaves its color as the ground the next one stands on.
  const ground = at < BEATS.act + 100 ? INK : ACCENT;
  return (
    <div
      className="@container relative size-full overflow-hidden select-none"
      style={{ background: ground }}
    >
      <div className="absolute inset-0">
        <Headline t={at} />
        <Cards t={at} />
        <Photos t={at} />
      </div>
    </div>
  );
}

/** A picture that only gets closer, the way a slideshow treats everything it shows. */
function Slide({
  t,
  from,
  to,
  children,
}: {
  t: number;
  from: number;
  to: number;
  children: ReactNode;
}) {
  if (t < from || t >= to + 300) return null;
  return (
    <div
      className="absolute inset-0"
      style={{
        background: "#e9e8e4",
        color: INK,
        // Each slide fades over the one before it; the first is just there.
        opacity: from === 0 ? 1 : clamp((t - from) / 300),
      }}
    >
      <div
        className="absolute inset-0"
        style={{ transform: `scale(${String(1 + 0.07 * clamp((t - from) / (to - from)))})` }}
      >
        {children}
      </div>
    </div>
  );
}

/** The same page in the same time, as a slideshow: screenshots with a zoom, one after another. */
export function Slideshow({ t }: { t: number }) {
  const at = t % BEATS.end;
  const { card, line, url } = acme;
  const shot: CSSProperties = {
    background: PAPER,
    borderRadius: u(1),
    boxShadow: `0 ${u(0.8)} ${u(3)} rgb(14 14 12 / 0.14)`,
  };
  return (
    <div
      className="@container relative size-full overflow-hidden select-none"
      style={{ background: "#e9e8e4" }}
    >
      <Slide t={at} from={0} to={BEATS.act}>
        <div className="absolute overflow-hidden" style={{ ...shot, inset: `${u(7)} ${u(14)}` }}>
          <div
            className="flex items-center justify-between font-medium"
            style={{ padding: `${u(1.6)} ${u(2.4)}`, fontSize: u(1.5) }}
          >
            <span>{url}</span>
            <span className="flex opacity-50" style={{ gap: u(2) }}>
              <span>Product</span>
              <span>Pricing</span>
              <span>Sign in</span>
            </span>
          </div>
          <p
            className="text-center font-display font-bold"
            style={{ ...display(4.4), lineHeight: 1.08, marginTop: u(1.6) }}
          >
            {line[0]}
            <br />
            {line[1]}
          </p>
          <div
            className="mx-auto bg-cover bg-center"
            style={{
              marginTop: u(2.4),
              width: u(62),
              height: u(24),
              borderRadius: u(1),
              backgroundImage: `url(${acme.photos.chair})`,
            }}
          />
        </div>
      </Slide>
      <Slide t={at} from={BEATS.act} to={BEATS.carry}>
        <div
          className="absolute"
          style={{ ...shot, left: u(31), top: u(6), width: u(38), padding: u(2) }}
        >
          <div
            className="bg-cover bg-center"
            style={{
              height: u(14),
              marginBottom: u(1.6),
              borderRadius: u(0.8),
              backgroundImage: `url(${acme.photos.chair})`,
            }}
          />
          <div className="flex justify-between font-medium" style={{ fontSize: u(1.9) }}>
            <span>{card.name}</span>
            <span>Paid</span>
          </div>
          <p className="font-display font-bold" style={{ ...display(6.4), margin: `${u(1.6)} 0` }}>
            ${card.total.toLocaleString("en-US")}
          </p>
          {card.rows.map((row) => (
            <div
              key={row}
              className="flex items-center justify-between"
              style={{
                fontSize: u(2),
                height: u(4.2),
                borderTop: `${u(0.14)} solid rgb(14 14 12 / 0.14)`,
              }}
            >
              {row}
              <Tick k={1} size={2.3} />
            </div>
          ))}
        </div>
      </Slide>
      <Slide t={at} from={BEATS.carry} to={BEATS.end}>
        <p
          className="absolute inset-0 grid place-items-center font-display font-bold"
          style={display(7)}
        >
          {url}
        </p>
      </Slide>
    </div>
  );
}

/** A frame of the same film composed for a square or a tall format. */
export function Reframed({ tall = false }: { tall?: boolean }) {
  return (
    <div
      className="@container relative size-full overflow-hidden select-none bg-cover font-display font-bold"
      style={{
        backgroundImage: `url(${acme.photos.chair})`,
        backgroundPosition: tall ? "83% 50%" : "86% 50%",
        color: PAPER,
      }}
    >
      <p className="absolute" style={{ ...display(tall ? 36 : 34), left: u(7), bottom: u(7) }}>
        Paid.
      </p>
    </div>
  );
}

/** The same headline moved three ways: what a person picks from, beat by beat. */
export const ways = [
  { id: "rise", title: "Words rise out of their line" },
  { id: "mark", title: "A bar wipes under the key word" },
  { id: "open", title: "A block opens into the line" },
] as const;
export const WAY_MS = 3200;

export function Way({ id, t }: { id: (typeof ways)[number]["id"]; t: number }) {
  const at = t % WAY_MS;
  const gone = p(at, WAY_MS - 420, WAY_MS - 60, leave);
  const bar = p(at, 700, 1300, cross);
  const open = p(at, 150, 1000, cross);
  const words = [...acme.line[0].split(" "), ...acme.line[1].split(" ")];
  return (
    <div
      className="@container relative size-full overflow-hidden select-none"
      style={{ background: INK }}
    >
      {id === "open" ? (
        <div
          className="absolute"
          style={{
            background: ACCENT,
            left: u(mix(6, 0, open)),
            top: u(mix(27, 0, open)),
            width: u(mix(2, 100, open)),
            height: u(mix(2, 56.25, open) * (1 - gone)),
            borderRadius: u(mix(1, 0, open)),
          }}
        />
      ) : null}
      <p
        className="absolute flex w-[88%] flex-wrap font-display font-bold"
        style={{ ...display(11), color: id === "open" ? INK : PAPER, left: u(6), top: u(16) }}
      >
        {words.map((w, i) => {
          const marked = id === "mark" && i === words.length - 1;
          const from = id === "rise" ? 100 + i * 190 : id === "open" ? 620 + i * 40 : 100;
          return (
            <span
              key={w}
              className="relative"
              style={{ marginRight: "0.22em", marginBottom: "0.12em" }}
            >
              {marked ? (
                <span
                  className="absolute"
                  style={{
                    inset: `${u(-0.4)} ${u(-1)} ${u(-1.4)}`,
                    borderRadius: u(1),
                    background: ACCENT,
                    clipPath: `inset(0 ${String((1 - bar) * 100)}% 0 ${String(gone * 100)}%)`,
                  }}
                />
              ) : null}
              <span className="relative" style={marked && bar > 0.5 ? { color: INK } : undefined}>
                <Word up={p(at, from, from + 700)} out={gone}>
                  {w}
                </Word>
              </span>
            </span>
          );
        })}
      </p>
    </div>
  );
}
