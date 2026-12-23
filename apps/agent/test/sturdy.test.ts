// What goes wrong around the tool: files cut short, pages that can't be read, a client that
// leaves, and what the package says it is against what it does.
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { PlainError } from "@repo/render";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VERSION } from "../scripts/version.ts";
import { choicePages } from "../src/choice-server.ts";
import { main } from "../src/cli.ts";
import { driftIn } from "../src/code.ts";
import { bundleCopy, whyNotRead } from "../src/context.ts";
import { orAsBefore, readJson, writeWhole } from "../src/files.ts";
import { createServer } from "../src/server.ts";
import { fromTheCode, type ToolContext } from "../src/tools.ts";
import { inWords, unsaidIn } from "../src/unsaid.ts";

const folder = () => mkdtempSync(join(tmpdir(), "sturdy-"));
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("files", () => {
  it("are written whole, leaving nothing else behind", () => {
    const dir = folder();
    writeWhole(join(dir, "a.json"), "{}");
    writeWhole(join(dir, "a.json"), '{"b":1}');
    expect(readdirSync(dir)).toEqual(["a.json"]);
    expect(readJson(join(dir, "a.json"), "")).toEqual({ b: 1 });
  });

  it("that are damaged say which one, and what makes them again", () => {
    const file = join(folder(), "dna.json");
    writeFileSync(file, '{"url": "https');
    expect(() => readJson(file, "Read the page again.")).toThrow(
      /dna\.json is damaged.*Read the page again/,
    );
  });
});

describe("a folder made again", () => {
  const drafted = () => {
    const dir = join(folder(), "sheet");
    mkdirSync(dir);
    writeFileSync(join(dir, "index.html"), "the last draft");
    return dir;
  };
  const make = (dir: string, fails: boolean) =>
    orAsBefore(dir, () => {
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "index.html"), "the next one");
      return fails ? Promise.reject(new Error("stopped")) : Promise.resolve();
    });
  it("is the one before when it fails halfway, and only the new one when it doesn't", async () => {
    const dir = drafted();
    await expect(make(dir, true)).rejects.toThrow("stopped");
    expect(readFileSync(join(dir, "index.html"), "utf8")).toBe("the last draft");
    await make(dir, false);
    expect(readFileSync(join(dir, "index.html"), "utf8")).toBe("the next one");
    expect(readdirSync(join(dir, ".."))).toEqual(["sheet"]);
  });
});

describe("the render bundle's copy", () => {
  const shipped = () => {
    const dir = folder();
    mkdirSync(join(dir, "public"));
    writeFileSync(join(dir, "index.html"), "<!doctype html>");
    writeFileSync(join(dir, "public", "bundle.js"), "all of it");
    return dir;
  };

  it("is finished when it was cut short, and keeps what was added to it", async () => {
    const into = join(folder(), "1.2.3");
    mkdirSync(join(into, "public", "films"), { recursive: true });
    writeFileSync(join(into, "index.html"), "<!doctype html>");
    writeFileSync(join(into, "public", "bundle.js"), "all");
    writeFileSync(join(into, "public", "films", "mine.png"), "mine");
    await bundleCopy(shipped(), into)();
    expect(readFileSync(join(into, "public", "bundle.js"), "utf8")).toBe("all of it");
    expect(readFileSync(join(into, "public", "films", "mine.png"), "utf8")).toBe("mine");
  });

  it("takes away the ones of versions long unused, and nothing else", async () => {
    const all = folder();
    const old = new Date(new Date().getTime() - 30 * 24 * 60 * 60_000);
    for (const v of ["0.1.0", "0.2.0", "notes"]) mkdirSync(join(all, v));
    for (const v of ["0.1.0", "notes"]) utimesSync(join(all, v), old, old);
    await bundleCopy(shipped(), join(all, "1.0.0"))();
    expect(readdirSync(all).sort()).toEqual(["0.2.0", "1.0.0", "notes"]);
  });
});

describe("a page that couldn't be read", () => {
  const url = "https://acme.test";
  it.each([
    ["net::ERR_NAME_NOT_RESOLVED at https://acme.test", "no site at that address"],
    ["net::ERR_ABORTED at https://acme.test", "downloads a file"],
    ["Navigation timeout of 60000 ms exceeded", "too long"],
    ["net::ERR_CONNECTION_REFUSED", "didn't answer"],
  ])("says why: %s", (message, why) => {
    expect(whyNotRead(url, new Error(message)).message).toContain(why);
  });
  it("keeps what already says what happened as it is", () => {
    const e = new PlainError("The page answered 404.");
    expect(whyNotRead(url, e)).toBe(e);
  });
});

it("a render that fails for the machine or the network isn't the film's fault", () => {
  expect(fromTheCode(new Error("x is not a function"))).toBe(true);
  expect(fromTheCode(new Error("ENOENT: no such file or directory"))).toBe(false);
  expect(fromTheCode(new Error("net::ERR_INTERNET_DISCONNECTED"))).toBe(false);
  expect(fromTheCode(new PlainError("Stopped."))).toBe(false);
});

describe("what changes every time it is asked", () => {
  it("is refused in a film, with its line and what to use", () => {
    const found = driftIn("const a = 1;\nconst x = Math.random();\nconst t = Date.now();");
    expect(found.map((f) => f.at)).toEqual(["film.tsx:2:11", "film.tsx:3:11"]);
    expect(found[0]?.message).toContain("random(");
    expect(driftIn("new Date()")).toHaveLength(1);
  });
  it("may be named, and a date may be written out", () => {
    expect(driftIn('// Math.random()\nconst s = "Date.now()"; new Date("2026-01-01")')).toEqual([]);
    expect(driftIn('const u = "https://a.b"; const r = random("seed");')).toEqual([]);
  });
});

describe("what the page doesn't say", () => {
  const page = "Save both. Time is money. Trusted by 1,200 teams around the world.";
  const held = (line: string, looks = 4) =>
    Array.from({ length: looks }, () => ({ lines: [line] }));

  it("is told: a figure, and a line", () => {
    const u = unsaidIn(
      [...held("Trusted by 9,000 teams"), ...held("The fastest card ever made")],
      page,
    );
    expect(u.figures).toEqual(["9,000"]);
    expect(u.lines).toEqual(["The fastest card ever made"]);
    expect(inWords(u)[0]).toBe("the figure 9,000");
  });
  it("is not what it says in other letters, in pieces, or on its way to being whole", () => {
    expect(unsaidIn(held("TIME IS MONEY."), page)).toEqual({ figures: [], lines: [] });
    expect(unsaidIn(held("Trusted by 1200 teams"), page)).toEqual({ figures: [], lines: [] });
    expect(unsaidIn(held("Trusted by 734 teams", 2), page)).toEqual({ figures: [], lines: [] });
  });
});

describe("the pages' server", () => {
  it("answers an address that isn't one, and a letter that is too long", async () => {
    const dir = folder();
    writeFileSync(join(dir, "index.html"), "<!doctype html>");
    const pages = choicePages(() => ({ ok: true }));
    try {
      const page = await pages.serve("notes:acme", dir);
      expect((await fetch(`${page}%zz`)).status).toBe(400);
      const r = await fetch(new URL("choice", page), {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: new URL(page).origin },
        body: JSON.stringify({ text: "a".repeat(300 * 1024) }),
      });
      expect(r.status).toBe(413);
      expect(JSON.stringify(await r.json())).toContain("too long");
      expect((await fetch(page)).status).toBe(200);
    } finally {
      await pages.close();
    }
  });
});

describe("the command", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  const ctx = () => ({ workDir: folder(), command: (a: string) => a }) as unknown as ToolContext;
  const run = async (args: string[]) => {
    const out: string[] = [];
    vi.spyOn(console, "log").mockImplementation((l: string) => out.push(l));
    vi.spyOn(console, "error").mockImplementation((l: string) => out.push(l));
    const code = await main(ctx(), args, { version: "1.2.3", package: "cutside" });
    return { code, said: out.join("\n") };
  };
  it("says its help and its version, and that went well", async () => {
    expect(await run(["--help"])).toMatchObject({
      code: 0,
      said: expect.stringContaining("approve <name>") as string,
    });
    expect(await run(["--version"])).toEqual({ code: 0, said: "1.2.3" });
    expect((await run(["nonsense"])).code).toBe(2);
  });
  it("says what can't be approved before it asks for anything", async () => {
    expect(await run(["approve", "Bad_Name"])).toMatchObject({
      code: 1,
      said: expect.stringContaining("isn't a film's name") as string,
    });
    expect(await run(["approve", "nothing"])).toMatchObject({
      code: 1,
      said: expect.stringContaining("There is no film") as string,
    });
  });
});

describe("what is published", () => {
  it("has one version", () => {
    const server = JSON.parse(read("../../../server.json")) as {
      version: string;
      packages: { version: string }[];
    };
    expect(server.packages.map((p) => p.version)).toEqual([VERSION]);
    expect(server.version).toBe(VERSION);
  });

  it("has the tools the docs say, and the docs all of its tools", async () => {
    const [one, other] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "docs", version: "0" });
    const server = createServer({ workDir: folder(), command: (a: string) => a } as never);
    await Promise.all([server.connect(one), client.connect(other)]);
    const { tools } = await client.listTools();
    await client.close();
    const documented = [
      ...read("../../docs/app/docs/tools/page.tsx").matchAll(/^\s+name: "([^"]+)",$/gm),
    ]
      .flatMap((m) => (m[1] ?? "").split(", "))
      .sort();
    expect(documented).toEqual(tools.map((t) => t.name).sort());
  });

  it("asks for names in plain words", async () => {
    const [one, other] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "names", version: "0" });
    const server = createServer({ workDir: folder(), command: (a: string) => a } as never);
    await Promise.all([server.connect(one), client.connect(other)]);
    const r = await client
      .callTool({ name: "get_reference", arguments: { reference: "Bad Name" } })
      .catch((e: unknown) => String(e));
    expect(JSON.stringify(r)).toContain("lowercase letters");
    await client.close();
  });
});
