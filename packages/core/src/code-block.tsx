import type { CSSProperties, ReactElement } from "react";
import { clamp01 } from "./easing.js";
import { easeInOut, easeOut, revealStyle, round3, segment } from "./motion.js";
import {
  border,
  contentWidth,
  insetPad,
  radius,
  space,
  spaceN,
  textStyle,
  type Scale,
  type Timing,
} from "./shared.js";

export type CodeBlockProps = {
  /** Code to show. Up to 14 lines of up to 60 characters. */
  code: string;
  /** File name in the header. E.g. "scene.json". */
  filename?: string;
  /** Language label in the header. E.g. "tsx". */
  language?: string;
  /**
   * - `typing`: the code is typed character by character with a cursor, and the active line is highlighted.
   * - `lines`: lines enter one at a time and `highlight` is emphasized at the end.
   */
  variant?: "typing" | "lines";
  /** Line to highlight (1 = first). In `typing`, the active line follows the cursor. */
  highlight?: number;
  scale?: Scale;
  progress: number;
};

export const codeBlockTiming: Timing = { mode: "enter", enterFrames: 90, driver: "linear" };

export type Token = {
  text: string;
  kind: "keyword" | "string" | "comment" | "number" | "function" | "property" | "punct" | "plain";
};

const KEYWORDS = new Set([
  "const",
  "let",
  "var",
  "function",
  "return",
  "import",
  "from",
  "export",
  "default",
  "await",
  "async",
  "if",
  "else",
  "new",
  "type",
  "interface",
  "true",
  "false",
  "null",
  "undefined",
]);

/** Minimal tokenizer (JS, TS, JSON). Enough for typographic hierarchy; it is not a parser. */
export function tokenize(line: string): Token[] {
  const tokens: Token[] = [];
  const re =
    /(\/\/.*$)|("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?|`[^`]*`?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)|([{}()[\];,.:=<>+\-*/!?&|]+)|(\s+)|(.)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    const [text, comment, str, num, word, punct] = m;
    const kind: Token["kind"] = comment
      ? "comment"
      : str
        ? "string"
        : num
          ? "number"
          : word
            ? KEYWORDS.has(word)
              ? "keyword"
              : "plain"
            : punct
              ? "punct"
              : "plain";
    tokens.push({ text, kind });
  }
  // Second pass: a word followed by "(" is a call; a word or string followed
  // by ":" is a key (objects and JSON).
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!t || (t.kind !== "plain" && t.kind !== "string")) continue;
    if (t.kind === "plain" && !/^[A-Za-z_$]/.test(t.text)) continue;
    let j = i + 1;
    while (tokens[j] && /^\s+$/.test(tokens[j]?.text ?? "")) j++;
    const next = tokens[j]?.text ?? "";
    if (t.kind === "plain" && next.startsWith("(")) t.kind = "function";
    else if (next.startsWith(":") && !next.startsWith("::")) t.kind = "property";
  }
  return tokens;
}

/** Tokens of a shell line: program, flags, strings and numbers. */
export function shellTokens(line: string): Token[] {
  const tokens: Token[] = [];
  const re = /("(?:[^"\\]|\\.)*"?|'[^']*'?)|(\s+)|(\S+)/g;
  let first = true;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    const [text, str, space] = m;
    let kind: Token["kind"] = "plain";
    if (str) kind = "string";
    else if (space) kind = "plain";
    else if (first) kind = "function";
    else if (text.startsWith("-")) kind = "property";
    else if (/^[\d.:x%]+$/.test(text)) kind = "number";
    if (!space) first = false;
    tokens.push({ text, kind });
  }
  return tokens;
}

/** The first `n` characters of a token list (for typing character by character). */
export function sliceTokens(tokens: Token[], n: number): Token[] {
  const out: Token[] = [];
  let left = n;
  for (const t of tokens) {
    if (left <= 0) break;
    const chars = Array.from(t.text);
    out.push(chars.length <= left ? t : { ...t, text: chars.slice(0, left).join("") });
    left -= chars.length;
  }
  return out;
}

/** Syntax colors: they come from the `code-*` tokens, the only palette with its own hue. */
export const tokenStyle: Record<Token["kind"], CSSProperties> = {
  keyword: { color: "var(--code-keyword)" },
  string: { color: "var(--code-string)" },
  number: { color: "var(--code-number)" },
  function: { color: "var(--code-function)" },
  property: { color: "var(--code-property)" },
  comment: { color: "var(--subtle)", fontStyle: "italic" },
  punct: { color: "var(--muted)" },
  plain: { color: "var(--text)" },
};

/** One already-tokenized line of code, with its colors. */
export function Syntax({ tokens }: { tokens: Token[] }): ReactElement {
  return (
    <>
      {tokens.map((t, i) => (
        <span key={i} style={tokenStyle[t.kind]}>
          {t.text}
        </span>
      ))}
    </>
  );
}

/** Code block. The height is reserved from the first frame: typing doesn't shift the layout. */
export function CodeBlock({
  code,
  filename,
  language,
  variant = "typing",
  highlight,
  scale = "web",
  progress,
}: CodeBlockProps): ReactElement {
  const video = scale === "video";
  const lines = code.replace(/\s+$/, "").split("\n");
  const font = textStyle(video ? "videoCaption" : "code");
  const lineHeight = video ? 52 : 24;
  const padY = spaceN(scale, "3");
  const enter = segment(progress, 0, 0.15);

  const total = lines.reduce((n, l) => n + l.length + 1, 0);
  // Linear typing (brand: constant motion = ease-linear).
  const typed = variant === "typing" ? Math.floor(segment(progress, 0.12, 0.88) * total) : total;
  const typingDone = typed >= total;

  // Cursor line and its fractional position so the highlight glides.
  let cursorLine = 0;
  let cursorCol = 0;
  {
    let left = typed;
    for (let i = 0; i < lines.length; i++) {
      const len = (lines[i] ?? "").length + 1;
      if (left < len || i === lines.length - 1) {
        cursorLine = i;
        cursorCol = Math.min(left, len - 1);
        break;
      }
      left -= len;
    }
  }

  // Typing: on a new line, the bar travels from the previous one during the first 8 characters
  // (about 5 frames, duration-fast). When done, if there is a `highlight`, it glides to that line.
  const typedExact = variant === "typing" ? segment(progress, 0.12, 0.88) * total : total;
  const lineStartOf = (i: number) => lines.slice(0, i).reduce((n, l) => n + l.length + 1, 0);
  const follow =
    cursorLine === 0
      ? 0
      : cursorLine - 1 + easeOut(Math.min(1, (typedExact - lineStartOf(cursorLine)) / 8));
  const glide =
    variant === "typing"
      ? highlight && typingDone
        ? follow + (highlight - 1 - follow) * easeInOut(segment(progress, 0.9, 1))
        : follow
      : ((highlight ?? 1) - 1) * easeInOut(segment(progress, 0.7, 0.9));
  const target = variant === "typing" ? cursorLine : (highlight ?? 1) - 1;
  const barVisible =
    variant === "typing" ? (progress > 0.12 ? 1 : 0) : round3(segment(progress, 0.7, 0.8));
  // Deterministic cursor blink once finished: 2 blinks per second at 30 fps.
  const caretOn = !typingDone || Math.floor((progress * 90) / 15) % 2 === 0;

  const lineStarts = lines.map((_, i) => lineStartOf(i));

  return (
    <figure
      aria-label={filename ? `Code: ${filename}` : "Code"}
      style={{
        marginBlock: 0,
        width: "100%",
        maxWidth: contentWidth(scale, "base"),
        marginInline: "auto",
        borderRadius: radius(scale, "lg"),
        border: border(scale),
        background: "var(--surface)",
        overflow: "hidden",
        textAlign: "left",
        ...revealStyle(enter, { y: video ? 24 : 10, scale: 0.98, blur: 4 }),
      }}
    >
      {filename || language ? (
        <figcaption
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: insetPad(scale, "2", "4"),
            borderBottom: border(scale),
            ...textStyle(video ? "videoCaption" : "small"),
            fontFamily: "var(--font-mono)",
            color: "var(--muted)",
          }}
        >
          <span>{filename}</span>
          {/* The language is metadata: tertiary tone. */}
          <span style={{ color: "var(--subtle)" }}>{language}</span>
        </figcaption>
      ) : null}
      <pre
        style={{
          ...font,
          position: "relative",
          margin: 0,
          padding: `${padY}px 0`,
          lineHeight: `${lineHeight}px`,
          fontFamily: "var(--font-mono)",
          whiteSpace: "pre",
          overflow: "hidden",
        }}
      >
        {/* Line highlight: a single bar that glides, not one per line that flickers. */}
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: padY,
            height: lineHeight,
            // Highlight as a surface step, not an edge in --text.
            background: "var(--surface-raised)",
            borderLeft: `${video ? 4 : 2}px solid var(--border-strong)`,
            transform: `translateY(${round3(glide * lineHeight)}px)`,
            opacity: barVisible,
          }}
        />
        <code style={{ position: "relative", display: "block" }}>
          {lines.map((line, li) => {
            const lineStart = lineStarts[li] ?? 0;
            const visibleChars =
              clamp01((typed - lineStart) / Math.max(1, line.length)) * line.length;
            const lineMotion: CSSProperties =
              variant === "lines"
                ? revealStyle(
                    segment(
                      progress,
                      0.1 + (li / Math.max(1, lines.length)) * 0.5,
                      0.3 + (li / Math.max(1, lines.length)) * 0.5,
                    ),
                    { y: 0, blur: 3 },
                  )
                : {};
            const dim =
              variant === "lines" && highlight !== undefined && li !== target
                ? 1 - 0.45 * segment(progress, 0.72, 0.9)
                : 1;
            let col = 0;
            return (
              <span
                key={li}
                style={{
                  display: "flex",
                  gap: space(scale, "4"),
                  padding: `0 ${space(scale, "4")}`,
                  height: lineHeight,
                  ...lineMotion,
                  opacity: round3(
                    (typeof lineMotion.opacity === "number" ? lineMotion.opacity : 1) * dim,
                  ),
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: video ? 36 : 18,
                    flexShrink: 0,
                    textAlign: "right",
                    color: "var(--subtle)",
                    opacity: variant === "typing" && typed < lineStart ? 0.35 : 0.7,
                  }}
                >
                  {li + 1}
                </span>
                <span style={{ position: "relative" }}>
                  {tokenize(line).map((token, ti) => {
                    const start = col;
                    col += token.text.length;
                    const shown = Math.max(
                      0,
                      Math.min(token.text.length, Math.floor(visibleChars) - start),
                    );
                    if (shown >= token.text.length) {
                      return (
                        <span key={ti} style={tokenStyle[token.kind]}>
                          {token.text}
                        </span>
                      );
                    }
                    return (
                      <span key={ti} style={tokenStyle[token.kind]}>
                        {token.text.slice(0, shown)}
                        {/* The rest takes up its space but is invisible: the layout doesn't move while typing. */}
                        <span style={{ color: "transparent" }}>{token.text.slice(shown)}</span>
                      </span>
                    );
                  })}
                  {variant === "typing" && li === cursorLine && caretOn && progress > 0.1 ? (
                    <span
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        top: video ? 8 : 4,
                        bottom: video ? 8 : 4,
                        left: 0,
                        transform: `translateX(${cursorCol}ch)`,
                        width: video ? 4 : 2,
                        background: "var(--text)",
                      }}
                    />
                  ) : null}
                </span>
              </span>
            );
          })}
        </code>
      </pre>
    </figure>
  );
}
