import type { ReactElement } from "react";
import { drawStroke, springAt } from "./fx.js";
import { easeOut, revealStyle, round3, segment, staggerFor } from "./motion.js";
import { RollingText } from "./rolling.js";
import {
  border,
  hairline,
  contentWidth,
  radius,
  space,
  spaceN,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type PricingPlan = {
  name: string;
  monthly: number;
  yearly: number;
  features?: string[];
  /** Featured plan (text-colored border and badge). Only one. */
  featured?: boolean;
};

export type PricingProps = {
  /** 1 to 3 plans. */
  plans: PricingPlan[];
  currency?: string;
  /** `toggle`: starts monthly and switches to yearly (the prices roll). `static`: yearly only. */
  variant?: "toggle" | "static";
  monthlyLabel?: string;
  yearlyLabel?: string;
  /** Badge for the featured plan. */
  badge?: string;
  scale?: Scale;
  progress: number;
};

/** 96 frames. */
export const pricingTiming: Timing = { mode: "enter", enterFrames: 96, driver: "linear" };

/** Pricing cards. In `toggle`, the switch moves to yearly and the prices roll to the new value. */
export function Pricing({
  plans,
  currency = "$",
  variant = "toggle",
  monthlyLabel = "Monthly",
  yearlyLabel = "Yearly",
  badge = "Popular",
  scale = "web",
  progress,
}: PricingProps): ReactElement {
  const video = scale === "video";
  const toggle = variant === "toggle";
  const flip = toggle ? segment(progress, 0.55, 0.68) : 1;
  const k = springAt(flip * 0.45, "snappy");
  const yearly = flip >= 0.5;
  const stagger = staggerFor(plans.length, 0.12, 0.3);
  const segW = video ? 200 : 88;
  const inset = spaceN(scale, "1");

  return (
    <div
      role="group"
      aria-label={plans.map((p) => `${p.name}: ${currency}${p.yearly} per month`).join(", ")}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: space(scale, "6"),
        width: "100%",
      }}
    >
      {toggle ? (
        <div
          role="radiogroup"
          aria-label="Billing period"
          style={{
            position: "relative",
            display: "grid",
            gridTemplateColumns: `${segW}px ${segW}px`,
            padding: inset,
            borderRadius: radius(scale, "full"),
            border: border(scale),
            background: "var(--surface)",
            ...revealStyle(segment(progress, 0, 0.12), { y: video ? 12 : 6, blur: 2 }),
          }}
        >
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              top: inset,
              bottom: inset,
              left: inset,
              width: segW,
              borderRadius: radius(scale, "full"),
              // Light pill over the switch, with a ring: it doesn't invert, it rises one step.
              background: "var(--surface-raised)",
              boxShadow: `0 0 0 ${hairline(scale)}px var(--border-strong)`,
              transform: `translateX(${round3(k * segW)}px)`,
            }}
          />
          {[monthlyLabel, yearlyLabel].map((l, i) => {
            const on = Math.min(1, Math.max(0, i === 0 ? 1 - k : k));
            // Two layers of the same text in the same cell: dimmed (--muted) and on the pill
            // (--bg). They crossfade with opacity; the color is never interpolated.
            return (
              <span
                key={l}
                role="radio"
                aria-checked={(i === 1) === yearly}
                aria-label={l}
                style={{
                  position: "relative",
                  display: "grid",
                  textAlign: "center",
                  padding: `${space(scale, "2")} 0`,
                  ...textStyle(video ? "videoCaption" : "small"),
                }}
              >
                <span
                  aria-hidden="true"
                  style={{ gridArea: "1 / 1", color: "var(--muted)", opacity: round3(1 - on) }}
                >
                  {l}
                </span>
                <span
                  aria-hidden="true"
                  style={{ gridArea: "1 / 1", color: "var(--text)", opacity: round3(on) }}
                >
                  {l}
                </span>
              </span>
            );
          })}
        </div>
      ) : null}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${plans.length}, minmax(0, 1fr))`,
          gap: space(scale, "3"),
          width: "100%",
          maxWidth: Math.min(contentWidth(scale, "wide"), plans.length * (video ? 520 : 240)),
          alignItems: "stretch",
        }}
      >
        {plans.map((plan, i) => {
          const enter = segment(progress, 0.08 + i * stagger, 0.4 + i * stagger);
          const price = yearly ? plan.yearly : plan.monthly;
          return (
            <div
              key={plan.name}
              style={{
                position: "relative",
                display: "flex",
                flexDirection: "column",
                gap: space(scale, "3"),
                // Compact card: padding "4".
                padding: space(scale, "4"),
                borderRadius: radius(scale, "lg"),
                border: border(scale, plan.featured ? "var(--border-strong)" : "var(--border)"),
                background: "var(--surface)",
                ...revealStyle(enter, { y: video ? 28 : 14, scale: 0.97, blur: 4 }),
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: space(scale, "2"),
                }}
              >
                <span
                  style={{
                    ...textStyle(video ? "videoBody" : "label"),
                    color: "var(--text)",
                  }}
                >
                  {plan.name}
                </span>
                {plan.featured ? (
                  <span
                    style={{
                      ...textStyle(video ? "videoCaption" : "small"),
                      padding: `${spaceN(scale, "1") / 2}px ${space(scale, "2")}`,
                      borderRadius: radius(scale, "sm"),
                      background: "var(--surface-raised)",
                      color: "var(--muted)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {badge}
                  </span>
                ) : null}
              </div>
              <div
                role="img"
                aria-label={`${currency}${plan.yearly} per month`}
                style={{ display: "flex", alignItems: "baseline", gap: space(scale, "1") }}
              >
                <span
                  style={{
                    display: "inline-flex",
                    ...textStyle(video ? "videoStat" : "h1"),
                    fontVariantNumeric: "tabular-nums",
                    color: "var(--text)",
                  }}
                >
                  {currency}
                  {/* key changes when switching to yearly: the number rolls again to the new value. */}
                  <RollingText
                    key={yearly ? "y" : "m"}
                    text={String(price)}
                    progress={
                      toggle && yearly
                        ? easeOut(segment(progress, 0.6, 0.82))
                        : segment(progress, 0.15 + i * stagger, 0.5 + i * stagger)
                    }
                    maxBlur={video ? 4 : 2}
                  />
                </span>
                <span
                  style={{ ...textStyle(video ? "videoCaption" : "small"), color: "var(--subtle)" }}
                >
                  /mo
                </span>
              </div>
              {plan.features && plan.features.length > 0 ? (
                <ul
                  style={{
                    listStyle: "none",
                    margin: 0,
                    padding: 0,
                    display: "flex",
                    flexDirection: "column",
                    gap: space(scale, "2"),
                  }}
                >
                  {plan.features.slice(0, 4).map((f, j) => {
                    const local = segment(
                      progress,
                      0.3 + i * stagger + j * 0.04,
                      0.5 + i * stagger + j * 0.04,
                    );
                    return (
                      <li
                        key={f}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: space(scale, "2"),
                          ...textStyle(video ? "videoCaption" : "small"),
                          color: "var(--muted)",
                          ...revealStyle(local, { y: 4, blur: 2 }),
                        }}
                      >
                        <svg
                          width={video ? 32 : 14}
                          height={video ? 32 : 14}
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                          style={{ flexShrink: 0, color: "var(--subtle)" }}
                        >
                          <path
                            d="M5 12.5l4.5 4.5L19 7.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2.2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            pathLength={1}
                            style={drawStroke(local)}
                          />
                        </svg>
                        {f}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
