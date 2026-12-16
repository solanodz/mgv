import type { ComponentMeta } from "./common.js";
import { planScene, type PlannedItem, type PlannedShot } from "./plan.js";
import {
  components,
  cutTiming,
  sceneDuration,
  TRANSITION_OUT_FRAMES,
  unsourcedClaims,
  type LintRule,
  type Scene,
  type TimelineItem,
} from "./scene.js";

/**
 * Critique as code. `lintScene` reads the planned scene (cuts resolved, exits placed, times
 * absolute) and reports the guide's composition rules that a valid scene can still break.
 * Errors block an export. A warning passes only if the scene waives it with a reason in `waive`.
 */

export type LintSeverity = "error" | "warning";

export type LintFinding = {
  rule: LintRule;
  severity: LintSeverity;
  /** Where, as in a validation error: `shots.1.items.0`, `shots.2.camera.1`, `timeline.3`. */
  path: string;
  /** What is wrong, in plain words, with the numbers. */
  message: string;
  /** What to change. */
  fix: string;
  /** The scene's reason, if it waives this warning. */
  waived?: string;
};

export type LintResult = {
  findings: LintFinding[];
  /** No errors and no warnings left without a reason. */
  ok: boolean;
};

/** Each rule, its severity and what it checks: the list the docs and the agents read. */
export const LINT_RULES: Record<LintRule, { severity: LintSeverity; checks: string }> = {
  "one-lead": {
    severity: "error",
    checks: "A lead starts while another lead is still entering.",
  },
  "support-count": {
    severity: "error",
    checks: "More than two supporting items on screen at once.",
  },
  "reading-time": {
    severity: "error",
    checks: "An item leaves less than a second after its entrance finishes.",
  },
  "support-after-lead": {
    severity: "warning",
    checks:
      "A supporting item enters while a lead that reveals is still entering. A lead that plays an action can bring in its support as it plays.",
  },
  "still-while-reading": {
    severity: "warning",
    checks:
      "During an item's second of reading time, another item enters or the camera moves to something else. Supporting items entering as their lead lands are read with it.",
  },
  "explicit-cut": {
    severity: "warning",
    checks: "A cut other than `auto`.",
  },
  "cut-variety": {
    severity: "warning",
    checks: "More than one kind of explicit cut in one video.",
  },
  "camera-rest": {
    severity: "warning",
    checks: "A `snap` or `smooth` camera move still running when the next cut starts.",
  },
  "shot-length": {
    severity: "warning",
    checks:
      "A shot outside its range (2 to 5 s, an action shot up to 8 s), or an action shot that goes 3 s without something new.",
  },
  "promo-shape": {
    severity: "warning",
    checks:
      "A video of 15 s or more without a title in its first 3 s or without a CTA or the logo at the end.",
  },
  "sentence-case": {
    severity: "warning",
    checks: "A title or a label capitalizes words other than the first.",
  },
  "unsourced-claim": {
    severity: "warning",
    checks: "A figure or a quote without `source`. Only when linting for export.",
  },
};

/** A second of reading time after an entrance finishes, at 30 fps. */
export const READING_FRAMES = 30;
/** Frames after a lead lands in which its supporting items still count as entering with it. */
export const LANDING_FRAMES = 12;
/** Shot ranges, in frames. */
export const SHOT_FRAMES = { min: 60, say: 150, action: 240 } as const;
/** Longest stretch of an action shot without something new. */
export const MAX_QUIET_FRAMES = 90;
/** From this length on, a video is held to the promo's shape. */
export const PROMO_MIN_FRAMES = 450;
const HOOK_FRAMES = 90;

/** Text props whose case the guide sets: titles, labels and short lines. Names and quotes are left alone. */
const CASED_TEXT: Partial<Record<string, readonly string[]>> = {
  TitleReveal: ["text"],
  Subtitle: ["text"],
  Highlight: ["text"],
  Badge: ["label"],
  CTA: ["label"],
  Card: ["title"],
  CardGrid: ["cards.title"],
  FeatureList: ["items"],
  Counter: ["label"],
  Stat: ["label"],
  ChromaticText: ["prefix"],
};
const HOOK = new Set(["TitleReveal", "ChromaticText", "Highlight"]);
const CLOSING = new Set(["CTA", "LogoReveal"]);

const meta = (it: TimelineItem): ComponentMeta => components[it.component];
/**
 * Frames until the item has entered and can be read: its minimum duration, minus what `seek`
 * already played, at its pace.
 */
export const entranceFrames = (it: TimelineItem) =>
  Math.round(Math.max(0, components[it.component].minDurationInFrames - it.seek) / it.pace);
const entrance = entranceFrames;

type Placed = {
  item: TimelineItem;
  path: string;
  from: number;
  /** Last frame it is fully on screen: before its own exit, its transition or the cut. */
  shownUntil: number;
};

const label = (p: Placed) => (p.item.id ? `${p.item.component} "${p.item.id}"` : p.item.component);

/** Words capitalized past the first, leaving acronyms, numbers and the start of a sentence. */
function casedWords(text: string): string[] {
  const words = text.trim().split(/\s+/);
  const out: string[] = [];
  words.forEach((w, i) => {
    if (i === 0 || /[.!?:]$/.test(words[i - 1] ?? "")) return;
    const core = w.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, "");
    if (core.length < 2 || /\d/.test(core) || core === core.toUpperCase()) return;
    if (/^\p{Lu}/u.test(core)) out.push(core);
  });
  return out;
}

function textsAt(value: unknown, key: string): string[] {
  const [head, ...rest] = key.split(".");
  if (head === undefined) return [];
  const v = (value as Record<string, unknown> | undefined)?.[head];
  const list = Array.isArray(v) ? v : [v];
  return list.flatMap((x) =>
    rest.length > 0 ? textsAt(x, rest.join(".")) : typeof x === "string" ? [x] : [],
  );
}

export function lintScene(scene: Scene, options: { export?: boolean } = {}): LintResult {
  const plan = planScene(scene);
  const findings: LintFinding[] = [];
  const add = (rule: LintRule, path: string, message: string, fix: string) => {
    const { severity } = LINT_RULES[rule];
    const reason = severity === "warning" ? scene.waive?.[rule] : undefined;
    findings.push({ rule, severity, path, message, fix, ...(reason ? { waived: reason } : {}) });
  };

  // A group of items that share the screen: a shot, or the flat timeline.
  const group = (items: Placed[], camera: PlannedShot["camera"], base: string) => {
    const stage = items.filter((p) => meta(p.item).layout !== "fill");
    const leads = stage.filter((p) => meta(p.item).role === "lead");
    const support = stage.filter((p) => meta(p.item).role === "support");

    for (const p of stage) {
      const ready = p.from + entrance(p.item);
      const shown = p.shownUntil - ready;
      if (shown < READING_FRAMES) {
        add(
          "reading-time",
          p.path,
          `${label(p)} finishes entering at frame ${String(ready)} and is on screen until ${String(p.shownUntil)}: ${String(Math.max(0, shown))} frames to read it.`,
          `Give it ${String(READING_FRAMES - shown)} more frames on screen.`,
        );
      }
    }

    leads.forEach((a, i) => {
      for (const b of leads.slice(i + 1)) {
        const [first, second] = a.from <= b.from ? [a, b] : [b, a];
        const ready = first.from + entrance(first.item);
        if (second.from < ready) {
          add(
            "one-lead",
            second.path,
            `${label(second)} starts at frame ${String(second.from)} while ${label(first)} is still entering (until ${String(ready)}). Two leads compete for the eye.`,
            `Start it at frame ${String(ready)} or later, or put it in its own shot.`,
          );
        }
      }
    });

    // A lead that plays an action (the product's own UI) can bring in its support while it
    // plays: the loader the prompt starts. Only a lead that reveals has to land first.
    for (const s of support) {
      const lead = leads.find(
        (l) =>
          meta(l.item).category !== "product" &&
          s.from >= l.from &&
          s.from < l.from + entrance(l.item) &&
          s.from < l.shownUntil,
      );
      if (lead) {
        add(
          "support-after-lead",
          s.path,
          `${label(s)} enters at frame ${String(s.from)}, while ${label(lead)} is still entering (until ${String(lead.from + entrance(lead.item))}).`,
          `Start it at frame ${String(lead.from + entrance(lead.item))}, once the lead has landed.`,
        );
      }
    }

    const edges = [...new Set(support.map((s) => s.from))].sort((a, b) => a - b);
    for (const f of edges) {
      const on = support.filter((s) => s.from <= f && f < s.shownUntil);
      if (on.length > 2) {
        add(
          "support-count",
          on[2]?.path ?? base,
          `${String(on.length)} supporting items on screen at frame ${String(f)}: ${on.map(label).join(", ")}.`,
          "Keep two at most; move the rest to another shot.",
        );
        break;
      }
    }

    for (const p of stage) {
      const start = p.from + entrance(p.item);
      const end = Math.min(start + READING_FRAMES, p.shownUntil);
      // Supporting items entering as a lead lands belong to that moment: they are read with it.
      const withLead = (q: Placed) =>
        meta(q.item).role === "support" &&
        leads.some((l) => {
          const landed = l.from + entrance(l.item);
          return q.from >= landed && q.from <= landed + LANDING_FRAMES;
        });
      const intruder = stage.find(
        (q) => q !== p && q.from >= start && q.from < end && !withLead(q),
      );
      if (intruder) {
        add(
          "still-while-reading",
          intruder.path,
          `${label(intruder)} enters at frame ${String(intruder.from)}, during the second that ${label(p)} is being read (${String(start)} to ${String(end)}).`,
          `Start it at frame ${String(end)}.`,
        );
      }
      camera.forEach((m, k) => {
        const onIt = m.target !== undefined && m.target === p.item.id;
        if (m.ease !== "linear" && !onIt && m.at >= start && m.at < end) {
          add(
            "still-while-reading",
            `${base}.camera.${String(k)}`,
            `The camera moves at frame ${String(m.at)}, during the second that ${label(p)} is being read (${String(start)} to ${String(end)}).`,
            `Move it to frame ${String(end)}, or aim it at ${label(p)}.`,
          );
        }
      });
    }
  };

  // The flat timeline: each layer leaves with its own transition.
  const layers: Placed[] = plan.layers
    .filter((l) => l.legacy)
    .map((l, i) => ({
      item: l.item,
      path: `timeline.${String(i)}`,
      from: l.from,
      shownUntil:
        l.from + l.duration - (l.item.transitionOut === "none" ? 0 : TRANSITION_OUT_FRAMES),
    }));
  if (layers.length > 0) group(layers, [], "timeline");

  const explicit = new Map<string, number>();
  plan.shots.forEach((shot, s) => {
    const raw = scene.shots[s];
    if (!raw) return;
    const base = `shots.${String(s)}`;
    const placed = (p: PlannedItem): Placed => ({
      item: p.item,
      path: `${base}.items.${String(raw.items.indexOf(p.item))}`,
      from: p.from,
      shownUntil: p.exit ? p.from + p.exit.start : p.from + p.duration - (shot.cutOut?.frames ?? 0),
    });
    group([...shot.backdrop, ...shot.stage].map(placed), shot.camera, base);

    if (s > 0 && raw.cut !== "auto") {
      explicit.set(raw.cut, (explicit.get(raw.cut) ?? 0) + 1);
      add(
        "explicit-cut",
        `${base}.cut`,
        `Shot ${String(s)} enters with \`${raw.cut}\` instead of \`auto\`.`,
        "Use `auto`, or say why in `waive`.",
      );
    }

    const next = scene.shots[s + 1];
    if (next) {
      const cutStart = raw.duration - cutTiming(raw, next).overlap;
      raw.camera.forEach((m, k) => {
        if (m.ease !== "linear" && m.at + m.duration > cutStart) {
          add(
            "camera-rest",
            `${base}.camera.${String(k)}`,
            `The camera is still moving at frame ${String(m.at + m.duration)}; the cut starts at ${String(cutStart)}.`,
            `End the move by frame ${String(cutStart)}, or make it a \`linear\` drift.`,
          );
        }
      });
    }

    const action = raw.camera.some((m) => m.ease !== "linear") || raw.cursor.length > 0;
    const max = action ? SHOT_FRAMES.action : SHOT_FRAMES.say;
    if (raw.duration < SHOT_FRAMES.min || raw.duration > max) {
      add(
        "shot-length",
        `${base}.duration`,
        `Shot ${String(s)} lasts ${String(raw.duration)} frames; a shot that ${action ? "shows an action" : "says one thing"} lasts ${String(SHOT_FRAMES.min)} to ${String(max)}.`,
        raw.duration > max
          ? "Split it in two shots."
          : "Give it more frames, or merge it with the next.",
      );
    }
    if (action) {
      const beats = [
        ...raw.items.filter((it) => meta(it).layout !== "fill").map((it) => it.from),
        ...raw.camera.map((m) => m.at),
        ...raw.cursor.map((m) => m.at),
        raw.duration,
      ].sort((a, b) => a - b);
      for (let k = 1; k < beats.length; k++) {
        const gap = (beats[k] ?? 0) - (beats[k - 1] ?? 0);
        if (gap > MAX_QUIET_FRAMES) {
          add(
            "shot-length",
            `${base}.duration`,
            `Shot ${String(s)} goes ${String(gap)} frames without something new (from ${String(beats[k - 1])} to ${String(beats[k])}).`,
            "Cut it there, or add a camera move or an item.",
          );
          break;
        }
      }
    }
  });

  if (explicit.size > 1) {
    add(
      "cut-variety",
      "shots",
      `The video uses ${String(explicit.size)} kinds of explicit cut: ${[...explicit.keys()].join(", ")}.`,
      "Keep one kind, always for the same reason, and leave the rest on `auto`.",
    );
  }

  const total = sceneDuration(scene);
  if (total >= PROMO_MIN_FRAMES) {
    const all = [
      ...plan.layers
        .filter((l) => l.legacy)
        .map((l) => ({ c: l.item.component, from: l.from, to: l.from + l.duration })),
      ...plan.shots.flatMap((shot) =>
        shot.stage.map((p) => ({
          c: p.item.component,
          from: shot.start + p.from,
          to: shot.start + p.from + p.duration,
        })),
      ),
    ];
    if (!all.some((x) => HOOK.has(x.c) && x.from < HOOK_FRAMES)) {
      add(
        "promo-shape",
        "shots",
        `Nothing names the problem or the promise in the first ${String(HOOK_FRAMES)} frames.`,
        "Open with a TitleReveal, a ChromaticText or a Highlight.",
      );
    }
    if (!all.some((x) => CLOSING.has(x.c) && x.to >= total)) {
      add(
        "promo-shape",
        "shots",
        "The video doesn't end on a CTA or the logo.",
        "Close with a CTA or a LogoReveal on screen until the last frame.",
      );
    }
  }

  const items: [TimelineItem, string][] = [
    ...scene.timeline.map((it, i): [TimelineItem, string] => [it, `timeline.${String(i)}`]),
    ...scene.shots.flatMap((shot, s) =>
      shot.items.map((it, i): [TimelineItem, string] => [
        it,
        `shots.${String(s)}.items.${String(i)}`,
      ]),
    ),
  ];
  for (const [it, path] of items) {
    for (const key of CASED_TEXT[it.component] ?? []) {
      for (const text of textsAt(it.props, key)) {
        const cased = casedWords(text);
        if (cased.length > 0) {
          add(
            "sentence-case",
            `${path}.props.${key}`,
            `"${text}" capitalizes ${cased.map((w) => `"${w}"`).join(", ")}.`,
            "Capitalize only the first word. A proper noun stays: say so in `waive`.",
          );
        }
      }
    }
  }

  if (options.export) {
    for (const c of unsourcedClaims(scene)) {
      add(
        "unsourced-claim",
        c.path,
        `${c.component} states a ${c.claim} but doesn't say where it comes from.`,
        "Add `source`: the report, the dashboard or the person who agreed to be quoted.",
      );
    }
  }

  const ok = findings.every((f) => f.severity === "warning" && f.waived !== undefined);
  return { findings, ok };
}

/** Findings as text, one per line, errors first. */
export function formatFindings(findings: LintFinding[]): string {
  const order = (f: LintFinding) => (f.severity === "error" ? 0 : f.waived ? 2 : 1);
  return [...findings]
    .sort((a, b) => order(a) - order(b))
    .map((f) => {
      const tag = f.waived ? "waived" : f.severity;
      const why = f.waived ? ` Waived: ${f.waived}` : ` ${f.fix}`;
      return `- ${tag} ${f.rule} at ${f.path}: ${f.message}${why}`;
    })
    .join("\n");
}
