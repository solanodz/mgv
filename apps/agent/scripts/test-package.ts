// Tests the package as a person gets it: packs it, installs the tarball in an empty folder and
// drives the installed server as an agent would, from a page to the draft of a film. It stops at
// the approval, which only a person gives.  pnpm --filter @repo/agent test:package
//
// The repo's own tests run from source, where every dependency and font is already there: what
// the package leaves out only shows here.
//
// --browser <folder>: a node_modules with the tool's browser in it, instead of running setup.
import { execFileSync } from "node:child_process";
import {
  cpSync,
  createReadStream,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { runTool } from "./run.ts";

const { values } = parseArgs({ options: { browser: { type: "string" } } });
const agent = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = mkdtempSync(join(tmpdir(), "gtv-package-"));
const user = join(root, "user");
const home = join(root, "home");
mkdirSync(user);
mkdirSync(join(home, "browser"), { recursive: true });

// ── The page the film is made from ───────────────────────────────────────────

const LINES = [
  "Boats for a slow afternoon",
  "Pick a boat and a day",
  "Every boat is checked at dawn",
  "The lake is yours by noon",
] as const;
// Enough of a page for its board to be taller than what a graphics card holds in one picture:
// drawn with one, the board never came back.
const BOATS = Array.from(
  { length: 24 },
  (_, i) =>
    `<section style="height:1800px"><h2 style="font-size:${String(100 + i * 8)}px">Boat number ${String(i + 1)}</h2><p style="font-size:${String(20 + i)}px">${`Boat ${String(i + 1)} has two oars and a dry seat. `.repeat(20)}</p><div class="card" style="width:${String(360 + i * 20)}px;background:linear-gradient(${String(i * 15)}deg,#fff,#cde)"><h3>Boat ${String(i + 1)}, by the hour</h3><p>Two oars, a dry seat and a map of the lake.</p><button>Book boat ${String(i + 1)}</button></div></section>`,
).join("");
const TALLEST = 16_384;
const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Lakeside</title>
<style>body{margin:0;font-family:Inter,Arial,sans-serif;background:#f7f6f2;color:#14140f}
section{padding:120px 80px}.card{height:420px;padding:32px;border-radius:16px;background:#fff;border:1px solid #ccc;box-shadow:0 8px 24px #0002}button{padding:14px 24px;border:0;border-radius:10px;background:#14140f;color:#fff}h1{font-size:88px}h2{font-size:56px}video{width:960px;display:block}</style>
</head><body><section><h1>${LINES[0]}</h1><p>Rent a rowing boat for an hour or a day.</p>
<video src="/boat.mp4" autoplay muted loop playsinline></video></section>
${LINES.slice(1)
  .map((l) => `<section><h2>${l}</h2><p>Rowing boats, canoes and two small sails.</p></section>`)
  .join("")}${BOATS}</body></html>`;
// Any video does: one of the films the docs show.
const clip = join(agent, "..", "docs", "public", "films", "linear.mp4");

const site = createServer((req, res) => {
  if (req.url === "/boat.mp4") {
    const size = statSync(clip).size;
    const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? "");
    const start = Number(range?.[1] ?? 0);
    const end = range?.[2] ? Number(range[2]) : size - 1;
    res.writeHead(range ? 206 : 200, {
      "content-type": "video/mp4",
      "accept-ranges": "bytes",
      "content-length": end - start + 1,
      ...(range
        ? { "content-range": `bytes ${String(start)}-${String(end)}/${String(size)}` }
        : {}),
    });
    createReadStream(clip, { start, end }).pipe(res);
    return;
  }
  res.writeHead(req.url === "/" ? 200 : 404, { "content-type": "text/html; charset=utf-8" });
  res.end(req.url === "/" ? PAGE : "");
});

// ── The films ────────────────────────────────────────────────────────────────

const SECONDS = 4;
const FRAMES = SECONDS * 30;
const IMPORTS = `import { AbsoluteFill, OffthreadVideo, Sequence } from "remotion";
import { Rise, useEnter } from "cutside:kit";
import { asset, colors, type } from "cutside:brand";
`;
/** One line of the page, set big; the second one over the page's video. */
const scene = (line: number, way: "rise" | "enter", video: string) => {
  const words = LINES[line] ?? "";
  return `<AbsoluteFill style={{ justifyContent: "center", padding: 120 }}>
  <div style={{ fontFamily: type.heading, fontWeight: type.headingWeight, fontSize: 130, lineHeight: 1.15, color: colors.headingInk }}>
    ${way === "rise" ? `<Rise text="${words}" from={0} />` : `<div style={useEnter(0)}>${words}</div>`}
  </div>
  ${line === 1 ? `<OffthreadVideo muted src={asset("${video}")} trimBefore={30} style={{ width: 960, marginTop: 60 }} />` : ""}
</AbsoluteFill>`;
};
const film = (beats: string[], body: string) => `${IMPORTS}
export const meta = { durationInFrames: ${String(beats.length * FRAMES)}, fps: 30, width: 1920, height: 1080 };
export const beats = ${JSON.stringify(beats.map((id, i) => ({ id, from: i * FRAMES, to: (i + 1) * FRAMES })))};
export default function Film() {
  return <AbsoluteFill style={{ background: colors.ground }}>${body}</AbsoluteFill>;
}
`;

// ── The test ─────────────────────────────────────────────────────────────────

type Answer = Record<string, unknown>;
const reference = "lakeside";

async function drive(client: Client, url: string) {
  /** Calls a tool and stops the test when it refuses, or doesn't say `done`. */
  const call = async (name: string, args: Answer, done?: string): Promise<Answer> => {
    const r = await client.callTool({ name, arguments: args }, undefined, { timeout: 600_000 });
    const text = (r.content as { type: string; text?: string }[])
      .flatMap((c) => (c.type === "text" && c.text ? [c.text] : []))
      .join("\n");
    let answer: Answer;
    try {
      answer = JSON.parse(text) as Answer;
    } catch {
      answer = { text };
    }
    if (r.isError || answer.error || answer.errors || (done && answer[done] !== true))
      throw new Error(`${name} failed:\n${text.slice(0, 3000)}`);
    console.log(`ok  ${name}`);
    return answer;
  };

  await call(
    "start_film",
    { name: reference, goal: "film", asked: `Make a film from ${url}`, url },
    "started",
  );
  await call(
    "ask_basics",
    {
      reference,
      understood: { statement: "A film of the lake's boats.", language: "English", length: "auto" },
    },
    "proposed",
  );
  await call("choose_basics", { reference, choice: {} }, "chosen");
  // A PNG says its height in its first bytes.
  const picture = readFileSync(join(home, "videos", ".references", reference, "board.png"));
  if (picture.readUInt32BE(20) <= TALLEST)
    throw new Error(`The board is too short to test: ${String(picture.readUInt32BE(20))} px.`);
  const dna = JSON.parse(
    readFileSync(join(home, "videos", ".references", reference, "dna.json"), "utf8"),
  ) as { media: { videos: { file?: string | null }[] } };
  const video = dna.media.videos.find((v) => v.file)?.file;
  if (!video) throw new Error("extract_reference didn't keep the page's video.");

  const message = "An afternoon on the lake takes one choice and no planning.";
  const audience = "People with a free afternoon";
  const remember = "A boat leaving the shore";
  await call(
    "propose_angles",
    {
      reference,
      angles: [
        { id: "one-choice", message, audience, remember, evidence: [LINES[0], LINES[1]] },
        {
          id: "safe-boats",
          message: "You can trust the boat you are about to step into.",
          audience: "Families new to the water",
          remember: "A boat being checked at dawn",
          evidence: [LINES[2], LINES[3]],
        },
      ],
    },
    "proposed",
  );
  await call("choose_angle", { reference, choice: { angle: "one-choice" } }, "chosen");
  await call("write_brief", {
    reference,
    brief: {
      message,
      audience,
      promise: "They are on the water the same day.",
      tone: ["calm"],
      evidence: LINES.slice(0, 3).map((quote) => ({ quote, shows: "What the page promises" })),
      attention: [remember, "The headline, set very large"],
      avoid: [],
    },
  });
  await call("show_material", { reference }, "shown");
  await call("choose_material", { reference, choice: { picked: [video] } }, "chosen");

  const ids = ["the-claim", "the-choice", "the-check", "the-lake"];
  const roles = ["hook", "product", "proof", "payoff"];
  const board = (order: number[]) =>
    order.map((line, i) => ({
      id: ids[line],
      role: roles[i],
      shows: `The line "${LINES[line] ?? ""}" arrives, very large`,
      carries: line === 1 ? "remember" : "message",
      material: [
        { kind: "words", quote: LINES[line] },
        ...(line === 1 ? [{ kind: "video", src: video }] : []),
      ],
    }));
  await call(
    "propose_story",
    {
      reference,
      stories: [
        { id: "claim-first", title: "The claim opens the day", beats: board([0, 1, 2, 3]) },
        { id: "lake-first", title: "The lake opens the day", beats: board([3, 2, 1, 0]) },
      ],
    },
    "proposed",
  );
  await call(
    "choose_story",
    { reference, choice: { story: "claim-first", beats: ids.map((id) => ({ id })) } },
    "chosen",
  );

  // The person's video, and the sketches: both compile film code and render it.
  await call("look_at_video", { reference, src: video });
  // Nobody is in it, and finding that out already takes the program, its runtime and its models.
  await call("separate_video", { reference, src: video }).catch((e: unknown) => {
    if (!String(e).includes("Nobody and nothing stands out")) throw e;
    console.log("ok  separate_video, with nobody in it");
  });
  const ways = (beat: string, line: number) =>
    (["rise", "enter"] as const).map((way) => ({
      id: `${beat}-${way}`,
      title: way === "rise" ? "Words rise one by one" : "The line clears as one",
      moves: ["The line arrives, then holds still"],
      code: film([beat], scene(line, way, video)),
    }));
  await call(
    "propose_sketches",
    {
      reference,
      sketches: {
        beats: ids.map((beat, i) => ({ beat, ways: ways(beat, i) })),
        endings: ways("ending", 0),
      },
    },
    "proposed",
  );
  // One sketch changed on its own: the page is made again with the others as they were.
  const changed = `${ids[0] ?? ""}-enter`;
  const page = join(home, "videos", ".sketches", reference);
  // The clips are made once the page is up: `clips.json` says which are there.
  const clips = () =>
    JSON.parse(readFileSync(join(page, "page", "clips.json"), "utf8")) as {
      ways: unknown[];
      done: string[];
      failed: string[];
    };
  const allClips = async () => {
    // Five minutes at most.
    for (let tries = 600; ; tries--) {
      const { ways, done, failed } = clips();
      if (failed.length) throw new Error(`These sketches have no clip: ${failed.join(", ")}`);
      if (done.length === ways.length) return;
      if (tries === 0)
        throw new Error(`Only ${String(done.length)} of ${String(ways.length)} clips were made.`);
      await new Promise((r) => setTimeout(r, 500));
    }
  };
  await allClips();
  console.log("ok  the sketches' clips");
  const before = readdirSync(join(page, "played"));
  await call(
    "propose_sketches",
    {
      reference,
      changes: [
        {
          id: changed,
          edits: [{ find: "export const meta", replace: "// Again.\nexport const meta" }],
        },
        { id: `${ids[1] ?? ""}-enter`, edits: [{ find: "fps: 30", replace: "fps: 24" }] },
      ],
    },
    "proposed",
  );
  const ready = clips();
  if (ready.done.length < ready.ways.length - 1)
    throw new Error("The clips of the sketches that didn't change were made again.");
  await allClips();
  const after = readdirSync(join(page, "played"));
  const again = after.filter((k) => !before.includes(k)).length;
  if (after.length !== before.length || again !== 1)
    throw new Error(`One sketch changed, and ${String(again)} were played again.`);
  for (const k of after)
    if (!readdirSync(join(page, "played", k)).some((f) => f.endsWith(".mp4")))
      throw new Error("A sketch was kept without its clip.");
  const all = [...ids, "ending"];
  await call(
    "choose_sketches",
    { reference, choice: { ways: all.map((b) => `${b}-rise`) } },
    "chosen",
  );

  const name = "lakeside-film";
  const body = all
    .map(
      (_, i) =>
        `<Sequence from={${String(i * FRAMES)}} durationInFrames={${String(FRAMES)}}>${scene(i % ids.length, "rise", video)}</Sequence>`,
    )
    .join("");
  await call("write_film_code", { name, reference, code: film(all, body) }, "saved");
  await call(
    "write_film_code",
    {
      name,
      reference,
      edits: [{ find: "export const meta", replace: "// Once.\nexport const meta" }],
    },
    "saved",
  );
  const stills = await call("render_stills", { name });
  const found = stills.findings as unknown[] | undefined;
  if (found?.length) throw new Error(`render_stills found: ${JSON.stringify(found, null, 2)}`);

  // Without a person's yes there is no final video.
  const final = await call("render_video", { name, check: true });
  if (final.rendered !== false || !JSON.stringify(final.blockers).includes("approved"))
    throw new Error(`render_video didn't wait for a person: ${JSON.stringify(final)}`);
}

let failed = false;
let client: Client | null = null;
try {
  console.log("Packing…");
  execFileSync("node", [join(agent, "scripts", "pack.ts")], { stdio: "pipe" });
  const { version } = JSON.parse(readFileSync(join(agent, "pkg", "package.json"), "utf8")) as {
    version: string;
  };
  console.log(`Installing cutside ${version} in an empty folder…`);
  writeFileSync(join(user, "package.json"), '{ "private": true }\n');
  const tarball = join(root, "package.tgz");
  cpSync(join(agent, `cutside-${version}.tgz`), tarball);
  runTool("npm", ["install", "--no-audit", "--no-fund", tarball], {
    cwd: user,
    stdio: "pipe",
  });

  const cli = join(user, "node_modules", "cutside", "cli.js");
  const env = {
    ...(process.env as Record<string, string>),
    CUTSIDE_HOME: home,
    CUTSIDE_SEAL_KEY: join(root, "seal.key"),
    CUTSIDE_ALLOW_LOCAL: "1",
    CUTSIDE_OPEN: "0",
  };
  if (values.browser) symlinkSync(resolve(values.browser), join(home, "browser", "node_modules"));
  else execFileSync("node", [cli, "setup"], { cwd: user, env, stdio: "inherit" });

  await new Promise<void>((done) => site.listen(0, "localhost", done));
  client = new Client({ name: "test-package", version: "0" });
  await client.connect(
    new StdioClientTransport({ command: "node", args: [cli, "mcp"], cwd: user, env }),
  );
  await drive(client, `http://localhost:${String((site.address() as AddressInfo).port)}/`);
  console.log("The package works from an empty folder to the draft.");
} catch (e) {
  failed = true;
  const { message, stderr } = e as Error & { stderr?: Buffer };
  console.error(`\nThe package doesn't work as installed.\n${message}`);
  if (stderr?.length) console.error(stderr.toString().slice(-3000));
} finally {
  await client?.close().catch(() => undefined);
  site.closeAllConnections();
  site.close();
  if (failed) console.error(`Its files are in ${root}`);
  // Windows keeps the files of a program that just closed for a moment.
  else rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
}
process.exit(failed ? 1 : 0);
