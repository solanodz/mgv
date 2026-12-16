import type { CSSProperties, ReactElement } from "react";
import { springProgress } from "./fx.js";
import { Icon, type IconName } from "./icons.js";
import { easeInOut, easeOut, revealStyle, round3, segment } from "./motion.js";
import {
  border as borderToken,
  hairline,
  px,
  radius as radiusToken,
  space,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type CardData = {
  title: string;
  text?: string;
  icon?: IconName;
};

export type CardVariant = "surface" | "outline" | "spotlight" | "tilt";

export type CardProps = CardData & {
  /**
   * - `surface`: raised background; the icon draws stroke by stroke.
   * - `outline`: border only.
   * - `spotlight`: a light sweeps the card following a virtual cursor and lights up the border as it passes.
   * - `tilt`: enters tilted in 3D and settles flat while a glare crosses it.
   */
  variant?: CardVariant;
  scale?: Scale;
  progress: number;
  /**
   * Internal use by grids: when set, the card is shown whole and only its content
   * (icon, title, text) advances with this value.
   */
  contentProgress?: number;
  /** Internal use by grids: fills the whole cell instead of its own width. */
  stretch?: boolean;
};

export const cardTiming: Timing = { mode: "enter", enterFrames: 30, driver: "linear" };

/** Path of the `spotlight` virtual cursor, in % of the card. Ends at the top right. */
export function spotlightAt(t: number): { x: number; y: number } {
  const e = easeInOut(t);
  return {
    x: round3(8 + e * 70),
    y: round3(78 - e * 52 + Math.sin(e * Math.PI) * -14),
  };
}

/** Card with icon, title and text. Each variant enters with its own technique. */
export function Card({
  title,
  text,
  icon,
  variant = "surface",
  scale = "web",
  progress,
  contentProgress,
  stretch = false,
}: CardProps): ReactElement {
  const video = scale === "video";
  const radius = radiusToken(scale, "lg");
  const border = borderToken(scale);

  const enter = contentProgress === undefined ? segment(progress, 0, 0.45) : 1;
  const content = (delay: number) =>
    contentProgress === undefined
      ? segment(progress, 0.15 + delay, 0.6 + delay)
      : segment(contentProgress, delay * 2, 0.7 + delay * 2);

  let frame: CSSProperties = {
    ...revealStyle(enter, { y: video ? 32 : 12, scale: 0.97, blur: 4 }),
  };
  let layers: ReactElement | null = null;

  if (variant === "spotlight") {
    const path = segment(progress, 0.25, 1);
    const { x, y } = spotlightAt(path);
    const glow = round3(Math.min(1, path * 4));
    // The light is a layer twice the card's size with the gradient fixed at its center; it moves with
    // transform (x/2, y/2 because the % is of the layer's size), never with background-position.
    const light = (size: number, color: string): ReactElement => (
      <span
        style={{
          position: "absolute",
          left: "-100%",
          top: "-100%",
          width: "200%",
          height: "200%",
          background: `radial-gradient(${size}px circle at 50% 50%, ${color}, transparent 70%)`,
          transform: `translate(${round3(x / 2)}%, ${round3(y / 2)}%)`,
        }}
      />
    );
    layers = (
      <>
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "inherit",
            overflow: "hidden",
            opacity: glow,
          }}
        >
          {light(video ? 520 : 260, "color-mix(in srgb, var(--text) 9%, transparent)")}
        </span>
        {/* Border that lights up only near the light: a mask that reveals the 1px ring. */}
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "inherit",
            overflow: "hidden",
            padding: hairline(scale),
            WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
            WebkitMaskComposite: "xor",
            maskComposite: "exclude",
            opacity: glow,
          }}
        >
          {light(video ? 360 : 180, "color-mix(in srgb, var(--text) 70%, transparent)")}
        </span>
      </>
    );
  }

  if (variant === "tilt") {
    // Soft spring: enters tilted and settles flat without bounce.
    const settle = springProgress(segment(progress, 0, 0.85), 1.2, "soft");
    const rest = 1 - settle;
    frame = {
      opacity: round3(Math.min(1, progress * 5)),
      transform: `perspective(${video ? 1600 : 900}px) rotateX(${round3(rest * 22)}deg) rotateY(${round3(rest * -16)}deg) translateY(${round3(rest * (video ? 40 : 16))}px)`,
      transformOrigin: "50% 100%",
    };
    const glare = easeInOut(segment(progress, 0.2, 0.9));
    layers = (
      <span
        aria-hidden="true"
        style={{ position: "absolute", inset: 0, borderRadius: "inherit", overflow: "hidden" }}
      >
        <span
          style={{
            position: "absolute",
            inset: "-50% -20%",
            background:
              "linear-gradient(115deg, transparent 40%, color-mix(in srgb, var(--text) 10%, transparent) 50%, transparent 60%)",
            transform: `translateX(${round3(-60 + glare * 120)}%)`,
            opacity: glare > 0 && glare < 1 ? 1 : 0,
          }}
        />
      </span>
    );
  }

  return (
    <div
      role="group"
      aria-label={title}
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: space(scale, "3"),
        // Compact card: padding "4".
        padding: space(scale, "4"),
        borderRadius: radius,
        border,
        background: variant === "outline" ? "transparent" : "var(--surface)",
        textAlign: "left",
        // On its own it has its own width and is centered; in a grid it fills the cell.
        ...(stretch ? {} : { width: "100%", maxWidth: px(scale, 320, 720), marginInline: "auto" }),
        ...frame,
      }}
    >
      {layers}
      {icon ? (
        <span
          style={{
            position: "relative",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            // Icon box: 32px control, md radius and default border.
            width: px(scale, 32, 80),
            height: px(scale, 32, 80),
            borderRadius: radiusToken(scale, "md"),
            background: "var(--surface-raised)",
            border,
            color: "var(--text)",
            ...revealStyle(content(0), { scale: 0.85 }),
          }}
        >
          <Icon
            name={icon}
            size={video ? 40 : 16}
            {...(variant === "surface"
              ? {
                  draw: easeOut(
                    contentProgress === undefined
                      ? segment(progress, 0.25, 0.85)
                      : segment(contentProgress, 0.1, 0.9),
                  ),
                }
              : {})}
          />
        </span>
      ) : null}
      <h3
        style={{
          position: "relative",
          // Small card title: interface style, the weight comes from the token.
          ...textStyle(video ? "videoBody" : "label"),
          color: "var(--text)",
          ...revealStyle(content(0.08), { y: video ? 14 : 6, blur: 3 }),
        }}
      >
        {title}
      </h3>
      {text ? (
        <p
          style={{
            position: "relative",
            ...textStyle(video ? "videoCaption" : "small"),
            color: "var(--muted)",
            ...revealStyle(content(0.16), { y: video ? 14 : 6, blur: 3 }),
          }}
        >
          {text}
        </p>
      ) : null}
    </div>
  );
}
