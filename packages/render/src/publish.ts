// Where the film will be published, on the draft's page: one app, several or none, as the person
// says, and over the film a light guide of what they cover. The guide is only here: it isn't in
// the draft's file nor in the final video.
import {
  PUBLISH_APP_IDS,
  knownApps,
  publishApps,
  safeAreaFor,
  type PublishAppId,
  type SafeArea,
} from "@repo/tokens";
import { esc } from "./page.js";

export const publishCss = `
  .bar .goes { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; margin-left: 4px; padding: 0 12px; border: 1px solid var(--line); white-space: nowrap; } .bar .goes svg { width: 12px; height: 12px; }
  .where { position: fixed; inset: var(--y, 60px) auto auto var(--x, 12px); margin: 0; width: 320px; max-width: 100vw; padding: 16px; border: 0; border-radius: 14px; background: #1c1c19; color: var(--text); box-shadow: 0 0 0 1px #3a3a35, 0 2px 6px rgb(0 0 0 / 0.25), 0 18px 48px rgb(0 0 0 / 0.42); }
  .where h2 { font-size: 15px; line-height: 1.3; } .where p { margin-top: 4px; font-size: 13px; line-height: 1.45; color: var(--muted); }
  .where ul { list-style: none; margin: 10px -8px; padding: 0; } .where label { display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 0 8px; border-radius: 8px; font-size: 14px; cursor: pointer; }
  .where input { flex: none; width: 18px; height: 18px; margin: 0; accent-color: var(--pick); cursor: pointer; } .where .see { margin: 0 -8px; } .where .see:has(:disabled) { color: var(--muted); cursor: default; }
  .covers { position: absolute; inset: 0; pointer-events: none; overflow: hidden; border-radius: 8px; } .covers svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .covers path { fill: rgb(10 12 20 / 0.42); fill-rule: evenodd; stroke: none; } .covers path + path { fill: none; stroke: rgb(255 255 255 / 0.75); stroke-width: 1px; stroke-dasharray: 4 4; vector-effect: non-scaling-stroke; }
  .covers span { position: absolute; padding: 0 8px; color: #fff; font: 500 11px/1.3 var(--sans); text-shadow: 0 1px 3px rgb(0 0 0 / 0.8); }
  @media (hover: hover) { .where label:hover:not(:has(:disabled)) { background: #262622; } }
  @media (max-width: 819px) { .bar h1 { min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .bar { gap: 6px; } .tool .bar > :is(.goes, .caps, .see-rest) { margin-left: 0; min-height: 44px; padding: 0 10px; } .covers { border-radius: 0; }
    .where { inset: auto 0 0; width: 100%; border-radius: 16px 16px 0 0; padding-bottom: calc(16px + env(safe-area-inset-bottom)); } .where label { min-height: 48px; font-size: 16px; } .where::backdrop { background: rgb(0 0 0 / 0.4); } }`;

/** The control, for the bar, and what it opens. */
export const publishHtml = () => ({
  button: `<button type="button" class="goes" popovertarget="where" hidden><span>Publish to</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg></button>`,
  panel: `<div class="where" id="where" popover role="dialog" aria-label="Where you will publish it">
    <h2>Where will you publish it?</h2><p>Optional. Apps cover part of the film with their buttons and text.</p>
    <ul>${PUBLISH_APP_IDS.map((id) => `<li><label><input type="checkbox" value="${id}">${esc(publishApps[id].name)}</label></li>`).join("")}</ul>
    <label class="see"><input type="checkbox" class="seen">Show what they cover</label>
    <p>Approximate, and only on this page. An app can cover less or more on each phone.</p>
  </div>`,
});

/** Every choice there is, and the space it leaves. */
export function areasFor(width: number, height: number): Record<string, SafeArea> {
  const sets = PUBLISH_APP_IDS.reduce<PublishAppId[][]>(
    (all, id) => [...all, ...all.map((s) => [...s, id])],
    [[]],
  );
  return Object.fromEntries(sets.map((s) => [s.join(), safeAreaFor(s, width, height)]));
}

/** Runs inside the notes' script, on what it has: the film, the notes and how they are sent. */
export const publishScript = (i: {
  name: string;
  apps: string[];
  width: number;
  height: number;
}) => `
    // ── Where it will be published: theirs to say or not, and kept until it is sent.
    const AREAS = ${JSON.stringify(areasFor(i.width, i.height))};
    const goes = tool.querySelector(".goes"), where = tool.querySelector(".where"), boxes = [...where.querySelectorAll("li input")], seen = where.querySelector(".seen");
    const WHERE = "mgv-publish-" + ${JSON.stringify(i.name).replaceAll("<", "\\u003c")}, HIDE = "mgv-covers-off";
    let toldApps = ${JSON.stringify(knownApps(i.apps))}, apps = toldApps, covers = null;
    try { const kept = JSON.parse(sessionStorage.getItem(WHERE)); if (Array.isArray(kept) && AREAS[kept.join()]) apps = kept; } catch {}
    try { seen.checked = sessionStorage.getItem(HIDE) !== "1"; } catch { seen.checked = true; }
    newApps = () => (apps.join() === toldApps.join() ? null : apps);
    const drawCovers = () => {
      if (covers) covers.remove();
      covers = null;
      if (!apps.length || !seen.checked) return;
      const { top, right, bottom, left, buttons } = AREAS[apps.join()], low = H - bottom, edge = W - right;
      const step = buttons && buttons.from < low ? [W - buttons.width, buttons.from] : null;
      const free = "M" + left + " " + top + "H" + edge + (step ? "V" + step[1] + "H" + step[0] : "") + "V" + low + "H" + left + "Z";
      covers = el("div", "covers"); covers.setAttribute("aria-hidden", "true");
      covers.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none"><path d="M0 0H' + W + "V" + H + "H0Z" + free + '"/><path d="' + free + '"/></svg>';
      const label = (t, x, y, w) => { const s = el("span", "", t); s.style.left = x / W * 100 + "%"; s.style.top = y / H * 100 + "%"; if (w) { s.style.width = w / W * 100 + "%"; s.style.textAlign = "center"; s.style.padding = "0"; } covers.append(s); };
      label("Name and description", left, low + H * 0.015);
      label("Buttons", step ? step[0] : edge, step ? step[1] + H * 0.015 : low - H * 0.1, step ? buttons.width : right);
      // Right over the film, and under all that marks something on it.
      film.after(covers);
    };
    const showApps = () => {
      boxes.forEach((b) => { b.checked = apps.includes(b.value); b.disabled = busy; });
      seen.disabled = !apps.length;
      const names = AREAS[apps.join()].apps;
      goes.querySelector("span").textContent = !names.length ? "Publish to" : names.length === 1 ? names[0] : names.length + " apps";
      goes.setAttribute("aria-label", names.length ? "Publish to " + names.join(", ") : "Where you will publish it");
      drawCovers();
    };
    boxes.forEach((b) => { b.onchange = () => {
      apps = boxes.filter((x) => x.checked).map((x) => x.value);
      try { if (newApps()) sessionStorage.setItem(WHERE, JSON.stringify(apps)); else sessionStorage.removeItem(WHERE); } catch {}
      showApps(); draw();
      say(!newApps() ? "" : apps.length ? "Send it to your agent: the next draft keeps captions and words out of what they cover." : "Send it to your agent: the next draft uses the whole frame.");
    }; });
    seen.onchange = () => { try { sessionStorage.setItem(HIDE, seen.checked ? "0" : "1"); } catch {} drawCovers(); };
    appsTaken = (list) => { toldApps = list; try { sessionStorage.removeItem(WHERE); } catch {} showApps(); };
    where.addEventListener("beforetoggle", (e) => {
      if (e.newState !== "open") return;
      leave(); film.pause();
      const r = goes.getBoundingClientRect();
      // Beside the film when there is room: what they cover is seen as it is picked. On a phone it is a sheet from below.
      where.style.setProperty("--y", r.bottom + 8 + "px"); where.style.setProperty("--x", Math.max(12, Math.min(r.left, stage.getBoundingClientRect().left - 332)) + "px");
    });
    // The film's own keys are not for what is in front of it.
    where.addEventListener("keydown", (e) => { if (e.key !== "Escape") e.stopPropagation(); });
    goes.hidden = false; showApps();
    // Sent from this page before a reload, or said in the chat since.
    if (location.protocol.startsWith("http")) fetch("draft", { cache: "no-store" }).then((r) => r.json()).then((now) => {
      if (!now || !Array.isArray(now.apps) || !AREAS[now.apps.join()]) return;
      const mine = newApps(); toldApps = now.apps; if (!mine) apps = toldApps; showApps(); draw();
    }).catch(() => {});`;
