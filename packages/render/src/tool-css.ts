// The draft and its notes in one screen: the film and its scenes on the left, the notes on the
// right, and nothing to scroll but the lists.
export const toolCss = `
  body:has(.tool:not(.aside)) { overflow: hidden; }
  .tool { --out: cubic-bezier(0.23, 1, 0.32, 1); --line: #2a2a26; --lift1: #1d1d1a; --pick: #1a6dff; display: grid; grid-template: 52px minmax(0, 1fr) / minmax(0, 1fr) 348px; height: 100dvh; }
  .tool.aside { display: block; height: auto; } .tool.aside > :not(.bar) { display: none; } .tool.aside .bar > :not(h1, p, .see-rest) { display: none; } .rest { padding-top: 24px; } .rest .read { margin-top: 0; } .rest > header h1 { display: none; }
  .tool ::selection { background: rgb(26 109 255 / 0.45); } .tool textarea, .tool input { caret-color: #6ea2ff; }
  .tool button { font: 500 13px/1 var(--sans); color: var(--text); background: none; border: 0; border-radius: 8px; cursor: pointer; transition: transform 140ms var(--out), background-color 120ms ease, color 120ms ease; } .tool button[hidden] { display: none !important; }
  .tool button:active:not(:disabled) { transform: scale(0.97); } .tool button:disabled { opacity: 0.4; cursor: default; }
  .tool :is(button, input, textarea):focus-visible { outline: 2px solid #6ea2ff; outline-offset: 2px; }
  .tool svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.500; stroke-linecap: round; stroke-linejoin: round; flex: none; }
  .tool .main { min-height: 36px; padding: 0 14px; background: var(--text); color: var(--bg); }

  .bar { grid-column: 1 / -1; display: flex; align-items: center; gap: 12px; padding: 0 12px 0 20px; border-bottom: 1px solid var(--line); }
  .bar h1 { font-size: 18px; letter-spacing: -0.02em; } .bar p { color: var(--muted); font-size: 13px; } .bar .see-rest { margin-left: 4px; padding: 0 10px; min-height: 32px; color: var(--muted); } .bar .caps { display: inline-flex; align-items: center; min-height: 32px; margin-left: 4px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; color: var(--text); font-size: 13px; text-decoration: none; } .bar .caps[hidden] { display: none; } .bar .caps:hover { border-color: var(--muted); } .bar .caps:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }

  .work { min-width: 0; min-height: 0; display: flex; flex-direction: column; justify-content: center; align-items: center; padding: 12px 20px 8px; }
  .tool .stage { flex: none; width: min(100%, calc((100dvh - 184px) * var(--ratio))); max-width: none; aspect-ratio: var(--ratio); }
  .tool .stage video { width: 100%; height: 100%; aspect-ratio: auto; max-width: none; border: 0; border-radius: 8px; } .tool .aim { border-radius: 8px; }
  .player[hidden] { display: none; } .tool .player { flex: none; display: grid; grid-template-columns: repeat(3, 36px) auto minmax(0, 1fr) repeat(3, auto); align-items: center; gap: 0 2px; width: 100%; height: 68px; padding-top: 6px; grid-template-rows: 38px 24px; }
  .tool .player button { min-width: 36px; min-height: 36px; padding: 0; display: inline-grid; place-items: center; } .tool .player [hidden] { display: none; }
  .toggle .go { fill: currentColor; } .toggle[data-on="true"] .go, .toggle:not([data-on="true"]) .halt { display: none; } .toggle .halt { stroke-width: 2.500; }
  .sound .off, .sound[data-off="true"] .wave { display: none; } .sound[data-off="true"] .off { display: block; }
  .tool .player .add { display: inline-flex; align-items: center; justify-content: center; padding: 0 12px; margin-left: 4px; background: var(--lift1); white-space: nowrap; }
  /* The thumb's middle is over the same frame of the strip under it. */
  .track { position: relative; grid-column: 1 / -1; margin: 0 -8px; display: flex; } .tool .player .track input { flex: 1; width: 100%; height: 24px; margin: 0; appearance: none; background: none; cursor: pointer; }
  .track input::-webkit-slider-runnable-track { height: 4px; border-radius: 2px; background: #3a3a35; } .track input::-webkit-slider-thumb { appearance: none; width: 16px; height: 16px; margin-top: -6px; border-radius: 50%; background: var(--text); box-shadow: 0 1px 4px rgb(0 0 0 / 0.5); }
  .track input::-moz-range-track { height: 4px; border-radius: 2px; background: #3a3a35; } .track input::-moz-range-thumb { width: 16px; height: 16px; border: 0; border-radius: 50%; background: var(--text); }
  .tool .track input:focus-visible { outline: 0; } .track input:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px #6ea2ff; } .track input:focus-visible::-moz-range-thumb { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px #6ea2ff; }
  .dots { position: absolute; left: 8px; right: 8px; top: 0; height: 0; } .tool .player .dot { position: absolute; top: -2px; min-width: 0; min-height: 0; width: 18px; height: 18px; margin-left: -9px; background: none; } .dot::after { content: ""; width: 7px; height: 7px; border-radius: 50%; background: #5b95ff; } .tool .player .dot.long { height: 14px; margin-left: 0; top: 0; justify-items: stretch; } .dot.long::after { width: auto; height: 4px; border-radius: 2px; margin: 0 1px; } .dot.now::after { box-shadow: 0 0 0 2px var(--bg), 0 0 0 3.500px #5b95ff; }
  .player output { padding: 0 6px; font: 400 12px/1 var(--mono); color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .hint { min-width: 0; padding: 0 8px; color: var(--muted); font-size: 13px; line-height: 20px; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .notes { min-height: 0; display: flex; flex-direction: column; border-left: 1px solid var(--line); background: #121210; }
  .tabs { flex: none; display: flex; gap: 4px; padding: 10px 12px; } .tool .tabs button { flex: 1; min-height: 34px; color: var(--muted); } .tool .tabs button[aria-selected="true"] { background: #262622; color: var(--text); } .tabs span { margin-left: 4px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .page { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 0 8px 12px; scrollbar-width: thin; scrollbar-color: #3a3a35 transparent; } .page[hidden] { display: none; }
  .page ol { list-style: none; margin: 0; padding: 0; } .page .blank, .page .lead { padding: 8px; color: var(--muted); font-size: 14px; } .blank p + p { margin-top: 12px; } .tool:not(.none-yet) .blank { display: none; }
  .mine li { position: relative; } .tool .mine .note { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; gap: 10px; width: 100%; max-width: none; margin: 0; padding: 10px 8px; text-align: left; font: 400 14px/1.45 var(--sans); }
  .tool .mine .note:active { transform: none; } .mine .words > span { display: block; overflow-wrap: anywhere; } .mine .about { color: var(--muted); font-size: 13px; display: -webkit-box !important; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; } .mine .text { white-space: pre-wrap; } .mine .at { font-size: 12px; line-height: 20px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .mine li.now .note { background: #1b2436; }
  .num { width: 22px; height: 22px; display: grid; place-items: center; border-radius: 11px 11px 11px 4px; background: var(--pick); color: #fff; font: 600 11px/1 var(--sans); font-variant-numeric: tabular-nums; }
  .tool .mine .gone { position: absolute; right: 4px; top: 30px; width: 28px; height: 28px; display: grid; place-items: center; color: var(--muted); } .gone svg { width: 14px; height: 14px; }
  .tool .last li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 10px; padding: 10px 8px; border-radius: 8px; cursor: pointer; font-size: 14px; line-height: 1.45; } .last .n { display: none; } .last li > div:first-of-type { min-width: 0; } .last .did { margin-top: 2px; color: #bdbcb4; } .last p:first-child { color: var(--text); } .last .time { margin-top: 4px; font: 400 13px/1.45 var(--sans); } .last li > div > p:first-child { font-weight: 500; }
  .tool .last button { padding: 4px 0; font: 400 12px/1.2 var(--sans); color: #8db4ff; white-space: nowrap; }
  .foot { flex: none; display: grid; grid-template-columns: 1fr; gap: 6px; padding: 12px; border-top: 1px solid var(--line); } .foot .main { min-height: 42px; order: 1; } .tool .none { min-height: 36px; color: var(--muted); } .tool:not(.none-yet) .none { display: none; }
  .foot .said { order: 2; font-size: 13px; line-height: 1.45; color: #bdbcb4; } .said:empty { display: none; } .said.bad { color: var(--danger); } .copy { order: 3; } .copy textarea { width: 100%; height: 90px; background: var(--surface); color: var(--text); border: 1px solid var(--line); border-radius: 8px; }

  /* The note itself. */
  .compose { width: 332px; padding: 10px; border-radius: 14px; background: #1c1c19; box-shadow: 0 0 0 1px #3a3a35, 0 2px 6px rgb(0 0 0 / 0.25), 0 18px 48px rgb(0 0 0 / 0.42); }
  .compose .head { display: flex; align-items: center; gap: 8px; } .compose .head p { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: var(--muted); } .compose .head b { font-weight: 500; color: var(--text); margin-right: 4px; } .tool .cancel { width: 28px; height: 28px; display: grid; place-items: center; color: var(--muted); }
  .compose textarea { display: block; width: 100%; margin: 8px 0; padding: 9px 11px; field-sizing: content; min-height: 62px; max-height: 172px; resize: none; background: #111110; color: var(--text); border: 1px solid #34342f; border-radius: 9px; font: 400 15px/1.45 var(--sans); } .compose textarea::placeholder { color: #94938b; } .tool .compose textarea:focus-visible { outline: 0; border-color: #5b95ff; }
  .tools { display: flex; align-items: center; gap: 4px; } .tools .shape { display: flex; gap: 4px; } .tools .shape[hidden] { display: none; }
  .tools label { display: flex; align-items: center; gap: 4px; height: 34px; padding: 0 7px; border-radius: 8px; background: #2a2a26; color: var(--muted); font-size: 13px; cursor: text; } .tools label svg { width: 13px; height: 13px; } .tools label i { font-style: normal; } .tools label:focus-within { box-shadow: 0 0 0 1.500px #5b95ff; }
  .tools input { width: 34px; padding: 0; border: 0; background: none; color: var(--text); font: 400 13px/1 var(--sans); font-variant-numeric: tabular-nums; text-align: right; appearance: textfield; } .tool .tools input:focus-visible { outline: 0; } .tools input::-webkit-inner-spin-button { display: none; }
  .tool .many { width: 34px; height: 34px; display: grid; place-items: center; color: var(--muted); } .tool .many[aria-pressed="true"] { background: var(--pick); color: #fff; } .tool .compose .back { width: 34px; height: 34px; display: grid; place-items: center; color: var(--muted); }
  .tool .drop { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 10px 0 8px; color: var(--muted); } .tool .drop[hidden] { display: none; } .drop svg { width: 15px; height: 15px; }
  .tool .keep { margin-left: auto; white-space: nowrap; min-height: 34px; padding: 0 11px; } .keep kbd { font: inherit; opacity: 0.55; margin-left: 2px; }
  .compose.empty textarea { animation: nudge 260ms var(--out); } @keyframes nudge { 30% { translate: -4px 0; } 65% { translate: 3px 0; } }
  .tool .compose { position: fixed; z-index: 20; left: 0; top: 0; transition: opacity 130ms var(--out), scale 130ms var(--out); } @starting-style { .tool .compose { opacity: 0; scale: 0.97; } } .compose.away { opacity: 0; pointer-events: none; }

  @media (hover: hover) { .tool button:not(.main, .dot, :disabled):hover { background: #262622; color: var(--text); } .tool .main:not(:disabled):hover { background: #fff; } .tool .last li:hover { background: #1d1d1a; } .tool .last li button:hover { background: none; } .tool .mine .gone { opacity: 0; } .mine li:hover .gone, .mine .gone:focus-visible { opacity: 1; } }
  @media (max-width: 1100px) { .tool { grid-template-columns: minmax(0, 1fr) 300px; } }
  /* The captions, over the draft: from the side, or from below on a phone. */
  .capsheet { position: fixed; inset: 0 0 0 auto; width: min(920px, 100vw); height: 100dvh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; border-left: 1px solid var(--line); background: var(--bg); color: var(--text); overflow: hidden; transform: translateX(100%); transition: transform 180ms var(--out), overlay 180ms allow-discrete, display 180ms allow-discrete; }
  .capsheet[open] { display: flex; flex-direction: column; transform: none; transition-duration: 280ms; } @starting-style { .capsheet[open] { transform: translateX(100%); } }
  .capsheet::backdrop { background: rgb(0 0 0 / 0); transition: background-color 180ms ease, overlay 180ms allow-discrete, display 180ms allow-discrete; } .capsheet[open]::backdrop { background: rgb(0 0 0 / 0.55); } @starting-style { .capsheet[open]::backdrop { background: rgb(0 0 0 / 0); } }
  .capsheet header { flex: none; display: flex; align-items: center; justify-content: space-between; height: 52px; padding: 0 12px 0 24px; border-bottom: 1px solid var(--line); } .capsheet h2 { font-size: 18px; } .tool .shut { display: grid; place-items: center; width: 36px; height: 36px; }
  .capsheet iframe { flex: 1; min-height: 0; width: 100%; border: 0; background: var(--bg); color-scheme: dark; }
  @media (max-width: 819px) { .capsheet { inset: auto 0 0; width: 100%; height: 94dvh; border: 0; border-radius: 16px 16px 0 0; transform: translateY(100%); } @starting-style { .capsheet[open] { transform: translateY(100%); } } .capsheet header { padding-left: 16px; } .tool .shut { width: 44px; height: 44px; } }
  @media (prefers-reduced-motion: reduce) { .capsheet, .capsheet::backdrop { transition: none; } }
  /* A phone: the film stays on top, the notes scroll under it, and writing happens in a sheet. */
  @media (max-width: 819px) {
    .tool { display: flex; flex-direction: column; } .bar { flex: none; height: 48px; padding: 0 8px 0 16px; } .bar p { display: none; } .bar .see-rest { margin-left: auto; min-height: 44px; } .bar .caps { margin-left: auto; min-height: 44px; } .bar .caps:not([hidden]) + .see-rest { margin-left: 0; }
    .work { flex: none; padding: 0 0 8px; } .tool .stage { width: min(100%, calc(46dvh * var(--ratio))); } .tool .stage video, .tool .aim { border-radius: 0; } .tool .strip { width: calc(100% - 24px); }
    .tool.writing .stage { width: min(100%, calc((var(--seen, 100dvh) - var(--sheet, 0px) - 72px) * var(--ratio))); } .tool.writing:not(.spanning) :is(.player, .strip) { display: none; } .tool.writing .notes { visibility: hidden; }
    .tool.spanning .stage { width: min(100%, calc((var(--seen, 100dvh) - var(--sheet, 0px) - 196px) * var(--ratio))); }
    .tool .player { width: calc(100% - 24px); height: 74px; grid-template-columns: repeat(3, 44px) auto minmax(0, 1fr) repeat(3, auto); grid-template-rows: 44px 24px; } .tool .player button:not(.dot) { min-width: 44px; min-height: 44px; } .tool .player :is(.full, .sound), .hint { display: none; } .tool .player .add { grid-column: -2; padding: 0 16px; } .add span { display: none; }
    .notes { flex: 1; border-left: 0; border-top: 1px solid var(--line); } .tool .tabs button { min-height: 44px; } .tool .mine .gone { width: 44px; height: 44px; right: -4px; top: 24px; } .foot { padding-bottom: calc(12px + env(safe-area-inset-bottom)); } .foot .main { min-height: 48px; }
    .tool .compose { visibility: visible; position: fixed; z-index: 20; left: 0 !important; right: 0; top: auto !important; bottom: var(--lift, 0px); width: 100%; margin: 0; border-radius: 16px 16px 0 0; padding: 12px 12px calc(12px + env(safe-area-inset-bottom)); }
    .compose textarea, .tools input { font-size: 16px; } .tools input { width: 42px; } .tools label, .tool .many, .tool .keep, .tool .compose .back { height: 44px; min-height: 44px; } .tool .many, .tool .compose .back, .tool .cancel { width: 44px; } .tool .cancel { height: 44px; margin: -8px -8px -8px 0; } .keep kbd { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { .tool button, .compose, .notes { transition-property: opacity, background-color !important; } .compose.empty textarea { animation: none; } }`;
