import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Doc } from "../_parts/doc";
import { C, Defs, P, To } from "../_parts/ui";

export const metadata: Metadata = {
  title: "MCP tools",
  description: "Every tool Cutside gives an agent: what it takes and what it returns.",
};

type Tool = { name: string; takes: readonly string[]; does: ReactNode; returns: ReactNode };

const reading: Tool[] = [
  {
    name: "start_film",
    takes: ["name", "goal", "asked", "url", "videos", "images", "look"],
    does: "The start of every film: what you asked, in your words, and what you gave for it. A page, videos, pictures, any of them together, or nothing else.",
    returns:
      "What it understood, for you to correct, what there is to work with, and the step that comes next for that film.",
  },
  {
    name: "extract_reference",
    takes: ["name", "url", "asked"],
    does: "Reads a page again after it changed, or one you name once the film has started.",
    returns:
      "The digest, the board to look at, a guide to reading it, and a warning when the page looks like a login or has no words.",
  },
  {
    name: "get_reference",
    takes: ["reference"],
    does: "Brings back a page already read, without opening it again.",
    returns: "The same digest and guide, with what was picked so far.",
  },
  {
    name: "read_component",
    takes: ["reference", "component"],
    does: "Reads one component part by part, before its motion is written.",
    returns: "Each part with its box, its words and what it is built to do.",
  },
  {
    name: "look_at_video",
    takes: ["reference", "src"],
    does: "Plays one of the page's videos as a picture of its frames.",
    returns: "The picture, each frame with its time.",
  },
  {
    name: "add_video",
    takes: ["reference", "path", "label"],
    does: "Takes in a video you give for the film, such as someone explaining your service.",
    returns: "Its name in the material, its size, its length and a picture of it.",
  },
  {
    name: "add_image",
    takes: ["reference", "path", "label"],
    does: "Takes in a picture you give once the film has started.",
    returns: "Its name in the material and its size.",
  },
  {
    name: "separate_video",
    takes: ["reference", "src", "things"],
    does: "Takes a video apart into who is in it and what is behind them. Faster and finer on macOS 14 or later.",
    returns: "Each person and thing, the room it takes up, and a picture of the layers.",
  },
  {
    name: "add_transcript",
    takes: ["reference", "src", "words"],
    does: "Takes in what is said in a video, and lays it out for you to correct the captions, pick their look and cut.",
    returns: "The page's address, and the lines as they will be read.",
  },
];

const deciding: Tool[] = [
  {
    name: "ask_basics",
    takes: ["reference", "understood"],
    does: "Asks you, one question at a time, what the film goes by: where you publish it, how long it is, how it is heard, for whom. It starts from what the agent understood.",
    returns: "The page's address and what was understood, or the errors.",
  },
  {
    name: "propose_angles",
    takes: ["reference", "angles"],
    does: "Checks two or three readings of what the film says and lays them out for you.",
    returns: "The page's address and the lines to tell you, or the errors.",
  },
  {
    name: "write_brief",
    takes: ["reference", "brief"],
    does: "Saves what the agent understood of the brand, carrying the reading you picked.",
    returns: "The brief and how each of its tones moves, or the errors.",
  },
  {
    name: "show_material",
    takes: ["reference", "fits"],
    does: "Opens everything the page has that a film can show, with what fits your message first.",
    returns: "The page's address and each piece by its id.",
  },
  {
    name: "propose_story",
    takes: ["reference", "stories"],
    does: "Checks two storyboards and lays them out for you to pick one and edit it.",
    returns: "The page's address, or the errors.",
  },
  {
    name: "propose_sketches",
    takes: ["reference", "sketches", "changes"],
    does: "Compiles, plays and measures every sketch, and lays them all out, playing, once they are clean. To fix some of them, it takes only what changes in those: the others stay and aren't played again.",
    returns: "The page's address and each sketch as a picture of its frames, or the findings.",
  },
  {
    name: "wait_for_choice",
    takes: ["reference", "step"],
    does: (
      <>
        Brings a decision up in your tab and waits for you to press Send. <C>step</C> says which:{" "}
        <C>basics</C>, <C>angle</C>, <C>material</C>, <C>story</C>, <C>transcript</C> or{" "}
        <C>sketches</C>. A tab is opened only when you have none.
      </>
    ),
    returns:
      "What you picked, in full. After about ten minutes without an answer it says it is still waiting, and is called again.",
  },
  {
    name: "choose_basics, choose_angle, choose_material, choose_story, choose_sketches, choose_transcript",
    takes: ["reference", "choice"],
    does: "Record what you answered in the chat instead of on the page. Only ever with your answer.",
    returns:
      "The same as if you had picked on the page, and what it replaces if you had picked something else before.",
  },
  {
    name: "choose_publish",
    takes: ["name", "apps"],
    does: "Records where you will publish the film, when you say it in the chat.",
    returns: "The parts of the frame those apps cover with their own buttons.",
  },
];

const filming: Tool[] = [
  {
    name: "get_film_craft",
    takes: [],
    does: "How a film is written: the file, what it can import, the craft, the sounds and what is checked.",
    returns: "The guide, with a worked example for an invented page.",
  },
  {
    name: "write_film_code",
    takes: ["name", "reference", "code", "edits", "music", "voice"],
    does: "Compiles and saves the film. Refused until you picked its sketches. To change a film already written, it takes only the pieces of code that change.",
    returns: "Where it was saved and what you picked, or each error with its line.",
  },
  {
    name: "render_stills",
    takes: ["name", "answers"],
    does: "Plays the film, measures it and renders the draft. Opens the Look page once it is clean. After you send notes, it takes what was done with each one.",
    returns:
      "The findings, what the film says that the page doesn't, the draft, and the film and its handoffs as pictures of their frames.",
  },
  {
    name: "wait_for_notes",
    takes: ["name"],
    does: "Brings the draft up in your tab and waits for you to send, from its Look page, what you would change in the draft, or that you approve it and want the final video. Sending notes never approves the film.",
    returns:
      "Each note with its frame, its beat, your words, what you pointed at and a picture of the frame with the note marked. A note about a whole scene, or some frames of the film, comes with that stretch and pictures along it. They are for that draft only. When you want a scene back as it was, it comes with that draft's code; when you ask for the film in another shape, with its size.",
  },
  {
    name: "render_video",
    takes: ["name", "check"],
    does: "Renders the final video, once you approve it on the draft's page or when it asks you. Called only when you ask for it.",
    returns: "The file, or what is in the way.",
  },
];

/** Films made before 0.2 were JSON, not code: the tools that still open them. */
const json: Tool[] = [
  {
    name: "propose_motion, choose",
    takes: ["reference"],
    does: "Sketch how each beat moves, as one-scene JSON films, and record your pick.",
    returns: "The sketches, or your story with the way picked for each beat.",
  },
  {
    name: "propose_ending, choose_ending",
    takes: ["reference"],
    does: "Sketch the handoffs and the endings, and record your pick.",
    returns: "The sketches, or the film's last scene.",
  },
  {
    name: "redo_beat, choose_redo",
    takes: ["reference"],
    does: "Sketch new ways for one beat after the draft, and record your pick.",
    returns: "The sketches, or every beat's way with the new one.",
  },
  {
    name: "get_ideas, get_film_schema, write_film",
    takes: [],
    does: "Structures and moves to choose from, every field a JSON film has, and saving one.",
    returns: "The catalogue, the schema, or the errors of the film.",
  },
];

function Tools({ list }: { list: Tool[] }) {
  return (
    <Defs
      items={list.map(
        (t) =>
          [
            t.name,
            <span key={t.name} className="flex flex-col gap-1">
              <span className="text-text">{t.does}</span>
              {t.takes.length > 0 && (
                <span>
                  Takes{" "}
                  {t.takes.map((x, i) => (
                    <span key={x}>
                      {i > 0 && ", "}
                      <C>{x}</C>
                    </span>
                  ))}
                </span>
              )}
              <span>Returns: {t.returns}</span>
            </span>,
          ] as const,
      )}
    />
  );
}

export default function ToolsReference() {
  return (
    <Doc
      href="/docs/tools"
      title="MCP tools"
      lead="What your agent can call, in the order a film uses it. You never call these yourself. Most answers end with next: what the agent should do now."
      parts={[
        { id: "reading", title: "Reading the page", body: <Tools list={reading} /> },
        { id: "deciding", title: "Asking you", body: <Tools list={deciding} /> },
        { id: "filming", title: "Making the film", body: <Tools list={filming} /> },
        {
          id: "people",
          title: "Only for people",
          body: (
            <P>
              No tool approves a film. You do, on the draft&apos;s page, in your agent&apos;s window
              or with <C>npx cutside approve &lt;name&gt;</C>. See{" "}
              <To href="/docs/render">Draft and final video</To>.
            </P>
          ),
        },
        {
          id: "json",
          title: "Films written as JSON",
          body: (
            <>
              <P>
                Films used to be a JSON document of scenes instead of code. These tools are still
                there for films already made that way. A new film doesn&apos;t use them.
              </P>
              <Tools list={json} />
            </>
          ),
        },
      ]}
    />
  );
}
