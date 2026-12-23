// The extraction board: everything extract() found, on one page in our own look. Writes
// board.html next to dna.json and a full-length board.png.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Dna } from "./extract.js";
import { screenshot } from "./reader.js";

const esc = (s: string | number | null | undefined) =>
  String(s ?? "").replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c,
  );
const ms = (n: number) => `${String(Math.round(n))}ms`;

export function boardHtml(dna: Dna): string {
  const fontCss = dna.fonts
    .map(
      (f) =>
        `@font-face{font-family:"${f.family}";font-weight:${f.weight};font-style:${f.style};${f.unicodeRange ? `unicode-range:${f.unicodeRange};` : ""}src:url("${f.file}");font-display:block}`,
    )
    .join("\n");
  const swatch = (c: string, label: string, sub: string) =>
    `<div class="sw"><i style="background:${esc(c.split("/")[0])};opacity:${esc(c.split("/")[1] ?? 1)}"></i><b>${esc(label)}</b><small>${esc(sub)}</small></div>`;
  const totalArea = dna.colors.backgrounds.reduce((s, b) => s + b.area, 0) || 1;
  const totalInk = dna.colors.text.reduce((s, b) => s + b.chars, 0) || 1;
  const libs = Object.entries(dna.libs)
    .filter(([, v]) => v === true || (typeof v === "number" && v > 0))
    .map(
      ([k, v]) =>
        `<span class="chip">${esc(k)}${typeof v === "number" ? ` ${String(v)}` : ""}</span>`,
    )
    .join("");
  const c = dna.content;
  const section = (title: string, note: string, body: string) =>
    `<section><div class="sh"><h2>${esc(title)}</h2><p>${esc(note)}</p></div>${body}</section>`;

  const colors = section(
    "Color",
    "Grounds by the area they cover, inks by the characters set in them, gradients as drawn.",
    `<h3>Grounds</h3><div class="sws">${dna.colors.backgrounds.map((b) => swatch(b.color, b.color, `${String(Math.round((b.area / totalArea) * 100))}% of area`)).join("")}</div>
     <h3>Ink</h3><div class="sws">${dna.colors.text.map((t) => swatch(t.color, t.color, `${String(Math.round((t.chars / totalInk) * 100))}% of text`)).join("")}</div>
     ${dna.colors.gradients.length ? `<h3>Gradients</h3><div class="grads">${dna.colors.gradients.map((g) => `<div><i style="background-image:${esc(g.css)}"></i><code>${esc(g.css.slice(0, 140))}</code></div>`).join("")}</div>` : ""}
     ${dna.colors.borders.length ? `<h3>Borders</h3><div class="list">${dna.colors.borders.map((b) => `<code>${esc(b.border)} ×${String(b.count)}</code>`).join("")}</div>` : ""}`,
  );

  const type = section(
    "Type",
    `${String(dna.fonts.length)} font files downloaded: specimens below are set in the page's own faces.`,
    `<div class="type">${dna.type
      .slice(0, 14)
      .map(
        (
          t,
        ) => `<div class="spec"><div class="sample" style="font-family:'${esc(t.family)}';font-size:${String(Math.min(t.size, 72))}px;font-weight:${String(t.weight)};letter-spacing:${esc(t.letterSpacing === "normal" ? "normal" : t.letterSpacing)};text-transform:${esc(t.transform)};font-style:${esc(t.style)}">${esc(t.sample || "Aa")}</div>
        <small>${esc(t.family)} · ${String(t.size)}px · ${String(t.weight)} · lh ${esc(t.lineHeight)} · ls ${esc(t.letterSpacing)}${t.transform !== "none" ? ` · ${esc(t.transform)}` : ""} · &lt;${esc(t.tag)}&gt;</small></div>`,
      )
      .join("")}</div>
     <div class="list">${[...new Set(dna.fonts.map((f) => `<code>${esc(f.family)} ${esc(f.weight)} ${esc(f.style)}</code>`))].join("")}</div>`,
  );

  const shape = section(
    "Shape and depth",
    "Corners by how often they appear, shadows and effects as drawn.",
    `<div class="row">${dna.radii.map((r) => `<div class="rad"><i style="border-radius:${r.radius === "pill" ? "999px" : esc(r.radius)}"></i><b>${esc(r.radius)}</b><small>×${String(r.count)}</small></div>`).join("")}</div>
     <div class="row">${dna.shadows.map((s) => `<div class="shadow"><i style="box-shadow:${esc(s.shadow)}"></i><code>${esc(s.shadow.slice(0, 90))}</code></div>`).join("")}</div>
     ${dna.effects.length ? `<div class="list">${dna.effects.map((e) => `<code>${esc(e.effect)} ×${String(e.count)}</code>`).join("")}</div>` : ""}`,
  );

  const m = dna.motion;
  const motion = section(
    "Motion",
    "What moved while the page loaded and scrolled, where hidden things start, what hover changes, and the curves the CSS uses.",
    `<div class="cols">
      <div><h3>Reveals on scroll</h3>${
        m.reveals.length
          ? m.reveals
              .map((r) => {
                const x = r as unknown as {
                  from: Record<string, string>;
                  to: Record<string, string>;
                  count: number;
                };
                return `<div class="rv"><code>from ${esc(
                  Object.entries(x.from)
                    .filter(([k, v]) => v !== x.to[k])
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(", "),
                )}</code><small>×${String(x.count)}</small></div>`;
              })
              .join("")
          : "<p class='muted'>None found.</p>"
      }
      <h3>Hover</h3>${
        m.hovers.length
          ? m.hovers
              .map(
                (h) =>
                  `<div class="rv"><b>${esc(h.component)}</b><code>${esc(
                    Object.entries(h.hover ?? {})
                      .map(([k, v]) => `${k}: ${v.from} → ${v.to}`)
                      .join("; ")
                      .slice(0, 300),
                  )}</code></div>`,
              )
              .join("")
          : "<p class='muted'>None found.</p>"
      }</div>
      <div><h3>Easings in the CSS</h3><div class="list">${m.easings.map((e) => `<code>${esc(e.value)} ×${String(e.count)}</code>`).join("")}</div>
      <h3>Durations</h3><div class="list">${m.durations.map((e) => `<code>${esc(e.value)} ×${String(e.count)}</code>`).join("")}</div>
      <h3>Keyframes</h3><div class="list">${m.keyframes.map((k) => `<code>${esc(k.name)}</code>`).join("")}</div></div>
    </div>
    <h3>Running animations</h3><table>${m.running
      .slice(0, 24)
      .map(
        (a) =>
          `<tr><td>${esc(a.type)}</td><td>${esc(a.name)}</td><td><code>${esc(a.target)}</code></td><td>${ms(a.duration)}${a.delay ? ` +${ms(a.delay)}` : ""}</td><td><code>${esc(a.easing)}</code></td><td>${esc(a.iterations)}</td><td><code>${esc(
            a.keyframes
              .map((f) =>
                Object.entries(f)
                  .filter(([k]) => k !== "offset" && k !== "easing")
                  .map(([k, v]) => `${k}:${String(v)}`)
                  .join(" "),
              )
              .join(" → ")
              .slice(0, 120),
          )}</code></td></tr>`,
      )
      .join("")}</table>`,
  );

  const comps = section(
    "Components",
    "The page's own parts, each captured as an image and as standalone HTML that renders the same outside the page.",
    `<div class="comps">${dna.components
      .filter((x) => x.png)
      .map(
        (x) =>
          `<figure><div class="frame"><img src="${esc(x.png)}"></div><figcaption><b>${esc(x.kind)}</b> ${x.html ? "<span class='chip'>html</span>" : ""}${x.hover ? "<span class='chip'>hover</span>" : ""}<small>${esc(x.text.slice(0, 60))}</small></figcaption></figure>`,
      )
      .join("")}</div>`,
  );

  const media = section(
    "Media",
    `${String(dna.media.images.length)} images, ${String(dna.media.backgrounds.length)} backgrounds, ${String(dna.media.svgs.length)} svgs, ${String(dna.media.videos.length)} videos.`,
    `<div class="imgs">${[
      ...dna.media.images.map((i) => i.file),
      ...dna.media.backgrounds.map((b) => b.file),
    ]
      .slice(0, 24)
      .map((f) => `<div><img src="${esc(f)}"></div>`)
      .join("")}</div>
     <div class="svgs">${dna.media.svgs
       .slice(0, 48)
       .map((s) => `<div><img src="${esc(s.file)}"></div>`)
       .join("")}</div>
     ${dna.media.videos.length ? `<div class="list">${dna.media.videos.map((v) => `<code>${esc(v.file ?? v.src)} ${v.autoplay ? "autoplay" : ""} ${v.loop ? "loop" : ""}</code>`).join("")}</div>` : ""}`,
  );

  const screens = section(
    "Sections",
    "The page top to bottom, band by band.",
    `<div class="screens">${dna.screens.map((s) => `<figure><img src="${esc(s.file)}"><figcaption>${esc(s.heading)}</figcaption></figure>`).join("")}</div>`,
  );

  const copy = section(
    "Content",
    "The page's words, each with where it was found.",
    `<div class="copy"><h3>${esc(c.hero.headline)}</h3><p>${esc(c.hero.subheadline ?? c.description)}</p><div class="list">${c.hero.ctas.map((t) => `<code>${esc(t)}</code>`).join("")}</div>
     <ol>${c.sections.map((s) => `<li><b>${esc(s.heading)}</b> ${esc(s.text ?? "")}</li>`).join("")}</ol>
     ${c.figures.length ? `<div class="list">${c.figures.map((f) => `<code>${esc(f.value)} ${esc(f.label)}</code>`).join("")}</div>` : ""}
     ${c.quotes.map((q) => `<blockquote>${esc(q.text.slice(0, 220))}</blockquote>`).join("")}</div>`,
  );

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Extraction: ${esc(dna.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Funnel+Display:wght@600&family=Geist:wght@400;500&family=Geist+Mono&display=swap" rel="stylesheet">
<style>${fontCss}
*{box-sizing:border-box}body{margin:0;background:#f7f6f2;color:#161614;font:14px/1.5 Geist,sans-serif;padding:48px;max-width:1600px}
h1{font:600 34px/1.1 "Funnel Display",sans-serif;letter-spacing:-.02em;margin:0}h2{font:600 22px/1.2 "Funnel Display",sans-serif;margin:0}h3{font:500 13px Geist;color:#5f5e58;margin:22px 0 10px}
header{display:flex;justify-content:space-between;align-items:end;gap:24px;margin-bottom:28px}header p{margin:6px 0 0;color:#5f5e58}
section{background:#fff;border:1px solid #16161414;border-radius:20px;padding:28px;margin-bottom:16px}.sh{display:flex;justify-content:space-between;gap:24px;align-items:baseline;margin-bottom:6px}.sh p{margin:0;color:#5f5e58;max-width:60ch;text-align:right}
code{font:12px "Geist Mono",monospace}small{color:#5f5e58;font-size:12px}.muted{color:#5f5e58}
.chip{display:inline-block;font:12px "Geist Mono";border:1px solid #16161420;border-radius:999px;padding:2px 9px;margin:2px}
.sws{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}.sw{display:grid;grid-template-columns:40px 1fr;column-gap:10px;align-items:center}.sw i{grid-row:span 2;width:40px;height:40px;border-radius:10px;border:1px solid #16161420}.sw b{font:500 13px "Geist Mono"}
.grads{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}.grads i{display:block;height:90px;border-radius:12px;border:1px solid #16161414;margin-bottom:6px}
.list{display:flex;flex-wrap:wrap;gap:6px}.list code{background:#f3f2ee;border-radius:8px;padding:4px 8px}
.type .spec{border-top:1px solid #16161412;padding:14px 0}.sample{line-height:1.1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;margin-bottom:6px}
.row{display:flex;flex-wrap:wrap;gap:18px;margin:12px 0}.rad{text-align:center}.rad i{display:block;width:64px;height:64px;background:#ecebe6;border:1px solid #16161420;margin-bottom:6px}.rad b{display:block;font:12px "Geist Mono"}
.shadow{width:200px}.shadow i{display:block;height:80px;border-radius:12px;background:#fff;margin:14px 10px 12px}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:28px}.rv{margin-bottom:8px}.rv b{display:block;font-size:12px}
table{width:100%;border-collapse:collapse;font-size:12px}td{border-top:1px solid #16161412;padding:6px 8px 6px 0;vertical-align:top}
.comps{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}figure{margin:0}.frame{background:repeating-conic-gradient(#efeee9 0 25%,#f7f6f2 0 50%) 0 0/16px 16px;border-radius:12px;padding:16px;display:grid;place-items:center;min-height:120px}.frame img{max-width:100%;max-height:340px}figcaption{margin-top:8px}figcaption small{display:block}
.imgs{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.imgs div{background:#f3f2ee;border-radius:10px;height:120px;display:grid;place-items:center;overflow:hidden}.imgs img{max-width:100%;max-height:120px;object-fit:contain}
.svgs{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:8px;margin-top:14px}.svgs div{background:#d9d8d2;border-radius:10px;height:64px;display:grid;place-items:center;padding:10px}.svgs img{max-width:100%;max-height:44px}
.screens{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.screens img{width:100%;border-radius:10px;border:1px solid #16161414}
.copy h3{font:600 26px "Funnel Display";color:#161614}.copy ol{padding-left:18px}.copy li{margin:5px 0}blockquote{margin:10px 0;padding-left:14px;border-left:2px solid #16161420;color:#5f5e58}
</style></head><body>
<header><div><h1>Extraction: ${esc(dna.title)}</h1><p>${esc(dna.url)} · ${String(Math.round(dna.pageHeight))}px long · ${String(dna.components.length)} components · ${String(dna.motion.running.length)} animations</p></div><div>${libs}</div></header>
${colors}${type}${shape}${motion}${comps}${media}${screens}${copy}
</body></html>
`;
}

/** Writes board.html in the extraction folder and its full-length screenshot, board.png. */
export async function board(dna: Dna, dir: string): Promise<string> {
  const html = join(dir, "board.html");
  writeFileSync(html, boardHtml(dna));
  const png = join(dir, "board.png");
  await screenshot(html, png);
  return png;
}
