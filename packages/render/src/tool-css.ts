// The draft and its notes in one screen. The film lies on the table and everything around it is
// the same card a note is written in: a head, a well and its feet. The rules are in design/README.md.
export const toolCss = `
  body:has(.tool:not(.aside)) { overflow: hidden; }
  .tool { --out: cubic-bezier(0.23, 1, 0.32, 1); --card: #1c1c19; --well: #111110; --key: #2a2a26; --key-over: #37372f; --edge: #3a3a35; --pick: #1a6dff; --you: #5b95ff; --done: #5fe08f;
    --rest: 0 0 0 1px var(--edge), 0 2px 6px rgb(0 0 0 / 0.25); --hand: var(--rest), 0 18px 48px rgb(0 0 0 / 0.42);
    height: 100dvh; padding: 12px; display: grid; gap: 12px; grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr) 332px; grid-template-areas: "bar side" "film side" "dock side"; }
  .tool.aside { display: block; height: auto; } .tool.aside > :not(.bar) { display: none; } .tool.aside .bar > :not(h1, p, .see-rest) { display: none; } .rest { padding-top: 24px; } .rest .read { margin-top: 0; } .rest > header h1 { display: none; }
  .tool ::selection { background: rgb(26 109 255 / 0.45); } .tool :is(textarea, input) { caret-color: #6ea2ff; }
  .tool button { font: 500 13px/1 var(--sans); color: var(--text); background: none; border: 0; border-radius: 9px; cursor: pointer; transition: transform 140ms var(--out), background-color 120ms ease, color 120ms ease; } .tool [hidden] { display: none !important; }
  .tool button:active:not(:disabled) { transform: scale(0.97); } .tool button:disabled { opacity: 0.4; cursor: default; }
  .tool :is(button, input, textarea):focus-visible { outline: 2px solid #6ea2ff; outline-offset: 2px; }
  .tool svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; flex: none; }

  /* The card. */
  .tool .card { padding: 10px; border-radius: 14px; background: var(--card); box-shadow: var(--rest); }
  .tool .head { display: flex; align-items: center; gap: 8px; min-height: 28px; } .tool .head > .who { flex: 1; min-width: 0; display: flex; gap: 6px; white-space: nowrap; font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; } .tool .head :is(b, .did) { min-width: 0; overflow: hidden; text-overflow: ellipsis; } .tool .head b { flex: 0 1 auto; font-weight: 500; color: var(--text); }
  .tool .well { background: var(--well); border-radius: 9px; } .tool .feet { display: flex; align-items: center; gap: 4px; }
  .tool .key { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; padding: 0 11px; background: var(--key); white-space: nowrap; } .tool .key.bare { background: none; color: var(--muted); } .tool .key.only { width: 34px; padding: 0; } .tool .key.small { height: 28px; padding: 0 9px; font-weight: 400; } .tool .key.small.only { width: 28px; padding: 0; }
  .tool .key.main { margin-left: auto; background: var(--text); color: var(--bg); }
  /* One white key on screen, the next step: while a note is open, it is the note's. Once sent, there is none. */
  .tool:is(.writing, .sent) .send { background: var(--key); color: var(--text); }
  .num { width: 22px; height: 22px; flex: none; display: grid; place-items: center; border-radius: 11px 11px 11px 4px; background: var(--pick); color: #fff; font: 500 12px/1 var(--sans); font-variant-numeric: tabular-nums; }
  /* What else they can do to the film, on its name's line. */
  .tool a.key { font: 500 13px/1 var(--sans); color: var(--text); text-decoration: none; border-radius: 9px; } .tool a.key:focus-visible { outline: 2px solid #6ea2ff; outline-offset: 2px; }
  /* The next draft, once it is ready: seeing it is the next step, so its key is the white one. */
  .tool .fresh { flex: none; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px 12px; padding-left: 12px; font-size: 14px; line-height: 1.4; } .fresh b { font-weight: 500; } .fresh b::before { content: ""; display: inline-block; width: 7px; height: 7px; margin-right: 8px; border-radius: 2px; background: var(--done); vertical-align: 1px; } .fresh p { grid-column: 1 / -1; font-size: 13px; line-height: 1.45; color: var(--muted); } .fresh p:empty { display: none; }
  .tool.aside > .fresh { display: grid; position: sticky; top: 12px; z-index: 5; max-width: 420px; margin: 12px auto 0; } .capsheet > .fresh { margin: 0 12px; } .tool:has(.fresh) .send { background: var(--key); color: var(--text); }

  /* The film, and its name on the table. */
  .bar { grid-area: bar; display: flex; align-items: center; gap: 10px; min-height: 34px; padding: 0 4px; min-width: 0; } .bar h1 { font-size: 18px; letter-spacing: -0.02em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .bar p { color: var(--muted); font-size: 13px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .work { grid-area: film; container-type: size; display: grid; place-items: center; min-width: 0; min-height: 0; }
  .tool .stage { width: min(100cqw, calc(100cqh * var(--ratio))); aspect-ratio: var(--ratio); }
  .tool .stage video { width: 100%; height: 100%; aspect-ratio: auto; border: 0; } .tool .stage :is(video, .aim, .lifted, .copies) { border-radius: 14px; }

  /* The player and the scenes. */
  .tool .player { grid-area: dock; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .controls { display: flex; align-items: center; gap: 2px; min-height: 34px; } .tool .controls .key.bare { color: var(--text); } .tool .controls .add { gap: 0; margin-left: 4px; }
  .toggle .go { fill: currentColor; } .toggle[data-on="true"] .go, .toggle:not([data-on="true"]) .halt { display: none; } .toggle .halt { stroke-width: 2.5; }
  .sound .off, .sound[data-off="true"] .wave { display: none; } .sound[data-off="true"] .off { display: block; }
  .player output { padding: 0 8px; color: var(--muted); font: 400 13px/1 var(--sans); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .hint { flex: 1; min-width: 0; padding: 0 8px; color: var(--muted); font-size: 13px; line-height: 17px; text-align: center; text-wrap: balance; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
  .line { padding: 0 8px 8px; }
  /* The thumb's middle is over the same frame of the strip under it. */
  .track { position: relative; margin: 0 -8px; display: flex; } .track::before { content: ""; position: absolute; left: 8px; right: 8px; top: 10px; height: 4px; border-radius: 2px; background: var(--key); } .track input { position: relative; flex: 1; width: 100%; height: 24px; margin: 0; appearance: none; background: none; cursor: pointer; }
  .track input::-webkit-slider-runnable-track { height: 4px; background: none; } .track input::-webkit-slider-thumb { appearance: none; width: 16px; height: 16px; margin-top: -6px; border-radius: 50%; background: var(--text); box-shadow: 0 1px 4px rgb(0 0 0 / 0.5); }
  .track input::-moz-range-track { height: 4px; background: none; } .track input::-moz-range-thumb { width: 16px; height: 16px; border: 0; border-radius: 50%; background: var(--text); }
  .tool .track input:focus-visible { outline: 0; } .track input:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 2px var(--well), 0 0 0 4px #6ea2ff; } .track input:focus-visible::-moz-range-thumb { box-shadow: 0 0 0 2px var(--well), 0 0 0 4px #6ea2ff; }
  .dots { position: absolute; left: 8px; right: 8px; top: 0; height: 0; } .tool .dot { position: absolute; top: 3px; width: 18px; height: 18px; margin-left: -9px; padding: 0; display: grid; place-items: center; } .dot::after { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--you); } .tool .dot.long { margin-left: 0; justify-items: stretch; } .dot.long::after { width: auto; height: 4px; border-radius: 2px; margin: 0 1px; } .dot.now::after { box-shadow: 0 0 0 2px var(--well), 0 0 0 3.5px var(--you); }

  /* The stack: what they ask, then what was done with what they asked before. */
  .notes { grid-area: side; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
  .stack { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; margin: -12px -12px 0; padding: 12px 12px 2px; scrollbar-width: none; } .stack ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; } .stack ol:not(:empty) + .last { margin-top: 20px; }
  .stack li { position: relative; min-width: 0; transition: opacity 130ms var(--out); } .stack .lead { padding: 0 4px 10px; color: var(--muted); font-size: 13px; }
  .stack .blank { color: var(--muted); font-size: 14px; line-height: 1.45; } .tool .stack .blank { padding: 14px; box-shadow: 0 0 0 1px var(--edge); } .blank b { display: block; margin-bottom: 4px; font-weight: 500; color: var(--text); } .tool:not(.none-yet) .blank { display: none; }
  .tool .mine .note { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; width: 100%; max-width: none; margin: 0; padding: 0; text-align: left; font: 400 14px/1.45 var(--sans); } .tool .mine .note:active { transform: none; } .mine .head { padding-right: 28px; }
  .stack .text { padding: 0 2px 2px; white-space: pre-wrap; overflow-wrap: anywhere; font-size: 14px; line-height: 1.45; } .mine .about { padding: 0 2px 2px; color: var(--muted); font-size: 13px; }
  .tool .mine .gone { position: absolute; right: 10px; top: 10px; } .gone svg { width: 14px; height: 14px; }
  .mine li.now { opacity: 0.35; } .mine li.flying { visibility: hidden; }
  .tool .last li { cursor: pointer; } .last .answer { margin-top: 6px; padding: 9px 10px; display: grid; gap: 8px; font-size: 13px; line-height: 1.45; } .last .did { display: grid; grid-template-columns: 16px minmax(0, 1fr); gap: 8px; } .last .did svg { margin-top: 1px; color: var(--done); } .last .kept .did svg { color: var(--muted); } .last .did b { font-weight: 500; } .last .time { margin: -4px 0 0 24px; font: 400 13px/1.45 var(--sans); }
  .foot { flex: none; display: grid; gap: 8px; } .foot .face { width: 22px; height: 22px; flex: none; display: grid; grid-template-columns: repeat(3, 5px); gap: 2px; place-content: center; } .face i { width: 5px; height: 5px; border-radius: 1px; background: var(--muted); } .foot.answered .face i { background: var(--done); }
  .foot .said { padding: 0 2px; font-size: 13px; line-height: 1.45; color: #bdbcb4; } .said:empty { display: none; } .foot .said.bad { color: var(--danger); }
  /* Asking for the final video: said in full before it is approved. */
  .final { display: grid; gap: 8px; } .final p { padding: 0 2px; font-size: 14px; line-height: 1.45; text-wrap: pretty; } .final .claims { display: grid; gap: 6px; } .final .claims p { font-size: 13px; color: var(--muted); }
  .final ul { list-style: none; margin: 0; padding: 9px 11px; display: grid; gap: 6px; max-height: 24dvh; overflow-y: auto; font-size: 13px; line-height: 1.45; overflow-wrap: anywhere; }
  .copy textarea { font: 400 13px/1.45 var(--sans); display: block; width: 100%; height: 90px; margin-bottom: 8px; padding: 9px 11px; background: var(--well); color: var(--text); border: 1px solid #34342f; border-radius: 9px; } .copy[hidden] { display: none; }

  /* The card in hand: the note itself. */
  .tool .compose { position: fixed; z-index: 20; left: 0; top: 0; width: 332px; box-shadow: var(--hand); transition: opacity 130ms var(--out), scale 130ms var(--out); } @starting-style { .tool .compose { opacity: 0; scale: 0.97; } } .tool .compose.away { opacity: 0; pointer-events: none; }
  .compose textarea { display: block; width: 100%; margin: 8px 0; padding: 9px 11px; field-sizing: content; min-height: 62px; max-height: 172px; resize: none; color: var(--text); border: 1px solid #34342f; font: 400 15px/1.45 var(--sans); } .compose textarea::placeholder { color: #94938b; } .tool .compose textarea:focus-visible { outline: 0; border-color: var(--you); }
  .feet .shape { display: flex; gap: 4px; } .feet label { display: flex; align-items: center; gap: 4px; height: 34px; padding: 0 7px; border-radius: 9px; background: var(--key); color: var(--muted); font-size: 13px; cursor: text; } .feet label svg { width: 13px; height: 13px; } .feet label i { font-style: normal; } .feet label:focus-within { box-shadow: 0 0 0 1.5px var(--you); }
  .feet input { width: 34px; padding: 0; border: 0; background: none; color: var(--text); font: 400 13px/1 var(--sans); font-variant-numeric: tabular-nums; text-align: right; appearance: textfield; } .tool .feet input:focus-visible { outline: 0; } .feet input::-webkit-inner-spin-button { display: none; }
  .tool .many[aria-pressed="true"] { background: var(--pick); color: #fff; } .keep kbd { font: inherit; opacity: 0.55; }
  .compose.empty textarea { animation: nudge 260ms var(--out); } @keyframes nudge { 30% { translate: -4px 0; } 65% { translate: 3px 0; } }
  /* A saved card on its way to its place in the stack. */
  .tool .flyer { position: fixed; z-index: 21; list-style: none; box-shadow: var(--hand); pointer-events: none; }

  @media (hover: hover) { .tool .key:not(.main, :disabled, [aria-pressed="true"]):hover, .tool:is(.writing, .sent) .send:not(:disabled):hover { background: var(--key-over); color: var(--text); } .tool:not(.writing, .sent) .send:not(:disabled):hover, .tool .keep:hover, .fresh .main:hover { background: #fff; } }
  @media (max-width: 1100px) { .tool { grid-template-columns: minmax(0, 1fr) 288px; } }
  /* The captions, on a table of their own over the draft's: they need as much room as the film. */
  .capsheet { position: fixed; inset: 0; width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: var(--bg); color: var(--text); overflow: hidden; opacity: 0; scale: 0.985; transition: opacity 130ms var(--out), scale 130ms var(--out), overlay 130ms allow-discrete, display 130ms allow-discrete; }
  .capsheet[open] { display: flex; flex-direction: column; opacity: 1; scale: 1; } @starting-style { .capsheet[open] { opacity: 0; scale: 0.985; } }
  .capsheet header { flex: none; display: flex; align-items: center; justify-content: space-between; padding: 12px 12px 0 16px; } .capsheet h2 { font-size: 18px; letter-spacing: -0.02em; }
  .capsheet iframe { flex: 1; min-height: 0; width: 100%; border: 0; background: var(--bg); color-scheme: dark; }
  .finalsheet header { gap: 8px; padding-bottom: 12px; } .finalsheet h2 { flex: 1; } .finalsheet video { flex: 1; min-height: 0; width: 100%; aspect-ratio: auto; object-fit: contain; border: 0; border-radius: 0; background: var(--bg); }
  .also { flex: none; display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 12px 16px 16px; } .also p { flex: 1 1 280px; font-size: 14px; line-height: 1.45; color: var(--muted); } .also p b { font-weight: 500; color: var(--text); } .also .key i { display: block; height: 14px; border: 1.5px solid currentColor; border-radius: 2.5px; } .also .key span { font-weight: 400; color: var(--muted); }
  @media (prefers-reduced-motion: reduce) { .capsheet { transition: none; } }
  /* With the film's controls on it, the line has no room for the steps: they go under it. */
  @media (max-width: 1280px) { .bar:has(.caps, .goes) { flex-wrap: wrap; } .bar:has(.caps, .goes) p { margin-right: auto; } .bar:has(.caps, .goes) .steps { order: 1; margin: 0 auto 0 -4px; } }
  @media (max-width: 1100px) { .bar:has(.see-rest) { flex-wrap: wrap; } .bar:has(.see-rest) p { margin-right: auto; } .bar:has(.see-rest) .steps { order: 1; margin: 0 auto 0 -4px; } }
  /* A phone: the film stays on top, the cards are under it, and writing happens in a sheet. */
  @media (max-width: 819px) {
    .tool { display: flex; flex-direction: column; padding: 0 12px calc(12px + env(safe-area-inset-bottom)); } .tool.aside { padding-top: 12px; }
    .work { order: -1; flex: none; container-type: normal; margin: 0 -12px; } .tool .stage { width: min(100%, calc(46dvh * var(--ratio))); } .tool .stage :is(video, .aim, .lifted, .copies) { border-radius: 0; } .bar { flex: none; } .bar { gap: 6px; } .bar p { display: none; } .bar h1 { flex: 1; min-width: 0; } .tool .player { flex: none; }
    .tool .key { height: 44px; } .tool .key.only { width: 44px; } .tool .mine .gone { right: 2px; top: 2px; }
    .controls :is(.full, .sound), .hint, .add span { display: none !important; } .tool .controls .add { margin-left: auto; padding: 0 16px; }
    .notes { flex: 1; } .stack { margin-top: 0; padding-top: 1px; }
    .tool.writing .stage { width: min(100%, calc((var(--seen, 100dvh) - var(--sheet, 0px) - 72px) * var(--ratio))); } .tool.writing:not(.spanning) .player { display: none; } .tool.writing .notes { visibility: hidden; }
    .tool.spanning .stage { width: min(100%, calc((var(--seen, 100dvh) - var(--sheet, 0px) - 236px) * var(--ratio))); }
    .tool .compose { left: 0 !important; right: 0; top: auto !important; bottom: var(--lift, 0px); width: 100%; border-radius: 14px 14px 0 0; padding-bottom: calc(10px + env(safe-area-inset-bottom)); }
    .compose textarea, .tool .feet input { font-size: 16px; } .feet input { width: 42px; } .feet label { height: 44px; } .keep kbd { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { .tool button, .tool .compose, .stack li { transition-property: opacity, background-color !important; } .compose.empty textarea { animation: none; } }`;
