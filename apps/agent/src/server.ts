// The MCP server: the tools an agent writes videos with. The CLI (src/cli.ts) runs it.
import { readFileSync } from "node:fs";
import { userInfo } from "node:os";
import { AngleChoice, Angles } from "./angles.ts";
import { BasicsChoice, Understood } from "./basics.ts";
import { Edit } from "./edits.ts";
import { SketchChange } from "./sketches.ts";
import { Fits, MaterialChoice } from "./material.ts";
import { Answer } from "./notes.ts";
import { Brief } from "./brief.ts";
import { GOALS, Look } from "./start.ts";
import { StoryChoice, Storyboards } from "./story.ts";
import { getIdeas } from "./ideas.ts";
import { Choice, Proposal, Redo } from "./proposal.ts";
import { EndingChoice, Endings } from "./ending.ts";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { CRAFT } from "./craft.ts";
import {
  choose,
  chooseAngle,
  chooseMaterial,
  showMaterial,
  chooseStory,
  proposeStory,
  proposeAngles,
  propose,
  proposeEnding,
  redoBeat,
  chooseRedo,
  chooseEnding,
  waitForChoice,
  waitForNotes,
  renderStills,
  startFilm,
  readPage,
  addImage,
  getFilmSchema,
  getReference,
  renderVideo,
  writeBrief,
  writeFilm,
  editCodeFilm,
  writeCodeFilm,
  proposeSketches,
  addTranscript,
  chooseApps,
  chooseTranscript,
  addVideo,
  lookAtVideo,
  separateVideo,
  chooseSketches,
  CODE_FILM_SHAPE,
  VIDEO_NAME,
  readComponent,
  type Person,
  askBasics,
  chooseBasics,
  type ToolContext,
} from "./tools.ts";
import type { Doing } from "./choice-server.ts";
import { after, during, resultOf } from "./doing.ts";
import { inTurn, job, runJob } from "./jobs.ts";
import { Apps } from "./publish.ts";
import { SaidWord, TranscriptChoice } from "./transcript.ts";

declare const PACKAGE_VERSION: string | undefined;

/** What a client shows its agent about the server before any tool: the one way a film is made. */
const INSTRUCTIONS = `Cutside makes and edits videos with motion graphics, from whatever the person has: a web page, their own videos, their own pictures, any of those together, or only what they tell you. Nothing else goes in, no templates and no stock parts.

First understand what they want. Read their request again and settle two things:
- The goal. "edit": they gave a video and want that same video with things done to it (captions, words behind or beside something in it, graphics, cuts). "film": they want a film made anew, and what they gave is what it is made of.
- What it is made from: only what they named or gave in this request. A web page only if they named it. Never look for one, never take the project you are in or an earlier film for one, and never use Cutside's own page.
If their words could mean either goal, or you can't tell which file or page they mean, ask one short question before anything else. Otherwise don't ask what they already said. Anything they asked for that Cutside doesn't make (a recorded or generated voice, music, a transcript) you do with your own tools, or tell them you can't.

Then start_film, with their request word for word. It says what it understood, for you to tell them so they can correct it, and "next" in every answer says the step that follows for this film: go by it.

Right after start_film, every film: ask_basics, before anything is proposed. It asks the person on a page, one question at a time, what the film has to go by: where they will publish it, how long it is, how it is heard, its music and language, for whom, how it feels, what can't be left out and what they don't want. You give it what you understood, so they only correct it, and say in said what they had already told you. Then call wait_for_choice with step "basics"; an answer in the chat goes to choose_basics. Ask none of that in the chat, and go by it to the end: each next repeats what counts for that step. If they change their mind later, choose_basics again with only that.

An edit goes: start_film, look_at_video, ask_basics, write_brief, propose_story (one plan of their video, moment by moment), get_film_craft and propose_sketches, write_film_code, render_stills, wait_for_notes. There are no readings to pick and no material page: what it says is what they asked. Their video plays whole and in its order, unless they asked for something else, there or on that page.

A film goes through these steps. With no page, step 5 is skipped, and where a step says the page's words, it is what the person said and gave:
1. start_film, with the page's URL if they named one, and their videos and pictures if they gave any. With a page, read the guide it returns.
2. Look at what it returns: the board and the components' pictures of a page, each video with look_at_video, each picture. Then ask_basics.
3. Read the brand and propose_angles: two or three readings of what the film says, each one sentence (its message, to whom, what the viewer remembers) with the page's own words it stands on, different enough to be different films. It makes a page for the person: they pick one, rewrite its sentence if they want, and press Send. Call wait_for_choice with step "angle" right away; if they answer in the chat, record it with choose_angle. Nothing is drawn before they pick.
4. write_brief, carrying the angle they picked: its message and audience as they are, what the viewer remembers first in attention, then the promise, the tone and the evidence from the page.
5. show_material: everything the page has that a film can show (its components, the graphics and videos it moves, its pictures) on a page for the person, first the few you say go with the message (fits), who picks what the film is made of and presses Send. Call wait_for_choice with step "material"; an answer in the chat goes to choose_material. Nothing they didn't pick goes in.
6. propose_story: two storyboards of four to six beats (more in a longer film: next says how many) that differ in what the viewer watches. Each beat is one thing the viewer watches, made of the material the person picked or the page's words, with its role (hook, product, proof, payoff) and the part of the angle it carries. The person picks one on its page and makes it theirs (moves beats, removes them, rewrites them) and presses Send: call wait_for_choice with step "story"; an answer in the chat goes to choose_story. Only the components the story puts on screen are animated after.
7. get_film_craft: how a film is written here, as motion graphics in code. read_component for each component the story puts on screen, look_at_video for each video. Then propose_sketches: every beat of the person's story, in its order, in two or three ways that differ in what happens (one is enough in a story of more than six beats), each a small film.tsx of a few seconds made of that beat's own material and ending the way it hands on; and two or three endings. It compiles them, plays them, checks their frames, and makes one page for the person, each sketch playing.
8. The person picks one sketch in every row, says what they would change, and presses Send: call wait_for_choice with step "sketches" right away. If they answer in the chat, record it with choose_sketches. Never choose for them.
9. write_film_code: one film.tsx, the sketches they picked in their order, then the ending, each beat handing on to the next without a cut, and the changes they asked for. Fix what it refuses (compile errors come with their line). From then on, change it with edits, only the pieces that change; the same goes for a sketch, with changes.
10. render_stills. It plays the film, measures it and renders it as a draft. Fix the findings, and look at the film and its handoffs as pictures of frames to fix what no check sees. Once it is clean, its Look page is ready for the person.
11. Tell the person in a few lines what the film does and ask what they would change: they point at it on the Look page, write notes and press Send, or ask there for the final video, so call wait_for_notes right away. What they say in the chat counts the same. Answer each note in the next render_stills: they read what you did next to the new draft. Change film.tsx and render the stills again as often as they ask. When they want a beat to move another way, propose_sketches again.
12. Only when they ask for the final video: render_video. If they asked for it on the draft's page, wait_for_notes returns approved: true, and it renders at once. If they asked in the chat, it asks them to approve, with Accept and Decline. You can't approve it. It renders in full quality. They can ask on that page for the same film vertical, square or wide: call wait_for_notes once after rendering to hear it. Each shape is a film of its own, set again for its frame, with a draft they approve.

A video of the person's (someone explaining the service, the product in use) goes in with start_film, or with add_video when they give it later; a picture, with add_image. separate_video takes any video of the material apart into the people and things in it and what is behind them: the film can then put words or graphics behind a person, or move them and the background at different depths, for as long as that lasts; the rest of the time the video plays whole. When someone talks in it, transcribe it yourself and give the words with add_transcript, any time before the sketches: the person corrects them, picks how the captions look, and strikes what they want cut out of the video itself.

A vertical film can keep its words out of what Instagram, TikTok or YouTube Shorts puts over it. They say it before starting, with ask_basics, and can change it on the draft's page; when they say in the chat where they will publish it, record it with choose_publish. Never choose it for them.

The person works in one tab of their browser. What you propose and each draft stay unseen until you call wait_for_choice or wait_for_notes: then that same tab goes to it. So look at what you made and fix it first, as many times as it takes, and wait only when it is ready to be seen. After they send, the page tells them what you are doing until the next one comes up: don't ask them to open or reload anything.`;

const reply = (value: unknown) => ({
  // Compact: an agent's client caps what it shows from one call, and indentation counts.
  content: [{ type: "text" as const, text: JSON.stringify(value) }],
});
const NOT_A_NAME =
  "Two to 41 lowercase letters, digits and dashes, starting with a letter: like my-site.";
/** A film's material, by the name given to start_film. */
const extraction = z
  .string()
  .regex(VIDEO_NAME, NOT_A_NAME)
  .describe("The film's reference: the name given to start_film.");
const given = (what: string) =>
  z.array(
    z.strictObject({
      path: z.string().describe(`The ${what}'s full path on this computer, as the person gave it.`),
      label: z
        .string()
        .trim()
        .max(80)
        .optional()
        .describe("What it shows, in a few words the person reads: 'Ana explains the service'."),
    }),
  );
const name = z
  .string()
  .regex(VIDEO_NAME, NOT_A_NAME)
  .describe("The video's name: lowercase letters, digits and dashes. The same name across tools.");

type Extra = {
  signal: AbortSignal;
  _meta?: { progressToken?: string | number | undefined } | undefined;
  sendNotification: (n: {
    method: "notifications/progress";
    params: { progressToken: string | number; progress: number; message: string };
  }) => Promise<void>;
  /** Says how it goes on the page the person has open. */
  told?: (line: string) => void;
};

/** Each word of progress keeps the client's call alive, and says to the person how it goes. */
const telling = (extra: Extra) => {
  const progressToken = extra._meta?.progressToken;
  const started = performance.now();
  let last = 0;
  return (message: string) => {
    if (progressToken === undefined) return;
    // It only ever goes up, as the protocol asks.
    last = Math.max(last + 0.001, (performance.now() - started) / 1000);
    void extra
      .sendNotification({
        method: "notifications/progress",
        params: { progressToken, progress: last, message },
      })
      .catch(() => undefined);
  };
};

const waiting = (extra: Extra, message: string) => {
  const tell = telling(extra);
  return (_: number, page?: string) => {
    tell(page ? `${message}: ${page}` : message);
  };
};

/**
 * A long step: the client hears how it goes every few seconds, it stops when the client gives up
 * on it, and only one runs at a time in the same place.
 */
async function working<T>(
  extra: Extra,
  { place, kind, doing }: { place: string; kind: string; doing: string },
  run: () => Promise<T>,
): Promise<T> {
  const tell = telling(extra);
  let now = doing;
  const say = (line: string) => {
    now = line.trim() || now;
    tell(now);
    if (now !== doing) extra.told?.(now);
  };
  say(doing);
  const beat = setInterval(() => {
    tell(now);
  }, 5000);
  try {
    return await runJob({ signal: extra.signal, say }, () => inTurn(place, kind, run));
  } finally {
    clearInterval(beat);
  }
}

/** How long a person has to look and answer before the gate falls back to its command. */
const ANSWER_WITHIN = 30 * 60_000;

/**
 * The person at the client: asked through MCP elicitation, which the client shows to them and
 * the model can't answer. A client that can't ask leaves the gate to its command.
 */
function personAt(server: McpServer): Person {
  const client = () => server.server.getClientVersion()?.name ?? "their agent";
  return {
    get who() {
      return `${userInfo().username} in ${client()}`;
    },
    async ask(message) {
      if (!server.server.getClientCapabilities()?.elicitation) return "unreachable";
      const { signal } = job();
      try {
        const r = await server.server.elicitInput(
          { message, requestedSchema: { type: "object", properties: {} } },
          { timeout: ANSWER_WITHIN, ...(signal ? { signal } : {}) },
        );
        // Closed without an answer, or by a client that shows nothing: nobody said no.
        return r.action === "accept" ? "yes" : r.action === "decline" ? "no" : "unreachable";
      } catch (e) {
        if (signal?.aborted) throw e;
        return "unreachable";
      }
    },
  };
}

export function createServer(ctx: ToolContext): McpServer {
  const server = new McpServer(
    {
      name: "cutside",
      // The package's version where it is built into one; the repo's own server has none.
      version: typeof PACKAGE_VERSION === "string" ? PACKAGE_VERSION : "0.0.0",
    },
    { instructions: INSTRUCTIONS },
  );
  const person = personAt(server);

  // The page the person has open says what the agent is doing: every tool tells of itself there.
  let running = 0;
  const register = server.registerTool.bind(server) as (
    tool: string,
    config: unknown,
    run: (args: unknown, extra: Extra) => unknown,
  ) => unknown;
  const tellsOfItself = (
    tool: string,
    config: unknown,
    run: (args: unknown, extra: Extra) => unknown,
  ): unknown =>
    register(tool, config, async (args, extra) => {
      const doing = during(tool);
      if (doing) ctx.tell?.(doing);
      running++;
      let next: Doing | null = null;
      try {
        const told = (detail: string) => ctx.tell?.({ ...doing, detail });
        const r = await run(args, doing ? { ...extra, told } : extra);
        next = after(tool, args, resultOf(r));
        return r;
      } finally {
        running--;
        // One that ends while another runs says nothing: the page tells of the one that goes on.
        if (running === 0) ctx.tell?.(next ?? { text: doing?.text ?? "" });
      }
    });
  server.registerTool = tellsOfItself as unknown as typeof server.registerTool;

  server.registerTool(
    "start_film",
    {
      description:
        "Every film starts here, once you understand what the person wants. Takes their request in their own words, the goal (edit their video, or make a film), and only what they named or gave: a page, videos, pictures, any of them together or none. Returns what it understood, for you to tell them, everything there is to work with, and the step that comes next for this film. A page they didn't name is refused: a film needs none. Called again with the same name, it adds to that film.",
      inputSchema: {
        name: z
          .string()
          .regex(VIDEO_NAME, NOT_A_NAME)
          .describe(
            "A name for this film's material, new for a new request: every tool's `reference`.",
          ),
        goal: z
          .enum(GOALS)
          .describe(
            "edit: the video they gave is the film, with things done to it. film: a film made anew, from what they gave or said. If you can't tell which, ask them first.",
          ),
        asked: z
          .string()
          .trim()
          .min(4)
          .max(8000)
          .describe("What the person asked for, word for word, with what they answered since."),
        url: z
          .string()
          .optional()
          .describe(
            "The page's whole address, only if the person named that page. Leave it out otherwise.",
          ),
        videos: given("video").max(12).optional().describe("The videos they gave."),
        images: given("picture").max(24).optional().describe("The pictures they gave."),
        look: Look.optional().describe(
          "For a film with no page: its colors, from what they asked or what is seen in what they gave. White on near black if left out.",
        ),
      },
    },
    async (input, extra) =>
      reply(
        await working(
          extra,
          { place: `page:${input.name}`, kind: "start", doing: "Taking in what you gave" },
          () => startFilm(ctx, input),
        ),
      ),
  );

  server.registerTool(
    "add_image",
    {
      description:
        "Takes in a picture the person gave for a film already started (png, jpg, webp or gif): it joins the film's material. Only one they gave you, by its full path: never look for one yourself.",
      inputSchema: {
        reference: extraction,
        path: z.string().describe("The picture's full path on this computer."),
        label: z.string().trim().max(80).optional().describe("What it shows, in a few words."),
      },
    },
    async ({ reference, path, label }) => reply(await addImage(ctx, reference, path, label)),
  );

  server.registerTool(
    "extract_reference",
    {
      description:
        "Reads a page for a film already started with start_film: the same page again after it changed, or one the person names later. Extracts everything the landing page is made of (colors by area, its type scale and faces, corners, shadows, its motion: curves, durations, reveals and hovers; its images, icons, videos and logo; its own components as pictures and standalone HTML, each with what it can do) and returns a digest, a reading of what the page says and how it feels, a board to look at and how a film is written.",
      inputSchema: {
        name: z
          .string()
          .regex(VIDEO_NAME, NOT_A_NAME)
          .describe("The film's reference: the name given to start_film."),
        url: z.string().describe("The page, by its whole address: https://example.com/product."),
        asked: z
          .string()
          .trim()
          .max(2000)
          .optional()
          .describe("For a page they named after the start: their words naming it."),
      },
    },
    async ({ name, url, asked }, extra) =>
      reply(
        await working(
          extra,
          { place: `page:${name}`, kind: "extract", doing: "Reading the page" },
          () => readPage(ctx, name, url, asked),
        ),
      ),
  );

  server.registerTool(
    "get_reference",
    {
      description:
        "The digest and guide of an extraction already made, by its name, without visiting the page again: for coming back to a film later.",
      inputSchema: {
        reference: z.string().optional().describe("The extraction's name."),
        name: z.string().optional().describe("The same as reference."),
      },
    },
    ({ reference, name }) => reply(getReference(ctx, reference ?? name ?? "")),
  );

  server.registerTool(
    "ask_basics",
    {
      description:
        'Right after start_film, for every film, before anything is proposed: asks the person what it has to go by, on a page with one question at a time. You give what you understood of their request, as the answers it starts from: they correct them and press Start. Then call wait_for_choice with step "basics". Put in said only what they themself told you: those aren\'t asked, only shown at the end. Never leave out a guess you can make, and never say you know what you guessed. Asking again starts over: to change one answer they gave in the chat, use choose_basics.',
      inputSchema: { reference: extraction, understood: Understood },
    },
    async ({ reference, understood }) => reply(await askBasics(ctx, reference, understood)),
  );

  server.registerTool(
    "choose_basics",
    {
      description:
        "Records what the person answered in the chat to the questions of ask_basics, or what they changed since: only the fields they spoke of, the rest stays. If they say it is right as it is, send choice empty. Only with their answer, never your own: when they answer on the page, wait_for_choice returns it instead. What had been made from another answer is dropped, and next says from where to go on.",
      inputSchema: { reference: extraction, choice: BasicsChoice },
    },
    ({ reference, choice }) => reply(chooseBasics(ctx, reference, choice)),
  );

  server.registerTool(
    "propose_angles",
    {
      description:
        "For a film, not an edit. After ask_basics is answered, before anything is drawn: two or three readings of what the film says, each one sentence of yours (its message, to whom, the one thing the viewer remembers) with two or three of the page's own words it stands on (with no page: what the person said, or what is seen in what they gave). They must be different films, not one reading in other words. Quotes the page doesn't have are refused. Makes a page for the person to pick one, and rewrite its sentence if they want; then call wait_for_choice with step \"angle\". Proposing again replaces them and drops what was picked.",
      inputSchema: {
        reference: z
          .string()
          .regex(VIDEO_NAME, NOT_A_NAME)
          .describe("The film's reference: the name given to start_film."),
        angles: Angles,
      },
    },
    async ({ reference, angles }) => reply(await proposeAngles(ctx, reference, angles)),
  );

  server.registerTool(
    "choose_angle",
    {
      description:
        "Records the angle the person picked in the chat, by its id, and their own sentence if they rewrote it. Only with their answer, never your own pick: when they pick on the page, wait_for_choice returns it instead. Then write_brief, carrying it.",
      inputSchema: {
        reference: extraction,
        choice: AngleChoice,
      },
    },
    ({ reference, choice }) => reply(chooseAngle(ctx, reference, choice)),
  );

  server.registerTool(
    "show_material",
    {
      description:
        'After the brief, before the story, when there is a page or more than a film can hold: lays out everything the page has that a film can show (its components with HTML copies, the graphics and videos it moves, recorded as clips, its pictures) on a page for the person, who picks what the film is made of. You show it all; you never pick. In fits, say which few of them go with the message they picked, each with why: they come first on the page, still theirs to use or not. Then call wait_for_choice with step "material". The story is told only with what they pick, and the page\'s own words.',
      inputSchema: {
        reference: extraction,
        fits: Fits.optional().describe(
          "The three to eight things on the page that best show the message the person picked, the strongest first.",
        ),
      },
    },
    async ({ reference, fits }) => reply(await showMaterial(ctx, reference, fits)),
  );

  server.registerTool(
    "choose_material",
    {
      description:
        "Records what the person picked for the film in the chat, by the ids show_material listed. Only with their answer, never your own pick: when they pick on the page, wait_for_choice returns it instead. Then propose_story, with what they picked.",
      inputSchema: {
        reference: extraction,
        choice: MaterialChoice,
      },
    },
    ({ reference, choice }) => reply(chooseMaterial(ctx, reference, choice)),
  );

  server.registerTool(
    "propose_story",
    {
      description:
        "After the brief, before any motion: two storyboards of four to six beats, or as many as next says for the length they asked, that differ in what the viewer watches; for an edit, one, with their video in its beats. Each beat says what the viewer watches in one line, its role (hook, product, proof, payoff), the part of the angle it carries, and the page's own material on screen: what the person picked with show_material (components, images, videos), all of it, and the page's words. A beat may hand on one of its components or moving graphics that the next beat shows too (handsOn): it stays on screen from one beat into the next, and the film carries it across. Material they didn't pick is refused; each storyboard lands what the viewer remembers and shows the product. Makes a page for the person to pick one and edit it; then call wait_for_choice with step \"story\". Proposing again replaces them and drops the proposal.",
      inputSchema: {
        reference: z
          .string()
          .regex(VIDEO_NAME, NOT_A_NAME)
          .describe("The film's reference: the name given to start_film."),
        stories: Storyboards,
      },
    },
    async ({ reference, stories }) => reply(await proposeStory(ctx, reference, stories)),
  );

  server.registerTool(
    "choose_story",
    {
      description:
        "Records the storyboard the person picked in the chat and how they edited it: the beats they keep, in their order, with any line they rewrote. Only with their answer, never your own pick: when they pick on the page, wait_for_choice returns it instead. Then propose_sketches, telling that story.",
      inputSchema: {
        reference: extraction,
        choice: StoryChoice,
      },
    },
    ({ reference, choice }) => reply(chooseStory(ctx, reference, choice)),
  );

  server.registerTool(
    "write_brief",
    {
      description:
        "Saves what the film has to say, before anything is told or drawn. For an edit, it comes right after ask_basics is answered: what they asked, whom it is for, and the moments that matter. For a film, after the person picked its angle: its message and audience are the angle's, and what the viewer remembers leads its attention. Then what it tells its visitor, to whom, what it promises, in what tone, with the page's own words as evidence, and what the film must make the viewer notice. Read it from the digest's reading, feel and content. With a page, evidence that isn't its words is refused. Answers with how the brief's tones move, and comes back with every later answer. Nothing is proposed or written for a page without its brief. Writing it again replaces it.",
      inputSchema: {
        reference: z
          .string()
          .regex(VIDEO_NAME, NOT_A_NAME)
          .describe("The film's reference: the name given to start_film."),
        brief: Brief,
      },
    },
    ({ reference, brief }) => reply(writeBrief(ctx, reference, brief)),
  );

  server.registerTool(
    "propose_motion",
    {
      description:
        "Older way, films as JSON scenes: only for a film already made with write_film. A new film goes through get_film_craft, propose_sketches and write_film_code. After the person kept a story, shows how each of its beats could move: every beat, in its order, in two or three ways that differ in what happens, each a sketch of one scene, six seconds at most, made of that beat's own material, every component it puts on screen acting. Every sketch is checked like a film, its scenes are measured at rest, and once none has a finding each is rendered as a clip on one page, for the person to pick one way per beat. Returns the lines to tell the person and each sketch's stills to look at; then call wait_for_choice. Proposing again replaces the proposal and drops what was chosen from it.",
      inputSchema: {
        reference: z
          .string()
          .regex(VIDEO_NAME, NOT_A_NAME)
          .describe("The film's reference: the name given to start_film."),
        proposal: Proposal,
      },
    },
    async ({ reference, proposal }, extra) =>
      reply(
        await working(
          extra,
          { place: `page:${reference}`, kind: "motion", doing: "Making the sketches" },
          () => propose(ctx, reference, proposal),
        ),
      ),
  );

  server.registerTool(
    "propose_ending",
    {
      description:
        "Older way, films as JSON scenes: only for a film already made with write_film. A new film goes through get_film_craft, propose_sketches and write_film_code. After the person picked how each beat moves, shows how the film goes from beat to beat and how it closes. For each beat but the last, two or three ways it hands off to the next: a two-scene sketch of the beat's end, its transition and the next beat's start, each another transition; when something of the page is on screen in both beats (or the story hands it on), at least one way carries it across with a morph from its box to its box. And two or three endings out of their story, each a one-scene sketch of six seconds at most, never on a button, and none the way the brand's last film ended. Each is checked like a film, measured at rest, rendered as a clip and shown on one page for the person, who picks one of each. Returns the lines to tell them and each sketch's stills; then call wait_for_choice with step \"ending\". Proposing again drops the ending picked.",
      inputSchema: {
        reference: extraction,
        endings: Endings,
      },
    },
    async ({ reference, endings }, extra) =>
      reply(
        await working(
          extra,
          { place: `page:${reference}`, kind: "ending", doing: "Making the endings" },
          () => proposeEnding(ctx, reference, endings),
        ),
      ),
  );

  server.registerTool(
    "choose_ending",
    {
      description:
        "Older way, films as JSON scenes: only for a film already made with write_film. A new film goes through get_film_craft, propose_sketches and write_film_code. Records the ending the person picked in the chat, by its id, and what they asked to change. Only with their answer, never your own pick: when they pick on the page, wait_for_choice returns it instead. Returns the ending in full, sketch included: the film's last scene.",
      inputSchema: {
        reference: extraction,
        choice: EndingChoice,
      },
    },
    ({ reference, choice }) => reply(chooseEnding(ctx, reference, choice)),
  );

  server.registerTool(
    "redo_beat",
    {
      description:
        'Older way, films as JSON scenes: only for a film already made with write_film. A new film goes through get_film_craft, propose_sketches and write_film_code. After the draft, when the person wants one beat of their story to move another way: two or three new ways for that beat alone, each a one-scene sketch of its material, none moving the way it moves now. Checked like a proposal\'s, rendered and shown on one page for the person, who picks one. Every other beat, and the ending, stay as they picked them. Then call wait_for_choice with step "redo".',
      inputSchema: {
        reference: extraction,
        redo: Redo,
      },
    },
    async ({ reference, redo }, extra) =>
      reply(
        await working(
          extra,
          { place: `page:${reference}`, kind: "redo", doing: "Making the beat again" },
          () => redoBeat(ctx, reference, redo),
        ),
      ),
  );

  server.registerTool(
    "choose_redo",
    {
      description:
        "Older way, films as JSON scenes: only for a film already made with write_film. A new film goes through get_film_craft, propose_sketches and write_film_code. Records the new way the person picked in the chat for the beat being redone, by its id, and what they asked to change. Only with their answer, never your own pick: when they pick on the page, wait_for_choice returns it instead. Returns every beat's way, the new one in full, to change that beat's scene from.",
      inputSchema: {
        reference: extraction,
        choice: Choice,
      },
    },
    ({ reference, choice }) => reply(chooseRedo(ctx, reference, choice)),
  );

  server.registerTool(
    "choose",
    {
      description:
        "Older way, films as JSON scenes: only for a film already made with write_film. A new film goes through get_film_craft, propose_sketches and write_film_code. Records what the person chose in the chat from propose_motion: the way they picked for each beat (by its id) and what they asked to change. Call it only with their answer, never with your own pick. Returns their story in full, each beat with its way and sketch, to write the film from. write_film refuses a film whose page has no choice recorded, that doesn't give each beat a scene, or where a component doesn't do the acts of the way picked for it.",
      inputSchema: {
        reference: extraction,
        choice: Choice,
      },
    },
    ({ reference, choice }) => reply(choose(ctx, reference, choice)),
  );

  server.registerTool(
    "wait_for_choice",
    {
      description:
        'Right after ask_basics (step "basics"), propose_angles (step "angle"), show_material (step "material"), add_transcript (step "transcript"), propose_story (step "story"), propose_sketches (step "sketches"), propose_motion (step "film", the default), propose_ending (step "ending") or redo_beat (step "redo"): brings its page up in the tab the person works in, and waits for them to pick on the page and press Send. For a story it returns the storyboard as they kept it, to propose from. For sketches it returns the one they picked in every row and the ending, each with its source, to write the film from. For the basics it returns their answers, which the film goes by. For an angle it returns the one they picked, in their words if they rewrote it, to write the brief from. For the material it returns what they picked for the film, to tell the story with. For a film it returns the way they picked for each beat, in full, and what they asked to change, to propose the endings from. For an ending it returns the one they picked, the last scene of the film. For a beat redone it returns the way of every beat, with the new one. It comes from the page, sealed, so it is theirs. Returns at once if a choice is already recorded. After about ten minutes without one it returns waiting: call it again, or, if they answered in the chat, record that with choose.',
      inputSchema: {
        reference: extraction,
        step: z
          .enum([
            "basics",
            "angle",
            "material",
            "transcript",
            "story",
            "sketches",
            "film",
            "ending",
            "redo",
          ])
          .default("film")
          .describe(
            'What the person is picking: "basics" after ask_basics, "angle" after propose_angles, "material" after show_material, "transcript" after add_transcript, "story" after propose_story, "sketches" after propose_sketches, "film" after propose_motion, "ending" after propose_ending, "redo" after redo_beat.',
          ),
      },
    },
    async ({ reference, step }, extra) =>
      reply(
        await waitForChoice(ctx, reference, {
          step,
          signal: extra.signal,
          onWait: waiting(extra, "Waiting for the person to send their choice from the page"),
        }),
      ),
  );

  server.registerTool(
    "wait_for_notes",
    {
      description:
        "Right after render_stills makes a clean draft, and you have looked at it: brings the draft up in the tab the person works in, and waits for the person to send what they would change from the draft's page. Returns their notes, each with its frame, its beat, the stretch of the film it is about when it is about a whole scene or some frames (with pictures along it), the place they pointed at (x and y from 0 to 1, from the top left; null for the whole moment), what is there, a picture of that frame with the note marked, and their words; remove: true is a scene they took out of the film; no notes means they wouldn't change anything, which isn't an approval unless approved: true comes with it: then they asked there for the final video, so call render_video. They are for this draft only: change the film and render_stills again for the next ones. The draft's page also leads to the captions of its videos: when the person corrects them, picks another look or cuts parts of the video by striking its words, it returns captions, with what changed and what was cut, and no notes. On a vertical film they can say there where they will publish it: then it returns publish, with the apps. When their note asks for a scene as it was on the draft before, before has that draft's code. Once the final video is made they can ask there for the same film in another shape: then it returns shape, with the film to write. Returns at once if they were already sent. After about ten minutes without them it returns waiting: call it again, or go on from what they say in the chat.",
      inputSchema: { name },
    },
    async ({ name }, extra) =>
      reply(
        await waitForNotes(ctx, name, {
          signal: extra.signal,
          onWait: waiting(extra, "Waiting for the person to send their notes on the draft"),
        }),
      ),
  );

  server.registerTool(
    "read_component",
    {
      description:
        "Reads one of the page's components from its HTML copy, to write its motion: every part with its box, its own words and what the copy says of it (states stacked in one place, parts the page keeps hidden or places absolutely, its carousel's transforms, paths drawable with stroke-dashoffset, parts the page animates). Read it before writing a \"script\" act: the motion that fits this component is in what it is already built to do.",
      inputSchema: {
        reference: extraction,
        component: z.string().describe("The component's name in the extraction: card-ax9."),
      },
    },
    async ({ reference, component }) => reply(await readComponent(ctx, reference, component)),
  );

  server.registerTool(
    "get_ideas",
    {
      description:
        "Older way, films as JSON scenes: only for a film already made with write_film. A new film goes through get_film_craft, propose_sketches and write_film_code. Structures to build a film around and moves to tell it, each with when it serves, what of the page it needs and the fields that write it. Read it before proposing. Give ids (up to 4) to see their pictures: stills of each move, from our own landing.",
      inputSchema: {
        ids: z.array(z.string()).max(4).optional().describe("Ideas whose pictures to show."),
      },
    },
    ({ ids }) => {
      const r = getIdeas(ids);
      const pictures = ids?.length
        ? [...new Set(r.ideas.flatMap((i) => (i.picture ? [i.picture] : [])))].map((path) => ({
            type: "image" as const,
            data: readFileSync(path).toString("base64"),
            mimeType: "image/jpeg",
          }))
        : [];
      return { content: [...reply(r).content, ...pictures] };
    },
  );

  server.registerTool(
    "get_film_schema",
    {
      description:
        "Older way, films as JSON scenes: only for a film already made with write_film. A new film goes through get_film_craft, propose_sketches and write_film_code. Every field a film may have, with what each does, as JSON Schema. Read it once before the first sketch. A sketch is a film of one or two scenes.",
      inputSchema: {},
    },
    () => reply(getFilmSchema()),
  );

  server.registerTool(
    "write_film",
    {
      description:
        'Older way, films as JSON scenes: only for a film already made with write_film. A new film goes through get_film_craft, propose_sketches and write_film_code. Saves a film under a name. A film is {"kind": "film", "reference", "format": 16:9 | 9:16 | 1:1, "style": promo | editorial | kinetic | tour | terminal, "motion": {"ease", "enter"}, "scenes": [{"id", "duration", "fill", "camera", "children": [box | text | image | video | component | marquee], "transition": scroll | push | morph | grow | zoom | cover | iris | blinds | whip | deck}]}. Every color, corner, face, weight, curve, file, component and word is checked against the extraction, and refused if the page doesn\'t have it. The page needs its brief (write_brief) and the choice the person made from a proposal (propose, choose) first; the answer carries both, to read the film against. Then render_stills. Writing again drops the previous Look page and approval.',
      inputSchema: {
        name,
        film: z.record(z.string(), z.unknown()).describe("The film."),
      },
    },
    ({ name, film }) => reply(writeFilm(ctx, name, film)),
  );

  server.registerTool(
    "look_at_video",
    {
      description:
        "Plays one of the film's videos, the page's or the person's, as a single picture of its frames with their times. Before a sketch uses a video: what it shows, when, and where a button appears in it (a film shows none, and no check reads inside a video), to choose the stretch that plays.",
      inputSchema: {
        reference: extraction,
        src: z.string().describe('The video as the extraction names it: "videos/abc.webm".'),
      },
    },
    async ({ reference, src }, extra) =>
      reply(
        await working(
          extra,
          { place: `page:${reference}`, kind: `look:${src}`, doing: "Playing the video" },
          () => lookAtVideo(ctx, reference, src),
        ),
      ),
  );

  server.registerTool(
    "add_video",
    {
      description:
        "Takes in a video the person gave you for their film, such as someone explaining the service or the product in use: turned upright, in a film's colors and rate, with its sound. For one given after start_film. It joins the film's material. Only a video the person gave you, by its full path: never look for one yourself.",
      inputSchema: {
        reference: extraction,
        path: z.string().describe("The video's full path on this computer, as the person gave it."),
        label: z
          .string()
          .trim()
          .max(80)
          .optional()
          .describe("What it shows, in a few words the person reads: 'Ana explains the service'."),
      },
    },
    async ({ reference, path, label }, extra) =>
      reply(
        await working(
          extra,
          { place: `page:${reference}`, kind: `add_video:${path}`, doing: "Taking the video in" },
          () => addVideo(ctx, reference, path, label),
        ),
      ),
  );

  server.registerTool(
    "add_transcript",
    {
      description:
        'Takes in what is said in a video of the material, for a film to write as captions and to move with. You transcribe it, with what this computer has, and give each word with its times; or the person gives a subtitle file (.srt, .vtt). Cutside does not listen to the video. Makes a page for the person: the video plays with its captions, they correct the words, pick one of three looks, strike what they want cut out of the video (Cutside offers its long pauses, fillers and repeats, and they take each or not), and press Send. Then call wait_for_choice with step "transcript". Given again, it replaces the one before and its corrections.',
      inputSchema: {
        reference: extraction,
        src: z
          .string()
          .describe('The video as the material names it: "footage/talk-1a2b3c4d.mp4".'),
        words: z
          .array(SaidWord)
          .max(8000)
          .optional()
          .describe(
            "Every word said, in order, with its times as the transcriber measured them. Never words or times you made up.",
          ),
        subtitles: z
          .string()
          .optional()
          .describe("Instead of words: the full path of an .srt or .vtt file the person gave you."),
      },
    },
    async ({ reference, src, words, subtitles }) =>
      reply(await addTranscript(ctx, reference, src, { words, subtitles })),
  );

  server.registerTool(
    "choose_transcript",
    {
      description:
        "Records the captions as the person wants them, when they say it in the chat: the look, every line if they corrected any, and what they want cut out of the video. Only with their answer: when they send it from the page, wait_for_choice returns it instead.",
      inputSchema: {
        reference: extraction,
        choice: TranscriptChoice,
      },
    },
    ({ reference, choice }) => reply(chooseTranscript(ctx, reference, choice)),
  );

  server.registerTool(
    "choose_publish",
    {
      description:
        "Records where the person will publish a vertical film, when they say it in the chat (\"it's for TikTok\"): the film's captions then keep out of what that app puts over it, and render_stills says what else is covered. Several apps at once is the space free in all of them; none, the whole frame. Only with their words: never pick it for them, nor from the film's shape. They can also choose it on the draft's page, and wait_for_notes returns it.",
      inputSchema: {
        name,
        apps: Apps.describe("Every app they named; empty when they take it back."),
      },
    },
    ({ name, apps }) => reply(chooseApps(ctx, name, apps)),
  );

  const part = z.number().min(0).max(1);
  server.registerTool(
    "separate_video",
    {
      description:
        "Takes a video of the material apart: each person, and each thing that stands out, alone with transparency, and what is behind them with the hole filled in. A film can then put words or graphics behind a person (<Layered> in cutside:kit), or part the layers as the camera moves. Returns the subjects, the room each takes up, and a picture of the layers to look at. It works on this machine: on a Mac with macOS 14 or later it takes about five times the video's length; on Windows, Linux and older Macs twenty times or more, and the first time it downloads its models (67 MB), so tell the person before. There only people are found by themselves: give any object in things. The film still plays the video whole, and apart only in the frames that use it; on the draft the person can pick whoever is in it, move them, resize them or say what to change.",
      inputSchema: {
        reference: extraction,
        src: z
          .string()
          .describe(
            'The video as the material names it: "footage/talk-1a2b3c4d.mp4", "videos/abc.webm".',
          ),
        things: z
          .array(z.tuple([part, part, part, part]))
          .max(3)
          .optional()
          .describe(
            "Things to take apart that don't stand out on their own (a laptop on the desk): a box around each at the start of the video, [x, y, w, h] in parts of it from the top left, a little larger than the thing. People are found without this.",
          ),
      },
    },
    async ({ reference, src, things }, extra) =>
      reply(
        await working(
          extra,
          { place: `page:${reference}`, kind: `separate:${src}`, doing: "Taking the video apart" },
          () => separateVideo(ctx, reference, src, things),
        ),
      ),
  );

  server.registerTool(
    "get_film_craft",
    {
      description:
        "How a film is written here, before any sketch: motion graphics in code, made of the page's own material, or of what the person gave. The file's shape, what cutside:brand and cutside:kit give, the craft (type as the lead, components redrawn to act, shapes and color, no cuts, rhythm), what the frames are checked for, and a worked example made by hand.",
      inputSchema: {},
    },
    () => ({ content: [{ type: "text" as const, text: CRAFT }] }),
  );

  server.registerTool(
    "propose_sketches",
    {
      description:
        "After the person kept a story: every beat of it, in its order, in two or three ways, and two or three endings (none for an edit that ends with its video), each a small film.tsx of three to eight seconds (" +
        CODE_FILM_SHAPE +
        ") made of the beat's own material and ending the way it hands on. Each is compiled, played and measured: compile errors come back with their line, findings with their frame, and a sketch must show what the person put in its beat. Once all are clean, one page is ready for the person, each sketch playing, to pick one per row. To fix or redo some of them after that, send only those, in changes: the others stay, and aren't played again. Then wait_for_choice with step \"sketches\".",
      inputSchema: {
        reference: extraction,
        sketches: z
          .record(z.string(), z.unknown())
          .optional()
          .describe(
            '{"beats": [{"beat": "<story beat id>", "ways": [{"id", "title", "moves": ["what moves, in plain words"], "code": "<film.tsx>"}]}], "endings": [{"id", "title", "moves", "code"}]}',
          ),
        changes: z
          .array(SketchChange)
          .min(1)
          .max(21)
          .optional()
          .describe(
            "Instead of sketches, once you have sent them all: only the sketches that change, each by its id.",
          ),
      },
    },
    async ({ reference, sketches, changes }, extra) =>
      reply(
        await working(
          extra,
          { place: `page:${reference}`, kind: "sketches", doing: "Making the sketches" },
          () => proposeSketches(ctx, reference, sketches, changes),
        ),
      ),
  );

  server.registerTool(
    "choose_sketches",
    {
      description:
        "Records what the person picked from the sketches when they answered in the chat: one sketch for every beat, and an ending when there are endings, by id, and what they asked to change. Returns each picked sketch's source, to write the film from.",
      inputSchema: {
        reference: extraction,
        choice: z
          .record(z.string(), z.unknown())
          .describe('{"ways": ["<sketch id>", …], "changes"?: "their words"}'),
      },
    },
    ({ reference, choice }) => reply(chooseSketches(ctx, reference, choice)),
  );

  server.registerTool(
    "write_film_code",
    {
      description:
        "Saves a film written as code: one TSX file, as a person who knows Remotion would write it from the page's material. " +
        CODE_FILM_SHAPE +
        " It is compiled on its own; a compile error or a refused import comes back with film.tsx:line. Then render_stills plays it and measures its frames. To change a film already written, send edits instead of code: only the pieces that change, never the whole file for a small fix. Changing it drops the previous Look page and approval.",
      inputSchema: {
        name,
        reference: z.string().describe("The extraction the film is made from."),
        code: z
          .string()
          .optional()
          .describe("The whole of film.tsx: the first time, or when most of it changes."),
        edits: z
          .array(Edit)
          .min(1)
          .max(60)
          .optional()
          .describe(
            "Instead of code, for a film already written: the pieces of film.tsx that change, made in order. All of them or none. Its music and its voice stay.",
          ),
        music: z
          .string()
          .optional()
          .describe(
            "A track the person gave you, by its full path: their own music or one they licensed. It plays under the film, faded in and out. Never choose or download music yourself.",
          ),
        voice: z
          .string()
          .optional()
          .describe(
            "Who narrates the film, when the person asked for a voice: the recording's full path, theirs or one you made with your own tools. It plays from the first frame, as long as the film: time the film to it, and leave the silence where nothing is said in the recording. The music goes down under it.",
          ),
      },
    },
    async ({ name, reference, code, edits, music, voice }) => {
      if (code !== undefined && edits === undefined)
        return reply(await writeCodeFilm(ctx, name, reference, code, { music, voice }));
      if (edits !== undefined && code === undefined)
        return reply(await editCodeFilm(ctx, name, reference, edits, { music, voice }));
      return reply({
        error: "Give code, the whole film, or edits, the pieces that change. One of the two.",
      });
    },
  );

  server.registerTool(
    "render_stills",
    {
      description:
        "Renders the Look page of the saved film: the film is played and measured every few frames for words cut, lines on top of each other, ink that doesn't read, buttons and material that isn't the page's, and only what holds is a finding. Renders the whole film as a draft, in low quality, and once there are no findings its page is ready for the person (wait_for_notes brings it up): the film playing, each beat and handoff looping next to what it does. Returns the page's path, the draft's, the film and its handoffs as pictures of small frames (film, handoffs: look at both), each still's image and the findings.",
      inputSchema: {
        name,
        answers: z
          .array(Answer)
          .max(30)
          .optional()
          .describe(
            "After the person sent notes: what you did with each one. Every note needs an answer before the next draft renders, and they read it there. Leave it out when they sent none.",
          ),
      },
    },
    async ({ name, answers }, extra) =>
      reply(
        await working(
          extra,
          { place: `film:${name}`, kind: "stills", doing: "Playing the film" },
          () => renderStills(ctx, name, answers),
        ),
      ),
  );

  server.registerTool(
    "render_video",
    {
      description:
        "Renders the final video, in full quality, to MP4. Call it only when the person asks for the final video, after they have watched the draft on the Look page that render_stills makes: until then they may still want changes. Refused while the film has errors, or while its Look page is missing, stale or has findings. If they approved it on the draft's page (wait_for_notes returned approved: true) it renders at once; otherwise it asks the person to approve in your interface (you can't answer it), and renders if they do. With check: true, only answers what is in the way, without asking.",
      inputSchema: {
        name,
        check: z.boolean().default(false).describe("Only report whether it would render."),
      },
    },
    async ({ name, check }, extra) =>
      // Only asking what is in the way stops nothing and waits for nothing.
      reply(
        check
          ? await renderVideo(ctx, name, check)
          : await working(
              extra,
              { place: `film:${name}`, kind: "video", doing: "Rendering the film" },
              () => renderVideo(ctx, name, check, person),
            ),
      ),
  );

  return server;
}
