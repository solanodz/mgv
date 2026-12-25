// The angle: before anything is drawn, what the film says. The agent reads the page two or three
// ways, each one sentence with the page's own words as evidence, and the person picks the one
// that is right, in their words if they want. The brief, and everything after it, carries it.
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { normText } from "@repo/schema";
import { z } from "zod";
import type { Brief } from "./brief.ts";
import { seal, sealed } from "./seal.ts";
import { writeWhole } from "./files.ts";

const sentence = (min: number, max: number) => z.string().trim().min(min).max(max);

export const Angle = z.strictObject({
  id: z
    .string()
    .regex(/^[a-z][a-z-]{1,23}$/)
    .describe('A short name to call it by: lowercase letters and dashes. "time-back".'),
  message: sentence(12, 200).describe(
    "What the film says, in one sentence of yours: the page's message as this reading hears it. Not its headline copied.",
  ),
  audience: sentence(3, 140).describe("Who it speaks to, in this reading."),
  remember: sentence(4, 160).describe(
    "The one thing the viewer must take away, as something that can be seen on screen: a figure, a moment, a change.",
  ),
  ask: sentence(3, 120)
    .optional()
    .describe("What the page wants its visitor to do, in its own words, when it says."),
  evidence: z
    .array(sentence(2, 200))
    .min(2)
    .max(3)
    .describe(
      "Two or three of the page's own words this reading stands on, as it writes them. For a film with no page: what the person said, or what is seen in what they gave.",
    ),
});
export type Angle = z.infer<typeof Angle>;

export const Angles = z
  .array(Angle)
  .min(2)
  .max(3)
  .describe(
    "Two or three readings of what the page tells its visitor, different in what the film would say: another message, another audience, or another thing to remember. Not one reading in other words.",
  );

export const AngleChoice = z.strictObject({
  angle: z.string().describe("The id of the angle the person picked."),
  message: sentence(12, 200)
    .optional()
    .describe("The sentence in the person's own words, when they rewrote it. Left out otherwise."),
});
export type AngleChoice = z.infer<typeof AngleChoice>;

/** Who picked: "page" when sent from the angle page (sealed), "chat" when the agent recorded it. */
export type AngleBy = "page" | "chat";
type Picked = AngleChoice & { at: string; by: AngleBy; seal?: string };
export type SavedAngles = { reference: string; at: string; angles: Angle[]; chosen?: Picked };

export const anglesDir = (workDir: string, reference: string) =>
  join(workDir, ".angles", reference);
const record = (workDir: string, reference: string) =>
  join(anglesDir(workDir, reference), "angles.json");

type Errors = { path: string; message: string }[];

/** Checks two or three angles: their shape, that each quote is the page's, that they differ. */
export function checkAngles(
  input: unknown,
  pageText: string | null,
): { ok: true; angles: Angle[] } | { ok: false; errors: Errors } {
  const r = Angles.safeParse(input);
  if (!r.success)
    return {
      ok: false,
      errors: r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  // With no page, evidence is what the person said and gave, in the agent's words: they judge it.
  const page = pageText === null ? null : normText(pageText);
  const errors: Errors = [];
  r.data.forEach((a, i) => {
    a.evidence.forEach((q, j) => {
      if (page !== null && !page.includes(normText(q)))
        errors.push({
          path: `${String(i)}.evidence.${String(j)}`,
          message: `The page doesn't say "${q}". Evidence is the page's own words, as it writes them.`,
        });
    });
    r.data.slice(0, i).forEach((b) => {
      if (b.id === a.id)
        errors.push({ path: `${String(i)}.id`, message: `Two angles are called "${a.id}".` });
      else if (
        normText(b.message).toLowerCase() === normText(a.message).toLowerCase() ||
        (normText(b.remember).toLowerCase() === normText(a.remember).toLowerCase() &&
          normText(b.audience).toLowerCase() === normText(a.audience).toLowerCase())
      )
        errors.push({
          path: String(i),
          message: `"${a.id}" says what "${b.id}" says: each angle is another film, with its own message, audience or thing to remember.`,
        });
    });
  });
  return errors.length ? { ok: false, errors } : { ok: true, angles: r.data };
}

/** Saves the page's angles. Whatever was picked from earlier ones no longer stands. */
export function saveAngles(workDir: string, reference: string, angles: Angle[]): SavedAngles {
  mkdirSync(anglesDir(workDir, reference), { recursive: true });
  const saved: SavedAngles = { reference, at: new Date().toISOString(), angles };
  writeWhole(record(workDir, reference), JSON.stringify(saved, null, 2) + "\n");
  return saved;
}

export function loadAngles(workDir: string, reference: string): SavedAngles | null {
  const file = record(workDir, reference);
  if (!existsSync(file)) return null;
  try {
    const v = JSON.parse(readFileSync(file, "utf8")) as SavedAngles;
    return z.array(Angle).min(1).max(3).safeParse(v.angles).success ? v : null;
  } catch {
    return null;
  }
}

/** The id of the angle of an edit, which is what the person asked for: there is none to pick. */
const ASKED = "as-asked";

/** Keeps what an edit says, from its brief, as the angle every later step stands on. */
export function saveAskedAngle(workDir: string, reference: string, brief: Brief): void {
  saveAngles(workDir, reference, [
    {
      id: ASKED,
      message: brief.message,
      audience: brief.audience,
      remember: brief.attention[0] ?? brief.message,
      evidence: brief.evidence.slice(0, 3).map((e) => e.quote),
    },
  ]);
  saveAngleChoice(workDir, reference, { angle: ASKED }, "chat");
}

export function dropAngles(workDir: string, reference: string) {
  rmSync(anglesDir(workDir, reference), { recursive: true, force: true });
}

const statement = (reference: string, at: string, c: AngleChoice) =>
  `angle:${reference}:${at}:${JSON.stringify([c.angle, c.message ?? ""])}`;

/** Records the angle the person picked, and the sentence if they rewrote it. */
export function saveAngleChoice(
  workDir: string,
  reference: string,
  input: unknown,
  by: AngleBy = "chat",
): { ok: true; angle: Angle; by: AngleBy } | { ok: false; errors: Errors } {
  const saved = loadAngles(workDir, reference);
  if (!saved)
    return {
      ok: false,
      errors: [
        {
          path: "reference",
          message: `No angles were proposed for "${reference}": propose_angles first.`,
        },
      ],
    };
  const parsed = AngleChoice.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  const c = parsed.data;
  if (!saved.angles.some((a) => a.id === c.angle))
    return {
      ok: false,
      errors: [
        {
          path: "angle",
          message: `No angle "${c.angle}" was proposed: ${saved.angles.map((a) => a.id).join(", ")}.`,
        },
      ],
    };
  const chosen: Picked = {
    angle: c.angle,
    ...(c.message ? { message: c.message } : {}),
    at: new Date().toISOString(),
    by,
    ...(by === "page" ? { seal: seal(statement(reference, saved.at, c)) } : {}),
  };
  writeWhole(record(workDir, reference), JSON.stringify({ ...saved, chosen }, null, 2) + "\n");
  const angle = chosenAngle(workDir, reference);
  if (!angle) throw new Error("The angle just picked can't be read back.");
  return { ok: true, angle: angle.angle, by: angle.by };
}

/** The angle the person picked, with their sentence in place of the agent's; null if none. */
export function chosenAngle(
  workDir: string,
  reference: string,
): { angle: Angle; by: AngleBy } | null {
  const saved = loadAngles(workDir, reference);
  const c = saved?.chosen;
  if (!saved || !c) return null;
  const a = saved.angles.find((x) => x.id === c.angle);
  if (!a) return null;
  const by: AngleBy =
    c.by === "page" && sealed(statement(reference, saved.at, c), c.seal) ? "page" : "chat";
  return { angle: c.message ? { ...a, message: c.message } : a, by };
}

const same = (a: string, b: string) => normText(a).toLowerCase() === normText(b).toLowerCase();

/** What a brief leaves out of the angle the person picked: it says it, to them, and leads with it. */
export function briefAgainstAngle(brief: Brief, angle: Angle): Errors {
  const errors: Errors = [];
  if (!same(brief.message, angle.message))
    errors.push({
      path: "message",
      message: `The person picked the angle "${angle.id}": the brief's message is theirs, "${angle.message}".`,
    });
  if (!same(brief.audience, angle.audience))
    errors.push({
      path: "audience",
      message: `The angle the person picked speaks to "${angle.audience}": the brief's audience is that.`,
    });
  if (!brief.attention[0] || !same(brief.attention[0], angle.remember))
    errors.push({
      path: "attention.0",
      message: `What the viewer must take away leads the brief's attention: "${angle.remember}" first.`,
    });
  return errors;
}

/** The angles, for the person: what each reading would make the film say. */
export function anglesInWords(angles: Angle[]): string[] {
  return angles.map(
    (a, i) =>
      `${String(i + 1)}. ${a.message} For ${a.audience}. The viewer remembers: ${a.remember}.`,
  );
}

/**
 * After the page is read again: its angles stay while the page still says every word they
 * stand on. Otherwise they go, and what was picked from them, to be proposed again.
 */
export function keepAnglesIfStanding(workDir: string, reference: string, pageText: string) {
  const saved = loadAngles(workDir, reference);
  if (!saved) return;
  const page = normText(pageText);
  if (saved.angles.every((a) => a.evidence.every((q) => page.includes(normText(q))))) return;
  rmSync(anglesDir(workDir, reference), { recursive: true, force: true });
}
