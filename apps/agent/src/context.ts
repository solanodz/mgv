import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import {
  auditScripts,
  board,
  codeNotes,
  codeSheet,
  codeSketches,
  codeStrip,
  contactSheet,
  cutSound,
  cutVideo,
  type Cutter,
  ensureFonts,
  extract,
  installBrowser,
  LONGEST_VIDEO,
  partMaker,
  partOf,
  type PartMaker,
  posterOf,
  proposalSheet,
  readComponent,
  readPage,
  renderVideo,
  screenshot,
  takeVideo,
  videoFacts,
} from "@repo/render";
import { validateFilm } from "@repo/schema";
import { brands } from "@repo/tokens";
import { syncBrands } from "./brand.ts";
import { allowedFor } from "./code.ts";
import { briefForPerson, loadBrief } from "./brief.ts";
import { pageText, referenceDir } from "./film.ts";
import { saveAngleChoice } from "./angles.ts";
import { saveMaterialChoice } from "./material.ts";
import { answeredNotes, saveNotes, shownDraft } from "./notes.ts";
import { appsOf } from "./publish.ts";
import { transcriptsIn } from "./transcript.ts";
import { choicePages } from "./choice-server.ts";
import { chosenForPerson, chosenOf, saveChoice, saveRedoChoice } from "./proposal.ts";
import { saveEndingChoice } from "./ending.ts";
import { chosenSketches, saveSketchesChoice, sketchesForPerson } from "./sketches.ts";
import {
  captionsPage,
  recordStory,
  VIDEO_NAME,
  type ProposalReport,
  type StillFinding,
  type StillsReport,
  keepTranscript,
  type ToolContext,
} from "./tools.ts";

export type Setup = {
  /** Videos: storyboards, sheets, approvals and renders, one folder each. */
  workDir: string;
  /** How a person runs a gate command here: `approve <name>`. */
  command: (args: string) => string;
  /** Confirmed brands, one JSON file each. */
  brandsDir: string;
  /**
   * A Remotion bundle of the studio this process may add files to (faces, a reference's
   * screens). Called once, when first needed; returns its folder.
   */
  bundle: () => Promise<string>;
  /** The program that takes videos apart, ready to run: what it needs is downloaded here. */
  cutter: (log: (line: string) => void) => Promise<Cutter>;
  /** Progress lines. stdout is the MCP channel, so they go to stderr. */
  log?: (line: string) => void;
  /** Only films are rendered: the published tool. */
  filmsOnly?: boolean;
};

/** Opens a file in the person's default app, without waiting or failing. */
function openFile(file: string): void {
  const [cmd, args] =
    process.platform === "darwin"
      ? ["open", [file]]
      : process.platform === "win32"
        ? ["cmd", ["/c", "start", "", file]]
        : ["xdg-open", [file]];
  try {
    const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
    child.on("error", () => undefined);
    child.unref();
  } catch {
    // Nothing to open with: the question still names the file.
  }
}

/** The brand a storyboard names, as input props the bundle adds to its kit. */
function brandProps(input: Record<string, unknown>): Record<string, unknown> {
  const name = typeof input.brand === "string" ? input.brand : null;
  const brand = name ? brands[name] : undefined;
  return name && brand ? { brands: { [name]: brand } } : {};
}

/** Renders with @repo/render from a bundle built beforehand. */
export function createContext(setup: Setup): ToolContext {
  const log = setup.log ?? ((line: string) => process.stderr.write(`${line}\n`));
  let serveUrl: Promise<string> | null = null;
  const bundle = () => (serveUrl ??= setup.bundle());
  const publicDir = async () => join(await bundle(), "public");

  /** What the bundle needs beside the film: its brand, and the person's music where it is served. */
  const extraProps = async (input: Record<string, unknown>, name: string) => {
    const extra = brandProps(input);
    const film = input.kind === "film" ? validateFilm(input) : null;
    const music = film?.ok ? film.film.sound.music : undefined;
    if (music) {
      const served = `music/${name}${extname(music)}`;
      mkdirSync(join(await publicDir(), "music"), { recursive: true });
      copyFileSync(music, join(await publicDir(), served));
      extra.music = served;
    }
    return extra;
  };

  /**
   * A film written as code, served: its compiled module copied where the bundle serves it, and
   * what its frames may show.
   */
  const codeProps = async (
    file: string,
    input: Record<string, unknown>,
    apps?: readonly string[],
  ) => {
    const name = basename(dirname(file));
    // Where the person will publish it, now or on the draft it is about.
    const goes = [...(apps ?? appsOf(setup.workDir, name))];
    const code = typeof input.code === "string" ? input.code : "";
    const ref = typeof input.reference === "string" ? input.reference : "";
    if (!/^film-[0-9a-f]+\.js$/.test(code) || !VIDEO_NAME.test(ref))
      throw new Error(`"${name}" is not a film written as code.`);
    const served = `code/${name}/${code}`;
    mkdirSync(join(await publicDir(), "code", name), { recursive: true });
    copyFileSync(join(dirname(file), code), join(await publicDir(), served));
    const track = typeof input.music === "string" ? input.music : null;
    const music = track ? `music/${name}${extname(track)}` : null;
    if (track && music) {
      mkdirSync(join(await publicDir(), "music"), { recursive: true });
      copyFileSync(track, join(await publicDir(), music));
    }
    return {
      code: served,
      allowed: allowedFor(referenceDir(setup.workDir, ref), ref),
      ...(goes.length ? { apps: goes } : {}),
      ...(music ? { music } : {}),
    };
  };

  /** Each film's last draft, ready to give the pieces of its frames its page moves. */
  const drafts = new Map<string, { stamp: string; parts: PartMaker }>();
  const drawPart = async (key: string, file: string, out: string) => {
    const [kind, name = ""] = key.split(":");
    const [stamp, piece = "", ...more] = file.split("/");
    const draft = kind === "notes" ? drafts.get(name) : undefined;
    const part = partOf(piece);
    // A page still open on an older draft asks for things this one may not have.
    if (!draft || draft.stamp !== stamp || !part || more.length) return false;
    return draft.parts.draw(part, out);
  };

  // What the person sends from a page, recorded as theirs: the angle, the material, or how the
  // film is told.
  const pages = choicePages(
    (key, body) => {
      const [kind, reference = ""] = key.split(":");
      const r =
        kind === "angle"
          ? saveAngleChoice(setup.workDir, reference, body, "page")
          : kind === "material"
            ? saveMaterialChoice(setup.workDir, reference, body, "page")
            : kind === "transcript"
              ? keepTranscript(setup.workDir, reference, body, "page")
              : kind === "story"
                ? recordStory(setup.workDir, reference, body, "page")
                : kind === "ending"
                  ? saveEndingChoice(setup.workDir, reference, body, "page")
                  : kind === "sketches"
                    ? saveSketchesChoice(setup.workDir, reference, body, "page")
                    : kind === "redo"
                      ? saveRedoChoice(setup.workDir, reference, body, "page")
                      : kind === "notes"
                        ? saveNotes(setup.workDir, reference, body)
                        : saveChoice(setup.workDir, reference, body, "page");
      return r.ok ? { ok: true } : { ok: false, errors: r.errors };
    },
    drawPart,
    (key, file) => {
      const [kind = "", name = ""] = key.split(":");
      return captionsPage(ctx, kind, name, file);
    },
    // The draft's page asks which one is the last, to tell the person of a newer one.
    (key) => {
      const [kind, name = ""] = key.split(":");
      return kind === "notes"
        ? { stamp: shownDraft(setup.workDir, name), apps: appsOf(setup.workDir, name) }
        : null;
    },
  );
  const ctx: ToolContext = {
    workDir: setup.workDir,
    command: setup.command,
    filmsOnly: setup.filmsOnly === true,
    // A run with no one watching (a script, a test) opens nothing: CUTSIDE_OPEN=0.
    ...((process.env.CUTSIDE_OPEN ?? process.env.MGV_OPEN ?? process.env.GTV_OPEN) === "0"
      ? {}
      : { open: openFile }),
    // The proposal page sends the person's choice here; the agent waits for it.
    servePage: (reference, dir, kind = "film") => pages.serve(`${kind}:${reference}`, dir),
    brandsDir: setup.brandsDir,
    publicDir,
    async auditScripts(html, scripts, text) {
      await installBrowser();
      return auditScripts(html, scripts, text);
    },
    async readComponent(html) {
      await installBrowser();
      return readComponent(html);
    },
    async renderStills(file) {
      await installBrowser();
      const input = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
      syncBrands(ctx);
      await ensureFonts(await publicDir(), brands, log);
      let shown = -1;
      // A film's page shows what was read in its page: what the person looks at it against.
      // A reference is a name, never a path: anything else reads no brief.
      const from =
        (input.kind === "film" || input.kind === "code") &&
        typeof input.reference === "string" &&
        VIDEO_NAME.test(input.reference)
          ? referenceDir(setup.workDir, input.reference)
          : null;
      const brief =
        from && existsSync(join(from, "dna.json")) ? loadBrief(from, pageText(from)) : null;
      // And what the person chose from the proposal: the film is theirs before it is watched.
      const chosen =
        from && input.kind !== "code" && typeof input.reference === "string"
          ? chosenOf(setup.workDir, input.reference)
          : null;
      const picked =
        from && input.kind === "code" && typeof input.reference === "string"
          ? chosenSketches(setup.workDir, input.reference)
          : null;
      const read = [
        ...(brief ? briefForPerson(brief) : []),
        ...(chosen ? chosenForPerson(chosen) : []),
        ...(picked ? sketchesForPerson(picked) : []),
      ];
      if (input.kind === "code") {
        const props = await codeProps(file, input);
        const film = basename(dirname(file));
        await drafts.get(film)?.parts.close();
        drafts.delete(film);
        const made = await codeSheet({
          serveUrl: await bundle(),
          props,
          name: basename(dirname(file)),
          outDir: join(dirname(file), "sheet"),
          ...(read.length ? { read } : {}),
          ...(picked
            ? { told: Object.fromEntries(picked.picked.map((w) => [w.beat, w.moves])) }
            : {}),
          earlier: answeredNotes(setup.workDir, basename(dirname(file))),
          captions: from !== null && transcriptsIn(from).length > 0,
          draft: true,
          onDraftProgress: (p) => {
            const step = Math.floor(p * 10);
            if (step > shown) {
              shown = step;
              log(`Draft ${String(step * 10)}%`);
            }
          },
        });
        if (made.draft && made.stamp)
          drafts.set(film, {
            stamp: made.stamp,
            parts: partMaker({ serveUrl: await bundle(), props, layers: made.layers }),
          });
        const beatAt = (f: number) => made.beats.find((b) => f >= b.from && f < b.to)?.id ?? "film";
        const findings: StillFinding[] = made.findings.map((f) => ({
          frame: f.at,
          label: beatAt(f.at),
          rule: f.rule,
          message: `${f.item} ${f.message} Frames ${String(f.from)} to ${String(f.to)}.`,
        }));
        for (const f of findings)
          log(`- still ${f.rule} at frame ${String(f.frame)}: ${f.message}`);
        return {
          sheet: made.html,
          stills: made.stills.map((s) => ({
            frame: s.frame,
            label: s.label,
            image: join(made.dir, s.image),
          })),
          findings,
          unmeasured: made.unmeasured,
          apps: props.apps ?? [],
          ...(made.draft ? { draft: made.draft, stamp: made.stamp } : {}),
          frames: made.frames,
          ...(made.moves ? { moves: made.moves } : {}),
          beats: made.beats,
          looks: made.looks,
          ...(made.emptied.length ? { emptied: made.emptied } : {}),
          film: made.film,
          ...(made.handoffs ? { handoffs: made.handoffs } : {}),
        };
      }
      const sheet = await contactSheet({
        serveUrl: await bundle(),
        input,
        name: basename(dirname(file)),
        outDir: join(dirname(file), "sheet"),
        extra: await extraProps(input, basename(dirname(file))),
        ...(read.length ? { read } : {}),
        draft: true,
        onDraftProgress: (p) => {
          const step = Math.floor(p * 10);
          if (step > shown) {
            shown = step;
            log(`Draft ${String(step * 10)}%`);
          }
        },
      });
      const findings: StillFinding[] = sheet.stills.flatMap((s) =>
        (s.report?.findings ?? []).map((f) => ({
          frame: s.frame,
          label: s.label,
          rule: f.rule,
          message: f.message.startsWith(f.item) ? f.message : `${f.item}: ${f.message}`,
        })),
      );
      for (const f of findings) log(`- still ${f.rule} at frame ${String(f.frame)}: ${f.message}`);
      const report: StillsReport = {
        sheet: sheet.html,
        stills: sheet.stills.map((s) => ({
          frame: s.frame,
          label: s.label,
          image: join(sheet.dir, s.image),
        })),
        findings,
        unmeasured: sheet.stills.filter((s) => s.report === null).length,
        ...(sheet.draft ? { draft: sheet.draft } : {}),
      };
      return report;
    },
    async renderVideo(file, out) {
      await installBrowser();
      const input = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
      syncBrands(ctx);
      await ensureFonts(await publicDir(), brands, log);
      let shown = -1;
      const code = input.kind === "code";
      await renderVideo({
        serveUrl: await bundle(),
        input: code ? await codeProps(file, input) : input,
        out,
        ...(code ? { composition: "Code" } : {}),
        extra: code ? {} : await extraProps(input, basename(out).replace(/\.mp4$/, "")),
        onProgress: (p) => {
          const step = Math.floor(p * 10);
          if (step > shown) {
            shown = step;
            log(`Rendering ${String(step * 10)}%`);
          }
        },
      });
    },
    async renderCodeSketches(p) {
      await installBrowser();
      syncBrands(ctx);
      await ensureFonts(await publicDir(), brands, log);
      const dir = referenceDir(setup.workDir, p.reference);
      const allowed = allowedFor(dir, p.reference);
      const served = join(await publicDir(), "code", `sketches-${p.reference}`);
      rmSync(served, { recursive: true, force: true });
      mkdirSync(served, { recursive: true });
      const beats = p.beats.map((b) => ({
        ...b,
        ways: b.ways.map((w) => {
          // Named by its contents: a browser never plays an older compile of the same sketch.
          const file = `${w.id}-${createHash("sha256").update(readFileSync(w.module)).digest("hex").slice(0, 10)}.js`;
          copyFileSync(w.module, join(served, file));
          return {
            id: w.id,
            title: w.title,
            moves: w.moves,
            props: { code: `code/sketches-${p.reference}/${file}`, allowed },
          };
        }),
      }));
      const made = await codeSketches({
        serveUrl: await bundle(),
        name: p.reference,
        outDir: p.outDir,
        beats,
        message: p.message,
        read: p.read,
        onProgress: (done, of) => {
          log(`Sketch ${String(done)} of ${String(of)}`);
        },
      });
      const findings = made.sketches.flatMap((s) =>
        s.findings.map((f) => ({
          sketch: s.id,
          frame: f.at,
          label: s.id,
          rule: f.rule,
          message: `${f.item} ${f.message} Frames ${String(f.from)} to ${String(f.to)}.`,
        })),
      );
      for (const f of findings)
        log(`- sketch ${f.sketch}, ${f.rule} at frame ${String(f.frame)}: ${f.message}`);
      return {
        page: made.html,
        sketches: made.sketches.map((s) => ({
          id: s.id,
          stills: s.stills.map((st) => ({
            frame: st.frame,
            label: st.label,
            image: join(made.dir, st.image),
          })),
          clip: s.clip,
        })),
        findings,
        unmeasured: made.sketches.reduce((n, s) => n + s.unmeasured, 0),
        seen: Object.fromEntries(made.sketches.map((s) => [s.id, s.looks.map((l) => l.seen)])),
        strips: Object.fromEntries(made.sketches.map((s) => [s.id, s.strip])),
      };
    },
    async showNotes(file, notes, apps) {
      await installBrowser();
      syncBrands(ctx);
      await ensureFonts(await publicDir(), brands, log);
      const input = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
      return codeNotes({
        serveUrl: await bundle(),
        props: await codeProps(file, input, apps),
        notes,
        outDir: join(dirname(file), "notes"),
      });
    },
    async renderCodeStrip(p) {
      await installBrowser();
      syncBrands(ctx);
      await ensureFonts(await publicDir(), brands, log);
      const file = `${basename(p.module, ".js")}.js`;
      const served = join(await publicDir(), "code", `videos-${p.reference}`);
      mkdirSync(served, { recursive: true });
      copyFileSync(p.module, join(served, file));
      return codeStrip({
        serveUrl: await bundle(),
        props: {
          code: `code/videos-${p.reference}/${file}`,
          allowed: allowedFor(referenceDir(setup.workDir, p.reference), p.reference),
        },
        title: p.title,
        out: p.out,
        dir: p.out.replace(/\.png$/, "-looks"),
      });
    },
    async takeVideo(from, to, poster) {
      const was = await videoFacts(from);
      if (was.seconds > LONGEST_VIDEO)
        throw new Error(
          `The video lasts ${String(Math.round(was.seconds))} seconds, and a film takes at most ${String(LONGEST_VIDEO)}: ask the person for the part that matters.`,
        );
      log("Taking the video in");
      const facts = await takeVideo(from, to);
      await posterOf(to, facts.seconds / 3, poster);
      return facts;
    },
    cutSound,
    async cutVideo({ file, outDir, pointed, onProgress }) {
      let shown = -1;
      return cutVideo({
        cutter: await setup.cutter(log),
        file,
        outDir,
        pointed,
        onProgress: (p) => {
          onProgress?.(p);
          const step = Math.floor(p * 10);
          if (step > shown) {
            shown = step;
            log(`Taking the video apart ${String(step * 10)}%`);
          }
        },
      });
    },
    async renderProposal(p) {
      await installBrowser();
      syncBrands(ctx);
      await ensureFonts(await publicDir(), brands, log);
      const made = await proposalSheet({
        serveUrl: await bundle(),
        name: p.reference,
        outDir: p.outDir,
        beats: p.beats,
        ...(p.step ? { step: p.step } : {}),
        message: p.message,
        read: p.read,
        onProgress: (done, of) => {
          log(`Sketch ${String(done)} of ${String(of)}`);
        },
      });
      const report: ProposalReport = {
        page: made.html,
        sketches: made.sketches.map((s) => ({
          id: s.id,
          stills: s.stills.map((st) => ({
            frame: st.frame,
            label: st.label,
            image: join(made.dir, st.image),
          })),
          clip: s.clip,
        })),
        findings: made.sketches.flatMap((s) =>
          s.stills.flatMap((st) =>
            (st.report?.findings ?? []).map((f) => ({
              sketch: s.id,
              frame: st.frame,
              label: st.label,
              rule: f.rule,
              message: f.message.startsWith(f.item) ? f.message : `${f.item}: ${f.message}`,
            })),
          ),
        ),
        unmeasured: made.sketches.reduce(
          (n, s) => n + s.stills.filter((st) => st.report === null).length,
          0,
        ),
      };
      for (const f of report.findings)
        log(`- sketch ${f.sketch}, ${f.rule} at frame ${String(f.frame)}: ${f.message}`);
      return report;
    },
    async readReference(url, dir) {
      try {
        await readPage(url, dir);
      } catch (e) {
        if (e instanceof Error && e.message.includes("isn't installed")) throw e;
        throw new Error(
          `Could not read ${url}: the page didn't load or blocked the browser. (${e instanceof Error ? e.message : String(e)})`,
          { cause: e },
        );
      }
    },
    screenshot,
    async extract(url, dir) {
      try {
        const dna = await extract(url, dir, log);
        await board(dna, dir);
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        // A page that answered with an error says so itself; anything else didn't load.
        // So do a missing browser and a page past its deadline: they say what to do.
        if (/ answered \d{3}:|isn't installed|longer than \d+ minutes/.test(message))
          throw new Error(message, { cause: e });
        throw new Error(
          `Could not extract ${url}: the page didn't load or blocked the browser. (${message})`,
          { cause: e },
        );
      }
    },
    async installBrand() {
      syncBrands(ctx);
      await ensureFonts(await publicDir(), brands, log);
    },
  };
  return ctx;
}

/**
 * Copies a shipped bundle to a folder of its own, once per version, so faces and screens can be
 * added to its public/ without touching the installed package.
 */
export function bundleCopy(shipped: string, into: string): () => Promise<string> {
  return () => {
    // Fills in whatever is missing, and never overwrites: faces and screens added stay.
    if (readdirSync(shipped).some((f) => !existsSync(join(into, f)))) {
      mkdirSync(into, { recursive: true });
      cpSync(shipped, into, { recursive: true, force: false });
    }
    return Promise.resolve(into);
  };
}
