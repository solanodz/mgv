import type { CSSProperties, ReactElement, ReactNode } from "react";
import { clamp01 } from "./easing.js";
import { clipInset, drawStroke } from "./fx.js";
import { easeInOut, easeOut, revealStyle, round3, segment } from "./motion.js";
import { hairline, radius, space, spaceN, textStyle, type Scale, type Timing } from "./shared.js";

export type CTAProps = {
  /** Up to 4 words. */
  label: string;
  /** Secondary text below, for example a domain. */
  url?: string;
  /** Link target on web. Without href it renders as text. */
  href?: string;
  /**
   * - `solid`: filled pill; a light sweeps across it once it has settled.
   * - `outline`: border only, drawn around the button.
   * - `arrow`: the arrow drags a trail of dots and leaves the button longer.
   * - `stateful`: the pill closes into a spinning circle, draws a check and opens with `doneLabel`.
   */
  variant?: "solid" | "outline" | "arrow" | "stateful";
  /** Final text of `stateful`. Up to 3 words. */
  doneLabel?: string;
  scale?: Scale;
  progress: number;
};

/** 60 frames: the simple variants finish in the first third; `stateful` uses the whole span. */
export const ctaTiming: Timing = { mode: "enter", enterFrames: 60, driver: "linear" };

function Arrow({
  size,
  strokeWidth,
  style,
}: {
  size: number;
  strokeWidth: number;
  style?: CSSProperties;
}): ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </svg>
  );
}

/** Closing call to action. The button is the star; the URL comes after. */
export function CTA({
  label,
  url,
  href,
  variant = "solid",
  doneLabel = "Done",
  scale = "web",
  progress,
}: CTAProps): ReactElement {
  const video = scale === "video";
  // 36px control on web (88 in video); the text is interface text, not reading text.
  const height = video ? 88 : 36;
  const padX = spaceN(scale, "4");
  const iconStroke = video ? 3 : 1.5;
  const font: CSSProperties = {
    ...textStyle(video ? "videoBody" : "label"),
    lineHeight: 1,
  };

  const enter = segment(progress, 0, 0.3);
  const base: CSSProperties = {
    ...font,
    position: "relative",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: space(scale, "2"),
    height,
    padding: `0 ${padX}px`,
    borderRadius: radius(scale, "full"),
    textDecoration: "none",
    whiteSpace: "nowrap",
  };

  let button: ReactNode;

  if (variant === "solid") {
    // The light crosses once the button has settled: it doesn't compete with the enter.
    const sweep = easeInOut(segment(progress, 0.35, 0.7));
    const nudge = easeOut(segment(progress, 0.55, 0.8));
    button = (
      <>
        <span
          aria-hidden="true"
          style={{ position: "absolute", inset: 0, borderRadius: "inherit", overflow: "hidden" }}
        >
          <span
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              width: "30%",
              left: 0,
              // Two thin slanted bands: reads as a reflection, not a shadow.
              background:
                "linear-gradient(105deg, transparent 20%, color-mix(in srgb, var(--on-accent) 16%, transparent) 38%, transparent 46%, color-mix(in srgb, var(--on-accent) 10%, transparent) 60%, transparent 68%)",
              transform: `translateX(${round3(-110 + sweep * 450)}%)`,
              opacity: sweep > 0 && sweep < 1 ? 1 : 0,
            }}
          />
        </span>
        <span style={{ position: "relative" }}>{label}</span>
        <Arrow
          size={video ? 36 : 16}
          strokeWidth={iconStroke}
          style={{
            position: "relative",
            // The arrow winds up backward and moves forward: anticipation.
            transform: `translateX(${round3(Math.sin(nudge * Math.PI) * (video ? 10 : 4))}px)`,
          }}
        />
      </>
    );
    return wrap(
      { ...base, background: "var(--accent)", color: "var(--on-accent)" },
      revealStyle(enter, { y: video ? 24 : 10, scale: 0.96, blur: 6 }),
      button,
    );
  }

  if (variant === "outline") {
    const draw = segment(progress, 0, 0.4);
    const stroke = hairline(scale);
    button = (
      <>
        <svg
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            overflow: "visible",
          }}
        >
          <rect
            x={stroke / 2}
            y={stroke / 2}
            rx={height / 2 - stroke / 2}
            pathLength={1}
            style={{
              width: `calc(100% - ${stroke}px)`,
              height: `calc(100% - ${stroke}px)`,
              ...drawStroke(draw, easeInOut),
            }}
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth={stroke}
          />
        </svg>
        <span style={revealStyle(segment(progress, 0.2, 0.45), { y: video ? 10 : 4, blur: 4 })}>
          {label}
        </span>
      </>
    );
    return wrap({ ...base, color: "var(--text)" }, { opacity: draw > 0 ? 1 : 0 }, button);
  }

  if (variant === "arrow") {
    const icon = video ? 72 : 28;
    const trail = video ? 120 : 52;
    const pull = easeInOut(segment(progress, 0.3, 0.6));
    button = (
      <>
        <span style={{ position: "relative" }}>{label}</span>
        <span
          aria-hidden="true"
          style={{
            position: "relative",
            display: "inline-flex",
            alignItems: "center",
            width: trail + icon,
          }}
        >
          {/* Trail of dots: revealed behind the arrow as it moves. */}
          <span
            style={{
              position: "absolute",
              left: 0,
              width: trail,
              height: video ? 6 : 3,
              backgroundImage: `radial-gradient(circle, currentColor 45%, transparent 50%)`,
              backgroundSize: `${video ? 16 : 8}px 100%`,
              opacity: 0.55,
              clipPath: clipInset(pull, "left", (x) => x),
            }}
          />
          <span
            style={{
              position: "absolute",
              left: 0,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: icon,
              height: icon,
              borderRadius: radius(scale, "full"),
              background: "var(--on-accent)",
              color: "var(--accent)",
              transform: `translateX(${round3(pull * trail)}px)`,
            }}
          >
            <Arrow size={video ? 32 : 14} strokeWidth={iconStroke} />
          </span>
        </span>
      </>
    );
    return wrap(
      {
        ...base,
        paddingRight: (height - icon) / 2,
        background: "var(--accent)",
        color: "var(--on-accent)",
      },
      revealStyle(enter, { y: video ? 24 : 10, scale: 0.96, blur: 6 }),
      button,
    );
  }

  // stateful: idle → spinning circle → check → final text.
  const collapse = easeInOut(segment(progress, 0.3, 0.45));
  const expand = easeInOut(segment(progress, 0.78, 0.95));
  const shape = collapse * (1 - expand); // 0 = pill, 1 = circle
  const spinning = segment(progress, 0.4, 0.68);
  const close = segment(progress, 0.62, 0.72);
  const check = segment(progress, 0.68, 0.8);
  const idleOut = clamp01(collapse * 1.6);
  const doneIn = segment(progress, 0.85, 1);
  const ring = video ? 48 : 20;
  // The arc spins and closes until it is a full ring just before the check.
  const arc = round3(0.22 + 0.78 * easeOut(close));
  const rotation = round3(easeInOut(spinning) * 540 + easeOut(close) * 90 - 90);

  button = (
    <>
      {/* The button shape is a clip over a fixed width: width is never animated. */}
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background: "var(--accent)",
          clipPath: `inset(0 calc((50% - ${height / 2}px) * ${round3(shape)}) round 9999px)`,
        }}
      />
      <span style={{ display: "grid", position: "relative" }}>
        <span
          style={{
            gridArea: "1 / 1",
            textAlign: "center",
            opacity: round3(1 - idleOut),
            filter: idleOut > 0 && idleOut < 1 ? `blur(${round3(idleOut * 4)}px)` : "none",
            transform: `scale(${round3(1 - idleOut * 0.08)})`,
          }}
        >
          {label}
        </span>
        <span
          style={{
            gridArea: "1 / 1",
            textAlign: "center",
            ...revealStyle(doneIn, { y: 0.3, unit: "em", blur: 4 }),
          }}
        >
          {doneLabel}
        </span>
      </span>
      <svg
        aria-hidden="true"
        width={ring}
        height={ring}
        viewBox="0 0 24 24"
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          marginLeft: -ring / 2,
          marginTop: -ring / 2,
          opacity: round3(segment(progress, 0.38, 0.46) * (1 - segment(progress, 0.8, 0.86))),
        }}
      >
        <circle
          cx={12}
          cy={12}
          r={9}
          pathLength={1}
          fill="none"
          stroke="var(--on-accent)"
          strokeWidth={iconStroke}
          strokeLinecap="round"
          strokeDasharray={`${arc} 1`}
          style={{ transform: `rotate(${rotation}deg)`, transformOrigin: "12px 12px" }}
        />
        <path
          d="M8 12.5l2.6 2.6L16 9.6"
          pathLength={1}
          fill="none"
          stroke="var(--on-accent)"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={drawStroke(check)}
        />
      </svg>
    </>
  );
  return wrap(
    { ...base, color: "var(--on-accent)" },
    revealStyle(enter, { y: video ? 24 : 10, scale: 0.96, blur: 6 }),
    button,
  );

  function wrap(style: CSSProperties, motion: CSSProperties, children: ReactNode): ReactElement {
    const accessible = variant === "stateful" && progress >= 0.85 ? doneLabel : label;
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: space(scale, "3"),
        }}
      >
        <span style={{ display: "inline-flex", ...motion }}>
          {href ? (
            <a href={href} aria-label={accessible} style={style}>
              {children}
            </a>
          ) : (
            <span role="group" aria-label={accessible} style={style}>
              {children}
            </span>
          )}
        </span>
        {url ? (
          <span
            style={{
              ...textStyle(video ? "videoCaption" : "small"),
              fontFamily: "var(--font-mono)",
              color: "var(--muted)",
              ...revealStyle(segment(progress, 0.2, 0.45), { y: video ? 12 : 6, blur: 3 }),
            }}
          >
            {url}
          </span>
        ) : null}
      </div>
    );
  }
}
