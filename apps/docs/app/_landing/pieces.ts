import type { Maker } from "./things";

/**
 * Why each thing that floats on this page is here, in the order a film is made: what the page
 * brings, what the person decides, and what the agent makes of it.
 */
export const pieces: { make: Maker; name: string; why: string }[] = [
  {
    make: "address",
    name: "Your address",
    why: "It all starts with a URL. Give it to your agent and Cutside opens the page the way a visitor would see it.",
  },
  {
    make: "page",
    name: "Your page",
    why: "Cutside takes the page apart and keeps what makes it yours. No templates, no stock: only what you bring.",
  },
  {
    make: "words",
    name: "Its words",
    why: "The film says what your page already says. Your headlines become its titles, in your own voice.",
  },
  {
    make: "letters",
    name: "Its type",
    why: "Titles are set in the typeface you already use, so the first frame looks like it came from your site.",
  },
  {
    make: "swatches",
    name: "Its colors",
    why: "Backgrounds, titles and accents come from your own palette. You never have to send a brand guide.",
  },
  {
    make: "picture",
    name: "Its pictures",
    why: "Your photos, videos and graphics become shots. You choose which ones make it into the film.",
  },
  {
    make: "toggle",
    name: "Its components",
    why: "Buttons, cards and switches come from your real page, and they open, fill in and move on screen.",
  },
  {
    make: "strip",
    name: "Your footage",
    why: "Have a video of someone talking, or of your product in use? Hand it over and it becomes part of the film.",
  },
  {
    make: "cursor",
    name: "A click",
    why: "A cursor shows your product being used, so people see what it does before anyone explains it.",
  },
  {
    make: "megaphone",
    name: "The message",
    why: "A film can say one thing well. You get two or three readings of your page and pick the one to tell.",
  },
  {
    make: "story",
    name: "The story",
    why: "The message becomes a storyboard. Pick one of two, then move, rewrite or remove any of its beats.",
  },
  {
    make: "sketches",
    name: "The sketches",
    why: "Every beat comes in two or three moving versions. You watch them side by side and keep the one you like.",
  },
  {
    make: "curve",
    name: "The motion",
    why: "How something moves says as much as what it is. This curve decides if it lands softly or snaps into place.",
  },
  {
    make: "terminal",
    name: "Your agent",
    why: "Claude Code, Codex or Cursor writes the film as code, so any part of it can still change later.",
  },
  {
    make: "timeline",
    name: "The cuts",
    why: "Strike a line from what you said on camera and it is gone from the video too, picture and sound.",
  },
  {
    make: "bubble",
    name: "The captions",
    why: "What you say on camera is written on screen as you say it. You fix the words and pick how they look.",
  },
  {
    make: "lens",
    name: "A close look",
    why: "Every draft is played and measured before you see it, to catch text that is cut off or hard to read.",
  },
  {
    make: "pin",
    name: "A note",
    why: "Stop the draft anywhere, point at what you would change and say it your way. The next draft answers it.",
  },
  {
    make: "clapper",
    name: "Another take",
    why: "Every round of notes gives you a new draft. Ask for as many as you need until it feels right.",
  },
  {
    make: "check",
    name: "Your yes",
    why: "Nothing renders in full until you approve it. Your agent can ask, but only you can say yes.",
  },
  {
    make: "reel",
    name: "The render",
    why: "Once you approve, the film is drawn frame by frame in full quality, on your own machine.",
  },
  {
    make: "player",
    name: "Your video",
    why: "You get an MP4, wide or vertical, ready for your site, your launch or your feed.",
  },
];
