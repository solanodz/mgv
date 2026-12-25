// The start of a film: what the person needs from it, asked one question at a time, with the frame
// it will have at the side taking the shape of what they answer. A question that hangs on another
// comes only when it is needed, and there is a bar for each. At the end they read it all and start.
import { liveCss, liveScript } from "./live.js";
import { baseCss, esc } from "./page.js";
import { areasFor } from "./publish.js";
import { stepsScript } from "./choice.js";
import { toolCss } from "./tool-css.js";

/** What the page sends, as the agent's side checks it. */
export type BasicsAnswers = Record<string, unknown>;

export type BasicsPageInput = {
  /** The film, by its reference. */
  name: string;
  /** Their own video, edited: there are questions only it has. */
  edit: boolean;
  /** The size and length of the video edited, or that a film takes its shape from. */
  own: { w: number; h: number; seconds: number } | null;
  /** What was understood of their request: where every answer starts. */
  start: BasicsAnswers;
  /** What they had already said, by field: not asked again. */
  said: string[];
  /** What it is made from so far, in words. */
  made: string[];
  /** A few words to picture it with, and its colors. */
  line: string;
  ground: string;
  ink: string;
  /** A picture of their video, next to the page. */
  picture?: string;
  faces: boolean;
};

const css = `
  .tool.start { grid-template: minmax(0, 1fr) / minmax(0, 1fr) minmax(0, 1fr); grid-template-areas: none; }
  .start .preview { container-type: size; display: grid; place-items: center; min-width: 0; min-height: 0; }
  .tool.start .stage { position: relative; overflow: hidden; border-radius: 14px; width: min(100cqw, calc(100cqh * var(--ratio))); aspect-ratio: var(--ratio); container-type: inline-size; box-shadow: 0 0 0 1px var(--edge); }
  .start .stage > * { position: absolute; margin: 0; } .start .stage img { inset: 0; width: 100%; height: 100%; object-fit: cover; border: 0; border-radius: 0; } .start .stage.whole img { object-fit: contain; }
  .start .line-shown { font: 700 1em/1.04 var(--display); letter-spacing: -0.03em; text-wrap: balance; overflow-wrap: anywhere; } .start .back { mix-blend-mode: overlay; }
  .start .pill { left: 50%; translate: -50% 0; padding: 0.45em 0.8em; border-radius: 0.5em; background: rgb(14 14 18 / 0.88); color: #fff; font-weight: 500; line-height: 1.3; white-space: nowrap; max-width: 90%; overflow: hidden; text-overflow: ellipsis; }
  .tool.start .stage svg { inset: 0; width: 100%; height: 100%; stroke: none; } .start .stage path { fill: rgb(10 12 20 / 0.5); fill-rule: evenodd; } .start .stage path + path { fill: none; stroke: rgb(255 255 255 / 0.8); stroke-width: 1px; stroke-dasharray: 4 4; vector-effect: non-scaling-stroke; }
  .start .covered { left: 0; padding: 0 8px; color: #fff; font: 500 11px/1.2 var(--sans); text-shadow: 0 1px 3px #000; }

  .one { align-self: center; justify-self: center; width: min(100%, 488px); max-height: 100%; min-height: 0; display: flex; flex-direction: column; gap: 22px; }
  .one .body { min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; align-content: start; overflow-y: auto; padding: 4px; scrollbar-width: none; }
  .one .bars { display: flex; align-items: center; gap: 5px; } .bars i { flex: 1; height: 4px; border-radius: 2px; background: var(--key); transition: background-color 180ms ease; } .bars i.on { background: var(--text); } .bars span { margin-left: 8px; font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .one h1 { font-size: 34px; line-height: 1.08; text-wrap: balance; outline: 0; } .one .why { margin-top: -12px; color: var(--muted); font-size: 15px; line-height: 1.45; text-wrap: pretty; }
  .one .comes { animation: comes 180ms var(--out); } @keyframes comes { from { opacity: 0; translate: 0 8px; } }
  .one .keys { display: flex; flex-wrap: wrap; gap: 8px; } .tool .one .key { height: 46px; padding: 0 15px; font-size: 15px; }
  .tool .one .key[aria-pressed="true"] { background: var(--pick); color: #fff; } .tool .one .key.guess[aria-pressed="true"] { background: var(--key); color: var(--text); box-shadow: inset 0 0 0 1.5px var(--muted); }
  .key em { display: block; height: 13px; border: 1.5px solid currentColor; border-radius: 2.5px; opacity: 0.8; }
  .one :is(textarea, input) { display: block; width: 100%; padding: 9px 13px; border: 1px solid #34342f; border-radius: 9px; background: var(--well); color: var(--text); font: 400 15px/1.45 var(--sans); resize: none; } .one textarea { field-sizing: content; min-height: 66px; } .one input { height: 46px; } .tool .one :is(textarea, input):focus-visible { outline: 0; border-color: var(--you); } .one ::placeholder { color: #94938b; }
  .one input.free { width: 190px; } .one input.free.on { border-color: var(--pick); box-shadow: inset 0 0 0 1px var(--pick); }
  .one .more:not(:empty) { margin-top: 10px; display: grid; gap: 10px; } .one .small { color: var(--muted); font-size: 14px; line-height: 1.45; text-wrap: pretty; } .one .sub { padding: 11px; } .sub p { margin-bottom: 8px; font-size: 14px; } .tool .one .sub .key { height: 40px; font-size: 14px; }
  .one ul { list-style: none; margin: 0; padding: 10px 13px; font-size: 15px; line-height: 1.5; overflow-wrap: anywhere; }
  .rows { display: grid; margin: 10px -4px 0; } .tool .rows button { display: flex; align-items: center; gap: 16px; width: 100%; min-height: 38px; padding: 5px 10px; text-align: left; font: 400 15px/1.35 var(--sans); } .rows span { flex: none; color: var(--muted); } .rows b { margin-left: auto; min-width: 0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .start .nav { flex: none; display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; padding: 0 4px 4px; } .nav .feet { gap: 8px; } .nav .skip { margin-left: auto; } .nav .skip + .key.main { margin-left: 0; } .nav .later { margin-left: auto; text-decoration: none; } .nav .later[hidden] { display: none; } .nav .later:not([hidden]) + .key.main { margin-left: 0; }
  .start .agent { color: var(--muted); font-size: 14px; line-height: 1.45; } .agent b { font-weight: 500; color: var(--text); } .nav .said { color: #bdbcb4; font-size: 14px; line-height: 1.45; } .nav .said.bad { color: var(--danger); } .nav .call { justify-self: start; }
  .nav .copy textarea { height: 96px; margin-bottom: 8px; }
  @media (hover: hover) { .rows button:hover { background: var(--key); } }
  @media (max-width: 860px) {
    .tool.start { display: grid; padding: 12px; grid-template: minmax(110px, 1fr) auto / minmax(0, 1fr); } .one { align-self: end; max-height: 66dvh; gap: 14px; } .one .body { gap: 18px; } .one h1 { font-size: 28px; } .one :is(textarea, input) { font-size: 16px; } .start .covered { display: none; }
    .tool.start .stage { width: min(100cqw, calc(100cqh * var(--ratio))); }
  }
  @media (prefers-reduced-motion: reduce) { .one .comes { animation: none; } .bars i { transition: none; } }`;

/** For a page's script: nothing in it can close the script it is in. */
const js = (v: unknown) => JSON.stringify(v).replaceAll("<", "\\u003c");

export function basicsPage(i: BasicsPageInput): string {
  const { name, faces, ...film } = i;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(name)}: before it starts</title>
<style>${baseCss(faces)}
  .tool main { max-width: none; margin: 0; padding: 0; } ${toolCss}${liveCss}${css}
</style></head><body><div class="tool start">
  <div class="preview"></div>
  <main class="one"><div class="body"></div>
    <div class="nav">
      <p class="agent" hidden><b>Your agent</b> <span class="doing">is waiting for you</span></p><p class="said" role="status"></p><p class="small redo" aria-live="polite" hidden></p>
      <div class="copy" hidden><textarea readonly aria-label="Your answers, to paste in the chat"></textarea><button type="button" class="key">Copy</button></div>
      <div class="feet"><button type="button" class="key bare prev">Back</button><button type="button" class="key bare skip">Go to the end</button><button type="button" class="key main next">Next</button><a class="key bare later" hidden></a><button type="button" class="key main send" hidden>Start</button></div>
    </div>
  </main></div>
<script>(() => {
  const FILM = ${js(film)}, AREAS = ${js(areasFor(1080, 1920))};
${liveScript}${stepsScript}${script}
})();</script>
</body></html>`;
}

const script = `
  const tool = document.querySelector(".tool"), $ = (q) => tool.querySelector(q), $$ = (q) => [...tool.querySelectorAll(q)];
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t), list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1));
  const { edit, own } = FILM;

  // ── What can be answered.
  const PLACES = { instagram: ["Instagram Reels", "9:16"], tiktok: ["TikTok", "9:16"], youtube: ["YouTube Shorts", "9:16"], video: ["YouTube", "16:9"], site: ["My website", "16:9"], feed: ["LinkedIn or Instagram feed", "1:1"] };
  const SHAPE = { "9:16": ["Vertical", 9 / 16, 1080, 1920], "16:9": ["Horizontal", 16 / 9, 1920, 1080], "1:1": ["Square", 1, 1080, 1080] };
  const EDITS = { captions: "Captions", behind: "Words behind things", graphics: "Graphics and data", silences: "Cut the silences" };
  const FIT = { whole: "Whole, on a ground", crop: "Cropped to fill the screen" };
  const SOUND = { muted: "It works with no sound", voice: "A voice narrates it", own: "The sound of my video" };
  const VOICE = { any: "Whatever suits it", woman: "A woman's", man: "A man's", mine: "Mine, I'll record it" };
  const MUSIC = { no: "No music", yes: "Yes, I have a track" };
  const TONE = { calm: "Calm", warm: "Warm", playful: "Playful", bold: "Bold", fast: "Fast", precise: "Precise", premium: "Premium", serious: "Serious", technical: "Technical" };

  // ── The answers, starting from what was understood.
  const clock = (n) => (n < 60 ? n + " s" : n % 60 ? Math.floor(n / 60) + " min " + (n % 60) + " s" : n / 60 + " min");
  const LENGTHS = edit ? { own: "As long as my video", 15: "15 s", 30: "30 s" } : { auto: "Whatever suits it", 15: "15 s", 30: "30 s", 60: "1 min" };
  const LANGS = [...new Set([FILM.start.language, "English", "Spanish", "Portuguese"])];
  const from = (b) => {
    const len = Array.isArray(b.length) ? b.length.join("-") : String(b.length);
    const known = LANGS.includes(b.language);
    return { statement: b.statement, places: [...b.places], other: b.other ? b.other.name : "", otherShape: b.other ? b.other.shape : "9:16", fit: b.fit || "whole", edits: [...(b.edits || [])],
      length: len in LENGTHS ? len : "text", lengthText: len in LENGTHS ? "" : len, sound: b.sound, voice: b.voice || "any", music: b.music ? "yes" : "no",
      language: known ? b.language : "text", languageText: known ? "" : b.language, audience: b.audience || "", tone: [...b.tone], must: b.must || "", ask: b.ask || "", avoid: b.avoid || "" };
  };
  let s = from(FILM.start), mine = Object.fromEntries(FILM.said.map((f) => [f, true]));

  /** Seconds, as anyone writes them: 45, 45 s, 1:30, 2 min, 20-30, between 20 and 30. */
  const read = (t) => {
    const one = (x) => {
      x = x.trim().toLowerCase().replace(",", ".");
      let m = x.match(/^(\\d+):([0-5]\\d)$/); if (m) return +m[1] * 60 + +m[2];
      m = x.match(/^(\\d+(?:\\.\\d+)?)\\s*(?:m|min|mins|minutes?|minutos?)$/); if (m) return Math.round(m[1] * 60);
      m = x.match(/^(\\d+(?:\\.\\d+)?)\\s*(?:s|secs?|seconds?|seg|segundos?)?$/); return m ? Math.round(+m[1]) : null;
    };
    const p = t.trim().replace(/^(?:between|from|entre|de)\\s+/i, "").split(/\\s*(?:-|–|\\bto\\b|\\band\\b|\\ba\\b|\\by\\b)\\s*/i);
    if (p.length > 2) return null;
    const v = p.map(one);
    if (p.length === 2 && /m/i.test(p[1]) && !/[m:s]/i.test(p[0])) v[0] = one(p[0] + " min");
    return v.some((x) => !x) || (v.length === 2 && v[1] <= v[0]) ? null : v;
  };
  const LONGEST = 600, SHORTEST = 3;
  /** The seconds, from and to: null when it is what the story needs, or can't be read. */
  const span = () => (s.length === "auto" ? null : s.length === "own" ? [own.seconds] : s.length === "text" ? read(s.lengthText) : [+s.length]);
  const lengthWrong = () => {
    if (s.length !== "text") return "";
    const v = span();
    if (!v) return "That isn't clear. Try 45, 1:30, 2 min or 20-30.";
    return v.at(-1) > LONGEST ? "Ten minutes is the most one film can have." : v[0] < SHORTEST ? "Three seconds is the least a film can have." : "";
  };
  const nearest = own ? (own.w / own.h > 1.2 ? "16:9" : own.w / own.h < 0.85 ? "9:16" : "1:1") : "16:9";
  const shapesOf = (places, other) => { const all = [...places.map((p) => PLACES[p][1]), ...(other ? [other.shape] : [])]; return all.length ? ["9:16", "16:9", "1:1"].filter((x) => all.includes(x)) : [nearest]; };
  const shapes = () => shapesOf(s.places, s.other.trim() ? { shape: s.otherShape } : null);
  const places = () => [...s.places.map((p) => PLACES[p][0]), ...(s.other.trim() ? [s.other.trim()] : [])];
  const refits = () => edit && own && shapes()[0] !== nearest;
  const language = () => (s.language === "text" ? s.languageText.trim() || FILM.start.language : s.language);
  const lengthSaid = () => { const v = span(); return s.length === "own" ? clock(own.seconds) + ", like your video" : !v || lengthWrong() ? "Whatever suits it" : v[1] ? (v[1] < 60 ? v[0] : clock(v[0])) + " to " + clock(v[1]) : clock(v[0]); };

  // ── The questions. One that hangs on another is asked only when it is needed.
  const steps = () => {
    const words = !edit || s.edits.includes("captions") || s.edits.includes("behind") || s.edits.includes("graphics") || s.sound === "voice";
    return ["places", refits() && "fit", edit && "edits", "length", "sound", s.sound === "voice" && "voice", "music", words && "language", !edit && "audience", "tone", "must", "ask", "avoid", "made"].filter(Boolean);
  };
  /** The ones asked one by one: what they said in their request is only read at the end. */
  const asked = () => steps().filter((f) => !FILM.said.includes(f));
  const Q = {
    places: ["Where will you publish it?", "It decides the shape of the video and where its words fit. Pick as many as you need.", "Published on"],
    fit: ["Your video is " + SHAPE[nearest][0].toLowerCase() + ". How should it fit there?", "The screen where you publish it has another shape.", "On the screen"],
    edits: ["What should be done to your video?", "What you asked for is marked. Add or take out what you like.", "What is done"],
    length: ["How long should it be?", "Pick one or write yours: 45, 1:30, 2 min, 20-30.", "Length"],
    sound: ["How is it heard?", "On social apps, most people see it first with no sound.", "Sound"],
    voice: ["Whose voice?", "It narrates what is seen, in the language you pick.", "Voice"],
    music: ["Does it have music?", "Cutside adds no music by itself: only a track you give.", "Music"],
    language: ["In what language?", "For everything that is read and heard.", "Language"],
    audience: ["Who is it for?", "It changes what is told first, and in which words. This is what was understood: correct it if it isn't right.", "For"],
    tone: ["How should it feel?", "It changes the pace and how everything moves. Two at most.", "Feels"],
    must: ["What can't be left out?", "A phrase, a figure, a moment. If there is nothing, go on.", "Can't be left out"],
    ask: ["What should the viewer do?", "It is the last thing they see. If it isn't needed, leave it empty.", "The viewer should"],
    avoid: ["What don't you want to see?", "A color, a word, a style. If there is nothing, go on.", "Not to be seen"],
    made: ["What is it made from?", "This is what there is so far.", "Made from"],
    end: ["Ready to start with this?", "Press anything you want to change."],
  };
  const glyph = (shape) => '<em style="aspect-ratio:' + SHAPE[shape][1] + '"></em>';
  const key = (f, v, t) => '<button type="button" class="key" data-f="' + f + '" data-v="' + esc(v) + '">' + (f === "places" ? glyph(PLACES[v][1]) : f === "otherShape" ? glyph(v) : "") + esc(t) + "</button>";
  const keys = (f, all, extra = "") => '<div class="keys">' + Object.entries(all).map(([v, t]) => key(f, v, t)).join("") + extra + "</div>";
  const free = (f, hint, says, most) => '<input class="free" data-t="' + f + '" placeholder="' + hint + '" aria-label="' + says + '" maxlength="' + most + '" value="' + esc(s[f]) + '" autocomplete="off">';
  const write = (f, hint, most, tall) => { const at = 'data-t="' + f + '" placeholder="' + hint + '" aria-label="' + esc(f === "statement" ? "What is made" : Q[f][0]) + '" maxlength="' + most + '"'; return tall ? "<textarea " + at + ' rows="2">' + esc(s[f]) + "</textarea>" : "<input " + at + ' value="' + esc(s[f]) + '" autocomplete="off">'; };
  const names = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v[0]]));
  const CONTROL = {
    places: () => keys("places", names(PLACES), free("other", "Somewhere else", "Somewhere else you will publish it", 60)),
    fit: () => keys("fit", FIT), edits: () => keys("edits", EDITS),
    length: () => '<div class="keys">' + (edit ? ["own", "15", "30"] : ["auto", "15", "30", "60"]).map((v) => key("length", v, LENGTHS[v])).join("") + free("lengthText", "Other: 45, 1:30", "Another length", 40) + "</div>",
    sound: () => keys("sound", edit ? { own: SOUND.own, muted: SOUND.muted, voice: SOUND.voice } : { muted: SOUND.muted, voice: SOUND.voice }),
    voice: () => keys("voice", VOICE), music: () => keys("music", MUSIC),
    language: () => keys("language", Object.fromEntries(LANGS.map((l) => [l, l])), free("languageText", "Another one", "Another language", 40)),
    audience: () => write("audience", "Anyone it suits", 140), tone: () => keys("tone", TONE),
    must: () => write("must", edit ? "A moment, a phrase, a figure" : "A price, a phrase, the logo at the end", 300, true), ask: () => write("ask", "Nothing in particular", 120), avoid: () => write("avoid", "Colors, words, styles", 300, true),
    made: () => '<ul class="well">' + FILM.made.map((m) => "<li>" + esc(m) + "</li>").join("") + "</ul>",
  };
  const small = (t) => (t ? '<p class="small">' + esc(t) + "</p>" : "");
  /** What an answer brings with it, under it. */
  const NOTE = {
    places: () => (s.other.trim() ? '<div class="sub well"><p>What shape is the screen there?</p>' + keys("otherShape", names(SHAPE)) + "</div>" : "")
      + (shapes().length > 1 ? small("The " + SHAPE[shapes()[0]][0].toLowerCase() + " one is made first. Once you approve it, the " + list(shapes().slice(1).map((x) => SHAPE[x][0].toLowerCase())) + " one is made from it.") : ""),
    fit: () => (s.fit === "crop" && s.edits.includes("behind") ? small("Cropped, the person or thing can take up the whole width and hide the words behind it.") : ""),
    voice: () => small(s.voice === "mine" ? "Record it whenever you like and give the file to your agent. The film is timed to it." : "Your agent makes it with its own tools. If it has none, it tells you now and not at the end."),
    music: () => (s.music === "yes" ? small("Give the file to your agent in the chat. It has to be yours, or one you may use.") : ""),
    length: () => {
      if (s.length === "text") { if (!s.lengthText.trim()) return ""; const wrong = lengthWrong(); if (wrong) return small(wrong); }
      const v = span(); if (!v || s.length === "own") return "";
      const n = v.at(-1);
      if (edit) return own ? small(n < own.seconds ? "Your video lasts " + clock(Math.round(own.seconds)) + ": about " + clock(Math.max(1, Math.round(own.seconds - n))) + " have to go. You see which parts before anything is cut." : v[0] > own.seconds ? "Your video lasts " + clock(Math.round(own.seconds)) + ": it takes an opening or an ending to get there." : "") : "";
      const few = Math.min(12, Math.max(1, Math.round(v[0] / 7))), many = Math.min(16, Math.max(few + 1, Math.round(n / 4.5)));
      return small(n < 8 ? "There is room for one idea." : "There is room for " + few + " to " + many + " moments." + (n > 60 ? " It takes plenty of material not to repeat itself: see what else you can give." : ""));
    },
    tone: () => (s.tone.length === 2 ? small("The first one you picked leads.") : ""),
    made: () => small("Is something missing? Give your agent pictures, videos or a link in the chat."),
  };
  const some = (a) => (a.length > 2 ? a[0] + " and " + (a.length - 1) + " more" : list(a)), low = (a) => a.map((t, i) => (i ? t.toLowerCase() : t)), nothing = "Nothing in particular";
  const VALUE = {
    places: () => some(places()) || "Not said", fit: () => FIT[s.fit].split(",")[0], edits: () => some(low(s.edits.map((e) => EDITS[e]))) || "Nothing yet", length: lengthSaid,
    sound: () => SOUND[s.sound], voice: () => VOICE[s.voice], music: () => MUSIC[s.music], language, audience: () => s.audience.trim() || "Not said",
    tone: () => (s.tone.length ? list(low(s.tone.map((t) => TONE[t]))) : "Whatever suits it"), must: () => s.must.trim() || nothing, ask: () => s.ask.trim() || nothing, avoid: () => s.avoid.trim() || nothing, made: () => FILM.made.join(", "),
  };

  // ── The frame, as they answer.
  const preview = () => {
    const shape = shapes()[0], ratio = SHAPE[shape][1], W = SHAPE[shape][2], H = SHAPE[shape][3], apps = ["instagram", "tiktok", "youtube"].filter((a) => s.places.includes(a));
    const area = shape === "9:16" && apps.length ? AREAS[apps.join()] : null, z = area || { top: H * 0.08, right: W * 0.06, bottom: H * 0.08, left: W * 0.06, buttons: null };
    const x = (n) => (n / W) * 100 + "%", y = (n) => (n / H) * 100 + "%", size = (n) => "font-size:" + (n / W) * 100 + "cqw";
    const line = esc(FILM.line), long = FILM.line.length > 26 ? 0.74 : 1, big = (shape === "16:9" ? 170 : 140) * long;
    const right = Math.max(z.right, z.buttons ? z.buttons.width : 0) + 30, pill = (t, n) => '<div class="pill" style="bottom:' + y(z.bottom + 30) + ";" + size(n) + '">' + esc(t) + "</div>";
    let inner = "";
    if (FILM.picture) {
      inner = '<img src="' + esc(FILM.picture) + '" alt="">';
      if (s.edits.includes("behind")) inner += '<div class="line-shown back" style="left:' + x(z.left) + ";right:" + x(z.right) + ";text-align:center;top:" + y(z.top + 40) + ";color:#fff;" + size(big) + '">' + line + "</div>";
      if (s.edits.includes("captions")) inner += pill("The captions go here", shape === "16:9" ? 46 : 50);
    } else {
      inner = '<div class="line-shown" style="left:' + x(z.left + 30) + ";right:" + x(right) + ";" + (area ? "top:" + y(z.top + 60) : "top:50%;translate:0 -50%") + ";color:" + esc(FILM.ink) + ";" + size(big) + '">' + line + "</div>";
      if (s.ask.trim()) inner += '<div class="pill" style="left:' + x(z.left + 30) + ";translate:0 0;max-width:" + x(W - z.left - 30 - right) + ";background:" + esc(FILM.ink) + ";color:" + esc(FILM.ground) + ";bottom:" + y(z.bottom + 40) + ";" + size(shape === "16:9" ? 44 : 48) + '">' + esc(s.ask.trim()) + "</div>";
    }
    if (area) {
      const edge = W - area.right, low = H - area.bottom, b = area.buttons, step = b && b.from < low ? "V" + b.from + "H" + (W - b.width) : "";
      const clear = "M" + area.left + " " + area.top + "H" + edge + step + "V" + low + "H" + area.left + "Z";
      inner += '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H' + W + "V" + H + "H0Z" + clear + '"/><path d="' + clear + '"/></svg><span class="covered" style="bottom:' + y(area.bottom / 2) + '">The name and the description</span>';
    }
    const html = '<div class="stage' + (refits() && s.fit === "whole" ? " whole" : "") + '" role="img" aria-label="Its frame: ' + SHAPE[shape][0].toLowerCase() + '" style="--ratio:' + ratio + ";background:" + esc(FILM.ground) + '">' + inner + "</div>";
    if (preview.was !== html) $(".preview").innerHTML = preview.was = html;
  };

  // ── One question at a time.
  let open = asked()[0] || "end", back = false, touched = false, had = null;
  const TEXT = { lengthText: "length", languageText: "language", other: "places", otherShape: "places" };
  const chosen = (f, v) => (Array.isArray(s[f]) ? s[f].includes(v) : s[f] === v);
  const update = () => {
    for (const n of $$("[data-n]")) { const html = NOTE[n.dataset.n](); if (n.was !== html) n.innerHTML = n.was = html; }
    for (const b of $$(".body .key[data-f]")) { const { f, v } = b.dataset; b.setAttribute("aria-pressed", chosen(f, v)); b.classList.toggle("guess", !mine[f] && f !== "places" && f !== "otherShape"); }
    for (const i of $$(".free")) { const f = i.dataset.t; i.classList.toggle("on", f === "other" ? !!s.other.trim() : s[TEXT[f]] === "text" && !!s[f].trim()); }
    for (const b of $$("[data-value]")) b.textContent = VALUE[b.dataset.value]();
    const bars = $(".bars"), all = asked(), n = open === "end" ? all.length : all.indexOf(open) + 1;
    if (bars) { bars.innerHTML = all.map((_, i) => '<i class="' + (i < n ? "on" : "") + '"></i>').join("") + (open === "end" ? "" : "<span>" + n + " of " + all.length + "</span>"); bars.setAttribute("aria-label", open === "end" ? "All answered" : "Question " + n + " of " + all.length); }
    preview(); sendable();
  };
  const row = (f) => '<button type="button" data-open="' + f + '"><span>' + Q[f][2] + '</span><b data-value="' + f + '"></b></button>';
  const ask = (f, fromEnd) => {
    open = f; back = fromEnd === true;
    const end = f === "end";
    $(".body").innerHTML = (back ? "" : '<div class="bars" role="img"></div>') + '<h1 class="comes" tabindex="-1">' + esc(Q[f][0]) + '</h1><p class="why comes">' + esc(Q[f][1]) + '</p><div class="comes">' + (end ? write("statement", "What is made", 300, true) + '<div class="rows">' + steps().map(row).join("") + "</div>" : CONTROL[f]() + (NOTE[f] ? '<div class="more" data-n="' + f + '" aria-live="polite"></div>' : "")) + "</div>";
    $(".body").scrollTop = 0;
    const all = asked();
    $(".prev").hidden = back || (end ? !all.length : f === all[0]); $(".skip").hidden = back || end;
    $(".next").hidden = end; $(".next").textContent = back ? "Done" : "Next"; send.hidden = !end;
    update(); store();
  };
  const go = (by) => { const all = asked(); ask(open === "end" ? all.at(-1) : back ? "end" : all[all.indexOf(open) + by] || "end"); $(".one h1").focus({ preventScroll: true }); };

  // ── Sending it, and what the agent does after.
  const send = $(".send"), said = $(".said"), copy = $(".copy"), who = $(".agent");
  const body = () => {
    const v = span(), t = (f) => (s[f].trim() ? { [f]: s[f].trim() } : {});
    return {
      statement: s.statement.trim(), places: s.places, ...(s.other.trim() ? { other: { name: s.other.trim(), shape: s.otherShape } } : {}), ...(refits() ? { fit: s.fit } : {}), ...(edit ? { edits: s.edits } : {}),
      length: s.length === "own" || !v || lengthWrong() ? (edit ? "own" : "auto") : v[1] ? v : v[0], sound: s.sound, ...(s.sound === "voice" ? { voice: s.voice } : {}), music: s.music === "yes", language: language(), ...t("audience"), tone: s.tone, ...t("must"), ...t("ask"), ...t("avoid"),
    };
  };
  const inWords = () => [s.statement.trim(), ...steps().filter((f) => f !== "made").map((f) => Q[f][2] + ": " + VALUE[f]() + ".")].join("\\n");
  const say = (t, bad) => { said.textContent = t; said.className = bad ? "said bad" : "said"; };
  const same = () => had !== null && JSON.stringify(body()) === had;
  /** What was made from their answers and an answer changed here makes again, of what there is. */
  let reached = [];
  const redone = () => {
    const was = JSON.parse(had), now = body(), differs = (...f) => f.some((k) => JSON.stringify(was[k] ?? null) !== JSON.stringify(now[k] ?? null));
    const first = (b) => shapesOf(b.places, b.other)[0];
    const from = differs("statement", "audience", "must", "ask") ? "message" : differs("length", "edits", "language") || (was.sound === "voice") !== (now.sound === "voice") ? "story" : differs("tone", "avoid", "fit") || first(was) !== first(now) ? "motion" : "draft";
    const all = ["message", "story", "motion", "draft"];
    return all.slice(all.indexOf(from)).filter((x) => reached.includes(x));
  };
  const sendable = () => {
    const again = had === null || agent.isSent || same() ? [] : redone(), p = $(".redo");
    p.hidden = !again.length || open !== "end"; p.textContent = again.length ? "Sending this makes again: " + list(again) + (again.includes("draft") ? ". The draft you have stays until the new one is ready." : ".") : "";
    const last = ["message", "material", "story", "motion", "draft"].filter((x) => reached.includes(x)).at(-1), way = $(".later");
    way.hidden = !last || open !== "end"; if (last) { way.href = "step-" + last; way.textContent = "Go to " + last; } who.hidden = !(agent.isSent || !copy.hidden); if (!agent.isSent) send.disabled = same() || s.statement.trim().length < 8; };
  const KEEP = "cutside-basics-" + location.pathname + document.lastModified;
  const store = () => { try { sessionStorage.setItem(KEEP, JSON.stringify({ s, mine, open, touched, sent: agent.isSent })); } catch {} };
  const offer = () => {
    copy.hidden = false; who.hidden = false; $(".doing").textContent = "can't be reached";
    const text = copy.querySelector("textarea"); text.value = inWords();
    copy.querySelector("button").onclick = async () => { text.select(); try { await navigator.clipboard.writeText(text.value); say("Copied. Paste it to your agent in the chat."); } catch { say("Select the text and copy it."); } };
    say("This page can't reach your agent now. Copy your answers and paste them in the chat.");
  };
  const agent = follow({
    tool, send, said, doing: $(".doing"), label: () => "Start", dirty: () => touched && !agent.isSent,
    offer: (show) => {
      if ($(".fresh")) return;
      const card = document.createElement("div"); card.className = "fresh card"; card.setAttribute("role", "status");
      card.innerHTML = '<b>What comes next is ready</b><button type="button" class="key main">Show it</button><p></p>';
      card.querySelector("button").onclick = show; card.querySelector("p").textContent = touched && !agent.isSent ? "What you changed here and didn't send stays behind." : "";
      $(".nav").prepend(card);
    },
  });
  const changed = () => { touched = true; if (agent.isSent) { agent.again(); say(""); } update(); store(); };
  send.onclick = async () => {
    if (send.disabled) return;
    const sent = body();
    if (!location.protocol.startsWith("http")) return offer();
    agent.sending(); say("");
    try {
      const r = await fetch("choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sent) }), answer = await r.json().catch(() => null);
      if (r.ok && answer && answer.ok) { copy.hidden = true; had = JSON.stringify(sent); touched = false; agent.sent(answer.heard); update(); store(); }
      else say(answer && answer.errors ? answer.errors.map((e) => e.message).join(" ") : "Your agent didn't take it. Try again.", true);
    } catch { offer(); }
    finally { if (!agent.isSent) { send.textContent = "Start"; sendable(); } }
  };

  tool.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.matches(".prev")) return go(-1);
    if (b.matches(".next")) return go(1);
    if (b.matches(".skip")) { ask("end"); return $(".one h1").focus({ preventScroll: true }); }
    if (b.dataset.open) { ask(b.dataset.open, true); return $(".one h1").focus({ preventScroll: true }); }
    const { f, v } = b.dataset; if (!f) return;
    // What was guessed goes with their first pick.
    if (f === "tone") s.tone = mine.tone ? (s.tone.includes(v) ? s.tone.filter((x) => x !== v) : [...s.tone, v].slice(-2)) : [v];
    else if (Array.isArray(s[f])) s[f] = Object.keys(f === "edits" ? EDITS : PLACES).filter((x) => (x === v ? !s[f].includes(x) : s[f].includes(x)));
    else { s[f] = v; const i = $('[data-t="' + f + 'Text"]'); if (i) i.value = s[f + "Text"] = ""; }
    mine[f] = true; changed();
    if (!b.isConnected) { const again = $('[data-f="' + f + '"][data-v="' + v + '"]'); if (again) again.focus({ preventScroll: true }); }
  });
  tool.addEventListener("input", (e) => {
    const f = e.target.dataset.t; if (!f) return;
    s[f] = e.target.value;
    const of = TEXT[f] || f, has = !!e.target.value.trim();
    if (f === "lengthText") s.length = has ? "text" : edit ? "own" : "auto";
    if (f === "languageText") s.language = has ? "text" : FILM.start.language;
    mine[of] = true; changed();
  });
  tool.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing && e.target.matches(".body input")) { e.preventDefault(); $(".next").click(); } });

  let kept = false;
  try { const was = JSON.parse(sessionStorage.getItem(KEEP)); if (was) { s = was.s; mine = was.mine; open = was.open; touched = was.touched && !was.sent; kept = true; } } catch {}
  if (open !== "end" && !steps().includes(open)) open = asked()[0] || "end";
  ask(open, open !== "end" && !asked().includes(open));
  // Back here from a later step: it is as they sent it.
  stepsOpen(() => {}).then(async (leads) => {
    if (!leads.includes("start")) return;
    reached = leads;
    const r = await fetch("chosen", { cache: "no-store" }), sent = r.ok ? await r.json() : null;
    if (!sent) return;
    if (!kept || !touched) { s = from(sent); mine = Object.fromEntries(steps().map((f) => [f, true])); ask("end"); }
    had = JSON.stringify(body()); update();
  }).catch(() => {});
`;
