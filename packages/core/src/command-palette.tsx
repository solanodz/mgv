import type { ReactElement } from "react";
import { springAt } from "./fx.js";
import { Icon, type IconName } from "./icons.js";
import { easeOut, revealStyle, round3, segment } from "./motion.js";
import {
  contentWidth,
  floating,
  insetPad,
  radius,
  radiusN,
  space,
  spaceN,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type CommandItem = {
  label: string;
  icon?: IconName;
  /** Keyboard shortcut, e.g. "⌘K". */
  shortcut?: string;
};

export type CommandPaletteProps = {
  /** 3 to 7 commands. */
  items: CommandItem[];
  /** What gets typed to filter. */
  query: string;
  /** Index of the command chosen at the end. Defaults to the first match. */
  select?: number;
  placeholder?: string;
  /**
   * - `filter`: non-matches dim and the highlight moves down to the chosen one.
   * - `browse`: no filtering; the highlight walks the list to the chosen one.
   */
  variant?: "filter" | "browse";
  scale?: Scale;
  progress: number;
};

const labelStyle = {
  gridArea: "1 / 1",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
} as const;

/** 96 frames. */
export const commandPaletteTiming: Timing = { mode: "enter", enterFrames: 96, driver: "linear" };

/** Command palette: type, find, choose. The height never changes. */
export function CommandPalette({
  items,
  query,
  select,
  placeholder = "Search for a command",
  variant = "filter",
  scale = "web",
  progress,
}: CommandPaletteProps): ReactElement {
  const video = scale === "video";
  const filter = variant === "filter";
  const q = query.toLowerCase();
  const matches = items.map((it) => it.label.toLowerCase().includes(q));
  const firstMatch = Math.max(0, matches.indexOf(true));
  const target = Math.min(items.length - 1, Math.max(0, select ?? firstMatch));
  const chars = Array.from(query);
  const typing = segment(progress, 0.12, 0.5);
  const typed = Math.round(typing * chars.length);
  // The highlight travels from row 0 to the chosen one, one row at a time.
  const travel = segment(progress, 0.5, 0.78) * target;
  const hop = Math.floor(travel);
  const highlight = Math.min(
    target,
    hop + springAt(Math.min(1, (travel - hop) / 0.7) * 0.45, "snappy"),
  );
  const press = segment(progress, 0.82, 0.9);
  const pressScale = 1 - Math.sin(press * Math.PI) * 0.03;
  const rowH = video ? 88 : 36;
  const listPad = spaceN(scale, "2");
  // Concentric radius: the panel's minus the list padding.
  const rowRadius = Math.max(radiusN(scale, "sm"), radiusN(scale, "lg") - listPad);

  return (
    <div
      role="dialog"
      aria-label="Command palette"
      style={{
        width: "100%",
        maxWidth: contentWidth(scale, "narrow"),
        marginInline: "auto",
        borderRadius: radius(scale, "lg"),
        boxShadow: floating(scale),
        background: "var(--surface)",
        overflow: "hidden",
        ...revealStyle(segment(progress, 0, 0.12), { y: video ? -20 : -8, scale: 0.97, blur: 4 }),
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: space(scale, "3"),
          padding: insetPad(scale, "3", "4"),
          borderBottom: `${video ? 2 : 1}px solid var(--border)`,
          ...textStyle(video ? "videoBody" : "body"),
        }}
      >
        <svg
          width={video ? 40 : 16}
          height={video ? 40 : 16}
          viewBox="0 0 24 24"
          aria-hidden="true"
          style={{ color: "var(--subtle)", flexShrink: 0 }}
        >
          <circle cx={11} cy={11} r={7} fill="none" stroke="currentColor" strokeWidth={2} />
          <path d="M20 20l-4-4" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
        </svg>
        <span style={{ display: "grid", flex: 1, minWidth: 0 }}>
          <span
            style={{
              gridArea: "1 / 1",
              color: "var(--subtle)",
              opacity: typed > 0 ? 0 : 1,
              whiteSpace: "nowrap",
            }}
          >
            {placeholder}
          </span>
          <span style={{ gridArea: "1 / 1", color: "var(--text)", whiteSpace: "nowrap" }}>
            {chars.slice(0, typed).join("")}
            {typing > 0 && progress < 0.82 ? (
              <span
                aria-hidden="true"
                style={{
                  display: "inline-block",
                  width: video ? 4 : 2,
                  marginRight: video ? -4 : -2,
                  height: "1em",
                  verticalAlign: "-0.12em",
                  background: "var(--text)",
                  opacity: Math.floor(progress * 18) % 2 === 0 || typing < 1 ? 1 : 0,
                }}
              />
            ) : null}
          </span>
        </span>
      </div>
      <ul
        role="listbox"
        style={{ listStyle: "none", margin: 0, padding: listPad, position: "relative" }}
      >
        {/* A single highlight that glides between rows. */}
        <li
          aria-hidden="true"
          style={{
            position: "absolute",
            top: listPad,
            left: listPad,
            right: listPad,
            height: rowH,
            borderRadius: rowRadius,
            background: "var(--surface-raised)",
            boxSizing: "border-box",
            transform: `translateY(${round3(highlight * rowH)}px) scale(${round3(pressScale)})`,
            opacity: round3(easeOut(segment(progress, 0.14, 0.24))),
          }}
        />
        {items.map((item, i) => {
          // When filtering, non-matches dim as the query is typed.
          const dim = filter && !matches[i] ? easeOut(typing) : 0;
          const near = Math.max(0, 1 - Math.abs(highlight - i));
          return (
            <li
              key={item.label}
              role="option"
              aria-selected={i === target && press > 0}
              style={{
                position: "relative",
                height: rowH,
                display: "flex",
                alignItems: "center",
                gap: space(scale, "3"),
                padding: `0 ${space(scale, "3")}`,
                ...textStyle(video ? "videoCaption" : "label"),
                color: "var(--muted)",
                opacity: round3(1 - dim * 0.7),
                filter: dim > 0.01 ? `blur(${round3(dim * 1.5)}px)` : "none",
                transform: i === target ? `scale(${round3(pressScale)})` : undefined,
              }}
            >
              <span style={{ display: "inline-flex", color: "var(--subtle)" }}>
                <Icon name={item.icon ?? "bolt"} size={video ? 36 : 16} />
              </span>
              {/* Two layers of the same text: the full-color one lights up near the highlight. */}
              <span style={{ display: "grid", flex: 1, minWidth: 0 }}>
                <span style={labelStyle}>{item.label}</span>
                <span
                  aria-hidden="true"
                  style={{ ...labelStyle, color: "var(--text)", opacity: round3(near) }}
                >
                  {item.label}
                </span>
              </span>
              {item.shortcut ? (
                <kbd
                  style={{
                    ...textStyle(video ? "videoCaption" : "small"),
                    fontFamily: "var(--font-mono)",
                    color: "var(--subtle)",
                    letterSpacing: "0.04em",
                  }}
                >
                  {item.shortcut}
                </kbd>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
