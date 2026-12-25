import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import {
  auditScripts,
  board,
  codeNotes,
  clipsLeft,
  codeClips,
  codeSheet,
  codeSketches,
  codeStrip,
  contactSheet,
  cutSound,
  cutVideo,
  type Cutter,
  ensureFonts,
  ensurePageFaces,
  extract,
  installBrowser,
  LONGEST_VIDEO,
  partMaker,
  partOf,
  PlainError,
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
import { quotable, referenceDir } from "./film.ts";
import { saveAngleChoice } from "./angles.ts";
import { saveMaterialChoice } from "./material.ts";
import { answeredNotes, saveNotes, shownDraft } from "./notes.ts";
import { orAsBefore, readJson } from "./files.ts";
import { job } from "./jobs.ts";
import { appsOf } from "./publish.ts";
import { transcriptsIn } from "./transcript.ts";
import { choicePages } from "./choice-server.ts";
import { chosenForPerson, chosenOf, saveChoice, saveRedoChoice } from "./proposal.ts";
import { saveEndingChoice } from "./ending.ts";
import { chosenSketches, saveSketchesChoice, sketchesDir, sketchesForPerson } from "./sketches.ts";
import { asksForShape } from "./shapes.ts";
import { seenDrafts } from "./drafts.ts";
import {
  approveOnPage,
  asksForFinal,
  askForShape,
  chosenOn,
  captionsPage,
  FINAL_FILE,
  finalOf,
  finalVideo,
  recordBasics,
  recordStory,
  stepPage,
  skippedSteps,
  stepsOf,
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

/** The person's track, put where the bundle serves it. */
function serveMusic(from: string, to: string, what = "music"): void {
  if (!existsSync(from))
    throw new PlainError(
      `The film's ${what} isn't there any more: "${from}". Ask the person for it, or write the film again without it.`,
    );
  copyFileSync(from, to);
}

const FILM_AGAIN = "Write the film again with write_film_code.";

/** Why a page couldn't be read, said for what happened and not guessed. */
export function whyNotRead(url: string, e: unknown): Error {
  if (e instanceof PlainError) return e;
  const message = e instanceof Error ? e.message : String(e);
  const said: [RegExp, string][] = [
    [
      /ERR_NAME_NOT_RESOLVED/,
      "there is no site at that address. Check it with the person: a letter may be wrong.",
    ],
    [
      /ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|ERR_PROXY/,
      "this computer has no connection right now. Try again when it is back.",
    ],
    [
      /ERR_ABORTED/,
      "the address downloads a file instead of opening a page. Ask the person for the page itself.",
    ],
    [/ERR_CERT|ERR_SSL/, "its security certificate isn't valid, so the browser refused it."],
    [/ERR_CONNECTION|ERR_EMPTY_RESPONSE|ERR_TIMED_OUT/, "the site didn't answer. It may be down."],
    [/ERR_TOO_MANY_REDIRECTS/, "it sends the browser in circles, often because it wants a login."],
    [/ERR_BLOCKED/, "it sends the browser to an address that isn't public."],
    [/Navigation timeout|TimeoutError/, "it took too long to load. Try once more."],
    [/ENOSPC/, "there is no room left on this computer's disk."],
    [/EACCES|EPERM/, "its folder can't be written on this computer."],
  ];
  const why = said.find(([find]) => find.test(message))?.[1];
  return new Error(
    `Could not read ${url}: ${why ?? "the page didn't load, or blocked the browser."} (${message})`,
    { cause: e },
  );
}

/** Renders with @repo/render from a bundle built beforehand. */
export function createContext(setup: Setup): ToolContext {
  const write = setup.log ?? ((line: string) => process.stderr.write(`${line}\n`));
  // What is written here is also how the client hears that a long step is getting on.
  const log = (line: string) => {
    write(line);
    job().say?.(line);
  };
  let serveUrl: Promise<string> | null = null;
  const run = randomUUID();
  // One that failed isn't kept: a full disk or a lost network may be better on the next try.
  const bundle = () =>
    (serveUrl ??= setup.bundle().catch((e: unknown) => {
      serveUrl = null;
      throw e;
    }));
  const publicDir = async () => join(await bundle(), "public");

  /** A film is set in its page's own faces: only a storyboard needs the brands' downloaded. */
  const facesFor = async (input: Record<string, unknown>) => {
    if (input.kind === "film" || input.kind === "code")
      await ensurePageFaces(await publicDir(), log);
    else await ensureFonts(await publicDir(), brands, log);
  };

  /** What the bundle needs beside the film: its brand, and the person's music where it is served. */
  const extraProps = async (input: Record<string, unknown>, name: string) => {
    const extra = brandProps(input);
    const film = input.kind === "film" ? validateFilm(input) : null;
    const music = film?.ok ? film.film.sound.music : undefined;
    if (music) {
      const served = `music/${name}${extname(music)}`;
      mkdirSync(join(await publicDir(), "music"), { recursive: true });
      serveMusic(music, join(await publicDir(), served));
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
    const tracks: { music?: string; voice?: string } = {};
    for (const kind of ["music", "voice"] as const) {
      const track = input[kind];
      if (typeof track !== "string") continue;
      const at = `music/${name}${kind === "voice" ? "-voice" : ""}${extname(track)}`;
      mkdirSync(join(await publicDir(), "music"), { recursive: true });
      serveMusic(resolve(dirname(file), track), join(await publicDir(), at), kind);
      tracks[kind] = at;
    }
    return {
      code: served,
      allowed: allowedFor(referenceDir(setup.workDir, ref), ref),
      ...(goes.length ? { apps: goes } : {}),
      ...tracks,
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

  /** The clips being made for a page of sketches that is already in front of the person. */
  const clips = new Map<string, { stop: AbortController; done: Promise<void> }>();
  const stopClips = async (reference: string) => {
    const now = clips.get(reference);
    now?.stop.abort();
    await now?.done;
  };

  // What the person sends from a page, recorded as theirs: the angle, the material, or how the
  // film is told.
  const pages = choicePages(
    (key, body, fromPage) => {
      const [kind, reference = ""] = key.split(":");
      if (kind === "notes" && asksForFinal(body))
        return approveOnPage(ctx, reference, body.stamp, fromPage);
      if (kind === "notes" && asksForShape(body))
        return askForShape(ctx, reference, body.shape, fromPage);
      const r =
        kind === "basics"
          ? recordBasics(ctx, reference, body, "page")
          : kind === "angle"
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
      return file.startsWith("step-")
        ? stepPage(ctx, kind, name, file.slice("step-".length))
        : captionsPage(ctx, kind, name, file);
    },
    // The draft's page asks which one is the last, to tell the person of a newer one. Every page
    // asks which steps it can lead back to, and what they had sent from it.
    (key, what) => {
      const [kind = "", name = ""] = key.split(":");
      if (what === "steps")
        return {
          open: stepsOf(ctx, kind, name).map((s) => s.step),
          skipped: skippedSteps(ctx, kind, name),
        };
      if (what === "chosen") return chosenOn(ctx, kind, name);
      return kind === "notes"
        ? {
            stamp: shownDraft(setup.workDir, name),
            apps: appsOf(setup.workDir, name),
            final: finalOf(ctx, name),
          }
        : null;
    },
    join(setup.workDir, ".pages.json"),
    // The final video, played on the page of the draft it was made from.
    (key, file) => {
      const [kind, name = ""] = key.split(":");
      return kind === "notes" && file === FINAL_FILE ? finalVideo(ctx, name) : null;
    },
  );
  const opens = (process.env.CUTSIDE_OPEN ?? process.env.MGV_OPEN ?? process.env.GTV_OPEN) !== "0";
  const ctx: ToolContext = {
    workDir: setup.workDir,
    command: setup.command,
    filmsOnly: setup.filmsOnly === true,
    // A run with no one watching (a script, a test) opens nothing: CUTSIDE_OPEN=0.
    ...(opens ? { open: openFile } : {}),
    // The tab they have goes to the page; a new one is opened only when there is none.
    show: async (page) => {
      if (page.startsWith("http:") && (await pages.show(page).catch(() => false))) return;
      if (opens) openFile(page);
    },
    tell: (doing) => {
      pages.tell(doing);
    },
    // The proposal page sends the person's choice here; the agent waits for it.
    servePage: (reference, dir, kind = "film") => pages.serve(`${kind}:${reference}`, dir),
    brandsDir: setup.brandsDir,
    // The pages are set in our own face, the first one too.
    publicDir: async () => {
      await ensurePageFaces(await publicDir(), log);
      return publicDir();
    },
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
      const input = readJson(file, FILM_AGAIN) as Record<string, unknown>;
      syncBrands(ctx);
      await facesFor(input);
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
        from && existsSync(join(from, "dna.json")) ? loadBrief(from, quotable(from)) : null;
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
        const [before] = seenDrafts(setup.workDir, film);
        const made = await orAsBefore(join(dirname(file), "sheet"), async () =>
          codeSheet({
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
            ...(before ? { before } : {}),
            draft: true,
            signal: job().signal,
            onDraftProgress: (p) => {
              const step = Math.floor(p * 10);
              if (step > shown) {
                shown = step;
                log(`Draft ${String(step * 10)}%`);
              }
            },
          }),
        );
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
          ...(made.changed ? { changed: made.changed } : {}),
          beats: made.beats,
          looks: made.looks,
          ...(made.emptied.length ? { emptied: made.emptied } : {}),
          film: made.film,
          ...(made.handoffs ? { handoffs: made.handoffs } : {}),
        };
      }
      const sheet = await orAsBefore(join(dirname(file), "sheet"), async () =>
        contactSheet({
          serveUrl: await bundle(),
          input,
          name: basename(dirname(file)),
          outDir: join(dirname(file), "sheet"),
          extra: await extraProps(input, basename(dirname(file))),
          ...(read.length ? { read } : {}),
          draft: true,
          signal: job().signal,
          onDraftProgress: (p) => {
            const step = Math.floor(p * 10);
            if (step > shown) {
              shown = step;
              log(`Draft ${String(step * 10)}%`);
            }
          },
        }),
      );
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
      const input = readJson(file, FILM_AGAIN) as Record<string, unknown>;
      syncBrands(ctx);
      await facesFor(input);
      let shown = -1;
      const code = input.kind === "code";
      // Rendered beside it: one that stops halfway doesn't leave half a film in its place.
      const part = out.replace(/\.mp4$/, ".part.mp4");
      await renderVideo({
        signal: job().signal,
        serveUrl: await bundle(),
        input: code ? await codeProps(file, input) : input,
        out: part,
        ...(code ? { composition: "Code" } : {}),
        extra: code ? {} : await extraProps(input, basename(out).replace(/\.mp4$/, "")),
        onProgress: (p) => {
          const step = Math.floor(p * 10);
          if (step > shown) {
            shown = step;
            log(`Rendering ${String(step * 10)}%`);
          }
        },
      }).catch((e: unknown) => {
        rmSync(part, { force: true });
        throw e;
      });
      renameSync(part, out);
    },
    async renderCodeSketches(p) {
      // The clips of the ones before aren't wanted any more.
      await stopClips(p.reference);
      await installBrowser();
      syncBrands(ctx);
      await ensurePageFaces(await publicDir(), log);
      const dir = referenceDir(setup.workDir, p.reference);
      const allowed = allowedFor(dir, p.reference);
      const served = join(await publicDir(), "code", `sketches-${p.reference}`);
      rmSync(served, { recursive: true, force: true });
      mkdirSync(served, { recursive: true });
      // What a sketch's pictures depend on: its code, the page's reading and this run of the
      // server, whose player may be another version the next time.
      const hash = (of: unknown) =>
        createHash("sha256").update(JSON.stringify(of)).digest("hex").slice(0, 24);
      const reading = join(dir, "dna.json");
      const page = [readFileSync(reading, "utf8"), statSync(reading).mtimeMs];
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
            key: hash([file, w.title, allowed, page, run]),
            props: { code: `code/sketches-${p.reference}/${file}`, allowed },
          };
        }),
      }));
      const made = await orAsBefore(p.outDir, async () =>
        codeSketches({
          serveUrl: await bundle(),
          name: p.reference,
          outDir: p.outDir,
          keepDir: join(dirname(p.outDir), "played"),
          beats,
          message: p.message,
          read: p.read,
          signal: job().signal,
          clipsLater: true,
          onChecked: (done, of) => {
            log(`Sketch ${String(done)} of ${String(of)} checked`);
          },
        }),
      );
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
    finishSketches(reference) {
      const at = sketchesDir(setup.workDir, reference);
      const dir = join(at, "page");
      if (clips.has(reference) || !clipsLeft(dir)) return;
      const stop = new AbortController();
      const run = async () => {
        await installBrowser();
        const served = join(await publicDir(), "code", `sketches-${reference}`);
        // Started again since, the compiled sketches may be gone from where they are served.
        const { ways } = JSON.parse(readFileSync(join(dir, "clips.json"), "utf8")) as {
          ways: { id: string; props: { code: string } }[];
        };
        mkdirSync(served, { recursive: true });
        for (const w of ways) {
          const to = join(served, basename(w.props.code));
          if (!existsSync(to)) copyFileSync(join(at, "src", `${w.id}.js`), to);
        }
        await codeClips({
          serveUrl: await bundle(),
          dir,
          keepDir: join(at, "played"),
          signal: stop.signal,
        });
      };
      const done = run()
        .catch((e: unknown) => {
          write(`The sketches' clips stopped: ${e instanceof Error ? e.message : String(e)}`);
        })
        .finally(() => {
          clips.delete(reference);
        });
      clips.set(reference, { stop, done });
    },
    async showNotes(file, notes, apps) {
      await installBrowser();
      syncBrands(ctx);
      await ensurePageFaces(await publicDir(), log);
      const input = readJson(file, FILM_AGAIN) as Record<string, unknown>;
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
      await ensurePageFaces(await publicDir(), log);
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
        signal: job().signal,
      });
    },
    async takeVideo(from, to, poster) {
      const was = await videoFacts(from);
      if (was.seconds > LONGEST_VIDEO)
        throw new PlainError(
          `The video lasts ${String(Math.round(was.seconds))} seconds, and a film takes at most ${String(LONGEST_VIDEO)}: ask the person for the part that matters.`,
        );
      log("Taking the video in");
      const facts = await takeVideo(from, to, job().signal);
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
        signal: job().signal,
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
      await ensurePageFaces(await publicDir(), log);
      const made = await orAsBefore(p.outDir, async () =>
        proposalSheet({
          serveUrl: await bundle(),
          name: p.reference,
          outDir: p.outDir,
          beats: p.beats,
          ...(p.step ? { step: p.step } : {}),
          message: p.message,
          read: p.read,
          signal: job().signal,
          onProgress: (done, of) => {
            log(`Sketch ${String(done)} of ${String(of)}`);
          },
        }),
      );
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
        throw whyNotRead(url, e);
      }
    },
    screenshot,
    async extract(url, dir) {
      try {
        // The board is drawn before the reading takes the last one's place: both are whole.
        await extract(url, dir, log, { signal: job().signal, finish: board });
      } catch (e) {
        throw whyNotRead(url, e);
      }
    },
    async installBrand() {
      syncBrands(ctx);
      await ensureFonts(await publicDir(), brands, log);
    },
  };
  return ctx;
}

/** Every file under a folder, by its path in it. */
const filesIn = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name).slice(dir.length + 1));

/** A version's copy no one has used for this long is of a version that is gone. */
const UNUSED = 14 * 24 * 60 * 60_000;

/**
 * Copies a shipped bundle to a folder of its own, once per version, so faces and screens can be
 * added to its public/ without touching the installed package. A copy that was cut short is
 * finished file by file, and the ones of versions no longer used go.
 */
export function bundleCopy(shipped: string, into: string): () => Promise<string> {
  // Async, so what goes wrong is a failed bundle and not a throw.
  // eslint-disable-next-line @typescript-eslint/require-await
  return async () => {
    for (const f of filesIn(shipped)) {
      const [from, to] = [join(shipped, f), join(into, f)];
      // Whole is by its size: a copy cut short leaves the file, and not all of it.
      if (existsSync(to) && statSync(to).size === statSync(from).size) continue;
      mkdirSync(dirname(to), { recursive: true });
      const part = `${to}.${String(process.pid)}.part`;
      copyFileSync(from, part);
      renameSync(part, to);
    }
    writeFileSync(join(into, USED), "");
    dropUnused(into);
    return into;
  };
}

const USED = ".used";

function dropUnused(into: string): void {
  const all = dirname(into);
  for (const v of readdirSync(all, { withFileTypes: true })) {
    const at = join(all, v.name);
    // Only what is a version's: the folder is the person's, and may hold something else.
    if (!v.isDirectory() || at === into || !/^\d+\.\d+\.\d+/.test(v.name)) continue;
    const mark = join(at, USED);
    const last = statSync(existsSync(mark) ? mark : at).mtimeMs;
    // Another agent may still be running that version.
    if (new Date().getTime() - last < UNUSED) continue;
    try {
      rmSync(at, { recursive: true, force: true });
    } catch {
      // In use, or not ours to remove: it only takes room.
    }
  }
}
