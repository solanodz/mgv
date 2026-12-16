"use client";
import type { CSSProperties, ReactNode } from "react";

/**
 * The film the page shows being made: motion graphics of a made-up page, acme.dev, drawn live.
 * Everything is a pure function of `t` (ms), and every size is a share of the frame's width, so
 * the same film plays large on the stage and small in a thumbnail. Each beat hands on to the next
 * with something that stays on screen: there is no cut in it, not even where it loops.
 */
export const acme = {
  url: "acme.dev",
  line: ["Invoices that", "chase themselves"],
  card: { name: "Invoice 0142", total: 4200, rows: ["Sent", "Reminded", "Paid"] },
} as const;

/** When each beat starts. The last number is where the film starts again. */
export const BEATS = { type: 0, color: 2700, act: 3500, carry: 7000, end: 9600 } as const;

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
    <span className="-my-[0.14em] inline-block overflow-hidden py-[0.14em] align-top whitespace-pre">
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

/** The headline: its words rise, a bar wipes in under the last one, and floods the frame. */
function Headline({ t }: { t: number }) {
  if (t > BEATS.act + 400) return null;
  const bar = p(t, 1250, 1800, cross);
  const flood = p(t, BEATS.color, BEATS.act + 100, cross);
  const words = [acme.line[0].split(" "), acme.line[1].split(" ")];
  let n = 0;
  return (
    <div className="absolute inset-0 font-display font-bold" style={{ color: PAPER }}>
      {words.map((line, l) => (
        <p
          key={l}
          className="absolute"
          style={{ ...display(11), left: u(6), top: u(16.5 + l * 12.4) }}
        >
          {line.map((w, i) => {
            const from = 120 + n * 130;
            n += 1;
            const up = p(t, from, from + 800);
            const out = p(t, BEATS.color - 40 + n * 50, BEATS.color + 380 + n * 50, leave);
            const marked = l === 1 && i === 1;
            return (
              <span key={w} className="relative inline-block" style={{ zIndex: marked ? 0 : 1 }}>
                {marked ? (
                  <span
                    className="absolute"
                    style={{
                      inset: `${u(-0.4)} ${u(-1)} ${u(-1.6)} ${u(-0.7)}`,
                      borderRadius: u(1),
                      background: ACCENT,
                      clipPath: flood > 0 ? undefined : `inset(0 ${String((1 - bar) * 100)}% 0 0)`,
                      boxShadow: `0 0 0 ${u(flood * 110)} ${ACCENT}`,
                    }}
                  />
                ) : null}
                <span className="relative" style={marked && bar > 0.5 ? { color: INK } : undefined}>
                  <Word up={up} out={out}>
                    {w}
                  </Word>
                </span>
                {i < line.length - 1 ? <span className="inline-block w-[0.28em]" /> : null}
              </span>
            );
          })}
        </p>
      ))}
    </div>
  );
}

/** The invoice, redrawn to do what it does: it is sent, it reminds, it gets paid. */
function Card({ t }: { t: number }) {
  if (t < BEATS.act - 300) return null;
  const deal = p(t, BEATS.act - 200, BEATS.act + 700);
  const open = p(t, BEATS.carry - 100, BEATS.carry + 700, cross);
  const inside = 1 - p(t, BEATS.carry - 200, BEATS.carry + 150);
  const count = Math.round((acme.card.total / 10) * p(t, BEATS.act + 350, BEATS.act + 1500)) * 10;
  const paid = p(t, BEATS.act + 2350, BEATS.act + 2800, cross);
  // The card is as tall as what is in it: each row that arrives makes its own room.
  const rowAt = (i: number) => BEATS.act + 900 + i * 720;
  const rows = acme.card.rows.reduce((sum, _, i) => sum + p(t, rowAt(i) - 120, rowAt(i) + 430), 0);
  const height = 25.4 + rows * 5.6;
  return (
    <div
      className="absolute overflow-hidden"
      style={{
        left: u(mix(24, 0, open)),
        top: u(mix(mix(62, (56.25 - height) / 2, deal), 0, open)),
        width: u(mix(52, 100, open)),
        height: u(mix(height, 56.25, open)),
        borderRadius: u(mix(2.2, 0, open)),
        background: PAPER,
        color: INK,
        boxShadow: `0 ${u(1.2)} ${u(4)} rgb(14 14 12 / 0.16)`,
      }}
    >
      <div className="absolute" style={{ width: u(52), padding: u(3.2), opacity: inside }}>
        <div className="flex items-center justify-between font-medium" style={{ fontSize: u(2.6) }}>
          <span>{acme.card.name}</span>
          <span
            className="relative overflow-hidden text-right"
            style={{ width: u(8), height: u(3.6) }}
          >
            {["Due", "Paid"].map((s, i) => (
              <span
                key={s}
                className="absolute inset-x-0 top-0"
                style={{
                  transform: `translateY(${String((i - paid) * 110)}%)`,
                  opacity: i ? 1 : 0.5,
                  lineHeight: u(3.6),
                }}
              >
                {s}
              </span>
            ))}
          </span>
        </div>
        <p
          className="font-display font-bold tabular-nums"
          style={{ ...display(9.4), marginTop: u(2.2), marginBottom: u(2.6) }}
        >
          ${count.toLocaleString("en-US")}
        </p>
        {acme.card.rows.map((row, i) => {
          const from = rowAt(i);
          const k = p(t, from, from + 550);
          return (
            <div
              key={row}
              className="flex items-center justify-between"
              style={{
                fontSize: u(2.8),
                height: u(5.6),
                borderTop: `${u(0.14)} solid rgb(14 14 12 / ${String(0.14 * k)})`,
                opacity: k,
                transform: `translateY(${u((1 - k) * 2)})`,
              }}
            >
              {row}
              <Tick k={p(t, from + 180, from + 600)} size={3.2} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The card is now the ground: its last word fills it, and the full stop closes over the film. */
function Last({ t }: { t: number }) {
  if (t < BEATS.carry + 250) return null;
  const up = p(t, BEATS.carry + 350, BEATS.carry + 1150);
  const dot = p(t, BEATS.carry + 900, BEATS.carry + 1300);
  const close = p(t, BEATS.end - 800, BEATS.end - 60, cross);
  return (
    <div
      className="absolute inset-0 flex items-center justify-center overflow-hidden font-display font-bold"
      style={{ color: INK }}
    >
      <p className="flex items-baseline" style={display(27)}>
        <Word up={up}>Paid</Word>
        <span
          className="rounded-full"
          style={{
            width: u(4.6),
            height: u(4.6),
            marginLeft: u(1),
            background: INK,
            transform: `scale(${String(dot)})`,
            boxShadow: `0 0 0 ${u(close * 110)} ${INK}`,
          }}
        />
      </p>
    </div>
  );
}

/** The whole film at `t`, filling its parent: give it a 16:9 box. */
export function Film({ t }: { t: number }) {
  const at = t % BEATS.end;
  // Each beat leaves its color as the ground the next one stands on.
  const ground = at < BEATS.act + 100 ? INK : at < BEATS.carry + 700 ? ACCENT : PAPER;
  return (
    <div className="@container relative size-full overflow-hidden" style={{ background: ground }}>
      <div className="absolute inset-0">
        <Headline t={at} />
        <Card t={at} />
        <Last t={at} />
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
      className="@container relative size-full overflow-hidden"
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
            style={{ ...display(5), lineHeight: 1.08, marginTop: u(8) }}
          >
            {line[0]}
            <br />
            {line[1]}
          </p>
          <span
            className="mx-auto block w-fit rounded-full font-medium"
            style={{
              marginTop: u(3),
              padding: `${u(1)} ${u(2.2)}`,
              fontSize: u(1.5),
              background: INK,
              color: PAPER,
            }}
          >
            Get started
          </span>
        </div>
      </Slide>
      <Slide t={at} from={BEATS.act} to={BEATS.carry}>
        <div
          className="absolute"
          style={{ ...shot, left: u(31), top: u(13), width: u(38), padding: u(2.4) }}
        >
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
      className="@container relative size-full overflow-hidden font-display font-bold"
      style={{ background: tall ? PAPER : ACCENT, color: INK }}
    >
      <p className="absolute" style={{ ...display(tall ? 34 : 16.4), left: u(8), bottom: u(9) }}>
        {tall ? (
          "Paid."
        ) : (
          <>
            Invoices
            <br />
            that chase
            <br />
            themselves
          </>
        )}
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
    <div className="@container relative size-full overflow-hidden" style={{ background: INK }}>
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
