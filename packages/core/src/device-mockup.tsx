import type { CSSProperties, ReactElement } from "react";
import { clipInset, springProgress } from "./fx.js";
import { easeOut, revealStyle, round3, segment } from "./motion.js";
import {
  DefaultImage,
  border,
  px,
  radius,
  space,
  type ImageComponent,
  type Orientation,
  type Scale,
  type Timing,
} from "./shared.js";

export type DeviceMockupProps = {
  device?: "laptop" | "phone";
  /** Screenshot. Without src a skeleton interface is shown. */
  src?: string;
  alt?: string;
  scale?: Scale;
  orientation?: Orientation;
  Image?: ImageComponent;
  progress: number;
};

/**
 * 54 frames. The laptop opens its lid with a soft spring and the screen turns on; the phone
 * turns from the side until it faces forward. Then the interface builds up piece by piece.
 */
export const deviceMockupTiming: Timing = { mode: "enter", enterFrames: 54, driver: "linear" };

function Skeleton({ scale, progress }: { scale: Scale; progress: number }): ReactElement {
  // The interface builds up piece by piece once the screen is on.
  const bar = (width: string, height: number, i: number): CSSProperties => ({
    width,
    height: px(scale, height, height * 2),
    borderRadius: radius(scale, "sm"),
    background: "color-mix(in srgb, var(--text) 9%, var(--surface))",
    ...revealStyle(segment(progress, i * 0.12, 0.5 + i * 0.12), { y: 6 }),
    clipPath: clipInset(segment(progress, i * 0.12, 0.6 + i * 0.12), "left"),
  });
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        gap: space(scale, "2"),
        padding: space(scale, "4"),
        background: "var(--surface)",
      }}
    >
      <div style={{ display: "flex", gap: space(scale, "2") }}>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            style={{
              width: px(scale, 8, 16),
              height: px(scale, 8, 16),
              borderRadius: radius(scale, "full"),
              background: "var(--border)",
            }}
          />
        ))}
      </div>
      <div style={bar("55%", 14, 0)} />
      <div style={bar("80%", 8, 1)} />
      <div style={bar("40%", 8, 2)} />
      <div style={{ ...bar("100%", 0, 3), flex: 1, height: "auto" }} />
    </div>
  );
}

/** Laptop or phone screen with a screenshot. Enters rising with a soft spring. */
export function DeviceMockup({
  device = "laptop",
  src,
  alt = "",
  scale = "web",
  orientation = "landscape",
  Image = DefaultImage,
  progress,
}: DeviceMockupProps): ReactElement {
  const video = scale === "video";
  const phone = device === "phone";
  const width = phone
    ? video
      ? orientation === "portrait"
        ? "620px"
        : "420px"
      : "280px"
    : video
      ? orientation === "portrait"
        ? "100%"
        : "1180px"
      : "min(100%, 720px)";
  const frame = px(scale, phone ? 8 : 10, phone ? 16 : 20);
  // 0.8 s of spring over 65% of the time: the gesture is visible, it doesn't finish on the first frame.
  const motion = springProgress(segment(progress, 0, 0.65), 0.8, "soft");
  const rest = 1 - motion;
  const power = easeOut(segment(progress, 0.4, 0.65));
  const ui = segment(progress, 0.5, 1);
  const perspective = video ? 2400 : 1200;

  return (
    <div
      role="img"
      aria-label={alt || (phone ? "Phone screen" : "Laptop screen")}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        width: "100%",
        opacity: round3(Math.min(1, progress * 6)),
        transform: phone
          ? `perspective(${perspective}px) translateY(${round3(rest * 10)}%) rotateY(${round3(rest * -28)}deg) rotateX(${round3(rest * 10)}deg)`
          : `perspective(${perspective}px) translateY(${round3(rest * 6)}%)`,
        transformStyle: "preserve-3d",
      }}
    >
      <div
        style={{
          position: "relative",
          width,
          maxWidth: "100%",
          aspectRatio: phone ? "9 / 19.5" : "16 / 10",
          border: `${frame} solid var(--surface-raised)`,
          // Border before shadow: a thin ring separates the device from the background.
          outline: border(scale),
          // Phone: the device's physical corner (device geometry, not a UI token).
          borderRadius: phone ? px(scale, 36, 72) : radius(scale, "xl"),
          overflow: "hidden",
          background: "var(--surface)",
          // The lid starts closed over the keyboard (toward the viewer) and opens on the hinge.
          ...(phone
            ? {}
            : {
                transform: `perspective(${perspective}px) rotateX(${round3(rest * 84)}deg)`,
                transformOrigin: "50% 100%",
              }),
        }}
      >
        {src ? (
          <Image
            src={src}
            alt={alt}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: round3(power),
              clipPath: clipInset(ui, "top"),
            }}
          />
        ) : (
          <div style={{ position: "absolute", inset: 0, opacity: round3(power) }}>
            <Skeleton scale={scale} progress={ui} />
          </div>
        )}
        {/* Reflection that crosses the screen as it turns on. */}
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(160deg, color-mix(in srgb, var(--text) 8%, transparent) 0%, transparent 45%)",
            opacity: round3(power * (1 - segment(progress, 0.75, 1) * 0.6)),
          }}
        />
      </div>
      {phone ? null : (
        <div
          aria-hidden="true"
          style={{
            width: `calc(${width} * 1.12)`,
            maxWidth: "104%",
            height: px(scale, 12, 24),
            borderRadius: `0 0 ${radius(scale, "md")} ${radius(scale, "md")}`,
            background: "var(--surface-raised)",
            borderTop: border(scale),
          }}
        />
      )}
    </div>
  );
}
