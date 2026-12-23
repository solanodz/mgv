"use client";
import { useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Mark } from "../_landing/mark";
import { useReduced } from "../_landing/use-reduced";
import { AgentChoice, code, fieldProps, StepText, trouble, useStart } from "./parts";

const LIT = "#ff5a1c";
/** Dots in the display's height: more of them, and smaller, for an address that needs the room. */
const ROWS = [22, 32] as const;
const TYPE = 17;

/** The address in lamps. When it doesn't fit it follows the caret, like any field does. */
function Lamps({ text, caret, empty }: { text: string; caret: number | null; empty: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const inView = useInView(canvas);
  const reduce = useReduced();
  /** How bright each lamp is: they light at once and take a moment to go out. */
  const lamps = useRef(new Float32Array(0));
  const from = useRef(0);

  useEffect(() => {
    const el = canvas.current;
    const pen = el?.getContext("2d");
    const word = document.createElement("canvas");
    const ctx = word.getContext("2d", { willReadFrequently: true });
    if (!el || !pen || !ctx || !inView) return;
    let frame = 0;
    let last = 0;
    let gone = false;
    let cols = 0;
    let pitch = 1;
    let rows: number = ROWS[0];
    const face = getComputedStyle(el).fontFamily;

    const size = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const dpr = Math.min(window.devicePixelRatio, 2);
      ctx.font = `700 ${String(TYPE)}px ${face}`;
      ctx.letterSpacing = "0.4px";
      const needs = ((ctx.measureText(text).width + 6) * h) / w;
      rows = Math.round(Math.min(ROWS[1], Math.max(ROWS[0], needs)));
      pitch = h / rows;
      cols = Math.floor(w / pitch);
      el.width = w * dpr;
      el.height = h * dpr;
      pen.setTransform(dpr, 0, 0, dpr, 0, 0);
      word.width = cols;
      word.height = rows;
      if (lamps.current.length !== cols * rows) lamps.current = new Float32Array(cols * rows);
    };
    const draw = (t: number) => {
      frame = 0;
      const dt = Math.min(64, last ? t - last : 16);
      last = t;
      ctx.clearRect(0, 0, cols, rows);
      ctx.font = `700 ${String(TYPE)}px ${face}`;
      ctx.letterSpacing = "0.4px";
      const place = ctx.measureText(text.slice(0, caret ?? 0)).width;
      const wide = ctx.measureText(text).width + 5;
      const goal = wide <= cols ? 0 : Math.max(0, Math.min(place - cols * 0.7, wide - cols));
      from.current += (goal - from.current) * (reduce ? 1 : 1 - Math.exp(-dt / 90));
      ctx.globalAlpha = empty ? 0.42 : 1;
      ctx.fillText(text, 2 - from.current, Math.round(rows / 2) + 5);
      ctx.globalAlpha = 1;
      if (caret !== null && (reduce || t % 1000 < 560))
        ctx.fillRect(Math.round(2 + place - from.current), Math.round(rows / 2) - 9, 1, 18);
      const { data } = ctx.getImageData(0, 0, cols, rows);
      pen.clearRect(0, 0, el.clientWidth, el.clientHeight);
      let busy = caret !== null || Math.abs(goal - from.current) > 0.05;
      const cool = reduce ? 0 : Math.exp(-dt / 110);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const on = (data[i * 4 + 3] ?? 0) / 255;
          const was = lamps.current[i] ?? 0;
          const k = Math.max(on, was * cool);
          if (k - on > 0.02) busy = true;
          lamps.current[i] = k;
          pen.globalAlpha = 1;
          pen.fillStyle = "#1d1d1b";
          pen.beginPath();
          pen.arc((x + 0.5) * pitch, (y + 0.5) * pitch, pitch * 0.34, 0, 7);
          pen.fill();
          if (k < 0.06) continue;
          pen.globalAlpha = Math.min(1, k * 1.15);
          pen.fillStyle = LIT;
          pen.beginPath();
          pen.arc((x + 0.5) * pitch, (y + 0.5) * pitch, pitch * (0.3 + 0.13 * k), 0, 7);
          pen.fill();
        }
      }
      if (busy && !gone && !(reduce && caret !== null)) frame = requestAnimationFrame(draw);
      else last = 0;
    };
    const again = () => {
      if (gone) return;
      size();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    const box = new ResizeObserver(again);
    void document.fonts.load(`700 ${String(TYPE)}px ${face}`).then(() => {
      if (!gone) box.observe(el);
    });
    return () => {
      gone = true;
      box.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [text, caret, empty, inView, reduce]);

  return (
    <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full font-display" />
  );
}

/** One appliance that does one job: an address goes in, and what to paste comes out on paper. */
export function Machine() {
  const s = useStart();
  const [caret, setCaret] = useState<number | null>(null);
  const paper = useRef<HTMLDivElement>(null);
  const seen = useInView(paper, { once: true, amount: 0.15 });
  const three = s.steps.length > 1;
  const all = s.done.length === s.steps.length && s.now === null;

  return (
    <section aria-labelledby="machine-title" className="overflow-clip bg-bg text-text">
      <div className="mx-auto flex max-w-[1240px] flex-col items-center px-3 pt-24 pb-20 sm:px-8 sm:pt-28">
        <h2
          id="machine-title"
          className="max-w-[16ch] text-center font-display text-[clamp(34px,4.6vw,68px)] leading-[0.98] font-bold tracking-[-0.04em] text-balance"
        >
          Page in, film out. It starts on paper.
        </h2>

        <div className="machine relative z-1 mt-10 w-full sm:mt-14">
          <div className="flex flex-col gap-5 sm:gap-8">
            <label className="machine-glass relative block h-[84px] cursor-text sm:h-[196px]">
              <span className="absolute inset-x-4 inset-y-3 block sm:inset-x-6 sm:inset-y-5">
                <Lamps
                  text={s.shown}
                  caret={caret === null ? null : s.site ? caret : 0}
                  empty={!s.site}
                />
              </span>
              <input
                {...fieldProps(s)}
                placeholder=""
                onChange={(e) => {
                  s.type(e.target.value);
                }}
                onSelect={(e) => {
                  setCaret(e.currentTarget.selectionStart);
                }}
                onFocus={(e) => {
                  setCaret(e.currentTarget.selectionStart);
                }}
                onBlur={() => {
                  setCaret(null);
                }}
                className="absolute inset-0 size-full rounded-[inherit] bg-transparent px-6 text-[16px] text-transparent caret-transparent outline-offset-4 selection:bg-transparent"
              />
            </label>

            <div className="flex items-center justify-between gap-x-4 gap-y-5 max-sm:flex-wrap max-sm:pr-1.5 sm:gap-9 sm:pr-3">
              <AgentChoice
                s={s}
                name="machine-agent"
                className="flex gap-2 sm:gap-3"
                each={(a, on) => (
                  <span className={`machine-key ${on ? "is-down" : ""}`}>
                    <span aria-hidden="true" className="machine-lamp" />
                    <Mark src={a.mark} className="size-6 !bg-[#f4f3ef] sm:size-9" />
                    <span className="text-[10px] leading-none font-medium whitespace-nowrap text-[#f4f3ef] sm:text-[13px]">
                      {a.name}
                    </span>
                  </span>
                )}
              />
              <div className="flex flex-col gap-1 self-end text-[#55544f] max-sm:order-first max-sm:w-full max-sm:flex-row-reverse max-sm:items-center max-sm:justify-between sm:mr-auto sm:pb-1">
                <span
                  aria-hidden="true"
                  className="font-display text-[24px] leading-none font-bold tracking-[-0.04em] text-[#1a1a18] sm:text-[34px]"
                >
                  mgv
                </span>
                <p
                  aria-live="polite"
                  className="min-h-[1.5em] max-w-[26ch] text-[13px] text-pretty sm:min-h-[3em] sm:text-[15px]"
                >
                  {trouble(s) ||
                    (s.now !== null
                      ? "Copied. Paste it where it says."
                      : all
                        ? "That is everything."
                        : three
                          ? `Copy takes the slips in order. Next, ${String(s.at + 1)} of ${String(s.steps.length)}.`
                          : "Type your page. Pick your agent. Press Copy.")}
                </p>
              </div>
              <button type="button" onClick={() => void s.take()} className="machine-go">
                <span className="font-display text-[17px] font-bold tracking-[-0.02em] sm:text-[24px]">
                  {s.now !== null ? "Copied" : "Copy"}
                </span>
              </button>
            </div>
          </div>
          <span aria-hidden="true" className="machine-slot" />
        </div>

        <div
          ref={paper}
          className="-mt-3 w-[calc(100%-36px)] overflow-clip px-3 pb-10 sm:w-[calc(100%-112px)]"
        >
          <ol
            key={s.agent}
            className={`machine-paper grid min-h-[300px] ${three ? "lg:grid-cols-[0.85fr_1.15fr_1.4fr]" : ""} ${seen || s.done.length ? "is-out" : ""}`}
          >
            {s.steps.map((step, i) => (
              <li
                key={step.where}
                className="relative flex min-w-0 flex-col gap-3 border-dashed border-[#000]/30 px-5 py-6 max-lg:not-first:border-t-2 sm:px-8 sm:py-9 lg:not-first:border-l-2"
              >
                <p className="flex items-baseline justify-between gap-3 text-[14px] font-medium">
                  {step.where}
                  <button
                    type="button"
                    onClick={() => void s.take(i)}
                    className="hit shrink-0 underline decoration-[#000]/30 underline-offset-4 hover:decoration-[#000]"
                  >
                    {s.now === i ? "Copied" : "Copy"}
                    {three && <span className="sr-only">: {step.where}</span>}
                  </button>
                </p>
                <pre
                  className={`${code} max-w-[86ch] text-[13px] leading-[1.7] ${three ? "" : "sm:text-[15px]"}`}
                >
                  <StepText step={step} site={s.shown} soft="text-[#000]/65" />
                </pre>
                {s.done.includes(i) && (
                  <span aria-hidden="true" className="machine-stamp">
                    Copied
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
