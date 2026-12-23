import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  addBrand,
  brands,
  BASE_RADIUS,
  brandShift,
  checkBrandInput,
  checkKit,
  contrast,
  deriveKit,
  tokens,
  type BrandInput,
  type BrandKit,
  type Palette,
} from "@repo/tokens";
import { seal, sealed } from "./seal.ts";
import { placesOf, publishImages } from "./sources.ts";
import type { Person, ToolContext } from "./tools.ts";
import { writeWhole } from "./files.ts";

/**
 * From a reference to a brand a person confirms. The agent reads a page (`read_reference`),
 * proposes a brand from what was measured (`propose_brand`), and gets back a brand card: the
 * brand's look on a title, a button and a card, in both themes, with where each value came
 * from and every change we made. A person confirms it with a command; only then can a
 * storyboard use it.
 */

/** What studio/scripts/reference.ts writes. */
export type Reference = {
  url: string;
  read: string;
  title: string;
  look: {
    bg: string;
    ink: string;
    headingInk: string | null;
    accent: { color: string; from: string };
    heading: { family: string; weight: number; where: string } | null;
    text: string;
    radius: { card: number | null; button: number | null; pill: boolean };
    logo: string | null;
  };
  content: {
    description: string | null;
    hero: { headline: string | null; subheadline: string | null; ctas: string[]; where: string };
    sections: { heading: string; text: string | null; items: string[]; where: string }[];
    figures: { value: string; label: string | null; where: string }[];
    quotes: { text: string; by: string | null; where: string }[];
  };
  images: { file: string; what: string }[];
};

export const BRAND_NAME = /^[a-z][a-z0-9-]{1,30}$/;

/** The reference read under a name, if there is one. */
export function loadReference(ctx: ToolContext, name: string): Reference | null {
  const file = brandPaths(ctx, name).referenceJson;
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Reference) : null;
}

export function brandPaths(ctx: ToolContext, name: string) {
  if (!BRAND_NAME.test(name)) {
    throw new Error(`"${name}" is not a brand name: lowercase letters, digits and dashes.`);
  }
  const dir = join(ctx.workDir, "brands", name);
  return {
    dir,
    reference: join(dir, "reference"),
    referenceJson: join(dir, "reference", "reference.json"),
    draft: join(dir, "brand.json"),
    card: join(dir, "card.html"),
    cardPng: join(dir, "card.png"),
    proposal: join(dir, "proposal.json"),
    confirmed: join(ctx.brandsDir, `${name}.json`),
  };
}

const hashOf = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 16);

// ── Reading ─────────────────────────────────────────────────────────────────────

/** Reads a page into a reference: look, content with where it was found, screenshots, logo. */
export async function readReference(ctx: ToolContext, name: string, url: string) {
  if (!/^https?:\/\//.test(url)) return { error: "The reference must be an http(s) URL." };
  const p = brandPaths(ctx, name);
  mkdirSync(p.reference, { recursive: true });
  await ctx.readReference(url, p.reference);
  const ref = JSON.parse(readFileSync(p.referenceJson, "utf8")) as Reference;
  return {
    url: ref.url,
    title: ref.title,
    places: placesOf(ref),
    images: publishImages(ref, name, await ctx.publicDir()),
    look: ref.look,
    next: `Propose the brand with propose_brand("${name}"). Then write the storyboard with reference "${name}": its words come from the places above, and every figure or quote names its place as \`source\`, as is. A figure must be one the place states; a quote, the words it has.`,
  };
}

// ── Faces ───────────────────────────────────────────────────────────────────────

/** Commercial faces we can't load, and the Google face closest in feel. */
const LOOKALIKES: [RegExp, string][] = [
  [/s[oö]hne|sohne/i, "Inter"],
  [/sf pro|-apple-system|system-ui|helvetica|arial|segoe/i, "Inter"],
  [/graphik|gt america|suisse|untitled sans|diatype|neue haas/i, "Inter"],
  [/circular|gt walsheim/i, "DM Sans"],
  [/aeonik|gilroy|general sans|satoshi/i, "Manrope"],
  [/domaine|canela|gt super|editorial new|ogg/i, "Instrument Serif"],
  [/tiempos|publico|lyon|freight/i, "Source Serif 4"],
];

const titleCase = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** Names to try for the first family of a CSS font stack, most literal first. */
function familyCandidates(stack: string): string[] {
  const first = (stack.split(",")[0] ?? "").replace(/["']/g, "").trim();
  const next = /^__(.+?)_[0-9a-f]{5,}$/i.exec(first)?.[1]?.replace(/_/g, " ") ?? first;
  const bare = next.replace(/[-_ ]?(variable|var|website|web|fallback|text)$/i, "").trim();
  return [...new Set([next, bare, titleCase(bare)].filter((s) => s.length > 1))];
}

const googleCache = new Map<string, boolean>();
async function onGoogle(family: string): Promise<boolean> {
  const hit = googleCache.get(family);
  if (hit !== undefined) return hit;
  const res = await fetch(
    `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}`,
  ).catch(() => null);
  const ok = res?.ok ?? false;
  googleCache.set(family, ok);
  return ok;
}

type Face = { family: string; found: string; swapped: boolean };

/** The Google face for a measured stack: itself if Google has it, else its nearest. */
async function faceFor(stack: string): Promise<Face> {
  const candidates = familyCandidates(stack);
  for (const c of candidates) if (await onGoogle(c)) return { family: c, found: c, swapped: false };
  const found = candidates[0] ?? stack;
  const like = LOOKALIKES.find(([re]) => re.test(found))?.[1];
  const serif = /(^|,)\s*serif\b/.test(stack) && !/sans-serif/.test(stack);
  return { family: like ?? (serif ? "Source Serif 4" : "Inter"), found, swapped: true };
}

// ── Proposing ───────────────────────────────────────────────────────────────────

/** What the person or the agent may correct before proposing again. */
export type BrandOverrides = {
  color?: string | undefined;
  bg?: string | undefined;
  text?: string | undefined;
  heading?: { family: string; weight?: number | undefined } | undefined;
  textFace?: string | undefined;
  radius?: number | undefined;
};

type Proposal = { hash: string; at: string; from: string };
type Confirmation = { hash: string; at: string; by: string };

const ours = tokens.color as unknown as Record<"dark" | "light", Palette>;
const isLight = (bg: string) => contrast(bg, "#000000") > contrast(bg, "#ffffff");

/** Turns the reference (and any corrections) into a brand draft and its card. */
export async function proposeBrand(ctx: ToolContext, name: string, overrides: BrandOverrides = {}) {
  const p = brandPaths(ctx, name);
  if (!existsSync(p.referenceJson)) {
    return { error: `No reference for "${name}". Read one first with read_reference.` };
  }
  const ref = JSON.parse(readFileSync(p.referenceJson, "utf8")) as Reference;
  const L = ref.look;
  const bg = overrides.bg ?? L.bg;
  // The ink is whichever of body text and title color reads strongest: some sites set their
  // paragraphs in a muted gray, which is our `muted`, not our `text`.
  const inks = [L.ink, L.headingInk].filter((c): c is string => c !== null);
  const text = overrides.text ?? inks.sort((a, b) => contrast(b, bg) - contrast(a, bg))[0] ?? L.ink;
  const theme = isLight(bg) ? "light" : "dark";
  const heading = overrides.heading
    ? { family: overrides.heading.family, found: overrides.heading.family, swapped: false }
    : L.heading
      ? await faceFor(L.heading.family)
      : null;
  const body = overrides.textFace
    ? { family: overrides.textFace, found: overrides.textFace, swapped: false }
    : await faceFor(L.text);
  if (overrides.heading && !(await onGoogle(overrides.heading.family)))
    return { error: `"${overrides.heading.family}" is not on Google Fonts.` };
  if (overrides.textFace && !(await onGoogle(overrides.textFace)))
    return { error: `"${overrides.textFace}" is not on Google Fonts.` };
  const weight = Math.min(
    900,
    Math.max(100, Math.round((overrides.heading?.weight ?? L.heading?.weight ?? 600) / 100) * 100),
  );
  const measuredRadius = overrides.radius ?? L.radius.card;
  const radius =
    measuredRadius === null ? undefined : Math.min(32, Math.max(0, Math.round(measuredRadius)));
  const input: BrandInput = {
    color: overrides.color ?? L.accent.color,
    palette: { [theme]: { bg, text } },
    fonts: {
      ...(heading && { heading: { family: heading.family, weight } }),
      text: { family: body.family },
    },
    ...(radius !== undefined && { radius }),
  };
  const invalid = checkBrandInput(input);
  if (invalid.length > 0) return { error: invalid.join(" ") };
  const kit = deriveKit(input, ours);
  const misses = checkKit(kit);
  if (misses.length > 0) return { error: `The brand doesn't pass: ${misses.join(" ")}` };

  const other = theme === "light" ? "dark" : "light";
  const shift = brandShift(input.color, { dark: kit.dark as never, light: kit.light as never });
  const notes: string[] = [];
  const source = (what: string, value: string, from: string) => ({ what, value, from });
  const sources = [
    source("Background", bg, overrides.bg ? "your correction" : "most of the first three screens"),
    source(
      "Text",
      text,
      overrides.text ? "your correction" : "body and title text, the stronger one",
    ),
    source("Accent", input.color, overrides.color ? "your correction" : L.accent.from),
    ...(heading
      ? [
          source(
            "Title face",
            `${heading.family} ${String(weight)}`,
            overrides.heading ? "your correction" : (L.heading?.where ?? "title"),
          ),
        ]
      : []),
    source("Text face", body.family, overrides.textFace ? "your correction" : "the paragraphs"),
    ...(radius !== undefined
      ? [
          source(
            "Card corner",
            `${String(radius)}px`,
            overrides.radius !== undefined
              ? "your correction"
              : "boxes with their own ground or border",
          ),
        ]
      : []),
  ];
  if (heading?.swapped)
    notes.push(
      `The site's title face "${heading.found}" isn't on Google Fonts; ${heading.family} is the closest. A file of the real face can replace it.`,
    );
  if (body.swapped)
    notes.push(
      `The site's text face "${body.found}" isn't on Google Fonts; ${body.family} is the closest.`,
    );
  const neutral = kit.dark.accent === kit.dark.text && kit.light.accent === kit.light.text;
  if (neutral)
    notes.push(
      `The accent ${input.color} is a neutral button, so in each theme it is the text color, as ours is.`,
    );
  else
    for (const t of ["dark", "light"] as const) {
      if (shift[t] > 0.005)
        notes.push(
          `In ${t}, the accent goes from ${input.color} to ${kit[t].accent ?? ""} so it reads at 4.5:1 as text.`,
        );
    }
  if (kit[theme].text !== text.toLowerCase())
    notes.push(`The text goes from ${text} to ${kit[theme].text ?? ""} to read on every surface.`);
  notes.push(
    `The site is ${theme}; its ${other} theme is derived in the same hues: ${kit[other].bg ?? ""} ground, ${kit[other].text ?? ""} text.`,
  );
  if (L.radius.pill)
    notes.push("The site's buttons are pills; ours keep their own corner, scaled.");
  if (measuredRadius !== null && radius !== measuredRadius)
    notes.push(`The card corner was ${String(measuredRadius)}px; it is kept within 0 to 32.`);
  if (!L.logo) notes.push("No logo was found in the page header.");

  mkdirSync(p.dir, { recursive: true });
  const draft = JSON.stringify(input, null, 2) + "\n";
  writeWhole(p.draft, draft);
  writeWhole(
    p.card,
    cardHtml(name, ref, input, kit, theme, sources, notes, ctx.command(`confirm-brand ${name}`)),
  );
  await ctx.screenshot(p.card, p.cardPng);
  const proposal: Proposal = { hash: hashOf(draft), at: new Date().toISOString(), from: ref.url };
  writeWhole(p.proposal, JSON.stringify(proposal, null, 2) + "\n");
  return {
    brand: input,
    sources,
    notes,
    card: p.card,
    image: p.cardPng,
    next: `Show the person the card (${p.card}). They confirm it with: ${ctx.command(`confirm-brand ${name}`)}. To change something, call propose_brand again with overrides. Until it's confirmed, a storyboard can't use "brand": "${name}".`,
  };
}

/**
 * Proposes the brand and asks the person to confirm it, through their client. Where the client
 * can't ask, the person confirms it with the command the card names.
 */
export async function proposeAndAsk(
  ctx: ToolContext,
  name: string,
  overrides: BrandOverrides,
  person: Person,
) {
  const r = await proposeBrand(ctx, name, overrides);
  if ("error" in r) return r;
  ctx.open?.(r.card);
  const answer = await person.ask(
    `Confirm the brand "${name}"? Look at its card first: ${r.card}`,
    r.card,
  );
  if (answer === "unreachable") return r;
  if (answer === "no") {
    return {
      ...r,
      confirmed: false,
      next: "The person didn't confirm it. Ask them what to change and call propose_brand again with overrides.",
    };
  }
  const c = await confirmBrand(ctx, name, person.who);
  return {
    ...r,
    confirmed: c.ok,
    next: c.ok ? `Confirmed: a storyboard can use "brand": "${name}".` : c.message,
  };
}

// ── Confirming (a person, never the agent) ──────────────────────────────────────

/** Saves the proposed brand into the brand kit. Refused if the card was made for another draft. */
export async function confirmBrand(ctx: ToolContext, name: string, by: string) {
  const p = brandPaths(ctx, name);
  if (!existsSync(p.draft) || !existsSync(p.proposal)) {
    return { ok: false, message: `There is no proposed brand "${name}".` };
  }
  const draft = readFileSync(p.draft, "utf8");
  const proposal = JSON.parse(readFileSync(p.proposal, "utf8")) as Proposal;
  if (proposal.hash !== hashOf(draft)) {
    return { ok: false, message: "The draft changed after its card was made: propose it again." };
  }
  const input = JSON.parse(draft) as BrandInput;
  const saved = { ...input, note: `From ${proposal.from}, confirmed by ${by}.` };
  mkdirSync(ctx.brandsDir, { recursive: true });
  const sealedBrand = { ...saved, seal: seal(brandStatement(name, saved)) };
  writeWhole(p.confirmed, JSON.stringify(sealedBrand, null, 2) + "\n");
  await ctx.installBrand();
  const confirmation: Confirmation = { hash: proposal.hash, at: new Date().toISOString(), by };
  writeWhole(join(p.dir, "confirmation.json"), JSON.stringify(confirmation, null, 2) + "\n");
  return { ok: true, message: `Brand "${name}" confirmed by ${by}. Card: ${p.card}` };
}

/** What a brand's seal vouches for: a person confirmed exactly this brand under this name. */
const brandStatement = (name: string, brand: object) =>
  `brand:${name}:${createHash("sha256").update(JSON.stringify(brand)).digest("hex")}`;

/**
 * Brands confirmed since this process started: a long-running server imported the kit before
 * they existed. Reads the brand files and adds any it doesn't know.
 */
export function syncBrands(ctx: ToolContext): void {
  if (!existsSync(ctx.brandsDir)) return;
  for (const file of readdirSync(ctx.brandsDir)) {
    const name = file.replace(/\.json$/, "");
    if (!file.endsWith(".json") || name in brands) continue;
    const { seal: mark, ...raw } = JSON.parse(
      readFileSync(join(ctx.brandsDir, file), "utf8"),
    ) as BrandInput & { note?: string; seal?: string };
    // Only a brand a person confirmed: one written into the folder by hand isn't loaded.
    if (!sealed(brandStatement(name, raw), mark)) continue;
    if (checkBrandInput(raw).length > 0) continue;
    const kit = deriveKit(raw, ours);
    addBrand(name, { color: raw.color, ...(raw.note && { note: raw.note }), ...kit });
  }
}

// ── The card ────────────────────────────────────────────────────────────────────

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );

function cardHtml(
  name: string,
  ref: Reference,
  input: BrandInput,
  kit: BrandKit,
  siteTheme: "dark" | "light",
  sources: { what: string; value: string; from: string }[],
  notes: string[],
  confirm: string,
): string {
  const faces = [input.fonts?.heading?.family, input.fonts?.text?.family].filter(
    (f): f is string => f !== undefined,
  );
  const google = faces.length
    ? `<link href="https://fonts.googleapis.com/css2?${faces.map((f) => `family=${f.replace(/ /g, "+")}:wght@400;500;600;700`).join("&")}&display=swap" rel="stylesheet">`
    : "";
  const k = (input.radius ?? BASE_RADIUS) / BASE_RADIUS;
  const head = input.fonts?.heading;
  const headline = ref.content.hero.headline ?? ref.title;
  const sub = ref.content.hero.subheadline ?? ref.content.description ?? "";
  const cta = ref.content.hero.ctas[0] ?? "Get started";
  const section = ref.content.sections[0];
  const logo =
    ref.look.logo && ref.look.logo.endsWith(".svg")
      ? readFileSync(ref.look.logo, "utf8")
      : ref.look.logo
        ? `<img src="${esc(pathToFileURL(ref.look.logo).href)}" alt="" style="height:28px">`
        : "";
  const panel = (t: "dark" | "light") => {
    const c = kit[t];
    const v = (key: string) => c[key] ?? ours[t][key] ?? "";
    const sw = ["bg", "surface", "text", "muted", "accent", "onAccent"]
      .map(
        (key) =>
          `<div class="sw"><i style="background:${v(key)}"></i><span>${key}</span><code>${v(key).slice(0, 7)}</code></div>`,
      )
      .join("");
    return `<section class="panel" style="background:${v("bg")};color:${v("text")}">
      <div class="label" style="color:${v("muted")}">${t}${t === siteTheme ? ", as on the site" : ", derived"}</div>
      ${t === siteTheme && logo ? `<div class="logo">${logo}</div>` : ""}
      <h2 style="font-family:'${head?.family ?? "Inter"}';font-weight:${String(head?.weight ?? 600)}">${esc(headline)}</h2>
      <p style="color:${v("muted")}">${esc(sub).slice(0, 180)}</p>
      <div class="row"><span class="btn" style="background:${v("accent")};color:${v("onAccent")};border-radius:${String(8 * k)}px">${esc(cta)}</span>
      <span class="ghost" style="border-color:${v("borderStrong")};border-radius:${String(8 * k)}px">Learn more</span></div>
      ${section ? `<div class="card" style="background:${v("surface")};border-color:${v("border")};border-radius:${String(12 * k)}px"><b style="font-family:'${head?.family ?? "Inter"}';font-weight:${String(head?.weight ?? 600)}">${esc(section.heading).slice(0, 70)}</b><p style="color:${v("muted")}">${esc(section.text ?? section.items.join(", ")).slice(0, 140)}</p><code style="color:${v("codeFunction")}">render(frame)</code></div>` : ""}
      <div class="sws">${sw}</div>
    </section>`;
  };
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Brand card: ${esc(name)}</title>
<link href="https://fonts.googleapis.com/css2?family=Funnel+Display:wght@600&family=Geist:wght@400;500&family=Geist+Mono&display=swap" rel="stylesheet">${google}
<style>
*{box-sizing:border-box}body{margin:0;background:#f7f6f2;color:#161614;font:15px/1.55 Geist,sans-serif;padding:40px}
h1{font:600 30px/1.1 "Funnel Display",sans-serif;letter-spacing:-.02em;margin:0}
.top{display:flex;justify-content:space-between;align-items:end;gap:24px;margin-bottom:24px}.top p{margin:6px 0 0;color:#5f5e58}
.cmd{font:13px "Geist Mono",monospace;background:#fff;border:1px solid #16161414;border-radius:10px;padding:10px 14px;white-space:nowrap}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.panel{border-radius:18px;padding:28px;font-family:'${input.fonts?.text?.family ?? "Inter"}',sans-serif;border:1px solid #16161414;min-height:520px}
.label{font-size:12px;margin-bottom:18px}.logo{margin-bottom:20px;max-height:36px;overflow:hidden}.logo svg{max-height:32px;width:auto}
.panel h2{font-size:40px;line-height:1.05;letter-spacing:-.02em;margin:0 0 12px;max-width:16ch}
.panel p{margin:0 0 18px;max-width:46ch}
.row{display:flex;gap:10px;margin-bottom:22px}.btn,.ghost{font-weight:600;font-size:14px;padding:10px 16px}.ghost{border:1px solid}
.card{border:1px solid;padding:18px;margin-bottom:22px}.card b{font-size:20px;display:block;margin-bottom:6px}.card p{margin:0 0 10px;font-size:14px}
.card code,.sw code{font-family:"Geist Mono",monospace;font-size:12px}
.sws{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.sw{display:grid;grid-template-columns:28px 1fr;column-gap:8px;font-size:12px;align-items:center}
.sw i{grid-row:span 2;width:28px;height:28px;border-radius:8px;border:1px solid #8884}.sw code{opacity:.7}
.side{display:grid;grid-template-columns:1.2fr 1fr;gap:16px;margin-top:16px}
.box{background:#fff;border:1px solid #16161414;border-radius:18px;padding:22px}.box h3{font:600 17px "Funnel Display",sans-serif;margin:0 0 10px}
table{width:100%;border-collapse:collapse;font-size:14px}td{padding:8px 0;border-top:1px solid #16161412;vertical-align:top}td:first-child{color:#5f5e58;width:120px}td:last-child{color:#5f5e58}
ul{margin:0;padding-left:18px}li{margin:6px 0}
</style></head><body>
<div class="top"><div><h1>Brand card: ${esc(name)}</h1><p>Read from ${esc(ref.url)}. The look is theirs; timing, camera and cuts stay ours.</p></div>
<div class="cmd">${esc(confirm)}</div></div>
<div class="grid">${panel(siteTheme)}${panel(siteTheme === "light" ? "dark" : "light")}</div>
<div class="side"><div class="box"><h3>Where each value came from</h3><table>${sources.map((s) => `<tr><td>${esc(s.what)}</td><td><code>${esc(s.value)}</code></td><td>${esc(s.from)}</td></tr>`).join("")}</table></div>
<div class="box"><h3>What we changed</h3><ul>${notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div></div>
</body></html>
`;
}
