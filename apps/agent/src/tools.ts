import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { userInfo } from "node:os";
import { basename, dirname, extname, isAbsolute, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import {
  Film,
  components,
  soundCatalog,
  lintScene,
  recipes,
  sceneDuration,
  validateScene,
  type ComponentMeta,
  type LintFinding,
} from "@repo/schema";
import type {
  ComponentReading,
  CutVideo,
  PartBox,
  ScriptAct,
  ScriptFinding,
  VideoFacts,
} from "@repo/render";
import { z } from "zod";
import { loadReference, syncBrands } from "./brand.ts";
import {
  briefForPerson,
  briefInShort,
  briefInWords,
  checkBrief,
  loadBrief,
  motionFor,
  dropBrief,
  saveBrief,
} from "./brief.ts";
import {
  MOST_MATERIAL,
  PlainError,
  SketchError,
  anglesPage,
  basicsPage,
  copyFaces,
  materialPage,
  storyPage,
  transcriptPage,
  type Stretch,
} from "@repo/render";
import { makeSounds, proposeCuts, secondsOf } from "./cuts.ts";
import {
  captionAccent,
  checkWords,
  chosenTranscript,
  linesOf,
  readSubtitles,
  saveTranscript,
  saveTranscriptChoice,
  cutsFor,
  isOut,
  transcriptOf,
  transcriptsIn,
  type Said,
} from "./transcript.ts";
import {
  chosenMaterial,
  loadMaterial,
  materialDir,
  materialOf,
  saveMaterial,
  saveMaterialChoice,
  type Fits,
} from "./material.ts";
import {
  noteBeats,
  notesOn,
  removedBeats,
  saidRemoved,
  saveAnswers,
  saveNotes,
  unanswered,
  type Answer,
  type Picked,
  shownDraft,
} from "./notes.ts";
import {
  type Carries,
  castOf,
  checkStories,
  chosenStory,
  dropStories,
  loadStories,
  saveStories,
  saveStoryChoice,
  storiesInWords,
  storiesStand,
  type StoryBasis,
  storyDir,
} from "./story.ts";
import {
  anglesDir,
  anglesInWords,
  briefAgainstAngle,
  checkAngles,
  chosenAngle,
  dropAngles,
  keepAnglesIfStanding,
  saveAskedAngle,
  loadAngles,
  saveAngleChoice,
  saveAngles,
} from "./angles.ts";
import {
  checkFilm,
  digest,
  FILM_GUIDE,
  filmFacts,
  pageText,
  quotable,
  readDna,
  type DnaLike,
  referenceDir,
  stageReference,
} from "./film.ts";
import {
  checkProposal,
  type StoryBeats,
  chosenBy,
  chosenInFull,
  chosenInShort,
  chosenOf,
  checkRedo,
  dropProposal,
  loadProposal,
  loadRedo,
  missingFromFilm,
  motionOf,
  proposalDir,
  redoDir,
  saveChoice,
  saveProposal,
  saveRedo,
  saveRedoChoice,
} from "./proposal.ts";
import {
  checkEndings,
  chosenEnding,
  endingDir,
  handoffsMissing,
  loadEndings,
  piecesOfSketch,
  type FlowBeat,
  saveEndingChoice,
  saveEndings,
} from "./ending.ts";
import {
  lastFilm,
  lastOptions,
  remember,
  rememberOptions,
  repeats,
  sameOptions,
} from "./variety.ts";
import { compileFilm } from "./code.ts";
import {
  hasPage,
  isEdit,
  type Goal,
  type Look,
  namesPage,
  saveStart,
  startOf,
  writeOwn,
} from "./start.ts";
import { applyEdits, type Edit } from "./edits.ts";
import {
  footageIn,
  footagePlace,
  footageProblem,
  pictureProblem,
  picturesIn,
  savePicture,
  layersFolder,
  layersLook,
  saveFootage,
  saveLayers,
} from "./footage.ts";
import { READING_GUIDE } from "./craft.ts";
import {
  changeSent,
  checkSketches,
  chosenSketches,
  dropSketches,
  ENDING,
  hasEnding,
  keepSent,
  loadSketches,
  materialName,
  saveSketches,
  saveSketchesChoice,
  shows,
  sketchesDir,
  type SketchBeat,
  type SketchChange,
} from "./sketches.ts";
import { appNames, Apps, appsOf, appsSaidAt, saveApps } from "./publish.ts";
import {
  appsIn,
  askedOf,
  type BasicsBy,
  basicsDir,
  basicsInWords,
  basicsWords,
  beatsFor,
  chosenBasics,
  type Facts,
  frameFor,
  loadBasics,
  otherShapes,
  redoneBy,
  saveBasicsChoice,
  saveUnderstood,
  shapesFor,
  spanOf,
} from "./basics.ts";
import { keepSeen, seenBefore } from "./drafts.ts";
import { askShape, SHAPES, shapeOf, shapesAsked, type Shape } from "./shapes.ts";
import type { Doing } from "./choice-server.ts";
import { DNA_AGAIN, readJson, writeIfNew, writeWhole } from "./files.ts";
import { inWords, knownWords, unsaidIn, type Unsaid } from "./unsaid.ts";
import { seal, sealed } from "./seal.ts";
import { checkSources, type SourceCheck } from "./sources.ts";

/**
 * Tools for agents that write videos. The process is in the tools, not in the prompt: the
 * agent chooses from recipes and components that say when to use them, writes a storyboard
 * that comes back with the lint's findings, gets a contact sheet with its geometric findings,
 * and can only render once a person has approved that sheet for that exact storyboard.
 *
 * The agent never approves. render_video asks the person through their agent's own interface
 * (MCP elicitation), which the model can't answer; where that interface can't ask, the person
 * runs `approve <name>`.
 */

/**
 * A question to the person, never to the model: their client shows it and they answer it.
 * "unreachable" when the client can't ask, or nobody answered in time.
 */
export type Person = {
  ask: (message: string, file: string) => Promise<"yes" | "no" | "unreachable">;
  /** Who answers, for the approval record. */
  who: string;
};

export type StillFinding = { frame: number; label: string; rule: string; message: string };
export type StillsReport = {
  /** The Look page to open: the frames measured, and the draft playing once they are clean. */
  sheet: string;
  stills: { frame: number; label: string; image: string }[];
  findings: StillFinding[];
  /** Stills whose measurements never came back. */
  unmeasured: number;
  /** The whole film as a draft video, made once the stills are clean. */
  draft?: string;
  /** Which draft it is, new every time: the person's notes are on one draft. */
  stamp?: string;
  /** How many frames the film has. */
  frames?: number;
  /** Where the person would publish it when it was rendered, by id. */
  apps?: string[];
  /** Where what the person dragged on the draft before is in this one: measured. */
  moves?: string[];
  /** The scenes that aren't as they were on the draft the person saw before: measured. */
  changed?: string[];
  /** A film written as code: the beats it exports, and what each still shows. */
  beats?: { id: string; from: number; to: number }[];
  looks?: { frame: number; seen: Seen }[];
  /** The beats it exports with no frame left: all that happened in them was cut. */
  emptied?: string[];
  /** What it says that the page doesn't: the person vouches for it when they approve. */
  unsaid?: Unsaid;
  /** A film written as code, as pictures of small frames: whole, and around each handoff. */
  film?: string;
  handoffs?: string;
};

/** A sketch to render: a film of one or two scenes, already checked. */
type SketchToRender = { id: string; title: string; sketch: Record<string, unknown> };
export type ProposalToRender = {
  /** The page it is for, by its extraction's name. */
  reference: string;
  /** Emptied and filled with the page, its clips and their stills. */
  outDir: string;
  /** What the film says: the angle the person picked. */
  message: string;
  /** What was read in the page, shown under the sketches. */
  read: { label: string; text: string }[];
  /** What the person picks on the page: how each beat moves, or how the film ends. */
  step?: "motion" | "ending";
  /** Every beat of the person's story, each with the ways it could move. */
  beats: {
    id: string;
    role: string;
    shows: string;
    ways: (SketchToRender & { motion: string[] })[];
  }[];
};
export type ProposalReport = {
  /** The page to open: each sketch playing, once none has a finding. */
  page: string;
  sketches: {
    id: string;
    /** Its scenes at rest, as pictures to look at. */
    stills: { frame: number; label: string; image: string }[];
    /** The sketch as a clip, once every sketch is clean. */
    clip: string | null;
  }[];
  findings: (StillFinding & { sketch: string })[];
  /** Stills whose measurements never came back. */
  unmeasured: number;
};

/** What a frame shows: its words, and the files its pictures come from. */
export type Seen = { words: string; media: string[]; lines?: string[] };

export type CodeSketchesToRender = {
  reference: string;
  outDir: string;
  message: string;
  read: { label: string; text: string }[];
  beats: {
    id: string;
    role: string;
    shows: string;
    ways: { id: string; title: string; moves: string[]; module: string }[];
  }[];
};
export type CodeSketchesReport = ProposalReport & {
  seen: Record<string, Seen[]>;
  /** Each sketch as one picture of small frames with their times. */
  strips: Record<string, string>;
};

export type ToolContext = {
  /** Where storyboards, sheets and approvals live, one folder per video. */
  workDir: string;
  /** How a person runs one of the gate commands here, such as `approve promo`. */
  command: (args: string) => string;
  /** Renders the contact sheet of a storyboard file. */
  renderStills: (file: string) => Promise<StillsReport>;
  /** Renders the video of a storyboard file to `out`. */
  renderVideo: (file: string, out: string) => Promise<void>;
  /** Renders sketches written as code, measured and then playing, and the page they're picked on. */
  renderCodeSketches?: (p: CodeSketchesToRender) => Promise<CodeSketchesReport>;
  /** Goes on making the clips of a page of sketches already up; nothing when they are all made. */
  finishSketches?: (reference: string) => void;
  /** The frame of each of the person's notes, marked, and what they pointed at in it. */
  showNotes?: (
    file: string,
    notes: {
      note: number;
      frame: number;
      point: { x: number; y: number } | null;
      span?: { from: number; to: number };
      picked?: Picked[];
    }[],
    /** Where the draft they are about was to be published. */
    apps: string[],
  ) => Promise<
    {
      note: number;
      picture: string;
      across?: { frame: number; picture: string }[];
      on: {
        kind: string;
        name: string;
        box: { x: number; y: number; w: number; h: number };
      }[];
    }[]
  >;
  /** Plays a compiled code film of an extraction as one picture of frames with their times. */
  renderCodeStrip?: (p: {
    reference: string;
    module: string;
    title: string;
    out: string;
  }) => Promise<string>;
  /** Brings a person's video to what a film plays, at `to`, with a picture of it. */
  takeVideo?: (from: string, to: string, poster: string) => Promise<VideoFacts>;
  /** Writes a video's sound as a .wav, silent in its cuts and soft around them; false with no sound. */
  cutSound?: (video: string, cuts: Stretch[], out: string) => Promise<boolean>;
  /** Tells who and what is in a video apart from what is behind; null when nothing stands out. */
  cutVideo?: (p: {
    file: string;
    outDir: string;
    pointed: PartBox[];
    onProgress?: (part: number) => void;
  }) => Promise<CutVideo | null>;
  /** Renders a proposal's sketches, measured and then playing, and the page that shows them. */
  renderProposal: (proposal: ProposalToRender) => Promise<ProposalReport>;
  /** The renderer's public/ folder: a storyboard's `src` paths are relative to it. */
  publicDir: () => Promise<string>;
  /** Where confirmed brands are saved (the brand kit's brands/ folder). */
  brandsDir: string;
  /** Reads a page into `dir`/reference.json, its screenshots and its logo. */
  readReference: (url: string, dir: string) => Promise<void>;
  /** A screenshot of a local HTML page. */
  screenshot: (html: string, png: string) => Promise<void>;
  /** Regenerates the brand kit after a brand is saved, and fetches its faces. */
  installBrand: () => Promise<void>;
  /** Extracts everything a page is made of into `dir`: dna.json, faces, media, components, board. */
  extract: (url: string, dir: string) => Promise<void>;
  /** Opens a file or an address for the person to look at, before they're asked about it. */
  open?: (file: string) => void;
  /**
   * It is the person's turn on this page: the tab they already have goes to it, and one is opened
   * only when they have none. Without it, the page is opened.
   */
  show?: (page: string) => Promise<void>;
  /** Says on the page they have open what the agent is doing, or that it waits for them. */
  tell?: (doing: Doing) => void;
  /**
   * Serves a proposal page's folder on this computer, where the person picks and sends their
   * choice back (recorded as theirs, sealed). Its address. Without it the page is a file and the
   * person answers in the chat.
   */
  servePage?: (reference: string, dir: string, kind?: PageKind) => Promise<string>;
  /**
   * Only films are made here, as in the published tool: a storyboard saved under a name (the
   * older track, from our own recipes) is neither staged nor rendered.
   */
  filmsOnly?: boolean;
  /** Runs a component's scripts in a page and says what's wrong with them. */
  auditScripts?: (html: string, scripts: ScriptAct[], pageText: string) => Promise<ScriptFinding[]>;
  /** Reads a component's tree from its HTML copy. */
  readComponent?: (html: string) => Promise<ComponentReading>;
};

const NOT_A_FILM = (name: string) =>
  `"${name}" is not a film: only films are rendered. Start it with start_film and write the film with write_film.`;

export const VIDEO_NAME = /^[a-z][a-z0-9-]{1,40}$/;

type Stored = { hash: string; at: string };
type StillsRecord = Stored & StillsReport;
type Approval = Stored & { by: string; seal: string };

/** What an approval's seal vouches for: this person approved this version of this video. */
const approvalStatement = (name: string, hash: string) => `approve:${name}:${hash}`;

const hashOf = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 16);

export function paths(ctx: ToolContext, name: string) {
  if (!VIDEO_NAME.test(name)) {
    throw new Error(`"${name}" is not a video name: lowercase letters, digits and dashes.`);
  }
  const dir = join(ctx.workDir, name);
  return {
    dir,
    storyboard: join(dir, `agent-${name}.json`),
    stills: join(dir, "stills.json"),
    approval: join(dir, "approval.json"),
    sources: join(dir, "sources.json"),
    video: join(dir, `${name}.mp4`),
    /** Which version of the film the video is. */
    rendered: join(dir, "rendered.json"),
  };
}

const readStills = (file: string) =>
  existsSync(file) ? (whole(file) as StillsRecord | null) : null;
/** A record that is made again when it is missing: a damaged one counts as that. */
const whole = (file: string): unknown => {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as unknown;
  } catch {
    return null;
  }
};
/** The approval of a video, only when its seal is good: a hand-written one doesn't count. */
function readApproval(name: string, file: string): Approval | null {
  if (!existsSync(file)) return null;
  try {
    const a = JSON.parse(readFileSync(file, "utf8")) as Approval;
    return sealed(approvalStatement(name, a.hash), a.seal) ? a : null;
  } catch {
    return null;
  }
}

/** The storyboard saved under a name, and its hash. */
function current(ctx: ToolContext, name: string): { text: string; hash: string } | null {
  const file = paths(ctx, name).storyboard;
  if (!existsSync(file)) return null;
  readJson(file, "Write the film again with write_film_code.");
  const text = readFileSync(file, "utf8");
  return { text, hash: hashOf(text) };
}

/** The hash of what is saved under a name, damaged or not: only to tell if it changes. */
function hashBefore(ctx: ToolContext, name: string): string | null {
  const file = paths(ctx, name).storyboard;
  return existsSync(file) ? hashOf(readFileSync(file, "utf8")) : null;
}

const toJsonSchema = (schema: z.ZodType) =>
  z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });

// ── Choosing ───────────────────────────────────────────────────────────────────

export function listRecipes() {
  return Object.entries(recipes).map(([name, r]) => ({
    recipe: name,
    role: r.role,
    description: r.description,
    slots: toJsonSchema(r.slots),
  }));
}

export function listComponents() {
  return Object.values(components as Record<string, ComponentMeta>).map((c) => ({
    name: c.name,
    role: c.role,
    category: c.category,
    description: c.description,
  }));
}

export function getComponent(name: string) {
  const c = (components as Record<string, ComponentMeta | undefined>)[name];
  if (!c) {
    return { error: `There is no component "${name}". list_components lists them.` };
  }
  return {
    name: c.name,
    role: c.role,
    ...(c.claim && { claim: c.claim }),
    description: c.description,
    whenToUse: c.whenToUse,
    avoid: c.avoid,
    props: toJsonSchema(c.props),
    minDurationInFrames: c.minDurationInFrames,
    example: (c as { example?: unknown }).example,
  };
}

// ── Writing ────────────────────────────────────────────────────────────────────

/** Errors, and warnings without a reason in `waive`: what stands between the lint and a render. */
const blocking = (findings: LintFinding[]) => findings.filter((f) => f.waived === undefined);

/**
 * Validates a storyboard (or a scene), saves it under the name and returns the lint's
 * findings for export, with their fixes. Saving drops the sheet and the approval of the
 * previous version: they were for something else.
 */
export function writeStoryboard(
  ctx: ToolContext,
  name: string,
  storyboard: unknown,
  reference?: string,
) {
  syncBrands(ctx);
  if ((storyboard as { kind?: unknown } | null)?.kind === "film") {
    return {
      saved: false,
      errors: [
        { path: "kind", message: "A film is written with write_film, where it is checked." },
      ],
      next: "Write the film with write_film.",
    };
  }
  const r = validateScene(storyboard);
  if (!r.ok) {
    return {
      saved: false,
      errors: r.errors,
      next: "Fix the errors and write the storyboard again.",
    };
  }
  let sources: SourceCheck | null = null;
  if (reference !== undefined) {
    const ref = loadReference(ctx, reference);
    if (!ref) {
      return {
        saved: false,
        errors: [
          {
            path: "reference",
            message: `No reference "${reference}". Read it with read_reference.`,
          },
        ],
        next: "Read the reference first, or write the storyboard without one.",
      };
    }
    sources = checkSources(r.scene, ref);
    if (sources.errors.length > 0) {
      return {
        saved: false,
        errors: sources.errors,
        next: "Each figure and quote must say what its place in the reference says. Fix them and write it again.",
      };
    }
  }
  const p = paths(ctx, name);
  mkdirSync(p.dir, { recursive: true });
  const text = JSON.stringify(storyboard, null, 2) + "\n";
  const before = hashBefore(ctx, name);
  writeWhole(p.storyboard, text);
  if (sources) writeWhole(p.sources, JSON.stringify({ reference, ...sources }, null, 2) + "\n");
  else rmSync(p.sources, { force: true });
  if (before !== hashOf(text)) {
    rmSync(p.stills, { force: true });
    rmSync(p.approval, { force: true });
  }
  const { findings } = lintScene(r.scene, { export: true });
  const open = blocking(findings);
  return {
    saved: true,
    seconds: Math.round((sceneDuration(r.scene) / r.scene.fps) * 10) / 10,
    shots: r.scene.shots.map((s) => ({
      name: s.name,
      frames: s.duration,
      items: s.items.map((it) => it.component),
    })),
    findings,
    ...(sources &&
      sources.outside.length > 0 && {
        outside: sources.outside,
        note: "These claims come from outside the reference: the person approving will be asked to vouch for them.",
      }),
    next:
      open.length > 0
        ? `Fix the ${String(open.length)} open finding(s), or waive a warning with a reason in \`waive\`, and write it again.`
        : "Render the stills with render_stills.",
  };
}

// ── Films ──────────────────────────────────────────────────────────────────────

// The schema is kept out of the digest: with it, the answer runs past what an agent's client
// shows from one tool call. It has its own tool.
const NEXT_BASICS =
  "Before anything else, ask_basics: what you understood of their request, and what you would answer for them, on a page where they go through it one question at a time (where it is published, how long, how it is heard, for whom). Mark as said only what they said themself. Every step after goes by what they answer: don't ask any of it in the chat.";
const NEXT_WAIT_BASICS =
  'The questions are waiting for the person: call wait_for_choice with step "basics". If they answer in the chat, record it with choose_basics.';
const NEXT_ANGLES =
  "Look at the board and the components' pictures. Then read the brand (reading, feel, content) and propose_angles: two or three readings of what the film says, each with the page's own words, for the person to pick from before anything is drawn.";
const NEXT_EDIT_BRIEF =
  "The person asked for an edit of their own video: what it says is what they asked, so there is no angle to pick. look_at_video for each video, then write_brief from what they asked and what is seen: its message, who it is for, and in attention the moments that matter, the most important first. Evidence is what they said or what is seen, in plain words.";
const NEXT_EDIT_STORY =
  "propose_story with one storyboard: their video in stretches, each a beat with what is put over it, behind something in it or beside it (words are material of kind words). Keep the order and the length of the video unless they asked to change them, and add nothing they didn't ask for. If someone or something is to have words behind it, separate_video first. If it is spoken, add_transcript, any time before the sketches.";
const NEXT_EDIT_SKETCHES =
  "The person kept the plan. Read get_film_craft, then propose_sketches: every beat over its own stretch of their video, in the frame said below, in two or three ways that differ in what happens. An edit ends where its video ends: leave endings empty, unless they asked for a closing.";
const NEXT_EDIT_FILM =
  "The person picked a sketch for every beat. Write the film with write_film_code: their video playing on without a break, each beat the way of the sketch they picked (its source is where to start), and an ending only if one was picked. Then render_stills.";
/** Added to what comes next in a film with no page, where the rest speaks of one. */
const NO_PAGE =
  " There is no page in this film. Where a guide says the page, it means what the person asked and gave: never read a page to fill the gap, and never use Cutside's own.";
const NEXT_WAIT_ANGLE =
  'Angles are waiting for the person: give them the page propose_angles opened and call wait_for_choice with step "angle". If they answer in the chat, record it with choose_angle.';
const NEXT_BRIEF =
  "The person picked the angle. Write the brief with write_brief, carrying it: its message and audience as the angle says them, and what the viewer remembers first in attention. Then the tone, the evidence and the rest, from the page.";
const NEXT_MATERIAL =
  "The brief is written. show_material: it lays out everything the page has that a film can show (its components, the graphics and videos it moves, its pictures) on a page in front of the person, who picks what the film is made of. Nothing of the page goes in that they didn't pick.";
const NEXT_WORDS_ONLY =
  "The page has nothing to show but its words. Tell the person, and let them say: a video or a recording of theirs goes in with add_video, and then show_material. Without one, propose_story with the page's words alone (material of kind words): the film is type in motion.";
const NEXT_WAIT_MATERIAL =
  'The material is waiting for the person: give them the page show_material opened and call wait_for_choice with step "material". If they answer in the chat, record it with choose_material.';
const NEXT_STORY =
  "The person picked the material. propose_story: two storyboards of four to six beats (or as many as the length they asked for takes, below), each beat one thing the viewer watches, made of the material the person picked (and the page's own words), and the part of the angle it carries. Everything they picked is in the story. The two differ in what the viewer watches. The person picks one and edits it before anything moves.";
const NEXT_WAIT_STORY =
  'Storyboards are waiting for the person: give them the page propose_story opened and call wait_for_choice with step "story". If they answer in the chat, record it with choose_story.';
const NEXT_PROPOSE =
  "The person kept a story. Read get_film_craft (how a film is written as code, as motion graphics), read_component for each component its beats put on screen, then propose_sketches: every beat of their story, in its order, in two or three ways that differ in what happens (one is enough when the story has more than six beats), each a small film.tsx of a few seconds made of that beat's own material and ending the way it hands on; and two or three endings. The person picks one per row.";
const NEXT_WAIT_SKETCHES =
  'Sketches are waiting for the person: give them the page propose_sketches opened and call wait_for_choice with step "sketches". If they answer in the chat, record it with choose_sketches.';
const NEXT_FILM_CODE =
  "The person picked a sketch for every beat and an ending. Write the film with write_film_code: one film.tsx whose beats are their story's, in its order, then the ending, each moving the way of the sketch they picked (its source is where to start), handed on without a cut: what is on screen at the end of a beat becomes the start of the next. Then render_stills.";
const NEXT_CHOOSE =
  "A proposal is waiting for the person's answer: give them its page and call wait_for_choice; if they answer in the chat, call choose with the way they picked for each beat. To propose something else, call propose_motion again.";
const NEXT_ENDING =
  "The person picked how each beat moves. propose_ending: how each beat hands off to the next, two or three ways each (a two-scene sketch: the end of the beat, its transition, the start of the next; when something of the page is on screen in both, at least one way carries it across with a morph from its box to its box), and two or three endings that come out of their story (its figure landing, what it showed settling into the logo, its last line with the domain, the product at rest), each a one-scene sketch, none on a button, for the person to pick how the film flows and closes.";
const NEXT_WAIT_ENDING =
  'Endings are waiting for the person: give them the page propose_ending opened and call wait_for_choice with step "ending". If they answer in the chat, record it with choose_ending.';
const NEXT_REDONE =
  "The person picked the beat's new way: every other beat and the ending stay as they were. Change that beat's scene in the film to move the new way (its sketch is in what this returned), write_film again, then render_stills.";
const NEXT_FILM =
  "The person picked the ending. Write the film with write_film: one scene for each beat of their story, in its order, each moving the way they picked for it (its sketch is where to start), then the ending they picked as the last scene. Each beat hands off to the next the way they picked (its sketch shows the boxes and the transition), and the changes they asked for.";

/** What the film is made of, by id: what the person picked, or nothing when the page has only words. */
function materialNow(workDir: string, reference: string): string[] | null {
  const picked = chosenMaterial(workDir, reference);
  if (picked) return picked.picked.map((m) => m.id);
  const given = givenMaterial(workDir, reference);
  if (given) return given;
  return wordsOnly(workDir, reference) ? [] : null;
}

/**
 * With no page, all there is came from the person, for this film: it is picked already. Null when
 * there is a page to pick from, or more than a film can hold.
 */
function givenMaterial(workDir: string, reference: string): string[] | null {
  const dir = referenceDir(workDir, reference);
  if (!existsSync(join(dir, "dna.json")) || hasPage(dir)) return null;
  const ids = materialOf(readDna(dir)).map((m) => m.id);
  return ids.length <= MOST_MATERIAL ? ids : null;
}

const notStarted = (reference: string) =>
  `There is no film "${reference}" yet. Start it with start_film, from what the person asked and gave.`;

/** What comes next, said for the film this is: an edit has its own steps, and not every film a page. */
function nextFor(
  workDir: string,
  reference: string,
  step: "brief" | "story" | "sketches" | "film",
) {
  const dir = referenceDir(workDir, reference);
  const edit = isEdit(dir);
  const text = {
    brief: edit ? NEXT_EDIT_BRIEF : NEXT_BRIEF,
    story: edit ? NEXT_EDIT_STORY : NEXT_STORY,
    sketches: edit ? NEXT_EDIT_SKETCHES : NEXT_PROPOSE,
    film: edit ? NEXT_EDIT_FILM : NEXT_FILM_CODE,
  }[step];
  const asked = askedOf(workDir, reference, step);
  return (hasPage(dir) ? text : text + NO_PAGE) + asked;
}

/** What to do while the person hasn't answered what the film goes by; null when it can go on. */
function basicsFirst(workDir: string, reference: string): string | null {
  const start = startOf(referenceDir(workDir, reference));
  if (!start?.asks || chosenBasics(workDir, reference)) return null;
  return loadBasics(workDir, reference) ? NEXT_WAIT_BASICS : NEXT_BASICS;
}

/** What to do when the person hasn't said what the film says: an edit's brief says it for them. */
function angleFirst(workDir: string, reference: string): string {
  const dir = referenceDir(workDir, reference);
  const basics = basicsFirst(workDir, reference);
  if (basics) return basics;
  if (isEdit(dir)) return nextFor(workDir, reference, "brief");
  if (loadAngles(workDir, reference)) return NEXT_WAIT_ANGLE;
  const asked = askedOf(workDir, reference, "message");
  return hasPage(dir)
    ? NEXT_ANGLES + asked
    : `Look at what the person gave (look_at_video, and the pictures themselves), then propose_angles: two or three things the film could say, from what they asked. Evidence is what they said or what is seen.${NO_PAGE}${asked}`;
}

/** Whether the page has nothing to show but its words: there is nothing to pick from it. */
const wordsOnly = (workDir: string, reference: string) => {
  const dir = referenceDir(workDir, reference);
  return existsSync(join(dir, "dna.json")) && materialOf(readDna(dir)).length === 0;
};

/** What a story has to be told from now; null while the person hasn't picked an angle. */
function storyBasis(workDir: string, reference: string): StoryBasis | null {
  const picked = chosenAngle(workDir, reference);
  return picked ? { angle: picked.angle, material: materialNow(workDir, reference) } : null;
}

/** The story the person kept, while the angle and the material it was told from are still theirs. */
function storyNow(workDir: string, reference: string) {
  const now = storyBasis(workDir, reference);
  return now ? chosenStory(workDir, reference, now) : null;
}

/** Where a page stands on its way to a film: what it has, and what comes next. */
function standing(ctx: ToolContext, reference: string) {
  const angles = loadAngles(ctx.workDir, reference);
  const picked = chosenAngle(ctx.workDir, reference);
  const basics = chosenBasics(ctx.workDir, reference);
  const answered = basics ? { basics: basics.basics } : {};
  if (!picked || basicsFirst(ctx.workDir, reference))
    return {
      ...answered,
      ...(angles
        ? {
            angles: {
              page: join(anglesDir(ctx.workDir, reference), "index.html"),
              ids: angles.angles.map((a) => a.id),
            },
          }
        : {}),
      next: angleFirst(ctx.workDir, reference),
    };
  const brief = briefOf(referenceDir(ctx.workDir, reference));
  const material = brief ? chosenMaterial(ctx.workDir, reference) : null;
  const given = givenMaterial(ctx.workDir, reference);
  const words = brief !== null && given === null && wordsOnly(ctx.workDir, reference);
  const next = (step: Parameters<typeof nextFor>[2]) => nextFor(ctx.workDir, reference, step);
  const basis = storyBasis(ctx.workDir, reference);
  const stories = brief ? loadStories(ctx.workDir, reference) : null;
  const story = brief ? storyNow(ctx.workDir, reference) : null;
  const sketches = story ? loadSketches(ctx.workDir, reference) : null;
  const chosen = sketches ? sketchesInFull(ctx, reference) : null;
  return {
    ...answered,
    angle: picked.angle,
    ...(brief ? { brief } : {}),
    ...(story ? { story: story.story } : {}),
    ...(sketches && !chosen
      ? {
          sketched: {
            page: join(sketchesDir(ctx.workDir, reference), "page", "index.html"),
            ways: sketches.ways.map((w) => `${w.beat}: ${w.id} (${w.title})`),
          },
        }
      : {}),
    ...(chosen ? { chosen } : {}),
    ...(material ? { material: material.picked.map((m) => m.id) } : {}),
    next: !brief
      ? next("brief")
      : !material && !words && !given
        ? loadMaterial(ctx.workDir, reference)
          ? NEXT_WAIT_MATERIAL
          : NEXT_MATERIAL
        : !story
          ? stories && basis && storiesStand(stories, basis)
            ? NEXT_WAIT_STORY
            : words
              ? NEXT_WORDS_ONLY
              : next("story")
          : !sketches
            ? next("sketches")
            : !chosen
              ? NEXT_WAIT_SKETCHES
              : next("film"),
  };
}

/**
 * The brief of an extraction, if one stands, as an answer carries it: written after the person
 * picked an angle, and still saying it. A brief from before, or for another angle, is written again.
 */
function briefOf(dir: string) {
  if (!existsSync(join(dir, "dna.json"))) return null;
  const brief = loadBrief(dir, quotable(dir));
  const picked = chosenAngle(dirname(dirname(dir)), basename(dir));
  return brief && picked && briefAgainstAngle(brief, picked.angle).length === 0 ? brief : null;
}

/** Every field a film may have, with what each does: the film's JSON Schema. */
export function getFilmSchema() {
  return {
    schema: toJsonSchema(Film),
    guide: FILM_GUIDE,
    sounds: soundCatalog(),
    next: "Write the film with write_film.",
  };
}

/** Whether two addresses are the same page, however each is written. */
const samePage = (a: string, b: string) => {
  const plain = (u: string) => {
    if (!URL.canParse(u)) return u;
    const { hostname, port, pathname, search } = new URL(u);
    return `${hostname.replace(/^www\./, "")}:${port}${pathname.replace(/\/+$/, "")}${search}`;
  };
  return plain(a) === plain(b);
};

/** Reads a page into an extraction a film can be made from. */
export async function extractReference(ctx: ToolContext, name: string, url: string) {
  if (!VIDEO_NAME.test(name))
    throw new Error(`"${name}" is not a name: lowercase letters, digits and dashes.`);
  const dir = referenceDir(ctx.workDir, name);
  if (!URL.canParse(url))
    return {
      error: `"${url}" isn't an address. Give the page's whole address, like https://example.com/product.`,
    };
  // Everything decided under a name was decided for its page: another page is another name.
  const was = existsSync(join(dir, "dna.json"))
    ? (whole(join(dir, "dna.json")) as DnaLike | null)
    : null;
  if (was?.url && !samePage(was.url, url))
    return {
      error: `"${name}" is already the extraction of ${was.url}, and its angle, story and sketches are that page's. Extract ${url} under another name.`,
    };
  await ctx.extract(url, dir);
  // A brief written for an earlier reading stays only while the page still says its evidence.
  // What was proposed for it doesn't: its sketches name the parts of a page that was read again.
  dropProposal(ctx.workDir, name);
  dropSketches(ctx.workDir, name);
  // An edit says what the person asked, whatever the page says.
  if (!isEdit(dir)) keepAnglesIfStanding(ctx.workDir, name, quotable(dir) ?? pageText(dir));
  const warnings = readDna(dir).warnings ?? [];
  return {
    reference: name,
    ...(warnings.length
      ? {
          warnings,
          beforeYouGoOn:
            "This may not be the page the person meant. Look at the board, tell them what warnings says, and ask if it is right before you propose anything.",
        }
      : {}),
    ...digest(dir),
    guide: READING_GUIDE,
    ...standing(ctx, name),
  };
}

export type StartInput = {
  name: string;
  goal: Goal;
  asked: string;
  url?: string | undefined;
  videos?: { path: string; label?: string | undefined }[] | undefined;
  images?: { path: string; label?: string | undefined }[] | undefined;
  look?: Look | undefined;
};

/** Said when a page was going to be read that the person never named. */
export const notNamed = (url: string) =>
  `The person didn't name ${url}, so it isn't read. A film needs no page: start it from what they gave, or from what they said. If you think they mean a page, ask them which, and give their answer in asked. Never use Cutside's own page, or one you found, in its place.`;

/**
 * Starts a film from what the person asked: their own video to edit, or a film from a page, their
 * videos, their pictures, any of them together, or only what they said.
 */
export async function startFilm(ctx: ToolContext, input: StartInput) {
  const { name, goal, asked, url, videos = [], images = [], look } = input;
  if (!VIDEO_NAME.test(name))
    return {
      started: false,
      error: `"${name}" is not a name: lowercase letters, digits and dashes.`,
    };
  // Everything is looked at before anything is made: a wrong path costs nothing.
  if (url !== undefined && !namesPage(asked, url)) return { started: false, error: notNamed(url) };
  const dir = referenceDir(ctx.workDir, name);
  const again = existsSync(join(dir, "dna.json"));
  if (goal === "edit" && !videos.length && !(again && footageIn(dir).length))
    return {
      started: false,
      error:
        "An edit is of a video of the person's, and none was given. Ask them for its path. If they want a film made anew, the goal is film.",
    };
  const errors = [
    ...videos.map((v, i) => ({ path: `videos.${String(i)}`, of: v.path, says: footageProblem })),
    ...images.map((v, i) => ({ path: `images.${String(i)}`, of: v.path, says: pictureProblem })),
  ].flatMap(({ path, of, says }) => {
    const message = isAbsolute(of) ? says(of) : "Give its full path, as the person gave it.";
    return message ? [{ path, message }] : [];
  });
  if (errors.length)
    return { started: false, errors, next: "Fix the errors, or ask the person, and start again." };
  if (again && url === undefined && hasPage(dir) && !startOf(dir))
    return {
      started: false,
      error: `"${name}" is already the film of ${readDna(dir).url}. Start this one under another name.`,
    };

  const was = startOf(dir);
  if (url !== undefined) {
    const read = await extractReference(ctx, name, url);
    if ("error" in read) return { started: false, error: read.error };
  } else if (!again || (look && !hasPage(dir)))
    writeOwn(dir, join(await ctx.publicDir(), "fonts"), look);
  // A film already on its way from before they were asked goes on as it was.
  const asks = !again || was?.asks === true || chosenAngle(ctx.workDir, name) === null;
  saveStart(dir, goal, asked, asks);
  // What it says was decided for another kind of film.
  if (was && was.goal !== goal) {
    dropAngles(ctx.workDir, name);
    dropBasics(ctx.workDir, name);
  }

  for (const v of videos) {
    const r = await addVideo(ctx, name, v.path, v.label);
    if ("error" in r) return { started: false, error: `${v.path}: ${r.error}` };
  }
  for (const v of images) {
    try {
      await savePicture(dir, v.path, v.label ?? "");
    } catch (e) {
      return { started: false, error: sayError(e) };
    }
  }

  const own = footageIn(dir);
  const pictures = picturesIn(dir);
  const page = hasPage(dir);
  const from = [
    ...(page ? [`the page ${readDna(dir).url}`] : []),
    ...(own.length ? [`your ${own.length === 1 ? "video" : `${String(own.length)} videos`}`] : []),
    ...(pictures.length
      ? [`your ${pictures.length === 1 ? "picture" : `${String(pictures.length)} pictures`}`]
      : []),
  ];
  const main = own[0];
  const warnings = readDna(dir).warnings ?? [];
  return {
    started: true,
    reference: name,
    ...(warnings.length
      ? {
          warnings,
          beforeYouGoOn:
            "This may not be the page the person meant. Tell them what warnings says, and ask if it is right before you propose anything.",
        }
      : {}),
    ...(main && !page
      ? {
          format: `Unless the person says otherwise, the film has the ${goal === "edit" ? "size and the length" : "shape"} of their video: ${String(main.w)}x${String(main.h)}${goal === "edit" ? `, ${String(main.seconds)} seconds` : ""}.`,
        }
      : {}),
    toThePerson: [
      goal === "edit"
        ? `I'm editing ${from.join(" and ")}. ${page ? "" : "Nothing else goes in but what you asked for."}`.trim()
        : from.length
          ? `I'm making a film from ${from.join(", ")}.`
          : "I'm making a film from what you told me, with type and drawings in motion.",
    ],
    ...digest(dir),
    ...(page ? { guide: READING_GUIDE } : {}),
    ...standing(ctx, name),
    first: "Say toThePerson in their language before you go on, so they can correct it.",
  };
}

/**
 * Reads a page for a film already started: again, or for the first time when the person names one
 * later. A page they never named isn't read.
 */
export async function readPage(ctx: ToolContext, name: string, url: string, asked = "") {
  if (!VIDEO_NAME.test(name)) return extractReference(ctx, name, url);
  const dir = referenceDir(ctx.workDir, name);
  if (!existsSync(join(dir, "dna.json"))) return { error: notStarted(name) };
  const start = startOf(dir);
  const known = hasPage(dir);
  if (!known && !namesPage(`${start?.asked ?? ""}\n${asked}`, url)) return { error: notNamed(url) };
  const read = await extractReference(ctx, name, url);
  if (!("error" in read) && start && !known && asked)
    saveStart(dir, start.goal, `${start.asked}\n${asked}`, start.asks === true);
  return read;
}

/** Takes in a picture the person gave for their film. */
export async function addImage(ctx: ToolContext, reference: string, path: string, label = "") {
  if (!VIDEO_NAME.test(reference))
    return { error: `"${reference}" is not a name: lowercase letters, digits and dashes.` };
  const dir = referenceDir(ctx.workDir, reference);
  if (!existsSync(join(dir, "dna.json"))) return { error: notStarted(reference) };
  if (!isAbsolute(path)) return { error: "Give the picture's full path, as the person gave it." };
  const problem = pictureProblem(path);
  if (problem) return { error: problem };
  try {
    const one = await savePicture(dir, path, label);
    return {
      added: true,
      src: one.file,
      size: `${String(one.w)}x${String(one.h)}`,
      next: `It is part of the film's material now, as "${one.file}" (material of kind image). ${standing(ctx, reference).next}`,
    };
  } catch (e) {
    return { error: sayError(e) };
  }
}

/** What an extraction already made holds, without visiting the page again. */
export function getReference(ctx: ToolContext, name: string) {
  if (!VIDEO_NAME.test(name))
    return { error: `"${name}" is not a name: lowercase letters, digits and dashes.` };
  const dir = referenceDir(ctx.workDir, name);
  if (!existsSync(join(dir, "dna.json"))) return { error: notStarted(name) };
  return {
    reference: name,
    ...digest(dir),
    ...(hasPage(dir) ? { guide: READING_GUIDE } : {}),
    ...standing(ctx, name),
  };
}

/**
 * Saves what the agent read in a page: what it tells its visitor, to whom, in what tone, with
 * the page's own words as evidence. Answers with how those tones move.
 */
export function writeBrief(ctx: ToolContext, reference: string, brief: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      saved: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const dir = referenceDir(ctx.workDir, reference);
  if (!existsSync(join(dir, "dna.json")))
    return {
      saved: false,
      error: notStarted(reference),
    };
  const edit = isEdit(dir);
  const first = basicsFirst(ctx.workDir, reference);
  if (first)
    return {
      saved: false,
      error: `The person hasn't answered what the film of "${reference}" goes by. ${first}`,
    };
  const picked = chosenAngle(ctx.workDir, reference);
  if (!picked && !edit)
    return {
      saved: false,
      error: `The person hasn't picked what the film says for "${reference}" yet. ${angleFirst(ctx.workDir, reference)}`,
    };
  const r = checkBrief(brief, quotable(dir));
  if (!r.ok) {
    return { saved: false, errors: r.errors, next: "Fix the errors and write the brief again." };
  }
  // An edit says what the person asked for: its brief is where that is written down.
  const off = edit || !picked ? [] : briefAgainstAngle(r.brief, picked.angle);
  if (off.length)
    return {
      saved: false,
      errors: off,
      next: "Carry the angle the person picked, and write the brief again.",
    };
  const tone = chosenBasics(ctx.workDir, reference)?.basics.tone ?? [];
  if (tone.some((t, i) => r.brief.tone[i] !== t))
    return {
      saved: false,
      errors: [
        {
          path: "tone",
          message: `The person picked how it feels: the brief's tone starts with ${tone.join(", ")}.`,
        },
      ],
      next: "Write the brief again with their tone.",
    };
  if (edit) saveAskedAngle(ctx.workDir, reference, r.brief);
  saveBrief(dir, r.brief);
  return {
    saved: true,
    brief: r.brief,
    motion: motionFor(r.brief),
    toThePerson: briefInWords(r.brief),
    next: `Tell the person, in the lines of toThePerson, what you ${hasPage(dir) ? "read in their page" : "understood they want"}, so they can correct it before anything is made from it. ${hasPage(dir) ? NEXT_MATERIAL : standing(ctx, reference).next}`,
  };
}

// ── The basics ─────────────────────────────────────────────────────────────────

const dropBasics = (workDir: string, reference: string) => {
  rmSync(basicsDir(workDir, reference), { recursive: true, force: true });
};

/** A color as the page's reading has it, whole or in an object; null for anything else. */
function colorOf(v: unknown): string | null {
  const c = typeof v === "object" && v !== null && "color" in v ? v.color : v;
  return typeof c === "string" &&
    /^(#[0-9a-f]{3,8}|(rgb|hsl|oklch|oklab|lab|lch|color)a?\([^;"<>]*\))$/i.test(c)
    ? c
    : null;
}

/** What the film is made from so far, said to the person. */
function madeFrom(dir: string): string[] {
  const own = footageIn(dir);
  const pictures = picturesIn(dir);
  const named = (label: string, w: string) => (label ? `${w}: ${label}` : w);
  const made = [
    ...(hasPage(dir) ? [`Your page, ${readDna(dir).url}`] : []),
    ...own.map(
      (v) =>
        `${named(v.label, "Your video")}, ${String(Math.round(v.seconds))} s, ${String(v.w)}x${String(v.h)}`,
    ),
    ...pictures.map((v) => named(v.alt, "Your picture")),
  ];
  return made.length ? made : ["What you said"];
}

/**
 * Before anything else: what the person needs from the film, asked on a page one question at a
 * time, from what the agent understood. Asking again starts over from what it understands now.
 */
export async function askBasics(ctx: ToolContext, reference: string, understood: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      proposed: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const dir = referenceDir(ctx.workDir, reference);
  if (!existsSync(join(dir, "dna.json"))) return { proposed: false, error: notStarted(reference) };
  const edit = isEdit(dir);
  const [main] = footageIn(dir);
  // A film made from a page has a page's shape; one made from their video, their video's.
  const own =
    main && (edit || !hasPage(dir)) ? { w: main.w, h: main.h, seconds: main.seconds } : null;
  const facts: Facts = { edit, own };
  const r = saveUnderstood(ctx.workDir, reference, understood, facts);
  if (!r.ok)
    return { proposed: false, errors: r.errors, next: "Fix the errors and ask_basics again." };
  const out = basicsDir(ctx.workDir, reference);
  const page = join(out, "index.html");
  const poster = edit ? main?.poster : null;
  const picture = poster && existsSync(join(dir, poster)) ? "video.png" : undefined;
  if (poster && picture) copyFileSync(join(dir, poster), join(out, picture));
  const { measured } = readDna(dir);
  const faces = copyFaces(dirname(await ctx.publicDir()), out);
  writeWhole(
    page,
    basicsPage({
      name: reference,
      edit,
      own,
      start: r.saved.start,
      said: r.saved.said,
      made: madeFrom(dir),
      line: r.saved.line ?? (edit ? "Your words" : "Your film"),
      ground: colorOf(measured?.bg) ?? "#111111",
      ink: colorOf(measured?.headingInk) ?? colorOf(measured?.ink) ?? "#ffffff",
      ...(picture ? { picture } : {}),
      faces,
    }),
  );
  const served = await servePage(ctx, reference, page, "basics");
  if (!served) openNow(ctx, page);
  const address = served ?? pathToFileURL(page).href;
  return {
    proposed: true,
    page: address,
    toThePerson: [
      `Before starting ${reference}, a few questions, one at a time: ${address}`,
      ...basicsInWords(r.saved.start, facts),
      served
        ? "That is what I understood. Change what you like on the page and press Start: it comes straight back to me. You can also just tell me here."
        : "That is what I understood. Tell me what you would change, or that it is right.",
    ],
    next: served
      ? `Give the person the lines of toThePerson, in their language, with the link as it is. ${COMES_UP} Call wait_for_choice with step "basics" right away: it returns what they answered. If they answer in the chat instead, record it with choose_basics. Never answer for them.`
      : "Give the person the lines of toThePerson, in their language, and stop there. When they answer, record it with choose_basics. Never answer for them.",
  };
}

/**
 * Records what the person answered, from the page or the chat. What had been made from another
 * answer goes, from the first step it changes; sent again as it was, nothing does.
 */
export function recordBasics(ctx: ToolContext, reference: string, input: unknown, by: BasicsBy) {
  const { workDir } = ctx;
  const before = chosenBasics(workDir, reference);
  const r = saveBasicsChoice(workDir, reference, input, by);
  if (!r.ok) return r;
  const now = chosenBasics(workDir, reference);
  if (!now || !before) return { ...r, before: null, redo: null };
  const redo = redoneBy(before.basics, r.basics, now.facts);
  if (redo) {
    const dir = referenceDir(workDir, reference);
    if (redo === "message") dropAngles(workDir, reference);
    if (redo === "message" || redo === "brief") dropBrief(dir);
    if (redo === "message" || redo === "story") dropStories(workDir, reference);
    dropProposal(workDir, reference);
    dropSketches(workDir, reference);
  }
  // Where it goes counts for the draft they have too.
  const draft = draftOfReference(ctx, reference);
  if (draft && appsIn(before.basics).join() !== appsIn(r.basics).join())
    saveApps(workDir, draft, appsIn(r.basics), by);
  return { ...r, before: before.basics, redo };
}

/** What the person answered, as the agent gets it, with the step it leads to. */
function basicsAnswer(ctx: ToolContext, reference: string) {
  const c = chosenBasics(ctx.workDir, reference);
  if (!c) return null;
  const more = otherShapes(c.basics, c.facts).map((s) => SHAPES[s].called);
  return {
    chosen: true,
    step: "basics" as const,
    by: c.by,
    basics: c.basics,
    frame: frameFor(c.basics, c.facts),
    ...(more.length
      ? {
          shapes: `It is also wanted ${more.join(" and ")}: make only this frame now. Once its final video is approved, wait_for_notes returns the others to make from it.`,
        }
      : {}),
    next: standing(ctx, reference).next,
  };
}

/** Records, from the chat, what the person answered: only what they said. */
export function chooseBasics(ctx: ToolContext, reference: string, choice: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      chosen: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const r = recordBasics(ctx, reference, choice, "chat");
  if (!r.ok) return { chosen: false, errors: r.errors, next: "Fix the errors and choose again." };
  return basicsAnswer(ctx, reference) ?? { chosen: false, error: notStarted(reference) };
}

// ── The angle ──────────────────────────────────────────────────────────────────

/**
 * Before anything is drawn: two or three readings of what the film says, on a page the person
 * picks from. Proposing again replaces them, and what was picked from the earlier ones.
 */
export async function proposeAngles(ctx: ToolContext, reference: string, angles: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      proposed: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const dir = referenceDir(ctx.workDir, reference);
  if (!existsSync(join(dir, "dna.json")))
    return {
      proposed: false,
      error: notStarted(reference),
    };
  if (isEdit(dir))
    return {
      proposed: false,
      error: `"${reference}" is an edit of the person's video: they already said what they want, and there is nothing to pick here. ${angleFirst(ctx.workDir, reference)}`,
    };
  const first = basicsFirst(ctx.workDir, reference);
  if (first)
    return {
      proposed: false,
      error: `The person hasn't answered what the film of "${reference}" goes by. ${first}`,
    };
  const r = checkAngles(angles, quotable(dir));
  if (!r.ok)
    return {
      proposed: false,
      errors: r.errors,
      next: "Fix the errors and propose the angles again.",
    };
  saveAngles(ctx.workDir, reference, r.angles);
  const out = anglesDir(ctx.workDir, reference);
  const page = join(out, "index.html");
  const faces = copyFaces(dirname(await ctx.publicDir()), out);
  writeWhole(
    page,
    anglesPage({
      name: reference,
      angles: r.angles.map(({ ask, ...a }) => (ask ? { ...a, ask } : a)),
      page: hasPage(dir),
      faces,
    }),
  );
  const served = await servePage(ctx, reference, page, "angle");
  if (!served) openNow(ctx, page);
  const address = served ?? pathToFileURL(page).href;
  return {
    proposed: true,
    page: address,
    toThePerson: [
      `Before anything is drawn: what should the film of ${reference} say? ${String(r.angles.length)} ${hasPage(dir) ? "readings of the page, each with its own words" : "ways to tell what you asked for"}: ${address}`,
      ...anglesInWords(r.angles),
      served
        ? "Pick one on the page, rewrite its sentence if you want, and press Send: it comes straight back to me. You can also just tell me here."
        : "Tell me which one is right, or how you would say it.",
    ],
    next: served
      ? `Give the person the lines of toThePerson, in their language, with the link as it is. ${COMES_UP} Call wait_for_choice with step "angle" right away: it returns the angle they picked. If they answer in the chat instead, record it with choose_angle. Never pick for them.`
      : "Give the person the lines of toThePerson, in their language, and stop there. When they answer, record it with choose_angle. Never pick for them.",
  };
}

/** Said when an answer from the chat takes the place of what the person had picked: it may be stale. */
function replacing(by: "page" | "chat" | undefined, was: unknown, now: unknown, said: string) {
  if (!by || JSON.stringify(was) === JSON.stringify(now)) return {};
  return {
    replaced: `This replaces what the person picked before${by === "page" ? " on the page" : ""}: ${said}. Only right if they said so after.`,
  };
}

/** Records, from the chat, the angle the person picked and their sentence if they rewrote it. */
export function chooseAngle(ctx: ToolContext, reference: string, choice: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      chosen: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const before = chosenAngle(ctx.workDir, reference);
  const r = saveAngleChoice(ctx.workDir, reference, choice, "chat");
  if (!r.ok) return { chosen: false, errors: r.errors, next: "Fix the errors and choose again." };
  return {
    chosen: true,
    by: r.by,
    angle: r.angle,
    ...replacing(before?.by, before?.angle, r.angle, before ? `"${before.angle.message}"` : ""),
    next: nextFor(ctx.workDir, reference, "brief"),
  };
}

// ── The story ──────────────────────────────────────────────────────────────────

export type PageKind =
  | "basics"
  | "angle"
  | "material"
  | "transcript"
  | "story"
  | "film"
  | "ending"
  | "redo"
  | "sketches"
  | "notes";

/**
 * After the brief: everything the page has that a film can show, laid out for the person to pick
 * what the film is made of. The agent shows it all; it never picks.
 */
export async function showMaterial(ctx: ToolContext, reference: string, fits: Fits = []) {
  if (!VIDEO_NAME.test(reference))
    return {
      shown: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const dir = referenceDir(ctx.workDir, reference);
  if (!existsSync(join(dir, "dna.json")))
    return {
      shown: false,
      error: notStarted(reference),
    };
  const picked = chosenAngle(ctx.workDir, reference);
  if (!picked)
    return {
      shown: false,
      error: `The person hasn't picked what the film says for "${reference}". ${angleFirst(ctx.workDir, reference)}`,
    };
  if (!briefOf(dir))
    return {
      shown: false,
      error: `"${reference}" has no brief carrying what the film says. ${nextFor(ctx.workDir, reference, "brief")}`,
    };
  if (givenMaterial(ctx.workDir, reference))
    return {
      shown: false,
      error: `Everything there is for "${reference}" came from the person, for this film: there is nothing to pick. ${standing(ctx, reference).next}`,
    };
  const items = materialOf(readDna(dir));
  if (!items.length)
    return {
      shown: false,
      wordsOnly: true,
      toThePerson: [
        `The page of ${reference} has no pictures, videos or components a film can show: only its words.`,
        "A video or a screen recording of yours can go in the film: give me its path. Without one, the film is made of your words alone, as type in motion.",
      ],
      next: NEXT_WORDS_ONLY,
    };
  const known = new Set(items.map((m) => m.id));
  const errors = fits.flatMap((f, i) =>
    known.has(f.id)
      ? []
      : [
          {
            path: `fits.${String(i)}.id`,
            message: `"${f.id}" isn't something this page has for a film: ${[...known].slice(0, 40).join(", ")}.`,
          },
        ],
  );
  if (errors.length)
    return { shown: false, errors, next: "Fix the errors and call show_material again." };
  // The ones that go with the message first, in the order they were given.
  const why = new Map(fits.map((f) => [f.id, f.why]));
  const ranked = [...why.keys()];
  const inOrder = [
    ...ranked.flatMap((id) => items.filter((m) => m.id === id)),
    ...items.filter((m) => !why.has(m.id)),
  ];
  saveMaterial(ctx.workDir, reference, items);
  const out = materialDir(ctx.workDir, reference);
  // The page's own pictures and clips, next to the page that shows them.
  const copyOf = (file: string | null) => {
    if (!file) return undefined;
    const from = join(dir, file);
    if (!existsSync(from)) return undefined;
    const to = `material/${file.replaceAll("/", "-")}`;
    mkdirSync(join(out, "material"), { recursive: true });
    copyFileSync(from, join(out, to));
    return to;
  };
  const page = join(out, "index.html");
  const faces = copyFaces(dirname(await ctx.publicDir()), out);
  writeWhole(
    page,
    materialPage({
      name: reference,
      angle: picked.angle.message,
      faces,
      items: inOrder.map((m) => {
        const says = why.get(m.id);
        const picture = copyOf(m.picture);
        const clip = m.kind === "video" ? copyOf(m.id) : undefined;
        return {
          id: m.id,
          kind: m.kind,
          label: m.label,
          size: m.size,
          ...(says ? { why: says } : {}),
          ...(picture ? { picture } : {}),
          ...(clip ? { clip } : {}),
        };
      }),
    }),
  );
  const served = await servePage(ctx, reference, page, "material");
  if (!served) openNow(ctx, page);
  const address = served ?? pathToFileURL(page).href;
  const count = (k: string) => items.filter((m) => m.kind === k).length;
  return {
    shown: true,
    page: address,
    items: items.map((m) => ({ id: m.id, kind: m.kind, label: m.label })),
    toThePerson: [
      `What should the film of ${reference} be made of? ${hasPage(dir) ? "Everything your page shows, and what you gave, that a film can use" : "Everything you gave"}: ${address}`,
      `${String(count("video"))} moving (graphics and videos), ${String(count("component"))} components, ${String(count("image"))} pictures.`,
      served
        ? "Pick what goes in the film and press Send: the story is told only with what you pick. You can also just tell me here."
        : "Tell me what goes in the film: the story is told only with what you pick.",
    ],
    next: served
      ? `Give the person the lines of toThePerson, in their language, with the link as it is. ${COMES_UP} Call wait_for_choice with step "material" right away. If they answer in the chat instead, record it with choose_material. Never pick for them.`
      : "Give the person the lines of toThePerson, in their language, and stop there. When they answer, record it with choose_material. Never pick for them.",
  };
}

/** Records, from the chat, what the person picked for the film. */
export function chooseMaterial(ctx: ToolContext, reference: string, choice: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      chosen: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const before = chosenMaterial(ctx.workDir, reference);
  const r = saveMaterialChoice(ctx.workDir, reference, choice, "chat");
  if (!r.ok) return { chosen: false, errors: r.errors, next: "Fix the errors and choose again." };
  const ids = (l: { id: string }[] = []) => l.map((m) => m.id).sort();
  return {
    chosen: true,
    by: r.by,
    material: r.picked,
    ...replacing(before?.by, ids(before?.picked), ids(r.picked), ids(before?.picked).join(", ")),
    next: nextFor(ctx.workDir, reference, "story"),
  };
}

/** The fewest beats of a story that lasts what the person asked, when that is little. */
function leastBeats(workDir: string, reference: string): { least?: number } {
  const c = chosenBasics(workDir, reference);
  const span = c && spanOf(c.basics, c.facts);
  return span ? { least: Math.min(4, beatsFor(span)[0]) } : {};
}

const CARRIES_IN_WORDS: Record<Carries, string> = {
  message: "its message",
  remember: "what the viewer remembers",
  audience: "who it speaks to",
  ask: "what it asks",
};

/**
 * After the brief: two storyboards made of the page's material, on a page the person picks one
 * from and edits. Proposing again replaces them, and drops what was proposed from the old story.
 */
export async function proposeStory(ctx: ToolContext, reference: string, stories: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      proposed: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const dir = referenceDir(ctx.workDir, reference);
  if (!existsSync(join(dir, "dna.json")))
    return {
      proposed: false,
      error: notStarted(reference),
    };
  const picked = chosenAngle(ctx.workDir, reference);
  if (!picked)
    return {
      proposed: false,
      error: `The person hasn't picked what the film says for "${reference}". ${angleFirst(ctx.workDir, reference)}`,
    };
  if (!briefOf(dir))
    return {
      proposed: false,
      error: `"${reference}" has no brief carrying what the film says. ${nextFor(ctx.workDir, reference, "brief")}`,
    };
  const material = materialNow(ctx.workDir, reference);
  if (!material)
    return {
      proposed: false,
      error: `The person hasn't picked what the film of "${reference}" is made of. ${loadMaterial(ctx.workDir, reference) ? NEXT_WAIT_MATERIAL : NEXT_MATERIAL}`,
    };
  const facts = filmFacts(dir, reference);
  const r = checkStories(
    stories,
    {
      components: facts.components,
      files: facts.files,
      text: quotable(dir),
      picked: material,
      edit: isEdit(dir),
      ...leastBeats(ctx.workDir, reference),
    },
    picked.angle,
  );
  if (!r.ok)
    return {
      proposed: false,
      errors: r.errors,
      next: "Fix the errors and propose the story again.",
    };
  saveStories(ctx.workDir, reference, picked.angle.id, r.stories, {
    message: picked.angle.message,
    material,
  });
  // A proposal told another story.
  dropProposal(ctx.workDir, reference);
  dropSketches(ctx.workDir, reference);
  const out = storyDir(ctx.workDir, reference);
  // The page's own pictures, next to the page that shows them.
  const pictureOf = (file: string) => {
    const from = join(dir, file);
    if (!existsSync(from)) return undefined;
    const to = `material/${file.replaceAll("/", "-")}`;
    mkdirSync(join(out, "material"), { recursive: true });
    copyFileSync(from, join(out, to));
    return to;
  };
  const shown = r.stories.map((s) => ({
    id: s.id,
    title: s.title,
    beats: s.beats.map((b) => ({
      id: b.id,
      role: b.role,
      shows: b.shows,
      carries: CARRIES_IN_WORDS[b.carries],
      ...(b.handsOn ? { handsOn: true } : {}),
      material: b.material.map((m) => {
        const label = m.kind === "component" ? m.name : m.kind === "words" ? m.quote : m.src;
        const picture =
          m.kind === "component"
            ? pictureOf(`components/${m.name}.png`)
            : m.kind === "words"
              ? undefined
              : pictureOf(m.src);
        return picture ? { kind: m.kind, label, picture } : { kind: m.kind, label };
      }),
    })),
  }));
  const page = join(out, "index.html");
  const faces = copyFaces(dirname(await ctx.publicDir()), out);
  writeWhole(
    page,
    storyPage({ name: reference, angle: picked.angle.message, stories: shown, faces }),
  );
  const served = await servePage(ctx, reference, page, "story");
  if (!served) openNow(ctx, page);
  const address = served ?? pathToFileURL(page).href;
  return {
    proposed: true,
    page: address,
    toThePerson: [
      r.stories.length === 1
        ? `How ${reference} would go, moment by moment: ${address}`
        : `Two ways to tell the film of ${reference}, beat by beat, made of ${hasPage(dir) ? "your page" : "what you asked and gave"}: ${address}`,
      ...storiesInWords(r.stories),
      served
        ? "Pick one on the page, move or remove beats and rewrite what they show if you want, and press Send: it comes straight back to me. You can also just tell me here."
        : "Tell me which one, and what you would move, remove or say differently.",
    ],
    next: served
      ? `Give the person the lines of toThePerson, in their language, with the link as it is. ${COMES_UP} Call wait_for_choice with step "story" right away: it returns the story as they kept it. If they answer in the chat instead, record it with choose_story. Never pick for them.`
      : "Give the person the lines of toThePerson, in their language, and stop there. When they answer, record it with choose_story. Never pick for them.",
  };
}

/**
 * Records the story the person kept, from the page or the chat. What was made from another one
 * goes; sent again as it was, nothing does.
 */
export function recordStory(
  workDir: string,
  reference: string,
  choice: unknown,
  by: "page" | "chat",
) {
  const saved = loadStories(workDir, reference);
  const basis = storyBasis(workDir, reference);
  if (saved && basis && !storiesStand(saved, basis))
    return {
      ok: false as const,
      errors: [
        {
          path: "story",
          message:
            "You changed what the film says or what it is made of after these were made. Your agent makes new ones from that, and they come up here by themselves.",
        },
      ],
    };
  const before = chosenStory(workDir, reference);
  const r = saveStoryChoice(workDir, reference, choice, by);
  if (!r.ok) return r;
  if (before && JSON.stringify(before.story) === JSON.stringify(r.story))
    return { ...r, before, lost: false };
  const lost =
    loadSketches(workDir, reference) !== null || loadProposal(workDir, reference) !== null;
  dropProposal(workDir, reference);
  dropSketches(workDir, reference);
  return { ...r, before, lost };
}

/** Records, from the chat, the storyboard the person picked and how they edited it. */
export function chooseStory(ctx: ToolContext, reference: string, choice: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      chosen: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const r = recordStory(ctx.workDir, reference, choice, "chat");
  if (!r.ok) return { chosen: false, errors: r.errors, next: "Fix the errors and choose again." };
  const { before } = r;
  return {
    chosen: true,
    by: r.by,
    story: r.story,
    ...replacing(
      before?.by,
      before?.story,
      r.story,
      before ? `"${before.story.title}", ${before.story.beats.map((b) => b.id).join(", ")}` : "",
    ),
    ...(r.lost
      ? { lost: "What was sketched for the story before is gone: it told another one." }
      : {}),
    next: standing(ctx, reference).next,
  };
}

// ── Proposing ──────────────────────────────────────────────────────────────────

/**
 * Checks a proposal, renders each of its sketches and the page that shows them playing: the person
 * chooses there how the film is told before it is written.
 */
export async function propose(ctx: ToolContext, reference: string, proposal: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      proposed: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const dir = referenceDir(ctx.workDir, reference);
  if (!existsSync(join(dir, "dna.json")))
    return {
      proposed: false,
      error: notStarted(reference),
    };
  if (!chosenAngle(ctx.workDir, reference))
    return {
      proposed: false,
      error: `The person hasn't picked what the film says for "${reference}": nothing is drawn before. ${angleFirst(ctx.workDir, reference)}`,
    };
  const brief = briefOf(dir);
  if (!brief)
    return {
      proposed: false,
      error: `The page "${reference}" has no brief carrying the angle the person picked: a proposal answers what the page says. Write it with write_brief first.`,
    };
  const picked = chosenAngle(ctx.workDir, reference);
  const story = storyNow(ctx.workDir, reference);
  if (!story)
    return {
      proposed: false,
      error: `The person hasn't kept a story for "${reference}": a proposal tells their story. ${loadStories(ctx.workDir, reference) ? NEXT_WAIT_STORY : nextFor(ctx.workDir, reference, "story")}`,
    };
  const beats: StoryBeats = story.story.beats.map((b) => ({
    id: b.id,
    role: b.role,
    shows: b.shows,
    carries: b.carries,
    components: castOf({ ...story.story, beats: [b] }),
    ...(b.handsOn ? { handsOn: b.handsOn } : {}),
  }));
  const r = checkProposal(ctx.workDir, reference, proposal, beats);
  if (!r.ok)
    return { proposed: false, errors: r.errors, next: "Fix the errors and propose again." };
  // A brand's next film doesn't open the way its last one did.
  const last = picked ? lastFilm(ctx.workDir, reference, picked.angle.id) : null;
  const opening = last
    ? r.ways.flatMap((w) =>
        w.beat === beats[0]?.id && repeats({ title: w.title, motion: w.motion }, last.opening)
          ? [
              {
                path: `beats.0.ways.${String(r.proposal.beats[0]?.ways.findIndex((x) => x.id === w.id) ?? 0)}.sketch`,
                message: `"${w.id}" opens the way this brand's last film, "${last.film}", opened ("${last.opening.title}"): each of a brand's films opens its own way.`,
              },
            ]
          : [],
      )
    : [];
  if (opening.length)
    return { proposed: false, errors: opening, next: "Fix the errors and propose again." };
  // The same option titles as the page before were told like it, not from this page.
  const before = lastOptions(ctx.workDir);
  const titles = r.ways.map((w) => w.title);
  if (before && before.reference !== reference && sameOptions(before.titles, titles))
    r.notes.push(
      `These ways have the same titles as the ones proposed for "${before.reference}": name each by what this page's material does.`,
    );
  // One sketch at a time: each audit opens a browser.
  const scripts: { path: string; message: string }[] = [];
  for (const [i, b] of r.proposal.beats.entries())
    for (const [j, w] of b.ways.entries()) {
      const film = r.ways.find((x) => x.id === w.id)?.film;
      if (film)
        scripts.push(
          ...(await scriptErrors(ctx, film, `beats.${String(i)}.ways.${String(j)}.sketch.`)),
        );
    }
  if (scripts.length)
    return { proposed: false, errors: scripts, next: "Fix the scripts and propose again." };

  await stage(ctx, reference);
  const outDir = join(proposalDir(ctx.workDir, reference), "page");
  const motionOf = (id: string) => r.ways.find((x) => x.id === id)?.motion ?? [];
  const report = await ctx.renderProposal({
    reference,
    outDir,
    message: picked?.angle.message ?? brief.message,
    read: briefForPerson(brief),
    beats: r.proposal.beats.map((b) => {
      const beat = beats.find((x) => x.id === b.beat);
      return {
        id: b.beat,
        role: beat?.role ?? "",
        shows: beat?.shows ?? b.beat,
        ways: b.ways.map((w) => ({
          id: w.id,
          title: w.title,
          sketch: w.sketch,
          motion: motionOf(w.id),
        })),
      };
    }),
  });
  const stills = Object.fromEntries(report.sketches.map((s) => [s.id, s.stills]));
  if (report.findings.length > 0 || report.unmeasured > 0) {
    return {
      proposed: false,
      findings: report.findings,
      unmeasured: report.unmeasured,
      stills,
      next: "Fix what the sketches' stills report and propose again: nothing is shown to the person until every sketch is clean.",
    };
  }

  saveProposal(ctx.workDir, reference, r.proposal, beats);
  rememberOptions(ctx.workDir, reference, titles);
  // Served, the page takes the person's choice and sends it back; as a file, they answer in chat.
  const served = await servePage(ctx, reference, report.page);
  const address = served ?? pathToFileURL(report.page).href;
  if (!served) openNow(ctx, report.page);
  const link = (id: string) => `${address}#${id}`;
  const told = r.proposal.beats.map((b) => ({
    beat: b.beat,
    shows: beats.find((x) => x.id === b.beat)?.shows ?? b.beat,
    link: link(b.beat),
    ways: b.ways.map((w) => ({ id: w.id, title: w.title, moves: motionOf(w.id) })),
  }));
  return {
    proposed: true,
    page: report.page,
    beats: told,
    stills,
    ...(r.notes.length ? { look: r.notes } : {}),
    toThePerson: [
      `Your story for ${reference}, beat by beat, each moving in more than one way: ${address}`,
      ...told.map(
        (b, i) => `${String(i + 1)}. ${b.shows}: ${b.ways.map((w) => w.title).join(", or ")}`,
      ),
      served
        ? "Pick how each beat moves and anything you would change on the page, then press Send: it comes straight back to me. You can also just tell me here."
        : "Tell me how you want each beat to move, and what you would change.",
    ],
    next: served
      ? `Look at each sketch's stills. Then give the person the lines of toThePerson, in their language and with the link as it is. ${COMES_UP} Each sketch plays there, and it sends their choice back. Call wait_for_choice right away: it returns their choice as soon as they send it. If they answer in the chat instead, record it with choose, naming by id the way they picked for each beat. Never choose for them; if they want something else, propose again.`
      : `Look at each sketch's stills. Then give the person the lines of toThePerson, in their language and with the link as it is, and stop there: the choice is theirs. When they answer, call choose with it, naming by id the way they picked for each beat; if they want something else, propose again.`,
  };
}

/**
 * One beat of the draft, moved another way: two or three new ways for it, on a page with that
 * beat alone. Every other beat, and the ending, stay as the person picked them.
 */
export async function redoBeat(ctx: ToolContext, reference: string, redo: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      proposed: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const r = checkRedo(ctx.workDir, reference, redo);
  if (!r.ok)
    return { proposed: false, errors: r.errors, next: "Fix the errors and redo the beat again." };
  const saved = chosenOf(ctx.workDir, reference);
  const brief = briefOf(referenceDir(ctx.workDir, reference));
  if (!saved || !brief) return { proposed: false, error: NEXT_PROPOSE };
  const scripts: { path: string; message: string }[] = [];
  for (const [j, w] of r.ways.entries())
    scripts.push(...(await scriptErrors(ctx, w.film, `ways.${String(j)}.sketch.`)));
  if (scripts.length)
    return { proposed: false, errors: scripts, next: "Fix the scripts and redo the beat again." };

  const beat = saved.story.find((b) => b.id === r.redo.beat);
  const shows = beat?.shows ?? r.redo.beat;
  await stage(ctx, reference);
  const report = await ctx.renderProposal({
    reference,
    outDir: redoDir(ctx.workDir, reference),
    message: chosenAngle(ctx.workDir, reference)?.angle.message ?? brief.message,
    read: briefForPerson(brief),
    beats: [
      {
        id: r.redo.beat,
        role: beat?.role ?? "",
        shows,
        ways: r.redo.ways.map((w) => ({
          id: w.id,
          title: w.title,
          sketch: w.sketch,
          motion: r.ways.find((x) => x.id === w.id)?.motion ?? [],
        })),
      },
    ],
  });
  const stills = Object.fromEntries(report.sketches.map((x) => [x.id, x.stills]));
  if (report.findings.length > 0 || report.unmeasured > 0)
    return {
      proposed: false,
      findings: report.findings,
      unmeasured: report.unmeasured,
      stills,
      next: "Fix what the sketches' stills report and redo the beat again: nothing is shown to the person until every sketch is clean.",
    };
  saveRedo(ctx.workDir, reference, r.redo, saved.at);
  const served = await servePage(ctx, reference, report.page, "redo");
  const address = served ?? pathToFileURL(report.page).href;
  if (!served) openNow(ctx, report.page);
  return {
    proposed: true,
    page: report.page,
    beat: r.redo.beat,
    ways: r.ways.map((w) => ({ id: w.id, title: w.title, moves: w.motion })),
    stills,
    ...(r.notes.length ? { look: r.notes } : {}),
    toThePerson: [
      `"${shows}", moving other ways: ${address}`,
      ...r.redo.ways.map((w, i) => `${String(i + 1)}. ${w.title}`),
      served
        ? "Pick one, then press Send: every other beat stays as it is. You can also just tell me here."
        : "Tell me which one you want: every other beat stays as it is.",
    ],
    next: served
      ? `Look at each sketch's stills. Then give the person the lines of toThePerson, in their language and with the link as it is. ${COMES_UP} Call wait_for_choice with step "redo" right away. If they answer in the chat instead, record it with choose_redo. Never choose for them.`
      : `Look at each sketch's stills. Then give the person the lines of toThePerson, in their language and with the link as it is, and stop there. When they answer, call choose_redo with it.`,
  };
}

/** Records the new way the person picked in the chat for the beat being redone. */
export function chooseRedo(ctx: ToolContext, reference: string, choice: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      chosen: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const r = saveRedoChoice(ctx.workDir, reference, choice);
  if (!r.ok) return { chosen: false, errors: r.errors, next: "Fix the errors and choose again." };
  return { chosen: true, ...chosenInFull(r.saved), next: NEXT_REDONE };
}

/**
 * Shows the person how the film could end: two or three endings out of their story, each a
 * sketch, on a page they pick from. Comes after they picked how each beat moves.
 */
export async function proposeEnding(ctx: ToolContext, reference: string, endings: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      proposed: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const motion = chosenOf(ctx.workDir, reference);
  if (!motion)
    return {
      proposed: false,
      error: `The person hasn't picked how each beat moves for "${reference}" yet: the ending closes that film. ${loadProposal(ctx.workDir, reference) ? NEXT_CHOOSE : NEXT_PROPOSE}`,
    };
  const brief = briefOf(referenceDir(ctx.workDir, reference));
  const picked = chosenAngle(ctx.workDir, reference);
  const story = storyNow(ctx.workDir, reference);
  if (!brief || !story || !picked)
    return { proposed: false, error: `The page "${reference}" has no story kept: ${NEXT_STORY}` };
  const last = lastFilm(ctx.workDir, reference, picked.angle.id);
  // Each beat as the person picked it to move: what can carry on from one to the next.
  const flow: FlowBeat[] = chosenInFull(motion).beats.map((b) => {
    const beat = motion.story.find((x) => x.id === b.beat);
    return {
      beat: b.beat,
      components: beat?.components ?? [],
      pieces: piecesOfSketch(b.way.sketch),
      ...(beat?.handsOn ? { handsOn: beat.handsOn } : {}),
    };
  });
  const r = checkEndings(ctx.workDir, reference, endings, castOf(story.story), last, flow);
  if (!r.ok)
    return {
      proposed: false,
      errors: r.errors,
      next: "Fix the errors and propose the endings again.",
    };
  const scripts: { path: string; message: string }[] = [];
  for (const [i, w] of r.ways.entries())
    scripts.push(...(await scriptErrors(ctx, w.film, `ways.${String(i)}.sketch.`)));
  for (const w of r.handoffs)
    scripts.push(...(await scriptErrors(ctx, w.film, `handoffs (${w.id}).sketch.`)));
  if (scripts.length)
    return {
      proposed: false,
      errors: scripts,
      next: "Fix the scripts and propose the endings again.",
    };

  await stage(ctx, reference);
  const report = await ctx.renderProposal({
    reference,
    outDir: endingDir(ctx.workDir, reference),
    step: "ending",
    message: picked.angle.message,
    read: briefForPerson(brief),
    beats: [
      ...r.endings.handoffs.map((h) => {
        const to = r.handoffs.find((x) => x.from === h.from)?.to ?? "";
        return {
          id: `from-${h.from}`,
          role: "handoff",
          shows: `From ${h.from} into ${to}`,
          ways: h.ways.map((w) => ({
            id: w.id,
            title: w.title,
            sketch: w.sketch,
            motion: r.handoffs.find((x) => x.id === w.id)?.motion ?? [],
          })),
        };
      }),
      {
        id: "ending",
        role: "ending",
        shows: "How the film closes",
        ways: r.endings.ways.map((w) => ({
          id: w.id,
          title: w.title,
          sketch: w.sketch,
          motion: r.ways.find((x) => x.id === w.id)?.motion ?? [],
        })),
      },
    ],
  });
  const stills = Object.fromEntries(report.sketches.map((x) => [x.id, x.stills]));
  if (report.findings.length > 0 || report.unmeasured > 0)
    return {
      proposed: false,
      findings: report.findings,
      unmeasured: report.unmeasured,
      stills,
      next: "Fix what the sketches' stills report and propose the endings again: nothing is shown to the person until every sketch is clean.",
    };
  saveEndings(ctx.workDir, reference, r.endings, motion.at);
  const served = await servePage(ctx, reference, report.page, "ending");
  const address = served ?? pathToFileURL(report.page).href;
  if (!served) openNow(ctx, report.page);
  return {
    proposed: true,
    page: report.page,
    endings: r.ways.map((w) => ({ id: w.id, title: w.title, moves: w.motion })),
    handoffs: r.handoffs.map((w) => ({
      from: w.from,
      to: w.to,
      id: w.id,
      title: w.title,
      does: w.motion,
    })),
    stills,
    ...(r.notes.length ? { look: r.notes } : {}),
    toThePerson: [
      `How your film could go from beat to beat, and end: ${address}`,
      ...r.endings.handoffs.map((h) => `From ${h.from}: ${h.ways.map((w) => w.title).join(" / ")}`),
      `The ending: ${r.ways.map((w) => w.title).join(" / ")}`,
      served
        ? "Pick one of each and anything you would change, then press Send: it comes straight back to me. You can also just tell me here."
        : "Tell me which way you want from each beat, which ending, and what you would change.",
    ],
    next: served
      ? `Look at each sketch's stills. Then give the person the lines of toThePerson, in their language and with the link as it is. ${COMES_UP} Call wait_for_choice with step "ending" right away. If they answer in the chat instead, record it with choose_ending. Never choose for them.`
      : `Look at each sketch's stills. Then give the person the lines of toThePerson, in their language and with the link as it is, and stop there. When they answer, call choose_ending with it.`,
  };
}

/** Records the ending the person picked in the chat. */
export function chooseEnding(ctx: ToolContext, reference: string, choice: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      chosen: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const r = saveEndingChoice(ctx.workDir, reference, choice);
  if (!r.ok) return { chosen: false, errors: r.errors, next: "Fix the errors and choose again." };
  return { chosen: true, ending: chosenEnding(ctx.workDir, reference), next: NEXT_FILM };
}

/** Serves a proposal page where the person can send their choice from it; null if it can't. */
async function servePage(
  ctx: ToolContext,
  reference: string,
  page: string,
  kind: PageKind = "film",
) {
  if (!ctx.servePage) return null;
  try {
    return await ctx.servePage(reference, dirname(page), kind);
  } catch {
    return null;
  }
}
/** The version of each page this process has shown them: waiting again doesn't bring it up again. */
const shown = new Map<string, number>();

/** A page that can't be served is a file, and nobody waits on it: it is opened as it is made. */
function openNow(ctx: ToolContext, page: string) {
  if (existsSync(page)) shown.set(page, statSync(page).mtimeMs);
  ctx.open?.(page);
}

/**
 * The page a wait is for, in front of the person: only now, when the agent has nothing left to do
 * to it. The agent may have started again since they last saw it, so it is served here.
 */
async function theirTurn(
  ctx: ToolContext,
  page: string,
  serve: (page: string) => Promise<string | null>,
): Promise<string> {
  if (!existsSync(page)) return page;
  const address = (await serve(page)) ?? page;
  const version = statSync(page).mtimeMs;
  if (shown.get(address) !== version) {
    shown.set(address, version);
    if (ctx.show) await ctx.show(address);
    else ctx.open?.(address);
  }
  return address;
}

/** Said to the agent with a page it made: nothing of it is seen until it waits. */
const COMES_UP =
  "They don't see the page yet: it comes up by itself, in the one tab they work in, when you wait for them.";

type Waiting = {
  within?: number;
  every?: number;
  signal?: AbortSignal;
  /** Called while waiting, every few seconds: keeps the client's call alive, with the page. */
  onWait?: (waited: number, page: string) => void;
};

/** Looks for an answer until there is one, or it has waited enough: then, where it is given. */
async function waitUntil<T extends object>(
  ctx: ToolContext,
  answer: () => T | null,
  page: () => Promise<string>,
  { within = WAIT_FOR_CHOICE, every = 500, signal, onWait }: Waiting,
  /** What their page says of the agent meanwhile, when it isn't only waiting. */
  doing: Doing = {},
): Promise<{ answer: T } | { page: string }> {
  const first = answer();
  if (first) return { answer: first };
  const address = await page();
  if (address.startsWith("http:")) ctx.tell?.({ ...doing, waitsOn: address });
  const started = performance.now();
  let told = -Infinity;
  for (;;) {
    const now = answer();
    if (now) return { answer: now };
    const waited = performance.now() - started;
    if (signal?.aborted || waited >= within) return { page: address };
    if (waited - told >= 5000) {
      told = waited;
      onWait?.(waited, address);
    }
    await new Promise((done) => setTimeout(done, every));
  }
}

/** How long one wait for the person lasts before the agent hears "not yet". */
export const WAIT_FOR_CHOICE = 10 * 60_000;

/** Every step the person answers on a page: where its page is, what answers it, what comes after. */
type Step = Exclude<PageKind, "notes">;

/**
 * Waits for the person to send their choice from the proposal page, and returns it in full to
 * write from. A choice already recorded for this proposal comes back at once.
 */
export async function waitForChoice(
  ctx: ToolContext,
  reference: string,
  {
    step = "film",
    ...waiting
  }: Waiting & {
    /** What the person is choosing: the angle (what the film says), the story, or how it is told. */
    step?: Step;
  } = {},
) {
  if (!VIDEO_NAME.test(reference))
    return {
      chosen: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const at = waitedOn(ctx, reference, step);
  if ("error" in at) return { chosen: false, error: at.error };
  // Cut short by a restart, the clips of their sketches go on being made.
  if (step === "sketches" && ctx.finishSketches && !chosenSketches(ctx.workDir, reference)) {
    await stage(ctx, reference);
    ctx.finishSketches(reference);
  }
  const serve = at.serve ?? ((page: string) => servePage(ctx, reference, page, step));
  const changed = changedBefore(ctx, reference, step);
  // What it waits for may stop standing meanwhile: they went back, and what this came from changed.
  const now = () => {
    const gone = waitedOn(ctx, reference, step);
    return "error" in gone ? { chosen: false, error: gone.error } : null;
  };
  const r = await waitUntil(
    ctx,
    () => changed() ?? at.answer() ?? now(),
    () => theirTurn(ctx, at.page, serve),
    waiting,
  );
  if ("answer" in r) return r.answer;
  return {
    chosen: false,
    waiting: true,
    page: r.page,
    next: `The person hasn't sent ${at.what} yet (their page: ${r.page}). Call wait_for_choice with step "${step}" again to keep waiting${at.meanwhile ?? ""}, or, if they answered in the chat, record it with ${at.record}. Never choose for them.`,
  };
}

const DECISIONS = ["basics", "angle", "material", "story", "sketches"] as const;

/**
 * Tells when the person goes back and sends something else for a decision that comes before the
 * one waited for: what they wait for comes from it, so the agent hears it at once.
 */
function changedBefore(ctx: ToolContext, reference: string, step: Step | "notes") {
  const at = (DECISIONS as readonly string[]).indexOf(step);
  const before = DECISIONS.slice(0, at < 0 ? DECISIONS.length : at);
  const read = (d: (typeof DECISIONS)[number]): string | undefined => {
    const { workDir } = ctx;
    if (d === "basics") return JSON.stringify(chosenBasics(workDir, reference)?.basics);
    if (d === "angle") return JSON.stringify(chosenAngle(workDir, reference)?.angle);
    if (d === "material") {
      const m = chosenMaterial(workDir, reference);
      return JSON.stringify(m && [m.picked.map((x) => x.id), m.note]);
    }
    if (d === "story") return JSON.stringify(chosenStory(workDir, reference)?.story);
    const s = chosenSketches(workDir, reference);
    return JSON.stringify(s && [s.picked.map((w) => w.id), s.changes]);
  };
  const was = before.map(read);
  return () => {
    const k = before.findIndex((d, i) => {
      const now = read(d);
      return now !== was[i] && now !== undefined && now !== "null";
    });
    const d = before[k];
    return d
      ? {
          chosen: false,
          changed: d,
          next: `The person went back and sent something else for the ${d}: what you were waiting for came from what they had sent before. Call wait_for_choice with step "${d}": it returns at once with what they want now. Then do again, from it, what comes after.`,
        }
      : null;
  };
}

type WaitedOn = {
  page: string;
  /** How its page is served, when it isn't by the reference alone. */
  serve?: (page: string) => Promise<string | null>;
  answer: () => object | null;
  what: string;
  record: string;
  meanwhile?: string;
};

function waitedOn(ctx: ToolContext, reference: string, step: Step): WaitedOn | { error: string } {
  const nothing = (tool: string) => ({
    error: `Nothing was proposed for "${reference}" yet: ${tool} first.`,
  });
  const { workDir } = ctx;
  if (step === "basics") {
    if (!loadBasics(workDir, reference)) return nothing("ask_basics");
    return {
      page: join(basicsDir(workDir, reference), "index.html"),
      what: "their answers",
      record: "choose_basics",
      answer: () => basicsAnswer(ctx, reference),
    };
  }
  if (step === "angle") {
    if (!loadAngles(workDir, reference)) return nothing("propose_angles");
    return {
      page: join(anglesDir(workDir, reference), "index.html"),
      what: "the angle they pick",
      record: "choose_angle",
      answer: () => {
        const picked = chosenAngle(workDir, reference);
        return (
          picked && {
            chosen: true,
            step,
            by: picked.by,
            angle: picked.angle,
            next: nextFor(workDir, reference, "brief"),
          }
        );
      },
    };
  }
  if (step === "material") {
    if (!loadMaterial(workDir, reference))
      return { error: `No material was shown for "${reference}": show_material first.` };
    return {
      page: join(materialDir(workDir, reference), "index.html"),
      what: "what goes in the film",
      record: "choose_material",
      answer: () => {
        const now = chosenMaterial(workDir, reference);
        return (
          now && {
            chosen: true,
            step,
            by: now.by,
            material: now.picked,
            ...(now.note ? { note: now.note } : {}),
            next: nextFor(workDir, reference, "story"),
          }
        );
      },
    };
  }
  if (step === "transcript") {
    const dir = referenceDir(workDir, reference);
    // The one given last: sending another one's captions doesn't change which.
    const last = transcriptsIn(dir)
      .sort((a, b) => a.at.localeCompare(b.at))
      .at(-1);
    if (!last)
      return { error: `No transcript was given for "${reference}": add_transcript first.` };
    return {
      page: join(transcriptDir(ctx, reference, last.src), "index.html"),
      serve: (page) => serveCaptions(ctx, reference, last.src, page),
      what: "the captions",
      record: "choose_transcript",
      meanwhile:
        ", or go on with the film meanwhile (its captions show the words as they are until they correct them)",
      answer: () =>
        chosenTranscript(dir, last.src) ? transcriptKept(ctx, reference, last.src) : null,
    };
  }
  if (step === "story") {
    const saved = loadStories(workDir, reference);
    if (!saved) return nothing("propose_story");
    const basis = storyBasis(workDir, reference);
    if (basis && !storiesStand(saved, basis))
      return {
        error: `The storyboards of "${reference}" were told before the person changed what the film says or what it is made of. ${nextFor(workDir, reference, "story")}`,
      };
    return {
      page: join(storyDir(workDir, reference), "index.html"),
      what: "the story they keep",
      record: "choose_story",
      answer: () => {
        const kept = chosenStory(workDir, reference);
        return (
          kept && {
            chosen: true,
            step,
            by: kept.by,
            story: kept.story,
            next: nextFor(workDir, reference, "sketches"),
          }
        );
      },
    };
  }
  if (step === "sketches") {
    if (!loadSketches(workDir, reference))
      return { error: `Nothing was sketched for "${reference}": propose_sketches first.` };
    // A pick already sent is returned at once: proposing again is what clears it.
    return {
      page: join(sketchesDir(workDir, reference), "page", "index.html"),
      what: "their pick",
      record: "choose_sketches",
      answer: () => {
        const now = sketchesInFull(ctx, reference);
        return now && { chosen: true, step, ...now, next: nextFor(workDir, reference, "film") };
      },
    };
  }
  if (step === "ending") {
    if (!loadEndings(workDir, reference)) return nothing("propose_ending");
    return {
      page: join(endingDir(workDir, reference), "index.html"),
      what: "the ending they pick",
      record: "choose_ending",
      answer: () => {
        const ending = chosenEnding(workDir, reference);
        return ending && { chosen: true, step, by: ending.by, ending, next: NEXT_FILM };
      },
    };
  }
  if (step === "redo") {
    if (!loadRedo(workDir, reference))
      return { error: `No beat of "${reference}" is being redone: redo_beat first.` };
    const before = chosenOf(workDir, reference)?.chosen.at;
    return {
      page: join(redoDir(workDir, reference), "index.html"),
      what: "their pick",
      record: "choose_redo",
      answer: () => {
        const now = chosenOf(workDir, reference);
        return now && now.chosen.at !== before && !loadRedo(workDir, reference)
          ? { chosen: true, step, by: now.chosen.by, ...chosenInFull(now), next: NEXT_REDONE }
          : null;
      },
    };
  }
  if (!loadProposal(workDir, reference)) return nothing("propose_motion");
  return {
    page: join(proposalDir(workDir, reference), "page", "index.html"),
    what: "a choice",
    record: "choose",
    answer: () => {
      const saved = chosenOf(workDir, reference);
      if (!saved) return null;
      const brief = briefOf(referenceDir(workDir, reference));
      const kept = chosenStory(workDir, reference);
      return {
        chosen: true,
        by: chosenBy(saved),
        ...chosenInFull(saved),
        ...(kept ? { story: kept.story } : {}),
        ...(brief ? { brief: briefInShort(brief) } : {}),
        next: NEXT_ENDING,
      };
    },
  };
}

/** Records what the person chose from the proposal, and returns it in full to write from. */
export function choose(ctx: ToolContext, reference: string, choice: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      chosen: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const r = saveChoice(ctx.workDir, reference, choice);
  if (!r.ok) return { chosen: false, errors: r.errors, next: "Fix the errors and choose again." };
  const brief = briefOf(referenceDir(ctx.workDir, reference));
  return {
    chosen: true,
    ...chosenInFull(r.saved),
    ...(brief ? { brief: briefInShort(brief) } : {}),
    next: NEXT_ENDING,
  };
}

/** Validates a film against its extraction and saves it under the name, like a storyboard. */
export function writeFilm(ctx: ToolContext, name: string, film: unknown) {
  const r = checkFilm(ctx.workDir, film);
  if (!r.ok) {
    return { saved: false, errors: r.errors, next: "Fix the errors and write the film again." };
  }
  // A film is written from a reading of its page, not straight from its parts.
  const brief = briefOf(referenceDir(ctx.workDir, r.film.reference));
  if (!brief) {
    return {
      saved: false,
      errors: [
        {
          path: "reference",
          message: `The page "${r.film.reference}" has no brief carrying the angle the person picked. Read the brand first: propose_angles for them to pick what the film says, then write_brief.`,
        },
      ],
      next: "Get the person's angle (propose_angles), write the brief with write_brief, then write the film again.",
    };
  }
  // And in the ways a person picked for each beat, from sketches they watched.
  const chosen = chosenOf(ctx.workDir, r.film.reference);
  if (!chosen) {
    const waiting = loadProposal(ctx.workDir, r.film.reference) !== null;
    return {
      saved: false,
      errors: [
        {
          path: "reference",
          message: waiting
            ? `The person hasn't picked how each beat moves for "${r.film.reference}" yet. Give them the proposal's page and call wait_for_choice, or choose with their answer in the chat.`
            : `The page "${r.film.reference}" has no proposal. Before a film, the person picks how each beat of their story moves: propose_motion.`,
        },
      ],
      next: waiting
        ? "Wait for the person's choice, then write the film again."
        : "Propose with propose_motion, give the person its page, and write the film once they chose.",
    };
  }
  // And in the ending they picked, the last thing decided before the film.
  const ending = chosenEnding(ctx.workDir, r.film.reference);
  if (!ending) {
    const waiting = loadEndings(ctx.workDir, r.film.reference) !== null;
    return {
      saved: false,
      errors: [
        {
          path: "reference",
          message: waiting
            ? `The person hasn't picked how the film ends for "${r.film.reference}" yet.`
            : `No endings were proposed for "${r.film.reference}": the person picks how the film closes, out of their story.`,
        },
      ],
      next: waiting ? NEXT_WAIT_ENDING : NEXT_ENDING,
    };
  }
  // The effect they picked on a component is what that component does in the film. When they
  // also asked for changes, the difference may be theirs: it is said, not refused.
  const missing = missingFromFilm(chosen, r.film, ending);
  if (r.film.scenes.length === chosen.beats.length + 1)
    missing.push(
      ...handoffsMissing(
        ending.handoffs,
        chosen.beats.map((b) => b.beat),
        r.film,
      ),
    );
  if (missing.length > 0 && !chosen.chosen.changes && !ending.changes) {
    return {
      saved: false,
      errors: missing.map((message) => ({ path: "scenes", message })),
      chosen: chosenInShort(chosen),
      next: "Give each beat a scene, in the story's order, each component doing the acts of the way the person picked for its beat (its sketch is in what choose returned), then the ending they picked as the last scene, and write the film again. To do something else, propose again and ask them.",
    };
  }
  const p = paths(ctx, name);
  mkdirSync(p.dir, { recursive: true });
  const text = JSON.stringify(film, null, 2) + "\n";
  const before = hashBefore(ctx, name);
  writeWhole(p.storyboard, text);
  rmSync(p.sources, { force: true });
  // How this film opens and ends: the brand's next film does neither the same way.
  const first = chosenInFull(chosen).beats[0];
  if (first)
    remember(ctx.workDir, {
      film: name,
      reference: r.film.reference,
      angle: chosenAngle(ctx.workDir, r.film.reference)?.angle.id ?? "",
      at: new Date().toISOString(),
      opening: { title: first.way.title, motion: motionOf(first.way.sketch) },
      ending: { title: ending.title, motion: ending.motion },
    });
  if (before !== hashOf(text)) {
    rmSync(p.stills, { force: true });
    rmSync(p.approval, { force: true });
  }
  return {
    saved: true,
    seconds: r.seconds,
    ...(r.notes.length || missing.length ? { look: [...r.notes, ...missing] } : {}),
    scenes: r.film.scenes.map((s) => ({
      id: s.id,
      frames: s.duration,
      handoff: s.transition?.kind ?? null,
    })),
    brief: briefInShort(brief),
    chosen: { ...chosenInShort(chosen), ending: ending.title },
    next: "Read the film against its brief and against what the person chose once more: each scene serves the message, each beat of their story is a scene in its order, and each moves the way they picked for it. Then render the stills with render_stills.",
  };
}

// ── Sketches written as code ───────────────────────────────────────────────────

/** The person's story as the sketches answer it, or why there is none yet. */
function storyForSketches(ctx: ToolContext, reference: string) {
  if (!VIDEO_NAME.test(reference))
    return { error: `"${reference}" is not a name: lowercase letters, digits and dashes.` };
  const dir = referenceDir(ctx.workDir, reference);
  if (!existsSync(join(dir, "dna.json"))) return { error: notStarted(reference) };
  const picked = chosenAngle(ctx.workDir, reference);
  if (!picked)
    return {
      error: `The person hasn't picked what the film says for "${reference}": nothing is drawn before. ${angleFirst(ctx.workDir, reference)}`,
    };
  const brief = briefOf(dir);
  if (!brief)
    return {
      error: `"${reference}" has no brief carrying the angle the person picked. Write it with write_brief first.`,
    };
  const story = storyNow(ctx.workDir, reference);
  if (!story)
    return {
      error: `The person hasn't kept a story for "${reference}": the sketches tell their story. ${loadStories(ctx.workDir, reference) ? NEXT_WAIT_STORY : nextFor(ctx.workDir, reference, "story")}`,
    };
  const beats: SketchBeat[] = story.story.beats.map((b) => ({
    id: b.id,
    role: b.role,
    shows: b.shows,
    material: b.material,
  }));
  return { dir, picked, brief, story: story.story, beats };
}

const sayError = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Whether what stopped a render is in the film's own code, and not in the machine or the network. */
export function fromTheCode(e: unknown): boolean {
  const cause = e instanceof SketchError ? e.cause : e;
  if (cause instanceof PlainError) return false;
  return !/\b(ENOENT|ENOSPC|EACCES|EPERM|EMFILE|ENOTFOUND|ECONN[A-Z]+|EADDR[A-Z]+|ETIMEDOUT)\b|net::ERR|fetch failed|Target closed|Session closed|Failed to launch|isn't installed/i.test(
    sayError(cause),
  );
}

/** What the person themself asked the film to say, for what isn't on the page. */
const askedFor = (ctx: ToolContext, reference: string, name?: string) => [
  // With nothing to quote, the words of the story are the ones the person read and kept.
  ...(quotable(referenceDir(ctx.workDir, reference)) !== null
    ? []
    : (storyNow(ctx.workDir, reference)?.story.beats ?? []).flatMap((b) => [
        b.shows,
        ...b.material.flatMap((m) => (m.kind === "words" ? [m.quote] : [])),
      ])),
  chosenAngle(ctx.workDir, reference)?.angle.message ?? "",
  ...basicsWords(ctx.workDir, reference),
  chosenSketches(ctx.workDir, reference)?.changes ?? "",
  ...(name ? (notesOn(ctx.workDir, name)?.notes ?? []).map((n) => n.text) : []),
];

const NOT_ON_THE_PAGE =
  "Neither the page nor the person said what unsaid lists. If they asked for it, tell them it is there; if not, take it out or say it with words that are theirs. A figure nobody gave is a false claim.";

/** Which of a beat's material the frames that saw `seen` don't show. */
const unshown = (dir: string, beat: SketchBeat, looks: Seen[]) => {
  // A picture counts once it is there for half a second: three looks, not a flash.
  const times = new Map<string, number>();
  for (const f of looks.flatMap((l) => l.media)) times.set(f, (times.get(f) ?? 0) + 1);
  const seen = looks.map((l) => ({ ...l, media: l.media.filter((f) => (times.get(f) ?? 0) >= 3) }));
  return beat.material.filter((m) => !shows(dir, m, seen)).map(materialName);
};

const ONLY_CHANGES =
  "Send only what changes, in changes: each sketch by its id, with edits to its code. The others stay as you sent them.";

/**
 * Every beat of the person's story in two or three ways, and two or three endings, each a small
 * film written as code: compiled, played, measured, then shown on one page to pick from.
 */
export async function proposeSketches(
  ctx: ToolContext,
  reference: string,
  sent: unknown,
  changes?: SketchChange[],
) {
  if ((sent === undefined) === (changes === undefined))
    return {
      proposed: false,
      error:
        "Give sketches, every beat's, the first time; after that, changes, with only the sketches that change. One of the two.",
    };
  const at = storyForSketches(ctx, reference);
  if ("error" in at) return { proposed: false, error: at.error };
  const { dir, picked, brief, story, beats } = at;
  let input = sent;
  if (changes) {
    const c = changeSent(ctx.workDir, reference, changes);
    if (!c.ok)
      return {
        proposed: false,
        errors: c.errors,
        next: "Nothing was changed. Fix the errors and send the changes again.",
      };
    input = c.sketches;
  }
  const kept = keepSent(ctx.workDir, reference, input, beats);
  await readySounds(ctx, dir);
  const r = await checkSketches(ctx.workDir, reference, dir, input, beats, isEdit(dir));
  if (!r.ok)
    return {
      proposed: false,
      errors: r.errors,
      shape: CODE_FILM_SHAPE,
      next: kept
        ? `Fix the errors and propose again. ${ONLY_CHANGES}`
        : "Fix the errors and propose every sketch again.",
    };
  if (!ctx.renderCodeSketches)
    return { proposed: false, error: "Sketches can't be rendered here." };
  await stage(ctx, reference);
  const row = (id: string) => r.ways.filter((w) => w.beat === id);
  let report: CodeSketchesReport;
  try {
    report = await ctx.renderCodeSketches({
      reference,
      outDir: join(sketchesDir(ctx.workDir, reference), "page"),
      message: picked.angle.message,
      read: briefForPerson(brief),
      beats: [
        ...beats.map((b) => ({ id: b.id, role: b.role, shows: b.shows, ways: row(b.id) })),
        ...(row(ENDING).length
          ? [{ id: ENDING, role: "ending", shows: "How the film ends", ways: row(ENDING) }]
          : []),
      ],
    });
  } catch (e) {
    const failed = r.ways.find((w) => e instanceof SketchError && w.id === e.sketch);
    if (!failed || !fromTheCode(e))
      return { proposed: false, error: `The sketches couldn't be made. ${sayError(e)}` };
    return {
      proposed: false,
      errors: [
        {
          path: `${failed.beat === ENDING ? "endings" : `beats (${failed.beat})`}.${failed.id}.code`,
          message: `The sketch "${failed.id}" ("${failed.title}") failed while it played: ${sayError(e)}`,
        },
      ],
      next: `Fix that sketch and propose again: the others weren't the problem. ${ONLY_CHANGES}`,
    };
  }
  // Each sketch shows what its beat is made of: what the person picked for it.
  const missing = r.ways.flatMap((w) => {
    const beat = beats.find((b) => b.id === w.beat);
    const gone = beat ? unshown(dir, beat, report.seen[w.id] ?? []) : [];
    return gone.length
      ? [
          {
            sketch: w.id,
            frame: -1,
            label: w.beat,
            rule: "story",
            message: `"${w.id}" doesn't show ${gone.join(", ")}, which the person put in "${w.beat}": show it, as the page has it or redrawn with its words, held long enough to see.`,
          },
        ]
      : [];
  });
  const findings = [...report.findings, ...missing];
  const known = knownWords(dir, askedFor(ctx, reference));
  const unsaid = r.ways.flatMap((w) => {
    const said = inWords(unsaidIn(report.seen[w.id] ?? [], known));
    return said.length ? [{ sketch: w.id, says: said }] : [];
  });
  const notOnThePage = unsaid.length ? { unsaid, aboutUnsaid: NOT_ON_THE_PAGE } : {};
  const stills = Object.fromEntries(report.sketches.map((x) => [x.id, x.stills]));
  if (findings.length > 0 || report.unmeasured > 0)
    return {
      proposed: false,
      findings,
      ...notOnThePage,
      unmeasured: report.unmeasured,
      strips: report.strips,
      stills: Object.fromEntries(
        Object.entries(stills).filter(([k]) => findings.some((f) => f.sketch === k)),
      ),
      next: `Fix the findings, each said with the frames it holds for. strips has each sketch as one picture of its frames: look at them all, not only the ones with findings, and fix what looks weak (an empty moment, things crossing, small words). Then propose again: nothing is shown to the person until every sketch is clean. ${ONLY_CHANGES}`,
    };
  saveSketches(ctx.workDir, reference, story, beats, r.ways);
  // They are all checked: each plays on the page as soon as its clip is made.
  ctx.finishSketches?.(reference);
  const served = await servePage(ctx, reference, report.page, "sketches");
  const address = served ?? pathToFileURL(report.page).href;
  if (!served) openNow(ctx, report.page);
  const rows = [
    ...beats.map((b) => ({ id: b.id, shows: b.shows })),
    ...(row(ENDING).length ? [{ id: ENDING, shows: "The ending" }] : []),
  ];
  return {
    proposed: true,
    page: served ?? report.page,
    ...notOnThePage,
    strips: report.strips,
    toThePerson: [
      `Your story for ${reference}, each beat sketched in more than one way${row(ENDING).length ? ", and how it could end" : ""}: ${address}`,
      ...rows.map(
        (b, i) =>
          `${String(i + 1)}. ${b.shows}: ${row(b.id)
            .map((w) => w.title)
            .join(", or ")}`,
      ),
      served
        ? "Pick one in every row and anything you would change, then press Send: it comes straight back to me. You can also just tell me here."
        : "Tell me which one you want in every row, and what you would change.",
    ],
    next: `Look at each sketch's strip, its frames with their times: if one looks weak, fix it and propose again, with changes, before the person picks. Then give the person the lines of toThePerson, in their language and with the link as it is. ${served ? 'Call wait_for_choice with step "sketches" right away. If they answer in the chat instead, record it with choose_sketches.' : "When they answer, record it with choose_sketches."} Never choose for them.`,
  };
}

/** What the person picked, in full: the source of every sketch, to write the film from. */
function sketchesInFull(ctx: ToolContext, reference: string) {
  const c = chosenSketches(ctx.workDir, reference);
  if (!c) return null;
  const at = sketchesDir(ctx.workDir, reference);
  return {
    by: c.by,
    picked: c.picked.map((w) => ({
      beat: w.beat,
      id: w.id,
      title: w.title,
      moves: w.moves,
      source: join(at, w.source),
    })),
    ...(c.changes ? { changes: c.changes } : {}),
  };
}

export function chooseSketches(ctx: ToolContext, reference: string, choice: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      chosen: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const before = chosenSketches(ctx.workDir, reference);
  const r = saveSketchesChoice(ctx.workDir, reference, choice, "chat");
  if (!r.ok) return { chosen: false, errors: r.errors };
  const now = chosenSketches(ctx.workDir, reference);
  const changed = before && now ? picksChanged(picksOf(before), picksOf(now)) : [];
  return {
    chosen: true,
    ...sketchesInFull(ctx, reference),
    ...(changed.length
      ? {
          replaced: `This replaces what the person picked before${before?.by === "page" ? " on the page" : ""}: ${changed.join("; ")}. Only right if they said so after.`,
        }
      : {}),
    next: nextFor(ctx.workDir, reference, "film"),
  };
}

/** The picks a film was written from, kept next to it: they can change while it is being made. */
type Picks = {
  ways: { beat: string; id: string }[];
  changes: string;
  /** The code it was compiled from, to know when film.tsx was changed without the tool. */
  source?: string;
  /** The angle and the story it was written from. */
  from?: Basis | null;
};
type Basis = { angle: string; story: string };
const basisOf = (ctx: ToolContext, reference: string): Basis | null => {
  const angle = chosenAngle(ctx.workDir, reference);
  const story = storyNow(ctx.workDir, reference);
  return angle && story
    ? { angle: hashOf(JSON.stringify(angle.angle)), story: beatsOf(story.story.beats) }
    : null;
};
/** A story as the sketches and the film tell it: its beats, what each shows and is made of. */
const beatsOf = (beats: SketchBeat[] = []) =>
  hashOf(JSON.stringify(beats.map((b) => [b.id, b.role, b.shows, b.material])));

/**
 * What the person decided again after a film was written, with what to do about it: a film of an
 * older decision isn't theirs any more. Films written before this was kept say nothing.
 */
function outdated(ctx: ToolContext, name: string, reference: string): string | null {
  const was = readPicks(ctx, name)?.from;
  if (!was) return null;
  const redo = (what: string) =>
    `${what} after this film was written. ${standing(ctx, reference).next} Then write the film again with write_film_code.`;
  const angle = chosenAngle(ctx.workDir, reference);
  if (!angle || hashOf(JSON.stringify(angle.angle)) !== was.angle)
    return redo("What the film says changed");
  if (basisOf(ctx, reference)?.story !== was.story)
    return redo("The story, or what it is made of, changed");
  return null;
}

/** What a film plays besides its own sounds: the person's track, and who narrates it. */
type Tracks = { music?: string | undefined; voice?: string | undefined };
const TRACKS = ["music", "voice"] as const;
/** Each is copied next to the film and named by what is in it. */
const MUSIC = /^(?:music|voice)-[0-9a-f]{16}\.[a-z0-9]+$/;
const contentOf = (file: string) =>
  createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 16);
function keepTrack(dir: string, kind: keyof Tracks, from: string): string {
  const kept = `${kind}-${contentOf(from)}${extname(from).toLowerCase()}`;
  if (resolve(from) !== join(dir, kept)) copyFileSync(from, join(dir, kept));
  return kept;
}

/** Why the track a film plays can't be trusted to be the one the person heard, or null. */
function musicChanged(dir: string, text: string): string | null {
  const tracks = JSON.parse(text) as Tracks;
  for (const kind of TRACKS) {
    const track = tracks[kind];
    if (!track) continue;
    // Kept by its path alone, by a version before this one.
    if (!MUSIC.test(track))
      return `The film's ${kind} isn't kept with it yet: render_stills first.`;
    const file = join(dir, track);
    if (!existsSync(file) || !track.startsWith(`${kind}-${contentOf(file)}.`))
      return `The film's ${kind} isn't the one it was written with: write it again with write_film_code, giving the file.`;
  }
  return null;
}
/** The tracks of a film as it is saved, by their full paths. */
function tracksAt(dir: string, text: string): Tracks {
  const { music, voice } = JSON.parse(text) as Tracks;
  return {
    ...(music ? { music: resolve(dir, music) } : {}),
    ...(voice ? { voice: resolve(dir, voice) } : {}),
  };
}
const picksOf = (c: NonNullable<ReturnType<typeof chosenSketches>>): Picks => ({
  ways: c.picked.map((w) => ({ beat: w.beat, id: w.id })),
  changes: c.changes ?? "",
});
const picksFile = (ctx: ToolContext, name: string) => join(paths(ctx, name).dir, "picks.json");
const readPicks = (ctx: ToolContext, name: string): Picks | null => {
  const file = picksFile(ctx, name);
  return existsSync(file) ? (whole(file) as Picks | null) : null;
};
/** What the person picked differently, in words. */
const picksChanged = (before: Picks, now: Picks): string[] => [
  ...now.ways.flatMap((w) => {
    const was = before.ways.find((x) => x.beat === w.beat)?.id;
    return was === w.id ? [] : [`${w.beat} is now ${w.id}${was ? `, not ${was}` : ""}`];
  }),
  ...(now.changes !== before.changes ? [`they ask: "${now.changes || "no changes"}"`] : []),
];

/**
 * A video of the page as one picture of its frames with their times: what it shows, and when,
 * before a beat is built on it.
 */
export async function lookAtVideo(ctx: ToolContext, reference: string, src: string) {
  if (!VIDEO_NAME.test(reference))
    return { error: `"${reference}" is not a name: lowercase letters, digits and dashes.` };
  const dir = referenceDir(ctx.workDir, reference);
  if (!existsSync(join(dir, "dna.json"))) return { error: notStarted(reference) };
  const videos = readDna(dir).media.videos.filter((v) => v.file);
  const v = videos.find((x) => x.file === src);
  if (!v)
    return {
      error: `The extraction has no video "${src}". It has: ${videos.map((x) => x.file).join(", ") || "none"}.`,
    };
  if (!ctx.renderCodeStrip) return { error: "Videos can't be looked at here." };
  const seconds = v.seconds ?? 10;
  const width = v.natural?.[0] || v.w || 1280;
  const height = v.natural?.[1] || v.h || 720;
  const at = join(ctx.workDir, ".sketches", reference, "videos");
  mkdirSync(at, { recursive: true });
  const id = src.replace(/[^a-z0-9]+/gi, "-");
  const entry = join(at, `${id}.tsx`);
  writeWhole(
    entry,
    `import { AbsoluteFill, OffthreadVideo } from "remotion";
import { asset, colors } from "cutside:brand";
export const meta = { durationInFrames: ${String(Math.max(1, Math.round(seconds * 30) - 2))}, fps: 30, width: ${String(width)}, height: ${String(height)} };
export default function Look() {
  return (
    <AbsoluteFill style={{ background: colors.ground }}>
      <OffthreadVideo src={asset(${JSON.stringify(src)})} muted style={{ width: "100%", height: "100%" }} />
    </AbsoluteFill>
  );
}
`,
  );
  const compiled = await compileFilm(entry, dir, reference);
  if (!compiled.ok) return { error: "The video can't be played.", errors: compiled.errors };
  const module = join(at, `${id}.js`);
  writeWhole(module, compiled.code);
  await stage(ctx, reference);
  const strip = await ctx.renderCodeStrip({
    reference,
    module,
    title: src,
    out: join(at, `${id}.png`),
  });
  return {
    src,
    seconds,
    size: `${String(width)}x${String(height)}`,
    strip,
    next: "Look at the strip. Choose the stretch that shows what the beat says, with no button in it (a video can't be clicked, and no check reads the words inside one), and play only that: trimBefore and trimAfter on OffthreadVideo, in frames.",
  };
}

/**
 * Takes in a video the person gave for their film: someone explaining the service, the product in
 * use. It joins the page's material, for the person to pick from.
 */
export async function addVideo(ctx: ToolContext, reference: string, path: string, label = "") {
  if (!VIDEO_NAME.test(reference))
    return { error: `"${reference}" is not a name: lowercase letters, digits and dashes.` };
  const dir = referenceDir(ctx.workDir, reference);
  if (!existsSync(join(dir, "dna.json"))) return { error: notStarted(reference) };
  if (!isAbsolute(path)) return { error: "Give the video's full path, as the person gave it." };
  const problem = footageProblem(path);
  if (problem) return { error: problem };
  if (!ctx.takeVideo) return { error: "Videos can't be taken in here." };
  const place = await footagePlace(path);
  mkdirSync(join(dir, "footage"), { recursive: true });
  let facts: VideoFacts;
  try {
    facts = await ctx.takeVideo(path, join(dir, place.file), join(dir, place.poster));
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  const one = saveFootage(dir, place, label, facts);
  return {
    added: true,
    src: one.file,
    size: `${String(one.w)}x${String(one.h)}`,
    seconds: one.seconds,
    sound: facts.sound,
    poster: join(dir, one.poster ?? ""),
    next: `It is part of the film's material now, as "${one.file}": ${givenMaterial(ctx.workDir, reference) ? "a story told before it came is told again with it." : "show_material again if the person already saw it, so they can pick it."} look_at_video shows what happens in it and when. If someone or something in it matters to the film, separate_video: the film can put things behind them, and the person can pick them on the draft to say what to change.${facts.sound ? ` If someone talks in it and the film should have captions, or move with what they say, add_transcript. ${NO_TRANSCRIBER} The file is ${join(dir, one.file)}.` : ""}`,
  };
}

/** Said with every answer that needs a transcript the agent can't make. */
const NO_TRANSCRIBER =
  "Transcribe it with what you have on this computer, giving the time of each word. If you have nothing that does, tell the person and let them pick: a subtitle file they already have (.srt or .vtt, given here as subtitles), or a transcriber you install with their yes. Never write words you didn't get from the sound, and never guess their times.";

const transcriptDir = (ctx: ToolContext, reference: string, src: string) =>
  join(ctx.workDir, ".transcripts", reference, slugOf(src));
const slugOf = (src: string) => src.replace(/[^a-z0-9]+/gi, "-");

/**
 * Writes the page of a video's captions, with the words and the look as the person last left them,
 * and at the height they have on the film it was opened from.
 */
async function layCaptions(
  ctx: ToolContext,
  reference: string,
  src: string,
  film?: string,
): Promise<string> {
  const dir = referenceDir(ctx.workDir, reference);
  const dna = readDna(dir);
  const t = transcriptOf(dir, src);
  const video = dna.media.videos.find((v) => v.file === src);
  if (!t || !video) throw new Error(`There is no transcript of "${src}".`);
  const out = transcriptDir(ctx, reference, src);
  mkdirSync(out, { recursive: true });
  const clip = `video${extname(src)}`;
  copyFileSync(join(dir, src), join(out, clip));
  const page = join(out, "index.html");
  const kept = t.chosen?.lines.map((l) => l.map((w) => w.text).join(" "));
  // Laid again as it was, it is the same page: the one they are working on isn't brought up again.
  writeIfNew(
    page,
    transcriptPage({
      name: reference,
      src,
      clip,
      width: video.w,
      height: video.h,
      timed: t.timed,
      lines: t.lines,
      ...(kept ? { kept } : {}),
      seconds: video.seconds ?? t.lines.at(-1)?.at(-1)?.to ?? 0,
      cuts: t.chosen?.cuts ?? [],
      proposals: proposeCuts(t.lines.flat(), video.seconds ?? 0, t.timed),
      version: t.at,
      others: transcriptsIn(dir).flatMap((o, i) =>
        o.src === src
          ? []
          : [
              {
                label: footageIn(dir).find((f) => f.file === o.src)?.label ?? basename(o.src),
                href: `captions/${String(i)}${film ? `/${film}` : ""}`,
              },
            ],
      ),
      accent: captionAccent((dna.measured?.accent as { color?: string } | null | undefined)?.color),
      style: t.chosen?.style ?? "plate",
      faces: copyFaces(dirname(await ctx.publicDir()), out),
      ...(film ? { apps: appsOf(ctx.workDir, film) } : {}),
    }),
  );
  return page;
}

/** How long a video of the material lasts, in seconds. */
const lasts = (dir: string, src: string) =>
  readDna(dir).media.videos.find((v) => v.file === src)?.seconds ?? Infinity;

/** Records what the person said of a video's captions, and of what goes from the video. */
export function keepTranscript(
  workDir: string,
  reference: string,
  choice: unknown,
  by: "page" | "chat",
) {
  const dir = referenceDir(workDir, reference);
  const src = (choice as { src?: unknown } | null)?.src;
  return saveTranscriptChoice(
    dir,
    choice,
    by,
    typeof src === "string" ? lasts(dir, src) : Infinity,
  );
}

/** The sound of each video without what the person cut: made before what plays it is compiled. */
const readySounds = (ctx: ToolContext, dir: string) =>
  makeSounds(
    dir,
    cutsFor(dir).map(({ src, out }) => ({ src, cuts: out })),
    ctx.cutSound ?? (() => Promise.resolve(false)),
  );

/** Each video's captions have an address of their own. */
const serveCaptions = (ctx: ToolContext, reference: string, src: string, page: string) =>
  servePage(ctx, `${reference}:${slugOf(src)}`, page, "transcript");

/**
 * Where "captions" leads from a film's draft, and "captions/1" from another video's captions, with
 * the film they were opened from after it.
 */
export async function captionsPage(
  ctx: ToolContext,
  kind: string,
  name: string,
  file: string,
): Promise<string | null> {
  const asked = /^captions(?:\/(\d+)(?:\/([a-z0-9-]+))?)?$/.exec(file);
  if (!asked || (kind !== "notes" && kind !== "transcript")) return null;
  const from = kind === "notes" ? name : asked[2];
  const film = from ? current(ctx, from) : null;
  const of = film && filmReference(film.text);
  const reference = kind === "notes" ? of : name;
  if (!reference) return null;
  const all = transcriptsIn(referenceDir(ctx.workDir, reference));
  const t = all[Number(asked[1] ?? 0)];
  return t
    ? serveCaptions(
        ctx,
        reference,
        t.src,
        await layCaptions(ctx, reference, t.src, of === reference ? from : undefined),
      )
    : null;
}

/** The captions a film was written with, by video: which words, and which of the person's answers. */
const captionsFile = (ctx: ToolContext, name: string) =>
  join(paths(ctx, name).dir, "captions.json");
type Written = Record<string, { words: string; sent: string | null }>;
const captionsNow = (ctx: ToolContext, reference: string): Written =>
  Object.fromEntries(
    transcriptsIn(referenceDir(ctx.workDir, reference)).map((t) => [
      t.src,
      { words: t.at, sent: t.chosen?.at ?? null },
    ]),
  );

/** The videos whose captions aren't those the film was written with; `sent`, that the person sent. */
function captionsChanged(ctx: ToolContext, name: string): { src: string; sent: boolean }[] {
  const film = current(ctx, name);
  if (!film || !isCode(film.text)) return [];
  const ref = filmReference(film.text);
  if (!ref) return [];
  const file = captionsFile(ctx, name);
  const was = existsSync(file) ? ((whole(file) ?? {}) as Written) : {};
  return Object.entries(captionsNow(ctx, ref)).flatMap(([src, now]) =>
    was[src]?.words === now.words && was[src].sent === now.sent
      ? []
      : [{ src, sent: now.sent !== null && was[src]?.sent !== now.sent }],
  );
}

/** Where the person will publish it, when the draft wasn't made for it. */
function appsChanged(ctx: ToolContext, name: string): string[] | null {
  const film = current(ctx, name);
  const stills = readStills(paths(ctx, name).stills);
  if (!film || !stills || !isCode(film.text)) return null;
  const now = appsOf(ctx.workDir, name);
  return now.join() === (stills.apps ?? []).join() ? null : now;
}

/** Said to the agent when they chose it on the draft's page. */
function appsSent(ctx: ToolContext, name: string) {
  const apps = appsChanged(ctx, name);
  if (!apps) return null;
  return {
    apps: appNames(apps),
    next: apps.length
      ? `The person will publish the film on ${appNames(apps).join(", ")}: what the app puts over it covers part of the frame. render_stills moves <Captions> into the free space by itself and says what else is covered (get_film_craft, "Where it is published"). Look at the frames after: if the captions land on a face, give them a top.`
      : "The person took back where the film is published: it has its whole frame again. render_stills puts <Captions> back by itself; what you moved out of the way in film.tsx can go back too.",
  };
}

/** What they sent from the draft's page besides its notes, together. */
function besidesNotes(ctx: ToolContext, name: string) {
  const captions = captionsSent(ctx, name);
  const publish = appsSent(ctx, name);
  if (!captions && !publish) return null;
  return {
    more: { ...(captions ? { captions } : {}), ...(publish ? { publish } : {}) },
    next: [captions?.next, publish?.next, ...(captions ? [] : ["Then render_stills."])]
      .filter(Boolean)
      .join(" "),
  };
}

/** Records, from the chat, where the person will publish a film. */
export function chooseApps(ctx: ToolContext, name: string, apps: unknown) {
  if (!VIDEO_NAME.test(name))
    return {
      chosen: false,
      error: `"${name}" is not a name: lowercase letters, digits and dashes.`,
    };
  const asked = Apps.safeParse(apps);
  if (!asked.success)
    return { chosen: false, error: asked.error.issues.map((i) => i.message).join(" ") };
  const kept = saveApps(ctx.workDir, name, asked.data, "chat");
  return {
    chosen: true,
    apps: appNames(kept),
    next: `${kept.length ? 'Captions keep out of what they cover by themselves, and useSafeArea() gives your own words and drawings the free space (get_film_craft, "Where it is published"). It counts only for vertical films, 9:16.' : "The film has its whole frame."} ${current(ctx, name) ? "render_stills makes the draft for it." : "It is kept for when the film is written."} The person can change it on the draft's page.`,
  };
}

/** What the person changed in the captions since the film was written, for the agent. */
function captionsSent(ctx: ToolContext, name: string) {
  const film = current(ctx, name);
  const ref = film && filmReference(film.text);
  const sent = captionsChanged(ctx, name).filter((c) => c.sent);
  if (!ref || !sent.length) return null;
  const source = join(paths(ctx, name).dir, "film.tsx");
  const text = existsSync(source) ? readFileSync(source, "utf8") : "";
  const drawn = /<Captions\b/.test(text);
  const videos = sent.map(({ src }) => {
    const kept = transcriptKept(ctx, ref, src);
    return "style" in kept
      ? {
          src,
          style: kept.style,
          corrected: kept.corrected,
          ...(kept.cut ? { cut: kept.cut, seconds: kept.seconds } : {}),
        }
      : { src };
  });
  const cut = videos.some((v) => "cut" in v);
  if (cut)
    return {
      videos,
      next: `The person sent the captions from their page, and what they cut out of the video itself: cut has each stretch, in seconds of the video whole, with the words that went. ${/<WithCuts\b/.test(text) ? "render_stills takes it out of the film by itself. Before that, read film.tsx for what is left talking about it: a large word, a drawing or a scene that goes with words that were cut goes too (talk.kept), and so does a scene with nothing left in it. What went with words that are back in the video comes back too." : `This film doesn't take cuts yet: play the video inside <WithCuts> and take every length from cutting() (get_film_craft, "Cuts"), then write_film_code.`}${drawn ? "" : " It shows no captions: write them in with <Captions>, unless they said they want none."} Cut nothing else. Then render_stills.`,
    };
  // A film made for cuts, and none are left: what went with them has to come back.
  const whole = /<WithCuts\b/.test(text)
    ? " Nothing is cut out of the video now, and it plays whole: if a large word, a drawing or a scene left film.tsx with words that were cut, put it back."
    : "";
  return {
    videos,
    next: drawn
      ? "The person sent the captions from their page. render_stills puts them in the film by itself: change film.tsx only if it says those words somewhere else too (large behind someone, in without), then render_stills." +
        whole
      : 'The person sent the captions, and this film doesn\'t show any: write them in with <Captions> (get_film_craft, "Captions"), then render_stills.' +
        whole,
  };
}

/**
 * Takes in what is said in a video, as the agent transcribed it or from a subtitle file, and puts
 * it in front of the person to correct and to pick how the captions look.
 */
export async function addTranscript(
  ctx: ToolContext,
  reference: string,
  src: string,
  given: { words?: Said[] | undefined; subtitles?: string | undefined },
) {
  if (!VIDEO_NAME.test(reference))
    return { error: `"${reference}" is not a name: lowercase letters, digits and dashes.` };
  const dir = referenceDir(ctx.workDir, reference);
  if (!existsSync(join(dir, "dna.json"))) return { error: notStarted(reference) };
  const dna = readDna(dir);
  const video = dna.media.videos.find((v) => v.file === src);
  if (!video)
    return {
      error: `The extraction has no video "${src}". It has: ${dna.media.videos.flatMap((v) => (v.file ? [v.file] : [])).join(", ") || "none"}. A video the person gives goes in with add_video.`,
    };
  if (Boolean(given.words?.length) === Boolean(given.subtitles))
    return { error: `Give words or subtitles, one of them. ${NO_TRANSCRIBER}` };
  let lines: Said[][] = [];
  if (given.subtitles) {
    const path = given.subtitles;
    if (!isAbsolute(path) || !/\.(srt|vtt)$/i.test(path) || !existsSync(path))
      return {
        error: `No subtitle file at "${path}". Give the full path of an .srt or .vtt file.`,
      };
    lines = readSubtitles(readFileSync(path, "utf8"));
    if (!lines.length) return { error: `There are no lines with their times in "${path}".` };
  }
  const long = video.seconds ?? Infinity;
  const checked = checkWords(given.words ?? lines.flat(), long);
  if (!checked.ok)
    return { error: "The transcript doesn't fit the video.", errors: checked.errors };
  if (given.subtitles) {
    // The file's own lines, with the times as they were checked.
    let at = 0;
    lines = lines.map((l) => checked.words.slice(at, (at += l.length)));
  } else lines = linesOf(checked.words);
  const saved = saveTranscript(dir, src, given.subtitles ? "line" : "word", lines);
  const page = await layCaptions(ctx, reference, src);
  const served = await serveCaptions(ctx, reference, src, page);
  if (!served) openNow(ctx, page);
  const address = served ?? pathToFileURL(page).href;
  const could = proposeCuts(lines.flat(), video.seconds ?? 0, saved.timed);
  const unsure = checked.words.filter((w) => (w.sure ?? 1) < 0.6).map((w) => w.text);
  return {
    saved: true,
    src,
    page: address,
    words: checked.words.length,
    lines: lines.map((l) => l.map((w) => w.text).join(" ")),
    // What the person is best asked about: names and rare words are where transcribers miss.
    ...(unsure.length ? { unsure } : {}),
    // For the agent to know of, not to decide: they are taken or left on the page.
    ...(could.length
      ? {
          couldGo: {
            pauses: could.filter((c) => c.kind === "pause").length,
            fillers: could.filter((c) => c.kind === "filler").length,
            repeats: could.filter((c) => c.kind === "repeat").length,
          },
        }
      : {}),
    said: { from: checked.words[0]?.from, to: checked.words.at(-1)?.to, video: video.seconds },
    next: `Read the lines against what the video is about: when a word can't be right (a name, a term of theirs), tell the person which. Give them the page (${address}): they play it, correct it, pick how the captions look and press Send. ${served ? 'Call wait_for_choice with step "transcript" right away; if they answer in the chat, record it with choose_transcript.' : "When they answer in the chat, record it with choose_transcript."} Never pick, correct or cut for them.${could.length ? " couldGo is how many long pauses, fillers and repeats the page offers to cut from the video: they take each one or leave it there." : ""}${saved.timed === "line" ? " A subtitle file times lines, not words: no word is lit as it is said." : ""}`,
  };
}

/** The transcript as the person left it, for the agent to write the film with. */
function transcriptKept(ctx: ToolContext, reference: string, src: string) {
  const dir = referenceDir(ctx.workDir, reference);
  const kept = chosenTranscript(dir, src);
  const was = transcriptOf(dir, src);
  if (!kept || !was) return { chosen: false, error: `There is no transcript of "${src}".` };
  const say = (l: Said[]) => l.map((w) => w.text).join(" ");
  const cuts = kept.cuts ?? [];
  const long = lasts(dir, src);
  const lines = kept.lines.map((l) => l.filter((w) => !isOut(w, cuts))).filter((l) => l.length > 0);
  return {
    chosen: true,
    step: "transcript",
    by: kept.by,
    src,
    style: kept.style,
    corrected: was.lines.flatMap((l, i) => {
      const now = say(kept.lines[i] ?? []);
      return say(l) === now ? [] : [{ was: say(l), now: now || "(no caption)" }];
    }),
    ...(cuts.length
      ? {
          cut: cuts.map((c) => ({
            from: c[0],
            to: c[1],
            words: say(was.lines.flat().filter((w) => isOut(w, [c]))) || "(a pause)",
          })),
          seconds: { was: long, now: Math.round((long - secondsOf(cuts)) * 10) / 10 },
        }
      : {}),
    lines: lines.map((l) => ({
      from: l[0]?.from,
      to: l.at(-1)?.to,
      text: say(l),
      words: l.map((w) => [w.text, w.from]),
    })),
    next: `In a sketch or a film, <Captions of={captions["${src}"]} /> beside the video writes them in their style, in step with it (get_film_craft, "Captions"), and <Zoom> moves in on the phrases that matter when it is one still shot ("Moving in"). Times are in seconds of the video, whole.${cuts.length ? ' cut is what the person took out of the video itself, and lines is what is left: play the video inside <WithCuts> (get_film_craft, "Cuts"), and cut nothing else.' : ""} A film already written takes the corrections when you write it again with write_film_code.`,
  };
}

/** Records, from the chat, the captions as the person wants them. */
export function chooseTranscript(ctx: ToolContext, reference: string, choice: unknown) {
  if (!VIDEO_NAME.test(reference))
    return {
      chosen: false,
      error: `"${reference}" is not a name: lowercase letters, digits and dashes.`,
    };
  const r = keepTranscript(ctx.workDir, reference, choice, "chat");
  if (!r.ok) return { chosen: false, errors: r.errors, next: "Fix the errors and choose again." };
  return transcriptKept(ctx, reference, (choice as { src: string }).src);
}

/** Takes a video of the material apart: who and what is in it, and what is behind them. */
export async function separateVideo(
  ctx: ToolContext,
  reference: string,
  src: string,
  things: PartBox[] = [],
  onProgress?: (part: number) => void,
) {
  if (!VIDEO_NAME.test(reference))
    return { error: `"${reference}" is not a name: lowercase letters, digits and dashes.` };
  const dir = referenceDir(ctx.workDir, reference);
  if (!existsSync(join(dir, "dna.json"))) return { error: notStarted(reference) };
  const videos = readDna(dir).media.videos.flatMap((v) => (v.file ? [v.file] : []));
  if (!videos.includes(src))
    return {
      error: `The extraction has no video "${src}". It has: ${videos.join(", ") || "none"}. A video the person gives goes in with add_video.`,
    };
  if (!ctx.cutVideo || !ctx.renderCodeStrip) return { error: "Videos can't be taken apart here." };
  let cut: CutVideo | null;
  try {
    cut = await ctx.cutVideo({
      file: join(dir, src),
      outDir: join(dir, layersFolder(src)),
      pointed: things,
      ...(onProgress ? { onProgress } : {}),
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  if (!cut)
    return {
      separated: false,
      error: `Nobody and nothing stands out in "${src}". If there is someone or something in it you want apart, say where with things: a box around it, a little larger than it is.`,
    };
  const layers = saveLayers(dir, src, cut);
  const at = join(ctx.workDir, ".sketches", reference, "videos");
  mkdirSync(at, { recursive: true });
  const id = `layers-${src.replace(/[^a-z0-9]+/gi, "-")}`;
  const entry = join(at, `${id}.tsx`);
  writeWhole(entry, layersLook(layers));
  const compiled = await compileFilm(entry, dir, reference);
  if (!compiled.ok) return { error: "The layers can't be played.", errors: compiled.errors };
  const module = join(at, `${id}.js`);
  writeWhole(module, compiled.code);
  await stage(ctx, reference);
  const strip = await ctx.renderCodeStrip({
    reference,
    module,
    title: `${src}, taken apart`,
    out: join(at, `${id}.png`),
  });
  return {
    separated: true,
    src,
    size: `${String(layers.width)}x${String(layers.height)}`,
    seconds: layers.seconds,
    subjects: layers.subjects.map(({ id: name, kind, reach, onScreen }) => ({
      id: name,
      kind,
      reach,
      onScreen,
    })),
    strip,
    next: `Look at the strip: each moment has the video whole, what is behind, and each subject alone over pink. Check that nobody is missing a part and nothing else came along, and that each person is one (something that stands out can be taken for somebody); people come out cleaner than things. In a film or a sketch, <Layered video={layers["${src}"]} during={[from, to]}> puts its children behind the subjects for those frames, and plays the video whole on the rest (get_film_craft, "Behind the person"). reach is the room each one takes up as it moves, [x, y, w, h] in parts of the video: what goes behind has to show outside it.`,
  };
}

// ── Writing a film as code ─────────────────────────────────────────────────────

/** How a film written as code is shaped, said to the agent with every answer that needs it. */
export const CODE_FILM_SHAPE =
  'film.tsx default-exports the film\'s component and exports meta = { durationInFrames, fps, width, height } and beats = [{ id, from, to }] (frames). It imports only react, remotion, "cutside:kit" and "cutside:brand" (the page\'s colors, faces, files and asset()).';

/**
 * Saves a film written as code: its source as film.tsx, compiled with the page's brand into one
 * module the studio loads. Refused with file:line when it doesn't compile or imports what it may
 * not.
 */
export async function writeCodeFilm(
  ctx: ToolContext,
  name: string,
  reference: string,
  source: string,
  tracks: Tracks = {},
) {
  if (!VIDEO_NAME.test(name))
    return { error: `"${name}" is not a film name: lowercase letters, digits and dashes.` };
  if (!VIDEO_NAME.test(reference))
    return { error: `"${reference}" is not the name of an extraction.` };
  const dir = referenceDir(ctx.workDir, reference);
  if (!existsSync(join(dir, "dna.json"))) return { error: notStarted(reference) };
  // The film is the person's: what it says, their story, each beat the way they picked.
  const from = storyForSketches(ctx, reference);
  if ("error" in from) return { error: from.error };
  const chosen = sketchesInFull(ctx, reference);
  if (!chosen)
    return {
      error: `The person hasn't picked how "${reference}" moves: a film is written from the sketches they picked. ${loadSketches(ctx.workDir, reference) ? NEXT_WAIT_SKETCHES : nextFor(ctx.workDir, reference, "sketches")}`,
    };
  if (beatsOf(loadSketches(ctx.workDir, reference)?.story) !== beatsOf(from.beats))
    return {
      error: `The sketches of "${reference}" tell another story than the one the person kept. ${nextFor(ctx.workDir, reference, "sketches")}`,
    };
  for (const kind of TRACKS) {
    const track = tracks[kind];
    if (
      track !== undefined &&
      (!isAbsolute(track) || !/\.(mp3|wav|m4a|aac|ogg)$/i.test(track) || !existsSync(track))
    )
      return {
        error: `No track at "${track}". Give the full path of ${kind === "music" ? "the music file the person gave you" : "the recording of the voice"} (mp3, wav, m4a, aac or ogg), or leave it out.`,
      };
  }
  const p = paths(ctx, name);
  mkdirSync(p.dir, { recursive: true });
  const entry = join(p.dir, "film.tsx");
  writeWhole(entry, source);
  // Taken before the film is compiled: captions sent meanwhile are still to come.
  const written = captionsNow(ctx, reference);
  await readySounds(ctx, dir);
  const compiled = await compileFilm(entry, dir, reference);
  if (!compiled.ok)
    return {
      error: `film.tsx was saved but doesn't compile: fix it with write_film_code. ${ONLY_EDITS}`,
      errors: compiled.errors,
      shape: CODE_FILM_SHAPE,
    };
  const hash = hashOf(compiled.code).slice(0, 12);
  const code = `film-${hash}.js`;
  for (const f of readdirSync(p.dir))
    if (/^film-[0-9a-f]+\.js$/.test(f) && f !== code) rmSync(join(p.dir, f));
  writeWhole(join(p.dir, code), compiled.code);
  const kept: Tracks = {};
  for (const kind of TRACKS) {
    const track = tracks[kind];
    if (track) kept[kind] = keepTrack(p.dir, kind, track);
  }
  for (const f of readdirSync(p.dir))
    if (MUSIC.test(f) && !Object.values(kept).includes(f)) rmSync(join(p.dir, f));
  const before = hashBefore(ctx, name);
  const text =
    JSON.stringify({ kind: "code", reference, source: "film.tsx", code, ...kept }, null, 2) + "\n";
  writeWhole(p.storyboard, text);
  if (before !== hashOf(text)) {
    rmSync(p.stills, { force: true });
    rmSync(p.approval, { force: true });
  }
  const picks = chosenSketches(ctx.workDir, reference);
  const last = readPicks(ctx, name);
  const changed = picks && last ? picksChanged(last, picksOf(picks)) : [];
  writeWhole(captionsFile(ctx, name), JSON.stringify(written, null, 2) + "\n");
  if (picks)
    writeWhole(
      picksFile(ctx, name),
      JSON.stringify(
        { ...picksOf(picks), source: hashOf(source), from: basisOf(ctx, reference) },
        null,
        2,
      ) + "\n",
    );
  const basics = chosenBasics(ctx.workDir, reference);
  // Where they said it goes counts from the first draft, until they say something else of the film.
  if (basics && (appsSaidAt(ctx.workDir, name) ?? "") < basics.at) {
    const apps = appsIn(basics.basics);
    if (apps.join() !== appsOf(ctx.workDir, name).join())
      saveApps(ctx.workDir, name, apps, basics.by);
  }
  const missing = [
    ...(basics?.basics.sound === "voice" && !kept.voice
      ? ["the voice that narrates it (voice)"]
      : []),
    ...(basics?.basics.music && !kept.music ? ["the person's own track (music)"] : []),
  ];
  return {
    saved: true,
    source: entry,
    chosen,
    ...(missing.length
      ? {
          missing: `The person asked for ${missing.join(" and ")}, and the film doesn't have it yet. Add it before they see the draft, or tell them why it isn't there.`,
        }
      : {}),
    ...(changed.length
      ? {
          changed: `The person changed their picks since you last wrote this film: ${changed.join("; ")}. Make sure the film you just wrote follows them.`,
        }
      : {}),
    next: "Render the stills with render_stills: they play the film and measure it every few frames (words cut, lines on top of each other, ink on its ground, buttons, material that isn't the page's, faces the page doesn't use).",
  };
}

const ONLY_EDITS =
  "For something small, send edits with only the pieces that change, not the whole code again.";

/** Changes pieces of the film's code as it is now, and saves it. Its music stays. */
export async function editCodeFilm(
  ctx: ToolContext,
  name: string,
  reference: string,
  edits: Edit[],
  tracks: Tracks = {},
) {
  if (!VIDEO_NAME.test(name))
    return { error: `"${name}" is not a film name: lowercase letters, digits and dashes.` };
  const p = paths(ctx, name);
  const file = join(p.dir, "film.tsx");
  if (!existsSync(file))
    return { error: `"${name}" has no code to edit yet: write the whole of it, in code.` };
  const r = applyEdits(readFileSync(file, "utf8"), edits);
  if (!r.ok)
    return {
      error: `Nothing was changed: some edits don't fit the code as it is now, in ${file}.`,
      errors: r.errors,
    };
  const film = current(ctx, name);
  const had = film ? tracksAt(p.dir, film.text) : {};
  return writeCodeFilm(ctx, name, reference, r.source, {
    music: tracks.music ?? had.music,
    voice: tracks.voice ?? had.voice,
  });
}

/** Whether film.tsx isn't the code the film was compiled from: someone changed the file itself. */
function sourceChanged(ctx: ToolContext, name: string): boolean {
  const was = readPicks(ctx, name)?.source;
  const file = join(paths(ctx, name).dir, "film.tsx");
  return was !== undefined && existsSync(file) && hashOf(readFileSync(file, "utf8")) !== was;
}

/**
 * The extraction a saved film is made from, or null for a storyboard. A reference is a name, never
 * a path: anything else is refused before it can reach the file system.
 */
function filmReference(text: string): string | null {
  const v = JSON.parse(text) as { kind?: unknown; reference?: unknown };
  if (v.kind !== "film" && v.kind !== "code") return null;
  if (typeof v.reference !== "string" || !VIDEO_NAME.test(v.reference))
    throw new Error(
      "A film's reference is the name of an extraction: lowercase letters, digits and dashes.",
    );
  return v.reference;
}

/** A film written as code: its saved record names the compiled module, not scenes. */
const isCode = (text: string) => (JSON.parse(text) as { kind?: unknown }).kind === "code";

/** Stages an extraction for the renderer, after making sure both ends stay where they belong. */
async function stage(ctx: ToolContext, ref: string) {
  if (!VIDEO_NAME.test(ref)) throw new Error(`"${ref}" is not the name of an extraction.`);
  const publicDir = await ctx.publicDir();
  const under = (base: string, path: string) => resolve(path).startsWith(resolve(base) + sep);
  if (
    !under(ctx.workDir, referenceDir(ctx.workDir, ref)) ||
    !under(publicDir, join(publicDir, "films", ref))
  )
    throw new Error(`"${ref}" is not the name of an extraction.`);
  stageReference(ctx.workDir, publicDir, ref);
}

// ── Looking ────────────────────────────────────────────────────────────────────

/**
 * Renders the Look page of the saved storyboard, its frames measured and, once they are clean,
 * the film as a draft video, and records it for that version.
 */
/**
 * What the scripts of a film or sketch do wrong, found by running them on their component: a
 * frame that throws, words the page doesn't say, a script that shows nothing, a frame that
 * renders differently twice. Each with the act's path.
 */
export async function scriptErrors(
  ctx: ToolContext,
  film: Film,
  prefix = "",
): Promise<{ path: string; message: string }[]> {
  const audit = ctx.auditScripts;
  if (!audit) return [];
  const dir = referenceDir(ctx.workDir, film.reference);
  type Node = { type: string; component?: string; acts?: unknown[]; children?: Node[] };
  const found: { component: string; path: string; scripts: (ScriptAct & { j: number })[] }[] = [];
  film.scenes.forEach((scene, i) => {
    const walk = (list: Node[], at: string) => {
      list.forEach((n, k) => {
        const here = `${at}.${String(k)}`;
        if (n.type === "component" && n.component && n.acts) {
          const scripts = (n.acts as { do: string }[]).flatMap((a, j) =>
            a.do === "script" ? [{ ...(a as unknown as ScriptAct), j }] : [],
          );
          if (scripts.length) found.push({ component: n.component, path: here, scripts });
        }
        if (n.children) walk(n.children, `${here}.children`);
      });
    };
    walk(scene.children as Node[], `${prefix}scenes.${String(i)}.children`);
  });
  if (found.length === 0) return [];
  const text = pageText(dir);
  const errors: { path: string; message: string }[] = [];
  for (const f of found) {
    const html = join(dir, "components", `${f.component}.html`);
    if (!existsSync(html)) continue;
    for (const x of await audit(html, f.scripts, text)) {
      const j = f.scripts[x.index]?.j ?? 0;
      errors.push({ path: `${f.path}.acts.${String(j)}`, message: `The script ${x.message}` });
    }
  }
  return errors;
}

/** A component's tree, for writing its motion: the parts a script finds and moves. */
export async function readComponent(ctx: ToolContext, reference: string, component: string) {
  if (!VIDEO_NAME.test(reference))
    return { error: `"${reference}" is not a name: lowercase letters, digits and dashes.` };
  if (!/^[a-z]+-ax\d+$/.test(component))
    return { error: `"${component}" is not a component's name, like card-ax9.` };
  const html = join(referenceDir(ctx.workDir, reference), "components", `${component}.html`);
  if (!existsSync(html))
    return {
      error: `The extraction "${reference}" has no component "${component}" with an HTML copy.`,
    };
  if (!ctx.readComponent) return { error: "Components can't be read here." };
  const reading = await ctx.readComponent(html);
  const dir = referenceDir(ctx.workDir, reference);
  const dna = readJson(join(dir, "dna.json"), DNA_AGAIN) as {
    components: { id: string; kind: string; png?: string | null; text?: string }[];
  };
  const c = dna.components.find((x) => `${x.kind}-${x.id}` === component);
  // A component the page draws as one picture: its words are in the pixels, not in its HTML.
  const pictured =
    /<img\b|background-image/i.test(readFileSync(html, "utf8")) &&
    (c?.text ?? "").trim().split(/\s+/).length < 12;
  return {
    component,
    html,
    ...(c?.png ? { picture: join(dir, c.png) } : {}),
    ...(pictured
      ? {
          pictured:
            "Most of this component is a picture: the words and parts inside it are pixels, and no reading here has them. Look at its picture, and redraw by eye what has to move, with the words exactly as the picture says them.",
        }
      : {}),
    ...reading,
    next: "Each part has its box in the component's pixels, its own words and what the copy says of it: states stacked in one place, parts the page keeps hidden or placed absolutely, transforms the page set (a carousel's slots), paths drawable with stroke-dashoffset, parts the page animates. Find what this component is already built to do: that is its motion. In a sketch or a film, redraw it in code under <Drawn from=\"its name\"> and move those parts; html is its copy, for exact sizes, colors and words.",
  };
}

export async function renderStills(ctx: ToolContext, name: string, answers: Answer[] = []) {
  let story = current(ctx, name);
  if (!story) return { error: `There is no film "${name}". Write it with write_film_code.` };
  const p = paths(ctx, name);
  const ref = filmReference(story.text);
  if (!ref && ctx.filmsOnly) return { error: NOT_A_FILM(name) };
  // The person reads what was done with their notes next to the new draft: every one is answered.
  const asked = notesOn(ctx.workDir, name);
  if (
    asked &&
    answers.some((a) => a.done) &&
    readStills(p.stills)?.hash === story.hash &&
    !captionsChanged(ctx, name).length &&
    !sourceChanged(ctx, name) &&
    !appsChanged(ctx, name)
  )
    return {
      error:
        "The film is the same one the person wrote their notes on: change film.tsx with write_film_code before you answer that a note is done.",
    };
  if (answers.length) {
    const r = saveAnswers(ctx.workDir, name, answers);
    if (!r.ok) return { error: r.error };
  }
  const waiting = unanswered(ctx.workDir, name);
  if (waiting.length)
    return {
      error: `The person sent notes you haven't answered: ${waiting.map((n) => `${String(n.note)} ("${n.text}")`).join(", ")}. Call wait_for_notes to read them in full, change the film, and call render_stills with answers: what you did with each one.`,
    };
  // The words are compiled into the film: corrected since, it is compiled again. So is one whose
  // film.tsx was changed in place: what is rendered is always the code that is there.
  const source = join(p.dir, "film.tsx");
  if (ref && isCode(story.text)) {
    const old = outdated(ctx, name, ref);
    if (old) return { error: old };
  }
  const tracks = JSON.parse(story.text) as Tracks;
  // So is one whose track is still where the person had it: it is kept with the film from now on.
  const loose = TRACKS.some((k) => tracks[k] !== undefined && !MUSIC.test(tracks[k]));
  if (
    ref &&
    isCode(story.text) &&
    (loose || captionsChanged(ctx, name).length || sourceChanged(ctx, name)) &&
    existsSync(source)
  ) {
    const again = await writeCodeFilm(
      ctx,
      name,
      ref,
      readFileSync(source, "utf8"),
      tracksAt(p.dir, story.text),
    );
    if ("error" in again) return again;
    story = current(ctx, name) ?? story;
  }
  let look: string[] = [];
  let brief: ReturnType<typeof briefOf> = null;
  let chosen: ReturnType<typeof chosenOf> = null;
  if (ref && isCode(story.text)) {
    brief = briefOf(referenceDir(ctx.workDir, ref));
    await stage(ctx, ref);
  } else if (ref) {
    // Only a film that passes its checks is staged: they are what tie it to a real extraction.
    const f = checkFilm(ctx.workDir, JSON.parse(story.text));
    if (!f.ok)
      return {
        error: "This film doesn't pass its checks: write it again with write_film.",
        errors: f.errors,
      };
    look = f.notes;
    const scripts = await scriptErrors(ctx, f.film);
    if (scripts.length)
      return {
        error:
          "A script in this film doesn't pass: fix it and write the film again with write_film.",
        errors: scripts,
      };
    brief = briefOf(referenceDir(ctx.workDir, ref));
    chosen = chosenOf(ctx.workDir, ref);
    await stage(ctx, ref);
  }
  let report: StillsReport;
  try {
    report = await ctx.renderStills(p.storyboard);
  } catch (e) {
    if (!isCode(story.text)) throw e;
    if (!fromTheCode(e))
      return { error: `The film couldn't be rendered, and its code isn't why. ${sayError(e)}` };
    // The film's own code failed in the browser: the agent fixes it like a compile error.
    return {
      error: `The film's code failed while it played: fix it with write_film_code. ${ONLY_EDITS}`,
      errors: [{ at: "film.tsx", message: e instanceof Error ? e.message : String(e) }],
    };
  }
  // A film written as code is the person's story: its beats in their order, each showing what
  // they put in it.
  if (ref && isCode(story.text)) {
    const sketched = loadSketches(ctx.workDir, ref);
    const kept = sketched?.story ?? [];
    const ends = !sketched || hasEnding(sketched) ? [ENDING] : [];
    const beats = report.beats ?? [];
    // What the person took out on a draft may be gone; nothing else may.
    const first = shapeOf(ctx.workDir, name)?.of;
    const out = new Set([
      ...removedBeats(ctx.workDir, name),
      ...(first ? removedBeats(ctx.workDir, first) : []),
    ]);
    // Nor can a scene stay once all that was said in it is cut.
    const cut = cutsFor(referenceDir(ctx.workDir, ref)).filter((c) => c.out.length);
    const emptied = cut.length ? (report.emptied ?? []) : [];
    const gone = (id: string) =>
      (out.has(id) || emptied.includes(id)) && !beats.some((b) => b.id === id);
    const want = [...kept.map((b) => b.id), ...ends].filter((id) => !gone(id));
    const told: StillFinding[] = [];
    const say = (label: string, message: string) =>
      told.push({ frame: -1, label, rule: "story", message });
    if (kept.length && beats.map((b) => b.id).join() !== want.join())
      say(
        "beats",
        `The film's beats are ${beats.map((b) => b.id).join(", ") || "none"}: they are the person's story, in its order${ends.length ? ", then the ending" : ""} (${want.join(", ")}).`,
      );
    const left = beats.filter((b) => saidRemoved(ctx.workDir, name).has(b.id)).map((b) => b.id);
    if (left.length)
      say(
        "beats",
        `The person removed ${left.join(", ")} and you answered that it is done, but the film still has it: take it out of film.tsx and of its beats. If they asked for it back since, answer that note again with done: false.`,
      );
    const text = existsSync(source) ? readFileSync(source, "utf8") : "";
    for (const { src } of cut)
      if (text.includes(src) && !/<WithCuts\b/.test(text))
        say(
          "cuts",
          `The person cut parts of "${src}" and the film still plays them: play it inside <WithCuts by={cutting(cuts["${src}"], …)}>, and take the film's length and beats from it (get_film_craft, "Cuts").`,
        );
    const picks = chosenSketches(ctx.workDir, ref);
    const wrote = readPicks(ctx, name);
    const changed = picks && wrote ? picksChanged(wrote, picksOf(picks)) : [];
    if (changed.length)
      say(
        "picks",
        `The person changed their picks after this film was written: ${changed.join("; ")}. Write it again from what they picked now.`,
      );
    for (const b of kept.filter((x) => !gone(x.id))) {
      const span = beats.find((x) => x.id === b.id);
      const seen = (report.looks ?? [])
        .filter((l) => span && l.frame >= span.from && l.frame < span.to)
        .map((l) => l.seen);
      const missing = unshown(referenceDir(ctx.workDir, ref), b, seen);
      if (missing.length)
        say(
          b.id,
          `The beat "${b.id}" doesn't show ${missing.join(", ")}, which the person put in it: show it, held long enough to see.`,
        );
    }
    // The frame is the one their answers give, unless this is the same film in another shape.
    const basics = chosenBasics(ctx.workDir, ref);
    const shape = firstShape(ctx, name);
    const wanted = first
      ? shapeOf(ctx.workDir, name)?.shape
      : basics
        ? shapesFor(basics.basics, basics.facts)[0]
        : undefined;
    if (basics && shape && wanted && shape !== wanted) {
      const size = first ? SHAPES[wanted] : frameFor(basics.basics, basics.facts);
      say(
        "frame",
        `The film is ${SHAPES[shape].called}, and the person needs it ${SHAPES[wanted].called}: ${String(size.width)} by ${String(size.height)} in meta, each scene set for it. If they said otherwise since, record it with choose_basics.`,
      );
    }
    const unsaid = unsaidIn(
      (report.looks ?? []).map((l) => l.seen),
      knownWords(referenceDir(ctx.workDir, ref), askedFor(ctx, ref, name)),
    );
    report = {
      ...report,
      findings: [...report.findings, ...told],
      ...(inWords(unsaid).length ? { unsaid } : {}),
    };
  }
  const clean = report.findings.length === 0 && report.unmeasured === 0;
  // A clean film is looked at moving: its page comes up in front of the person when it is waited
  // for, once the agent has looked at it too.
  // Notes sent while this one rendered are on the draft before it, and come first.
  const late = unanswered(ctx.workDir, name).length > 0;
  // Served, so the person can send what they would change from the page itself.
  const served =
    clean && report.draft && report.stamp
      ? await servePage(ctx, name, report.sheet, "notes")
      : null;
  // What each look saw is for the checks above, not for the agent to read.
  const shown = { ...report };
  delete shown.looks;
  delete shown.emptied;
  const record: StillsRecord = {
    hash: story.hash,
    at: new Date().toISOString(),
    ...shown,
  };
  writeWhole(p.stills, JSON.stringify(record, null, 2) + "\n");
  rmSync(p.approval, { force: true });
  // Opened once the record is written: notes are taken only on the draft it names.
  if (clean && !late && !served) openNow(ctx, report.sheet);
  const lengths = noteBeats(ctx.workDir, name, report.beats ?? []);
  const code = ref !== null && isCode(story.text);
  const picked = code ? chosenSketches(ctx.workDir, ref) : null;
  const off = code ? lengthOff(ctx, name, ref) : null;
  return {
    ...shown,
    ...(off ? { length: off } : {}),
    ...(served ? { page: served } : {}),
    ...(lengths.length ? { lengths } : {}),
    ...(look.length ? { look } : {}),
    ...(shown.unsaid ? { aboutUnsaid: NOT_ON_THE_PAGE } : {}),
    // What the stills are looked at against.
    ...(brief ? { brief: briefInShort(brief) } : {}),
    ...(chosen ? { chosen: chosenInShort(chosen) } : {}),
    ...(picked ? { chosen: picked.picked.map((w) => `${w.beat}: ${w.title}`) } : {}),
    next: late
      ? "The person sent notes on the draft before this one while it rendered, so this one hasn't been shown to them. Call wait_for_notes: it returns them at once."
      : clean
        ? `${code ? "Look at film and handoffs first, the film as pictures of its frames: if a moment is empty, crowded or jumps, fix it and render again. " : ""}${report.draft ? "The film is rendered as a draft, in low quality" : "The film's frames are clean"}, and its Look page ${served ? `is ready (${served}). ${COMES_UP} There` : "is open in front of the person"}: ${report.draft ? "the film plays there, each scene and handoff looping next to what it does" : "it shows each scene with what it does"}. ${lengths.length ? `Your answers to their notes are on the page, next to the film. Check each against lengths (how long its beat was and is now, at the film's fps) and the pictures: if one says more than the film does, fix the film or answer it again. ${report.moves ? "moves says where what they dragged is now, measured, and the page shows it to them: when one isn't where they put it, move it there and render again, or say why it can't be. " : ""}Tell them in a few lines what changed` : "Tell them in a few lines what the film does"}, and ask what they would change${served ? ": they can point at it on the page and send it, so call wait_for_notes next" : ""}. Change it and render the stills again as often as they ask. Call render_video only when they ask for the final video: it asks them to approve, then renders in full quality.`
        : code
          ? `Fix the findings with write_film_code and render the stills again. ${ONLY_EDITS} Each says the frames it holds for. The draft is rendered all the same: look at film and handoffs (the film as pictures of its frames) to judge each finding, and fix what looks weak too. The person hasn't been shown this version.`
          : `Fix what the stills report, ${ref ? "write the film again with write_film" : "write the storyboard again"} and render the stills again.`,
  };
}

/** How far a film is from the length the person asked for, when it is; null when it holds. */
function lengthOff(ctx: ToolContext, name: string, reference: string): string | null {
  const basics = chosenBasics(ctx.workDir, reference);
  const span = basics && basics.basics.length !== "own" && spanOf(basics.basics, basics.facts);
  const file = join(paths(ctx, name).dir, "sheet", "report.json");
  const lasts = existsSync(file) ? (whole(file) as { lasts?: number } | null)?.lasts : undefined;
  if (!span || !lasts) return null;
  const [from, to] = span;
  if (lasts >= from * 0.9 - 0.5 && lasts <= to * 1.1 + 0.5) return null;
  return `The film lasts ${lasts.toFixed(1)} seconds, and the person asked for ${from === to ? String(from) : `${String(from)} to ${String(to)}`}: ${lasts > to ? "shorten" : "lengthen"} it before they see it, unless they asked for this since.`;
}

/** The frames of the person's notes, or null: their words reach the agent even without them. */
async function showNotes(
  ctx: ToolContext,
  name: string,
  notes: Parameters<NonNullable<ToolContext["showNotes"]>>[1],
) {
  const film = current(ctx, name);
  if (!ctx.showNotes || !film) return null;
  try {
    const ref = filmReference(film.text);
    if (ref) await stage(ctx, ref);
    return await ctx.showNotes(
      paths(ctx, name).storyboard,
      notes,
      readStills(paths(ctx, name).stills)?.apps ?? [],
    );
  } catch (e) {
    console.error(
      `The notes' frames couldn't be drawn: ${e instanceof Error ? e.message : String(e)}`,
    );
    return null;
  }
}

/** The person's notes as the agent gets them: each with its frame, and what they pointed at. */
async function notesFor(ctx: ToolContext, name: string) {
  const sent = notesOn(ctx.workDir, name);
  if (!sent) return { sent: false, error: "The notes are gone: ask the person what they said." };
  if (sent.notes.length === 0 && renderBlockers(ctx, name).length === 0)
    return {
      sent: true,
      at: sent.at,
      notes: [],
      approved: true,
      next: "They wouldn't change anything, approved this film on its page and asked for the final video. Call render_video now: it doesn't ask them again, and their page shows how it goes and plays it once it is made.",
    };
  // Drawn only on the film they are about: a frame of another one isn't what they saw.
  const shown = sent.current && sent.notes.length ? await showNotes(ctx, name, sent.notes) : null;
  const now = readStills(paths(ctx, name).stills)?.stamp;
  const before = sent.notes.length && now ? seenBefore(ctx.workDir, name, now) : null;
  return {
    sent: true,
    ...(before
      ? {
          before: {
            draft: before.n,
            source: before.source,
            beats: before.beats,
            about: `The draft they saw before this one, whole. When a note asks for a scene back as it was in draft ${String(before.n)}, take that scene's code from this source, keep the rest of the film as it is now, and join it to its neighbors.`,
          },
        }
      : {}),
    at: sent.at,
    source: join(paths(ctx, name).dir, "film.tsx"),
    notes: sent.notes.map((n) => {
      const s = shown?.find((x) => x.note === n.note);
      return {
        ...n,
        ...(s
          ? {
              picture: s.picture,
              ...(s.across ? { across: s.across } : {}),
              ...(n.point && !n.picked ? { on: s.on } : {}),
            }
          : {}),
      };
    }),
    next: sent.notes.length
      ? `These are the person's words about this draft, whose code is in source. Each note has its frame, the beat it falls in and, when they pointed, the place: x and y go from 0 to 1, from the top left of the frame. span is the stretch of the film a note is about, from its first frame up to "to", with the beats it goes over: the note is about all that happens in it, not about one frame. whole: true is all of that beat: they may want it done another way from start to end, so rewrite that beat if their words ask for it, still arriving from the one before and handing on to the next. Without whole, it is those frames of it. The rest of the film stays as it is; when a beat gets longer or shorter, the ones after it move along.${shown ? " across is that stretch as pictures, in order: look at them all." : ""} remove: true is a scene they took out: take it out of film.tsx and of its beats, and move the ones after it up. The beat before it hands on to the one after it. When one video plays across them, that stretch of it goes too, with its sound: what comes after plays on from where it did (trimBefore). Any other note on that scene goes with it. picked is what they chose in the frame, each thing with its box in frame pixels: the note is about all of them, and only them. turn is how far it was already turned, in degrees to the right, and size its size as if it weren't. What they did to a thing comes with it. move: how far its middle went, dx to the right and dy down in frame pixels. resize: its new width and height as parts of what they were, x and y (0.7 is 70%): change its real size (a font size, a width), its corners and border keeping their look, rather than scaling it. rotate: how many degrees more it turns to the right, about its middle. One of kind cutout is a person or an object told apart in a video, by its layer's file (layers/…/person-1.webm): change it with <Layered>'s place (get_film_craft, "Behind the person"), not the video. Leave it exactly so, for as long as it is on screen, its own motion now ending there, and leave what is around it unless their words say otherwise.${shown ? " On the picture the dashes are how they left it." : ""}${shown ? " picture is that frame with each note's number where they pointed: look at it before you change anything. on is what is there, the most specific first, its box in frame pixels: words, a file of the page's (media), a component, or something drawn in code. It is measured, not what they meant: when their words are about something else on the picture, go by their words; when on is empty and the picture doesn't settle it, ask them." : " Look at each note's frame before you change anything."} Change only what the notes ask, and keep the rest of the film as it is. If a note is unclear, ask them. Then write_film_code with edits, only the pieces that change, and render_stills with answers: what you did with each note, in a sentence they read next to it on the new draft, true to the frame (at 30 fps, a second is 30 frames). Say done: false, and why, for what you didn't change.`
      : "They wouldn't change anything. It isn't an approval: ask if they want the final video, and call render_video when they do.",
  };
}

/** Waits for the person to send their notes on the current draft from its page. */
export async function waitForNotes(ctx: ToolContext, name: string, waiting: Waiting = {}) {
  const p = paths(ctx, name);
  const stills = readStills(p.stills);
  // Notes still to answer come back whatever became of the draft they were on.
  const owed = unanswered(ctx.workDir, name).length > 0;
  const besides = besidesNotes(ctx, name);
  if (owed) return { ...(await notesFor(ctx, name)), ...besides?.more };
  if (besides) return { sent: true, notes: [], ...besides.more, next: besides.next };
  if (!stills?.stamp || !stills.draft || stills.hash !== current(ctx, name)?.hash)
    return { sent: false, error: `"${name}" has no current draft to note: render_stills first.` };
  if (stills.findings.length > 0 || stills.unmeasured > 0)
    return {
      sent: false,
      error: `The draft of "${name}" has findings: the person hasn't been shown it. Fix them and render_stills again.`,
    };
  const film = current(ctx, name);
  const from = film && filmReference(film.text);
  const video = finalVideo(ctx, name);
  const made = video ? `It is at ${video}` : null;
  const source = join(p.dir, "film.tsx");
  const changed = from ? changedBefore(ctx, from, "notes") : () => null;
  const r = await waitUntil(
    ctx,
    () => {
      const back = changed();
      if (back) return { notes: false, more: null, back, shape: null };
      // Asked for while another shape was on: it waits until that one is made.
      const shape = shapeToMake(ctx, (made && shapeOf(ctx.workDir, name)?.of) || name);
      if (shape) return { notes: false, more: null, back: null, shape };
      const more = besidesNotes(ctx, name);
      const said = notesOn(ctx.workDir, name);
      // Once it is made, that they wouldn't change anything has been answered.
      const notes = said !== null && (said.notes.length > 0 || !made);
      return notes || more ? { notes, more, back: null, shape: null } : null;
    },
    async () => {
      const page = await theirTurn(ctx, stills.sheet, (at) => servePage(ctx, name, at, "notes"));
      if (stills.stamp && stills.draft)
        keepSeen(ctx.workDir, name, {
          stamp: stills.stamp,
          file: stills.draft,
          source,
          frames: stills.frames ?? 0,
          beats: stills.beats ?? [],
        });
      return page;
    },
    waiting,
    made ? { text: "made your film", detail: made, done: true } : {},
  );
  if ("page" in r && made)
    return {
      sent: false,
      waiting: true,
      made,
      page: r.page,
      next: "The final video is made and they haven't asked for anything else: stop here. If they ask for another shape on its page later, they tell you in the chat, and wait_for_notes returns it at once.",
    };
  if ("page" in r)
    return {
      sent: false,
      waiting: true,
      page: r.page,
      next: `The person hasn't sent their notes yet (their page: ${r.page}). Call wait_for_notes again to keep waiting, or go on from what they say in the chat. Never write notes for them.`,
    };
  const { notes, more, back, shape } = r.answer;
  if (shape) return shape;
  if (back) return { sent: false, changed: back.changed, next: back.next };
  if (notes) return { ...(await notesFor(ctx, name)), ...more?.more };
  return { sent: true, notes: [], ...more?.more, next: more?.next };
}

// ── Approving (a person, never the agent) ─────────────────────────────────────

/** Records a person's approval of the current sheet. Refused if the sheet is stale or has findings. */
export function approve(
  ctx: ToolContext,
  name: string,
  by: string,
): { ok: boolean; message: string } {
  const story = current(ctx, name);
  if (!story) return { ok: false, message: `There is no film "${name}".` };
  if (ctx.filmsOnly && !filmReference(story.text)) return { ok: false, message: NOT_A_FILM(name) };
  const p = paths(ctx, name);
  const stills = readStills(p.stills);
  if (!stills || stills.hash !== story.hash) {
    return {
      ok: false,
      message:
        "The sheet is missing or was made for an older version of the film: render the stills first.",
    };
  }
  if (stills.findings.length > 0 || stills.unmeasured > 0) {
    return {
      ok: false,
      message: `The sheet has ${String(stills.findings.length)} finding(s): they are fixed, not approved.`,
    };
  }
  const changed = decidedSince(ctx, name, story.text);
  if (changed) return { ok: false, message: changed };
  const approval: Approval = {
    hash: story.hash,
    at: new Date().toISOString(),
    by,
    seal: seal(approvalStatement(name, story.hash)),
  };
  writeWhole(p.approval, JSON.stringify(approval, null, 2) + "\n");
  const vouched = vouchedClaims(ctx, name);
  return {
    ok: true,
    message: `Approved "${name}" (${story.hash}) as ${by}. Sheet: ${stills.sheet}${
      vouched
        ? `\nBy approving, you vouch for these claims, which the page doesn't make:${vouched}`
        : ""
    }`,
  };
}

/** What the draft's page sends when the person asks for the final video. */
export const asksForFinal = (body: unknown): body is { final: true; stamp?: unknown } =>
  typeof body === "object" && body !== null && "final" in body && body.final === true;

/**
 * The person asks for the final video on the draft's page, which is their approval of that draft.
 * Taken only from the page in a browser, for the draft it shows, when nothing else is in the way.
 */
export function approveOnPage(
  ctx: ToolContext,
  name: string,
  stamp: unknown,
  fromPage: boolean,
): { ok: true } | { ok: false; errors: { path: string; message: string }[] } {
  const no = (message: string) => ({ ok: false as const, errors: [{ path: "final", message }] });
  if (!fromPage) return no("The final video is asked for on the draft's page, by a person.");
  const inTheWay = renderBlockers(ctx, name, false);
  if (inTheWay.length > 0)
    return no("This draft isn't the last word any more: your agent has to make it again first.");
  // Nothing to change: it takes the place of notes they had sent, and says which draft it is about.
  const kept = saveNotes(ctx.workDir, name, { stamp, notes: [] });
  if (!kept.ok) return kept;
  const r = approve(ctx, name, `${userInfo().username} on the draft's page`);
  return r.ok ? { ok: true } : no(r.message);
}

/** The final video as the draft's page asks for it. */
export const FINAL_FILE = "final.mp4";

/** The final video, when it was made from the draft as it is now: its captions change it too. */
export function finalVideo(ctx: ToolContext, name: string): string | null {
  if (!VIDEO_NAME.test(name)) return null;
  const p = paths(ctx, name);
  const of = existsSync(p.rendered)
    ? (whole(p.rendered) as (Stored & { stamp?: string }) | null)
    : null;
  if (!of || of.hash !== current(ctx, name)?.hash) return null;
  return of.stamp === readStills(p.stills)?.stamp && existsSync(p.video) ? p.video : null;
}

/** What the draft's page tells of the final video: what they vouch for, and whether it is made. */
export const finalOf = (ctx: ToolContext, name: string) => ({
  claims: claimsOf(ctx, name),
  made: finalVideo(ctx, name) !== null,
  shapes: shapesMade(ctx, shapeOf(ctx.workDir, name)?.of ?? name),
});

/** The shapes of a film that are made or on their way, the one it was first made in included. */
function shapesMade(ctx: ToolContext, first: string): Partial<Record<Shape, "made" | "asked">> {
  const own = firstShape(ctx, first);
  return {
    ...(own ? { [own]: "made" } : {}),
    ...Object.fromEntries(
      shapesAsked(ctx.workDir, first).map((s) => [
        s.shape,
        finalVideo(ctx, s.film) ? "made" : "asked",
      ]),
    ),
  };
}

/** The shape a film was first made in, from the size of its draft. */
function firstShape(ctx: ToolContext, name: string): Shape | null {
  const file = join(paths(ctx, name).dir, "sheet", "report.json");
  const size = existsSync(file)
    ? (whole(file) as { width?: number; height?: number } | null)
    : null;
  if (!size?.width || !size.height) return null;
  const ratio = size.width / size.height;
  const is = (s: Shape) => Math.abs(SHAPES[s].width / SHAPES[s].height - ratio) < 0.05;
  return (Object.keys(SHAPES) as Shape[]).find(is) ?? null;
}

/** The person asks for the film in another shape, on the page where the final video plays: its own
 * page, or the page of a shape it was already made in. */
export function askForShape(
  ctx: ToolContext,
  name: string,
  shape: Shape,
  fromPage: boolean,
): { ok: true } | { ok: false; errors: { path: string; message: string }[] } {
  const no = (message: string) => ({ ok: false as const, errors: [{ path: "shape", message }] });
  if (!fromPage) return no("Another shape is asked for on the film's page, by a person.");
  const first = shapeOf(ctx.workDir, name)?.of ?? name;
  if (!finalVideo(ctx, name) || !finalVideo(ctx, first))
    return no("This film changed since its final video was made: make that one again first.");
  if (shapesMade(ctx, first)[shape]) return no("It is already made in that shape, or on its way.");
  askShape(ctx.workDir, first, shape);
  return { ok: true };
}

/** A shape they asked for that no film was written for yet, with all it takes to write it. */
function shapeToMake(ctx: ToolContext, name: string) {
  const next = shapesAsked(ctx.workDir, name).find((s) => !current(ctx, s.film));
  const film = next && current(ctx, name);
  if (!next || !film || !isCode(film.text)) return null;
  const { width, height, called } = SHAPES[next.shape];
  const { reference } = JSON.parse(film.text) as { reference: string };
  const { dir } = paths(ctx, name);
  const tracks = tracksAt(dir, film.text);
  const same = TRACKS.filter((k) => tracks[k]);
  return {
    sent: true,
    notes: [],
    shape: next.shape,
    size: { width, height },
    film: next.film,
    reference,
    source: join(dir, "film.tsx"),
    ...tracks,
    next: `The person asked for the same film ${called}, ${next.shape}. It is a film of its own: read source and write_film_code with name "${next.film}", the same reference${same.length ? ` and ${same.join(" and ")}` : ""}, and meta of ${String(width)} by ${String(height)}. Keep its beats, their order, their words, their lengths and what moves: they approved them. Set each scene again for this frame instead of cropping or shrinking it: ${height > width ? "stack what was side by side, one component at a time, close to the part that matters, and type larger against the narrower frame" : height === width ? "bring things to the middle, stack what no longer fits side by side, one component at a time" : "use the width: words beside what they talk about"}. Don't propose sketches again: their picks stand. Then render_stills with that name, look at its film and handoffs, fix what looks weak, and call wait_for_notes with it: they see its draft and ask for its final video there. "${name}" stays as it is.`,
  };
}

// ── The steps, from any page ──────────────────────────────────────────────────

/** The decisions as the person reads them on their page, with the page each was made on. */
type StepAt = { step: string; kind: PageKind; name: string; page: string };

/** The film's page to go to from another step: the draft last made of what they decided. */
function draftOfReference(ctx: ToolContext, reference: string): string | null {
  if (!existsSync(ctx.workDir)) return null;
  const all = readdirSync(ctx.workDir, { withFileTypes: true }).flatMap((d) => {
    if (!d.isDirectory() || !VIDEO_NAME.test(d.name)) return [];
    try {
      const film = current(ctx, d.name);
      if (!film || filmReference(film.text) !== reference) return [];
      const stills = shownDraft(ctx.workDir, d.name) ? readStills(paths(ctx, d.name).stills) : null;
      return stills ? [{ name: d.name, at: stills.at }] : [];
    } catch {
      return [];
    }
  });
  return all.sort((a, b) => b.at.localeCompare(a.at))[0]?.name ?? null;
}

/** The steps a page can lead to: the ones they answered, and the draft once there is one. */
export function stepsOf(ctx: ToolContext, kind: string, name: string): StepAt[] {
  if (kind === "transcript" || !VIDEO_NAME.test(name)) return [];
  const film = kind === "notes" ? current(ctx, name) : null;
  const reference = kind === "notes" ? film && filmReference(film.text) : name;
  if (!reference) return [];
  const { workDir } = ctx;
  const steps: StepAt[] = [];
  const add = (step: string, of: PageKind, dir: string, answered: boolean, whose = reference) => {
    const page = join(dir, "index.html");
    if (answered && existsSync(page)) steps.push({ step, kind: of, name: whose, page });
  };
  add("start", "basics", basicsDir(workDir, reference), chosenBasics(workDir, reference) !== null);
  add("message", "angle", anglesDir(workDir, reference), chosenAngle(workDir, reference) !== null);
  add(
    "material",
    "material",
    materialDir(workDir, reference),
    chosenMaterial(workDir, reference) !== null,
  );
  const story = storyNow(workDir, reference);
  add("story", "story", storyDir(workDir, reference), story !== null);
  const picked = story && chosenSketches(workDir, reference);
  add("motion", "sketches", join(sketchesDir(workDir, reference), "page"), Boolean(picked));
  const draft = kind === "notes" ? name : draftOfReference(ctx, reference);
  if (draft) add("draft", "notes", join(paths(ctx, draft).dir, "sheet"), true, draft);
  return steps;
}

/** The steps this film doesn't go through: nobody was asked, so their line doesn't show them. */
export function skippedSteps(ctx: ToolContext, kind: string, name: string): string[] {
  if (!VIDEO_NAME.test(name)) return [];
  const film = kind === "notes" ? current(ctx, name) : null;
  const reference = kind === "notes" ? film && filmReference(film.text) : name;
  if (!reference) return [];
  return [
    ...(chosenBasics(ctx.workDir, reference) ? [] : ["start"]),
    ...(isEdit(referenceDir(ctx.workDir, reference)) ? ["message"] : []),
    ...(givenMaterial(ctx.workDir, reference) ? ["material"] : []),
  ];
}

/** The address of a step's page, served now; null when they can't go there. */
export async function stepPage(ctx: ToolContext, kind: string, name: string, step: string) {
  const to = stepsOf(ctx, kind, name).find((s) => s.step === step);
  return to ? servePage(ctx, to.name, to.page, to.kind) : null;
}

/** What the person had sent from a page, as that page sends it; null when nothing. */
export function chosenOn(ctx: ToolContext, kind: string, name: string): unknown {
  const { workDir } = ctx;
  if (kind === "basics") return chosenBasics(workDir, name)?.basics ?? null;
  if (kind === "angle") {
    const c = loadAngles(workDir, name)?.chosen;
    return c ? { angle: c.angle, ...(c.message ? { message: c.message } : {}) } : null;
  }
  if (kind === "material") {
    const c = loadMaterial(workDir, name)?.chosen;
    return c ? { picked: c.picked, ...(c.note ? { note: c.note } : {}) } : null;
  }
  if (kind === "story") {
    const c = loadStories(workDir, name)?.chosen;
    return c ? { story: c.story, beats: c.beats } : null;
  }
  if (kind === "sketches") {
    const c = loadSketches(workDir, name)?.chosen;
    return c ? { ways: c.ways, ...(c.changes ? { changes: c.changes } : {}) } : null;
  }
  return null;
}

/** What was decided or changed since a film was written, that its approval wouldn't know of. */
function decidedSince(ctx: ToolContext, name: string, text: string): string | null {
  const ref = isCode(text) ? filmReference(text) : null;
  if (!ref) return null;
  const old = outdated(ctx, name, ref) ?? musicChanged(paths(ctx, name).dir, text);
  if (old) return old;
  const picks = chosenSketches(ctx.workDir, ref);
  const wrote = readPicks(ctx, name);
  const changed = picks && wrote ? picksChanged(wrote, picksOf(picks)) : [];
  return changed.length
    ? `The person changed their picks after this film was written: ${changed.join("; ")}. Write it again with write_film_code.`
    : null;
}

/** Claims from outside the reference an approver vouches for, one per line. */
export const vouchedClaims = (ctx: ToolContext, name: string): string =>
  claimsOf(ctx, name)
    .map((l) => `\n  ${l}`)
    .join("");

function claimsOf(ctx: ToolContext, name: string): string[] {
  const p = paths(ctx, name);
  const sources = existsSync(p.sources) ? (whole(p.sources) as SourceCheck | null) : null;
  const unsaid = readStills(p.stills)?.unsaid;
  return [
    ...(sources?.outside ?? []).map((o) => `${o.path}: ${o.source}`),
    ...(unsaid ? inWords(unsaid) : []),
  ];
}

// ── Rendering ──────────────────────────────────────────────────────────────────

/**
 * What stands between the saved storyboard and a render. Empty means it can render. Without
 * `approval`, everything but the person's approval.
 */
export function renderBlockers(ctx: ToolContext, name: string, approval = true): string[] {
  const story = current(ctx, name);
  if (!story) return [`There is no film "${name}". Write it with write_film_code.`];
  const blockers: string[] = [];
  if (ctx.filmsOnly && !filmReference(story.text)) return [NOT_A_FILM(name)];
  if (isCode(story.text)) {
    const code = (JSON.parse(story.text) as { code?: string }).code ?? "";
    if (!existsSync(join(paths(ctx, name).dir, code)))
      return ["The film's compiled code is missing: write it again with write_film_code."];
    const changed = decidedSince(ctx, name, story.text);
    if (changed) return [changed];
  } else if (filmReference(story.text)) {
    const f = checkFilm(ctx.workDir, JSON.parse(story.text));
    if (!f.ok) return f.errors.map((e) => `${e.path}: ${e.message}`);
  } else {
    syncBrands(ctx);
    const r = validateScene(JSON.parse(story.text));
    if (!r.ok) return r.errors.map((e) => `${e.path}: ${e.message}`);
    blockers.push(
      ...blocking(lintScene(r.scene, { export: true }).findings).map(
        (f) => `${f.severity} ${f.rule} at ${f.path}: ${f.message} ${f.fix}`,
      ),
    );
  }
  const p = paths(ctx, name);
  const stills = readStills(p.stills);
  if (!stills || stills.hash !== story.hash) {
    blockers.push("No Look page for this version of the film: render_stills first.");
  } else if (sourceChanged(ctx, name)) {
    blockers.push("film.tsx changed since this film was rendered: render_stills first.");
  } else if (captionsChanged(ctx, name).length > 0) {
    blockers.push("The captions changed since this film was rendered: render_stills first.");
  } else if (appsChanged(ctx, name)) {
    blockers.push(
      "Where the film is published changed since this draft was rendered: render_stills first.",
    );
  } else if (stills.findings.length > 0 || stills.unmeasured > 0) {
    blockers.push(`The Look page has ${String(stills.findings.length)} finding(s).`);
  }
  const approved = readApproval(name, p.approval);
  if (approval && (!approved || approved.hash !== story.hash)) {
    blockers.push(
      `No person has approved this film. render_video (without check) asks them in your interface; if it can't ask, they run: ${ctx.command(`approve ${name}`)}`,
    );
  }
  return blockers;
}

/**
 * Asks the person to approve the sheet, when that is all that's in the way. Returns what is
 * still in the way afterwards.
 */
async function askToApprove(ctx: ToolContext, name: string, person: Person): Promise<string[]> {
  const blockers = renderBlockers(ctx, name);
  if (blockers.length === 0 || renderBlockers(ctx, name, false).length > 0) return blockers;
  const stills = readStills(paths(ctx, name).stills);
  const sheet = stills?.sheet ?? paths(ctx, name).dir;
  const vouched = vouchedClaims(ctx, name);
  // They approve what they see: the draft, in the tab they have.
  if (existsSync(sheet)) await theirTurn(ctx, sheet, (page) => servePage(ctx, name, page, "notes"));
  ctx.tell?.({ text: "asks for your approval in the chat", running: true });
  const answer = await person.ask(
    `Approve "${name}" and render the final video in full quality? Its Look page plays the draft: ${sheet}${
      vouched
        ? `\nBy approving, you vouch for these claims, which the page doesn't make:${vouched}`
        : ""
    }`,
    sheet,
  );
  ctx.tell?.({ text: "is rendering the final video", running: true });
  if (answer === "unreachable") return blockers;
  if (answer === "no") {
    return [
      "The person didn't approve the film. Ask them what to change, write it again and render the stills again; call render_video when they ask for the final video.",
      `If they were never asked (your interface may not show the question), they approve it in a terminal: ${ctx.command(`approve ${name}`)}`,
    ];
  }
  const r = approve(ctx, name, person.who);
  return r.ok ? [] : [r.message];
}

/**
 * Renders the video, or says what is in the way. `check` only answers whether it would render.
 * With a person to ask, a missing approval is asked for instead of refused.
 */
export async function renderVideo(ctx: ToolContext, name: string, check = false, person?: Person) {
  const blockers =
    person && !check ? await askToApprove(ctx, name, person) : renderBlockers(ctx, name);
  if (blockers.length > 0) return { rendered: false, blockers };
  if (check) return { rendered: false, ready: true, blockers: [] };
  const p = paths(ctx, name);
  const story = current(ctx, name);
  const ref = story && filmReference(story.text);
  if (ref) await stage(ctx, ref);
  const stamp = readStills(p.stills)?.stamp;
  await ctx.renderVideo(p.storyboard, p.video);
  if (story)
    writeWhole(
      p.rendered,
      JSON.stringify({ hash: story.hash, stamp, at: new Date().toISOString() }),
    );
  const again = ref !== null && ref !== "" && isCode(story?.text ?? "{}");
  // They said before starting that they need it in other shapes too: they come from this one.
  const basics = again ? chosenBasics(ctx.workDir, ref) : null;
  const more =
    basics && !shapeOf(ctx.workDir, name)
      ? otherShapes(basics.basics, basics.facts).filter((s) => !shapesMade(ctx, name)[s])
      : [];
  for (const s of more) askShape(ctx.workDir, name, s);
  const left = again && shapeToMake(ctx, shapeOf(ctx.workDir, name)?.of ?? name) !== null;
  return {
    rendered: true,
    file: p.video,
    blockers: [],
    ...(again
      ? {
          next: left
            ? "Tell the person where the video is, and that the same film in the other shape they need comes now. Call wait_for_notes with the name of the first film: it returns shape, with all it takes to make it."
            : "Tell the person where the video is, and that on its page they can ask for the same film in another shape. Then call wait_for_notes once: it returns shape if they do. If it returns waiting, stop there.",
        }
      : {}),
  };
}
