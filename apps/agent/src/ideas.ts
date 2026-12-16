import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

/**
 * What a film can be built around and what it can do, told by intent: when each one serves,
 * what of the page it needs and which fields write it. Not scenes to copy. Some carry a
 * picture, a still of the move made from our own landing, to show what it looks like.
 */
export type Idea = {
  id: string;
  kind: "structure" | "move";
  name: string;
  /** When it serves: the story it tells. */
  when: string;
  /** What of the page it needs. */
  needs: string;
  /** The fields that write it. */
  how: string;
  /** A still of it, from a film of our own landing, when one reads on its own. */
  picture?: string;
};

export const IDEAS: Idea[] = [
  {
    id: "live-task",
    kind: "structure",
    name: "Live task",
    when: "The product finishes a real job and the job is the pitch: something goes in, the product works, the result comes out.",
    needs: "A component that shows work: a list of steps, a chat, a form, an inbox.",
    how: 'concept.structure "live-task"; one component acting across scenes: add, edit, press, type, move, swap, with the camera following the work.',
    picture: "move",
  },
  {
    id: "zoom-through",
    kind: "structure",
    name: "Zoom-through",
    when: "The page has layers: an overview that holds details that hold details. Each scene lives inside a detail of the last.",
    needs:
      "Scenes whose details lead to each other: a row that opens a card, a word that opens a view.",
    how: 'concept.structure "zoom-through"; hand off by zoom, iris or grow with focus on the detail the next scene comes out of.',
  },
  {
    id: "the-number",
    kind: "structure",
    name: "The number",
    when: "The page is proud of one figure (a speed, a count, a saving) and it says more than a feature list.",
    needs: "A figure the page writes, and the product producing it.",
    how: 'concept.structure "the-number"; a text with count opens or closes, the product scenes lead to it, it returns larger at the end.',
    picture: "count",
  },
  {
    id: "conversation",
    kind: "structure",
    name: "Conversation",
    when: "The product talks: a chat, an assistant, a support thread, an agent's log. Its lines tell the film.",
    needs: "A component with messages or log lines.",
    how: 'concept.structure "conversation"; write, type and add bring the lines one by one; short cuts to what each line causes.',
  },
  {
    id: "the-wall",
    kind: "structure",
    name: "The wall",
    when: "Breadth is the point: many customers, integrations, templates or cards. Then one of them becomes the story.",
    needs: "Many of the page's components or pictures.",
    how: 'concept.structure "the-wall"; a wall node (or a marquee), the camera travelling it, then a scene of one of its things acting.',
    picture: "wall",
  },
  {
    id: "before-after",
    kind: "structure",
    name: "Before and after",
    when: "The product changes something: a status, a price, a draft into a result. The change itself is the film.",
    needs: "A line or state that has two versions the page says.",
    how: 'concept.structure "before-after"; edit or swap in a component, or a text with steps, timed so the change lands on a beat.',
    picture: "edit",
  },
  {
    id: "builds-itself",
    kind: "structure",
    name: "Builds itself",
    when: "How it is made is the appeal: a product assembled from parts, layer over layer.",
    needs: "A product window with distinct parts (sidebar, list, panel).",
    how: 'concept.structure "builds-itself"; build, add and explode across scenes; the last scene shows it whole and working.',
    picture: "explode",
  },
  {
    id: "one-word",
    kind: "structure",
    name: "One word",
    when: "One word of the page holds many meanings; each swap cuts to the product doing that thing.",
    needs: "A word or short phrase the page repeats or lists.",
    how: 'concept.structure "one-word"; a text with three or more steps on the beat, product flashes between them.',
    picture: "oneword",
  },
  {
    id: "edit",
    kind: "move",
    name: "Edit a line",
    when: "Show a change in the product's own words: a status done, a price switched, a placeholder filled.",
    needs: "A component line, and other words or figures the page says.",
    how: '{"do": "edit", "line", "to"}; figures on both sides roll.',
    picture: "edit",
  },
  {
    id: "add",
    kind: "move",
    name: "Add a row",
    when: "Something arrives: a message, a notification, a step done, an item created.",
    needs: "A component with rows (a list, a chat, a log).",
    how: '{"do": "add", "line"}: the row opens its place and drops in.',
    picture: "add",
  },
  {
    id: "lift",
    kind: "move",
    name: "Lift a part out",
    when: "Point at one thing inside a busy product: the rest dims, the part rises larger.",
    needs: "A row, card or button of a component.",
    how: '{"do": "lift", "line", "scale", "until"}.',
    picture: "lift",
  },
  {
    id: "move",
    kind: "move",
    name: "Drag a row",
    when: "Priorities change, a list reorders, something is dragged where it belongs.",
    needs: "A list with sibling rows.",
    how: '{"do": "move", "line", "to", "cursor"}.',
    picture: "move",
  },
  {
    id: "explode",
    kind: "move",
    name: "Take it apart",
    when: "Show what the product is made of, then put it back together.",
    needs: "A component with distinct layers.",
    how: '{"do": "explode", "duration", "depth"}.',
    picture: "explode",
  },
  {
    id: "becomes",
    kind: "move",
    name: "Words become the product",
    when: "A match cut from type to product: the headline lands as the product's own line.",
    needs: "A component line that says the same words as a text.",
    how: 'text with "becomes": {"id", "line", "at"}; the component (with that id) enters as the words travel.',
    picture: "becomes",
  },
  {
    id: "through",
    kind: "move",
    name: "Words as windows",
    when: "The key visual and the message at once: a bright picture or video seen only through large letters.",
    needs:
      "A picture or video of the page with color across it (a dark one shows nothing through).",
    how: 'text with "through": "videos/…" or "images/…", a frame, one or two lines.',
  },
  {
    id: "wall",
    kind: "move",
    name: "A wall",
    when: "Many things at once, leaning back and sliding: breadth in one shot.",
    needs: "Several components or pictures.",
    how: '{"type": "wall", "items", "columns", "cell", "tilt", "drift"}.',
    picture: "wall",
  },
  {
    id: "count",
    kind: "move",
    name: "A figure counting",
    when: "A number the page is proud of, counting up to its value.",
    needs: "A figure the page writes.",
    how: 'text with "count": {"at", "duration"}.',
    picture: "count",
  },
  {
    id: "steps",
    kind: "move",
    name: "A word swapping",
    when: "One place, several meanings, on the beat.",
    needs: "Words the page says.",
    how: 'text with "steps": [{"at", "text"}].',
    picture: "oneword",
  },
];

/** Where the pictures are: next to the bundled tool, or in the repo. */
function ideasDir(): string | null {
  for (const rel of ["./ideas", "../ideas"]) {
    const dir = fileURLToPath(new URL(rel, import.meta.url));
    if (existsSync(dir)) return dir;
  }
  return null;
}

export const IDEAS_NOTE =
  "Ideas to build a film around, not scenes to copy. Pictures are stills of our own landing showing what a move does; your film is made of your page's material, in its own layout and order. Choose a structure the page can carry, then the moves that tell it.";

/** The catalogue, each with its picture's path; with ids, just those. */
export function getIdeas(ids?: string[]) {
  const dir = ideasDir();
  const pick = ids?.length ? IDEAS.filter((i) => ids.includes(i.id)) : IDEAS;
  return {
    note: IDEAS_NOTE,
    ideas: pick.map(({ picture, ...rest }) => ({
      ...rest,
      ...(picture && dir ? { picture: join(dir, `${picture}.jpg`) } : {}),
    })),
  };
}
