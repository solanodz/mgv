// Shape of tokens.json: the same one the "Animated Library" artifact (Design System) uses.
// Every family except `type` is a list of { name, value, usage }.

export type ThemeId = "dark" | "light";

export interface TokenEntry {
  name: string;
  value: string;
  usage?: string;
}

export interface ColorToken {
  name: string;
  value: Record<ThemeId, string>;
  usage?: string;
}

export interface TypeStyle {
  name: string;
  family?: string;
  fontSize: string;
  lineHeight: string;
  fontWeight: number;
  letterSpacing?: string;
  sample?: string;
  usage?: string;
}

export interface TokensSource {
  name: string;
  version: number;
  color: { themes: { id: ThemeId; name: string }[]; tokens: ColorToken[] };
  type: {
    families: Record<string, string>;
    groups: { name: string; family: string; styles: TypeStyle[] }[];
  };
  spacing: { tokens: TokenEntry[] };
  radius: { tokens: TokenEntry[] };
  duration: { tokens: TokenEntry[] };
  easing: { tokens: TokenEntry[] };
  stagger: { tokens: TokenEntry[] };
}

const SCALAR_FAMILIES = ["spacing", "radius", "duration", "easing", "stagger"] as const;

/** Validates the minimum the generator needs and returns readable errors. */
export function validate(source: unknown): string[] {
  const errors: string[] = [];
  if (typeof source !== "object" || source === null) return ["tokens.json is not an object"];
  const s = source as Partial<TokensSource>;
  const themes = s.color?.themes.map((t) => t.id) ?? [];
  if (!themes.includes("dark") || !themes.includes("light")) {
    errors.push("color.themes must include 'dark' and 'light'");
  }
  const seen = new Set<string>();
  const checkName = (name: string, where: string) => {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) errors.push(`${where}: invalid name "${name}"`);
    if (seen.has(name)) errors.push(`${where}: duplicate name "${name}"`);
    seen.add(name);
  };
  for (const c of s.color?.tokens ?? []) {
    checkName(c.name, "color");
    // tokens.json comes from outside: don't assume every theme has a value.
    const values = c.value as Partial<Record<string, unknown>>;
    for (const t of themes) {
      const v = values[t];
      if (typeof v !== "string" || !/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(v)) {
        errors.push(
          `color.${c.name}.${t}: expected a hex #rrggbb or #rrggbbaa, got "${String(v)}"`,
        );
      }
    }
  }
  for (const fam of SCALAR_FAMILIES) {
    const list = s[fam]?.tokens;
    if (!list) {
      errors.push(`missing family "${fam}"`);
      continue;
    }
    for (const t of list) checkName(t.name, fam);
  }
  return errors;
}
