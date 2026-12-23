"use client";
import Image from "next/image";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { acme } from "../_landing/acme";
import { CopyButton } from "../_landing/copy-button";
import { Mark } from "../_landing/mark";
import { heading } from "../_landing/ui";
import { useReduced } from "../_landing/use-reduced";
import { AgentChoice, code, fieldProps, StepText, trouble, useStart } from "./parts";

/** Where a piece is: from the middle and in % of the stage's width; `z` is how far it is lifted. */
type Pose = { x: number; y: number; s?: number; z?: number; o?: number };
/** The page, the page apart, and the two beats of its film. */
type Poses = [page: Pose, apart: Pose, first: Pose, second: Pose];

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const at = (p: number, poses: Poses, of: (q: Pose) => number) => {
  const i = Math.min(2, Math.floor(p));
  const [a, b] = [poses[i], poses[i + 1]];
  return a && b ? mix(of(a), of(b), ease(p - i)) : 0;
};

function Piece({
  p,
  poses,
  w,
  h,
  name,
  children,
}: {
  p: MotionValue<number>;
  poses: Poses;
  w: number;
  h: number;
  name?: string;
  children: ReactNode;
}) {
  const transform = useTransform(() => {
    const t = p.get();
    const n = (of: (q: Pose) => number) => at(t, poses, of).toFixed(3);
    return `translate3d(${n((q) => q.x)}cqw, ${n((q) => q.y)}cqw, ${n((q) => q.z ?? 0)}cqw) scale(${n((q) => q.s ?? 1)})`;
  });
  const opacity = useTransform(() => at(p.get(), poses, (q) => q.o ?? 1));
  const tag = useTransform(() => Math.max(0, 1 - Math.abs(p.get() - 1) * 4));
  return (
    <motion.div
      className="absolute"
      style={{
        transform,
        opacity,
        width: `${String(w)}cqw`,
        height: `${String(h)}cqw`,
        left: `${String(50 - w / 2)}cqw`,
        top: `${String(28.125 - h / 2)}cqw`,
      }}
    >
      {children}
      {name && (
        <motion.span
          style={{ opacity: tag }}
          className="absolute bottom-[calc(100%+0.6cqw)] left-0 rounded-[0.5cqw] bg-[#ff5a1c] px-[0.9cqw] py-[0.35cqw] text-[max(8px,1.7cqw)] leading-[1.3] font-medium whitespace-nowrap text-[#000]"
        >
          {name}
        </motion.span>
      )}
    </motion.div>
  );
}

const swatches = ["#111111", "#f6efe4", "#c77d38", "#33475b"];

function Stage({ p }: { p: MotionValue<number> }) {
  const turn = useTransform(() => {
    const t = p.get();
    const k = t < 1 ? ease(t) : t < 2 ? 1 - ease(t - 1) : 0;
    return `rotateX(${(50 * k).toFixed(2)}deg) rotateZ(${(-30 * k).toFixed(2)}deg) scale(${(1 - 0.36 * k).toFixed(3)})`;
  });
  const film = useTransform(() => ease(Math.min(1, Math.max(0, p.get() - 1))));
  const ink = useTransform(film, [0.3, 0.8], ["#111111", "#ffffff"]);
  const paid = useTransform(() => Math.min(1, Math.max(0, (p.get() - 2.55) * 3)));
  const due = useTransform(() => 1 - paid.get());
  return (
    <div
      aria-hidden="true"
      className="@container relative aspect-video w-full overflow-clip bg-[#e9e8e5] [perspective:1600px]"
    >
      <motion.div
        style={{ transform: turn }}
        className="absolute inset-0 [transform-style:preserve-3d]"
      >
        <div className="absolute inset-0 bg-[#fff] shadow-[0_3cqw_8cqw_rgb(0_0_0/0.18)]" />
        <motion.div style={{ opacity: film }} className="absolute inset-0 bg-[#000]" />

        <Piece
          p={p}
          w={19}
          h={13}
          name="Colors"
          poses={[
            { x: -36, y: 20, o: 0 },
            { x: -36, y: 35, z: 3 },
            { x: -60, y: 40, o: 0 },
            { x: -60, y: 40, o: 0 },
          ]}
        >
          <div className="flex size-full overflow-hidden rounded-[1cqw] ring-1 ring-[#000]/10">
            {swatches.map((c) => (
              <span key={c} className="flex-1" style={{ background: c }} />
            ))}
          </div>
        </Piece>
        <Piece
          p={p}
          w={15}
          h={13}
          name="Type"
          poses={[
            { x: -36, y: -12, o: 0 },
            { x: -40, y: -38, z: 13 },
            { x: -60, y: -30, o: 0 },
            { x: -60, y: -30, o: 0 },
          ]}
        >
          <div
            className={`${heading} grid size-full place-items-center rounded-[1cqw] bg-[#111] text-[8cqw] leading-none tracking-[-0.04em] text-[#fff]`}
          >
            Aa
          </div>
        </Piece>

        <Piece
          p={p}
          w={36}
          h={43}
          name="Picture"
          poses={[
            { x: 27, y: 2.5 },
            { x: 34, y: -2, z: 9 },
            { x: 78, y: 0 },
            { x: 26.3, y: 0, s: 1.32 },
          ]}
        >
          <Image
            src={acme.photos.chair}
            alt=""
            fill
            sizes="50vw"
            className="rounded-[1cqw] object-cover"
          />
        </Piece>
        <Piece
          p={p}
          w={48}
          h={20}
          name="Words"
          poses={[
            { x: -21, y: -9.5 },
            { x: -19, y: -14, z: 13 },
            { x: 0, y: 0, s: 1.5 },
            { x: -24, y: -11, s: 0.86 },
          ]}
        >
          <motion.p
            style={{ color: ink }}
            className={`${heading} text-[6.6cqw] leading-[0.98] tracking-[-0.045em]`}
          >
            Invoices
            <br />
            that chase
            <br />
            themselves
          </motion.p>
        </Piece>
        <Piece
          p={p}
          w={15}
          h={5.4}
          name="Stays out: nobody can click a film"
          poses={[
            { x: -37.5, y: 8.5 },
            { x: -36, y: 13, z: 10 },
            { x: -37, y: 60, o: 0 },
            { x: -37, y: 60, o: 0 },
          ]}
        >
          <div className="grid size-full place-items-center rounded-full bg-[#111] text-[2cqw] font-medium text-[#fff]">
            Get paid
          </div>
        </Piece>
        <Piece
          p={p}
          w={27}
          h={13}
          name="Component"
          poses={[
            { x: 4, y: 17 },
            { x: 12, y: 27, z: 18 },
            { x: 4, y: 48 },
            { x: -29, y: 13, s: 1.2 },
          ]}
        >
          <div className="flex size-full flex-col justify-between rounded-[1.2cqw] bg-[#fff] p-[1.6cqw] text-[#111] shadow-[0_1cqw_3cqw_rgb(0_0_0/0.18)] ring-1 ring-[#000]/10">
            <span className="flex justify-between text-[1.6cqw] font-medium">
              {acme.card.name}
              <span className="relative">
                <motion.span style={{ opacity: due }}>Due</motion.span>
                <motion.span style={{ opacity: paid }} className="absolute top-0 right-0">
                  Paid
                </motion.span>
              </span>
            </span>
            <span className={`${heading} text-[5cqw] leading-none tracking-[-0.04em]`}>$4,200</span>
          </div>
        </Piece>
        <Piece
          p={p}
          w={80}
          h={3}
          poses={[
            { x: 0, y: 24.8, o: 0 },
            { x: 0, y: 24.8, o: 0 },
            { x: 0, y: 24.8, o: 0 },
            { x: -5, y: 24.8, o: 1 },
          ]}
        >
          <p className="truncate text-[1.8cqw] text-[#fff]/80">acme.dev</p>
        </Piece>
      </motion.div>
      <span className="absolute right-3 bottom-3 rounded-full bg-[#1b1b1b] px-3 py-1 text-[12px] text-[#fff] ring-1 ring-[#fff]/20 sm:right-4 sm:bottom-4 sm:text-[13px]">
        Example page
      </span>
    </div>
  );
}

const marks = [
  ["Page", 0],
  ["Apart", 1],
  ["Film", 3],
] as const;

/** Typed where addresses are always typed: a browser. Enter, and the page comes apart into a film. */
export function Window() {
  const s = useStart();
  const reduce = useReduced();
  const p = useMotionValue(0);
  const [value, setValue] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box, { amount: 0.6, once: true });
  const run = useRef<{ stop: () => void }>(undefined);
  useEffect(() => p.on("change", setValue), [p]);
  useEffect(() => () => run.current?.stop(), []);

  const play = () => {
    run.current?.stop();
    if (reduce) {
      p.set(3);
      return;
    }
    p.set(0);
    run.current = animate(p, [0, 0, 1, 1, 2, 2, 3], {
      duration: 8.4,
      times: [0, 0.05, 0.25, 0.48, 0.66, 0.76, 1],
      ease: "linear",
    });
  };
  const go = (to: number) => {
    run.current?.stop();
    if (reduce) p.set(to);
    else
      run.current = animate(p, to, {
        duration: 0.6 + Math.abs(to - p.get()) * 0.9,
        ease: "linear",
      });
  };
  const first = useRef(play);
  useEffect(() => {
    if (inView && !reduce) first.current();
  }, [inView, reduce]);

  return (
    <section
      aria-labelledby="window-title"
      className="bg-accent text-on-accent [--focus:var(--on-accent)]"
    >
      <div className="mx-auto flex max-w-[1320px] flex-col gap-10 px-3 pt-24 pb-16 sm:gap-14 sm:px-8 sm:pb-20">
        <h2
          id="window-title"
          className={`${heading} px-1 text-[clamp(38px,6.6vw,100px)] leading-[0.94] tracking-[-0.045em]`}
        >
          Go to your page.
          <br />
          Leave with a film.
        </h2>

        <div
          ref={box}
          className="overflow-clip rounded-[14px] bg-[#1b1b1b] text-[#fff] shadow-[0_24px_70px_rgb(0_0_0/0.28)] ring-1 ring-[#fff]/15 [--focus:#fff] sm:rounded-[22px]"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              play();
            }}
            className="flex items-center gap-3 p-2.5 sm:gap-5 sm:p-4"
          >
            <span aria-hidden="true" className="flex gap-2 pl-2 max-sm:hidden">
              {[0, 1, 2].map((i) => (
                <span key={i} className="size-3 rounded-full bg-[#fff]/25" />
              ))}
            </span>
            <label className="flex h-12 min-w-0 flex-1 cursor-text items-center rounded-full bg-[#000] px-5 text-[17px] focus-within:ring-2 focus-within:ring-[#fff] sm:h-[68px] sm:px-8 sm:text-[28px]">
              <span className="text-[#fff]/50 max-sm:hidden">https://</span>
              <input
                {...fieldProps(s)}
                onChange={(e) => {
                  s.type(e.target.value);
                }}
                enterKeyHint="go"
                className="min-w-0 flex-1 bg-transparent caret-[#ff5a1c] outline-none placeholder:text-[#fff]/45"
              />
            </label>
            <button
              type="submit"
              className="h-12 shrink-0 rounded-full bg-[#fff] px-5 text-label text-[#000] transition-transform duration-150 ease-out active:scale-[0.96] sm:h-[68px] sm:px-9 sm:text-[20px]"
            >
              Go
            </button>
          </form>
          <Stage p={p} />
          <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:gap-8 sm:px-6">
            <div className="flex flex-1 flex-col gap-1">
              <input
                type="range"
                min={0}
                max={3}
                step={0.01}
                value={value}
                aria-label="From the page to its film"
                aria-valuetext={
                  value < 0.5 ? "The page" : value < 1.5 ? "The page, apart" : "The film"
                }
                onChange={(e) => {
                  run.current?.stop();
                  p.set(Number(e.target.value));
                }}
                className="w-full [--border-strong:#ffffff40] [--text:#ffffff]"
              />
              <div className="relative h-6 text-[13px]">
                {marks.map(([name, to]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      go(to);
                    }}
                    style={{ left: `${String((to / 3) * 100)}%` }}
                    className={`hit !absolute text-[#fff]/70 hover:text-[#fff] ${to === 3 ? "-translate-x-full" : to === 1 ? "-translate-x-1/2" : ""}`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
            <p className="max-w-[34ch] text-[13px] text-pretty text-[#fff]/70">
              An example, with a made-up page. Yours is read by your agent, on your computer.
            </p>
          </div>
        </div>

        <div className="grid gap-x-14 gap-y-8 px-1 lg:grid-cols-[auto_minmax(0,1fr)]">
          <div className="flex flex-col gap-3">
            <p className="text-label">Yours, with</p>
            <AgentChoice
              s={s}
              name="window-agent"
              className="flex flex-wrap gap-2 lg:flex-col"
              each={(a, on) => (
                <span
                  className={`flex h-12 items-center gap-3 rounded-full border px-5 text-label transition-colors duration-200 ease-out peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-on-accent ${on ? "border-on-accent bg-on-accent text-accent" : "border-on-accent/25 hover:border-on-accent"}`}
                >
                  <Mark src={a.mark} className={`size-4 ${on ? "!bg-accent" : "!bg-on-accent"}`} />
                  {a.name}
                </span>
              )}
            />
            <p aria-live="polite" className="min-h-[1.5em] max-w-[30ch] text-small text-pretty">
              {trouble(s)}
            </p>
          </div>
          <ol
            className={`grid content-start gap-10 lg:min-h-[270px] ${s.steps.length > 1 ? "lg:grid-cols-[0.9fr_1.3fr_1.5fr]" : ""}`}
          >
            {s.steps.map((step, i) => (
              <li
                key={`${s.agent}${step.where}`}
                className="flex min-w-0 flex-col items-start gap-3.5 whitespace-nowrap"
              >
                <p className="text-label">{step.where}</p>
                <pre
                  className={`${code} text-[13px] leading-[1.65] ${s.steps.length > 1 ? "" : "max-w-[84ch] sm:text-[15px]"}`}
                >
                  <StepText step={step} site={s.shown} />
                </pre>
                <CopyButton
                  text={step.text}
                  label={step.copy}
                  variant={i === s.steps.length - 1 ? "ink" : "line"}
                />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
