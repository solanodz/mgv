import { Fragment, type ReactNode } from "react";

export type Lang = "tsx" | "json" | "toml" | "sh" | "text";

const STRING = /"(?:[^"\\]|\\.)*"/;
/** One pattern with a group per kind of token; ^ and $ are a line's, not the text's. */
const of = (...parts: RegExp[]) => new RegExp(parts.map((p) => `(${p.source})`).join("|"), "gm");

/** What each language colors, and the color of each: one class per group, in order. */
const rules: Partial<Record<Lang, { find: RegExp; colors: string[] }>> = {
  tsx: {
    find: of(/\/\/.*/, STRING, /\b(?:import|from|export|const|default|function|return)\b(?!:)/),
    colors: ["text-subtle", "text-success", "text-code-property"],
  },
  json: {
    find: of(/"(?:[^"\\]|\\.)*"(?=\s*:)/, STRING),
    colors: ["text-code-property", "text-success"],
  },
  toml: {
    find: of(STRING, /^[a-z_]+(?= =)/m, /^\[.*\]$/m),
    colors: ["text-success", "text-code-property", "text-text"],
  },
  sh: { find: of(/^#.*/m), colors: ["text-subtle"] },
};

/** Code in the terminal's colors, as on the landing: keys red, strings green, the rest ink. */
export function paint(code: string, lang: Lang): ReactNode {
  const rule = rules[lang];
  if (!rule) return code;
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of code.matchAll(rule.find)) {
    const color = rule.colors[m.slice(1).findIndex(Boolean)];
    out.push(
      <Fragment key={m.index}>
        {code.slice(last, m.index)}
        <span className={color}>{m[0]}</span>
      </Fragment>,
    );
    last = m.index + m[0].length;
  }
  return [...out, code.slice(last)];
}
