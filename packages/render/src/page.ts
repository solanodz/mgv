// What our own pages share: the Look page and the proposal page are one family, in the library's
// tokens and faces.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export const esc = (t: string) =>
  t
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** Our faces, served by the bundle, copied next to a page so it reads as ours offline. */
const FACES = [
  "funnel-display-latin-700-normal.woff2",
  "satoshi-400.woff2",
  "satoshi-500.woff2",
  "geist-mono-latin-400-normal.woff2",
];

/** Copies our faces from the bundle to `outDir`/fonts. False when the bundle doesn't have them. */
export function copyFaces(serveUrl: string, outDir: string): boolean {
  const fonts = join(serveUrl, "public", "fonts");
  if (!FACES.every((f) => existsSync(join(fonts, f)))) return false;
  mkdirSync(join(outDir, "fonts"), { recursive: true });
  for (const f of FACES) copyFileSync(join(fonts, f), join(outDir, "fonts", f));
  return true;
}

/** The faces' rules, when they sit next to the page, and the tokens every page starts from. */
export const baseCss = (faces: boolean) => `${
  faces
    ? `@font-face { font-family: "Funnel Display"; font-weight: 700; src: url("fonts/funnel-display-latin-700-normal.woff2") format("woff2"); }
      @font-face { font-family: "Satoshi"; font-weight: 400; src: url("fonts/satoshi-400.woff2") format("woff2"); }
      @font-face { font-family: "Satoshi"; font-weight: 500; src: url("fonts/satoshi-500.woff2") format("woff2"); }
      @font-face { font-family: "Geist Mono"; font-weight: 400; src: url("fonts/geist-mono-latin-400-normal.woff2") format("woff2"); }`
    : ""
}
  :root { color-scheme: dark; --bg: #0e0e0c; --surface: #181816; --border: #2e2e2a; --text: #f2f1ec; --muted: #a3a29b; --danger: #ff6b5e;
    --sans: "Satoshi", system-ui, sans-serif; --display: "Funnel Display", "Satoshi", system-ui, sans-serif; --mono: "Geist Mono", ui-monospace, monospace; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); font: 400 15px/1.55 var(--sans); -webkit-font-smoothing: antialiased; }
  main { max-width: 1120px; margin: 0 auto; padding: 64px 24px 120px; }
  h1 { font: 700 44px/1.05 var(--display); letter-spacing: -0.03em; margin: 0; }
  h2 { font: 700 24px/1.15 var(--display); letter-spacing: -0.02em; margin: 0; }
  h3 { font: 400 12px/1.4 var(--mono); letter-spacing: 0.04em; text-transform: uppercase; margin: 0; }
  p { margin: 0; }
  .concept { font-size: 20px; line-height: 1.4; max-width: 46ch; margin-top: 16px; text-wrap: balance; }
  .meta, .time, .note, summary, figcaption small, code { font: 400 12px/1.5 var(--mono); color: var(--muted); }
  .meta { margin-top: 16px; }
  .status { margin-top: 8px; font: 400 12px/1.5 var(--mono); color: var(--muted); }
  .status.bad { color: var(--danger); }
  .read { margin-top: 56px; } .read h3 { color: var(--muted); }
  .read dl { margin: 16px 0 0; max-width: 84ch; display: grid; grid-template-columns: 148px minmax(0, 1fr); gap: 8px 24px; }
  .read dt { font: 400 12px/1.9 var(--mono); color: var(--muted); } .read dd { margin: 0; text-wrap: pretty; }
  .note { margin-top: 12px; max-width: 70ch; }
  details { margin-top: 20px; } summary { cursor: pointer; width: fit-content; }
  summary:hover { color: var(--text); }`;

/** What was read in the page, as the block both pages show. */
export const readBlock = (title: string, read: { label: string; text: string }[] | undefined) =>
  read?.length
    ? `<section class="read"><h3>${esc(title)}</h3><dl>${read.map((r) => `<dt>${esc(r.label)}</dt><dd>${esc(r.text)}</dd>`).join("")}</dl></section>`
    : "";
