import type { ReactElement } from "react";
import { Syntax, tokenize } from "./code-block.js";
import { clipInset } from "./fx.js";
import { easeOut, revealStyle, round3, segment } from "./motion.js";
import { RollingText } from "./rolling.js";
import {
  border,
  contentWidth,
  hairline,
  insetPad,
  radius,
  space,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type DiffLine = {
  /** `same`: unchanged. `del`: removed. `add`: added. */
  kind: "same" | "del" | "add";
  text: string;
};

export type DiffViewProps = {
  /** Up to 12 lines. */
  lines: DiffLine[];
  filename?: string;
  /**
   * - `inline`: removed lines are struck through and collapse; new ones are typed in their place.
   * - `marked`: everything stays visible; removed and added lines are marked in sequence.
   */
  variant?: "inline" | "marked";
  scale?: Scale;
  progress: number;
};

/** 90 frames. */
export const diffViewTiming: Timing = { mode: "enter", enterFrames: 90, driver: "linear" };

/** Code diff. Color always comes with its sign (+ or −): never color alone. */
export function DiffView({
  lines,
  filename = "index.ts",
  variant = "marked",
  scale = "web",
  progress,
}: DiffViewProps): ReactElement {
  const video = scale === "video";
  const inline = variant === "inline";
  const adds = lines.filter((l) => l.kind === "add").length;
  const dels = lines.filter((l) => l.kind === "del").length;
  const changes = lines.map((l, i) =>
    l.kind === "same" ? -1 : lines.slice(0, i).filter((x) => x.kind !== "same").length,
  );
  const nChanges = Math.max(1, adds + dels);
  const work = segment(progress, 0.2, 0.9);
  const lineH = video ? 64 : 26;
  const lineProgress = (i: number | undefined): number => {
    const c = i === undefined ? -1 : (changes[i] ?? -1);
    return c >= 0 ? segment(work, c / nChanges, (c + 1) / nChanges) : 0;
  };
  // Rows: in inline, a `del` followed by an `add` are grouped together.
  const rows = lines.reduce<number[][]>((acc, line, i) => {
    const prev = acc[acc.length - 1];
    const prevLine = prev && prev.length === 1 ? lines[prev[0] ?? -1] : undefined;
    if (inline && line.kind === "add" && prev && prevLine?.kind === "del") prev.push(i);
    else acc.push([i]);
    return acc;
  }, []);
  const mono = { ...textStyle(video ? "videoBody" : "code"), fontFamily: "var(--font-mono)" };

  return (
    <div
      role="group"
      aria-label={`Changes in ${filename}: ${adds} ${adds === 1 ? "line added" : "lines added"}, ${dels} removed`}
      style={{
        width: "100%",
        maxWidth: contentWidth(scale, "base"),
        marginInline: "auto",
        borderRadius: radius(scale, "lg"),
        border: border(scale),
        background: "var(--surface)",
        overflow: "hidden",
        ...revealStyle(segment(progress, 0, 0.15), { y: video ? 18 : 8, blur: 3 }),
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: insetPad(scale, "2", "4"),
          borderBottom: border(scale),
          ...textStyle(video ? "videoCaption" : "small"),
          fontFamily: "var(--font-mono)",
        }}
      >
        <span style={{ color: "var(--text)" }}>{filename}</span>
        <span
          style={{
            display: "inline-flex",
            gap: space(scale, "3"),
            fontVariantNumeric: "tabular-nums",
          }}
        >
          <span style={{ color: "var(--success)", display: "inline-flex" }}>
            +<RollingText text={String(adds)} progress={segment(progress, 0.2, 0.5)} maxBlur={1} />
          </span>
          <span style={{ color: "var(--danger)", display: "inline-flex" }}>
            −
            <RollingText text={String(dels)} progress={segment(progress, 0.25, 0.55)} maxBlur={1} />
          </span>
        </span>
      </div>
      <div style={{ padding: `${space(scale, "2")} 0`, ...mono }}>
        {rows.map((row) => (
          // inline: the removed line and its replacement share a row (they overlap).
          <div key={row[0]} style={{ display: "grid", height: lineH }}>
            {row.map((i) => {
              const line = lines[i];
              if (!line) return null;
              const c = changes[i] ?? -1;
              const local = c >= 0 ? segment(work, c / nChanges, (c + 1) / nChanges) : 0;
              const tone =
                line.kind === "add"
                  ? "var(--success)"
                  : line.kind === "del"
                    ? "var(--danger)"
                    : "transparent";
              const sign = line.kind === "add" ? "+" : line.kind === "del" ? "−" : " ";
              const mark = easeOut(segment(local, 0, 0.5));
              const replaced = row.length > 1 && line.kind === "del";
              // Removed text exits upward with blur; new text is typed in with a clip.
              const leave = replaced ? easeOut(segment(lineProgress(row[1]), 0, 0.5)) : 0;
              const write = inline && line.kind === "add" ? segment(local, 0.15, 1) : 1;
              return (
                <div
                  key={i}
                  style={{
                    gridArea: "1 / 1",
                    position: "relative",
                    display: "flex",
                    alignItems: "center",
                    gap: space(scale, "4"),
                    padding: `0 ${space(scale, "4")}`,
                    opacity: round3(
                      (inline && line.kind === "add" && local === 0 ? 0 : 1) * (1 - leave),
                    ),
                    transform: leave > 0 ? `translateY(${round3(-leave * 40)}%)` : undefined,
                    filter: leave > 0.01 ? `blur(${round3(leave * 3)}px)` : "none",
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: tone,
                      opacity: line.kind === "same" ? 0 : round3(mark * 0.12),
                    }}
                  />
                  <span
                    style={{
                      position: "relative",
                      width: "1ch",
                      color: tone,
                      opacity: round3(mark),
                    }}
                  >
                    {sign}
                  </span>
                  <span
                    style={{
                      position: "relative",
                      whiteSpace: "pre",
                      color: "var(--text)",
                      clipPath: write < 1 ? clipInset(write, "left", (t) => t) : undefined,
                    }}
                  >
                    <Syntax tokens={tokenize(line.text)} />
                    {line.kind === "del" ? (
                      // Removed text dims: a `--muted` copy on top, cross-faded with opacity.
                      <span
                        aria-hidden="true"
                        style={{
                          position: "absolute",
                          inset: 0,
                          color: "var(--muted)",
                          opacity: round3(mark),
                        }}
                      >
                        {line.text}
                        <span
                          style={{
                            position: "absolute",
                            left: 0,
                            right: 0,
                            top: "52%",
                            height: hairline(scale),
                            background: "currentColor",
                            transformOrigin: "0 50%",
                            transform: `scaleX(${round3(easeOut(segment(local, 0.15, 0.6)))})`,
                          }}
                        />
                      </span>
                    ) : null}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
