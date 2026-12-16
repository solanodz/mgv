"use client";
import { motion, useReducedMotion } from "motion/react";
import { FilmStrip } from "./film-strip";
import { notAffiliated } from "./films";
import { pageWords } from "./product";
import { Action, Arrow, column } from "./ui";

const EASE = [0.23, 1, 0.32, 1] as const;
const HIGHLIGHT = 2; // "Motion graphics"

/** One screen: the claim, two ways in, and the example films underneath. */
export function Hero() {
  const reduce = useReducedMotion();
  const words = pageWords.title.split(" ");
  const enter = (i: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: "0.3em", filter: "blur(8px)" },
          animate: { opacity: 1, y: 0, filter: "blur(0px)" },
          transition: { duration: 0.7, ease: EASE, delay: 0.08 * i },
        };

  return (
    <section className="relative overflow-clip">
      <div
        className={`${column} relative flex flex-col items-center gap-7 pt-32 text-center sm:pt-40`}
      >
        <h1 className="max-w-[22ch] font-display text-[52px] leading-[0.96] font-bold tracking-[-0.04em] text-balance text-subtle sm:text-[80px] lg:text-[104px]">
          {words.map((w, i) => (
            <motion.span key={i} className="inline-block whitespace-pre" {...enter(i)}>
              {i < HIGHLIGHT ? <span className="text-text">{w}</span> : w}
              {i < words.length - 1 ? " " : ""}
            </motion.span>
          ))}
        </h1>
        <motion.p
          className="max-w-xl text-body-lg text-pretty text-muted"
          {...enter(words.length + 1)}
        >
          {pageWords.lead}
        </motion.p>
        <motion.div
          className="flex flex-wrap items-center justify-center gap-3"
          {...enter(words.length + 2)}
        >
          <Action href="#start">
            {pageWords.action} <Arrow />
          </Action>
          <Action href="#how" variant="ghost">
            How it works
          </Action>
        </motion.div>
      </div>
      <motion.div
        className="relative mt-24 pb-6 sm:mt-36"
        {...(reduce
          ? {}
          : {
              initial: { opacity: 0, y: 40 },
              animate: { opacity: 1, y: 0 },
              transition: { duration: 0.9, ease: EASE, delay: 0.6 },
            })}
      >
        <FilmStrip />
        <p className={`${column} mt-4 text-center text-small text-pretty text-subtle`}>
          {notAffiliated}
        </p>
      </motion.div>
    </section>
  );
}
