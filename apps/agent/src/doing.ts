// What the agent is doing, in the words the person reads on the page they have open: which tool
// runs, and what the agent does between that one and the next, when it thinks and writes.
import type { Doing } from "./choice-server.ts";

/** While each tool runs, after "Your agent". */
const DURING: Record<string, string> = {
  start_film: "is taking in what you gave",
  extract_reference: "is reading your page",
  add_image: "is bringing in your picture",
  ask_basics: "is getting a few questions ready",
  propose_angles: "is laying out what the film could say",
  write_brief: "is writing the brief",
  show_material: "is gathering what the film can show",
  propose_story: "is laying out the story",
  get_film_craft: "is getting ready to sketch",
  read_component: "is studying your components",
  look_at_video: "is watching your videos",
  separate_video: "is taking a video apart",
  add_video: "is bringing in your video",
  add_transcript: "is laying out the captions",
  propose_sketches: "is trying out how each beat moves",
  propose_motion: "is trying out how each beat moves",
  propose_ending: "is trying out the endings",
  redo_beat: "is making the beat again",
  write_film_code: "is putting the film together",
  write_film: "is putting the film together",
  render_stills: "is playing the film to check it",
  render_video: "is rendering the final video",
};

/** What comes after each: the agent thinks and writes it, with no tool to tell of it. */
const AFTER: Record<string, string> = {
  start_film: "is working out what you need",
  ask_basics: "is checking it before you see it",
  extract_reference: "is working out what the film could say",
  write_brief: "is working out what goes in the film",
  propose_angles: "is checking it before you see it",
  show_material: "is checking it before you see it",
  propose_story: "is checking it before you see it",
  get_film_craft: "is sketching how each beat moves",
  read_component: "is sketching how each beat moves",
  look_at_video: "is sketching how each beat moves",
  separate_video: "is sketching how each beat moves",
  propose_sketches: "is checking the sketches before you see them",
  propose_motion: "is checking the sketches before you see them",
  propose_ending: "is checking the endings before you see them",
  redo_beat: "is checking the beat before you see it",
  write_film_code: "is going over the film",
  write_film: "is going over the film",
  render_stills: "is looking over the draft before you see it",
};

/** After the person answered, by what they answered. */
const ANSWERED: Record<string, string> = {
  basics: "is starting from your answers",
  angle: "is writing the brief",
  material: "is writing the story with it",
  transcript: "has your captions, and goes on with the film",
  story: "is getting ready to sketch your story",
  sketches: "is writing your film",
  film: "is working on the endings",
  ending: "is writing your film",
  redo: "is changing that beat",
  notes: "is changing the film",
};

type Result = Record<string, unknown> | null;

/** What a tool returned, read back from its reply: how it went decides what comes next. */
export function resultOf(reply: unknown): Result {
  const content = (reply as { content?: { type: string; text?: string }[] } | null)?.content;
  const text = content?.find((c) => c.type === "text")?.text;
  try {
    const r = JSON.parse(text ?? "") as unknown;
    return typeof r === "object" && r !== null && !Array.isArray(r) ? (r as Result) : null;
  } catch {
    return null;
  }
}

export const during = (tool: string): Doing | null =>
  DURING[tool] ? { text: DURING[tool], running: true } : null;

/** What the agent does once a tool is done; null when that says nothing new. */
export function after(tool: string, args: unknown, r: Result): Doing | null {
  if (tool === "wait_for_choice" || tool === "wait_for_notes") {
    if (typeof r?.made === "string") return { text: "made your film", detail: r.made, done: true };
    if (r?.waiting) return { text: "is waiting for you" };
    if (r?.changed) return { text: "is starting again from what you changed" };
    const said = tool === "wait_for_notes" ? r?.sent : r?.chosen;
    if (!said) return null;
    if (r?.shape) return { text: "is setting every scene again for the new shape" };
    if (r?.approved) return { text: "is starting the final video" };
    const step = tool === "wait_for_notes" ? "notes" : (args as { step?: string }).step;
    const nothing = step === "notes" && Array.isArray(r?.notes) && r.notes.length === 0;
    if (nothing && !r.captions && !r.publish)
      return {
        text: "has your answer",
        detail: "Ask for the final video in the chat.",
        done: true,
      };
    return { text: ANSWERED[step ?? "film"] ?? "is on it" };
  }
  if (tool === "render_video") {
    if (r?.rendered && typeof r.file === "string")
      return { text: "made your film", detail: `It is at ${r.file}`, done: true };
    return { text: "is on it" };
  }
  const wrong = Array.isArray(r?.findings) && r.findings.length > 0;
  // What the tool refuses to read comes back as plain words, not as a result.
  if (r === null || r.errors !== undefined || r.error !== undefined || wrong)
    return { text: "found something to fix, and is fixing it" };
  return AFTER[tool] ? { text: AFTER[tool] } : null;
}
