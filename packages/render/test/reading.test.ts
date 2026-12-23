import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addressOf, doubts } from "../src/extract.js";
import { covered } from "../src/font-axes.js";
import { ensurePageFaces } from "../src/fonts.js";
import { browserIn } from "../src/reader.js";
import { readingFolder, takeReading } from "../src/swap.js";

const folder = () => mkdtempSync(join(tmpdir(), "reading-"));

describe("a page read again", () => {
  it("takes the last reading's place whole, and leaves what is the person's", () => {
    const dest = folder();
    mkdirSync(join(dest, "images"));
    mkdirSync(join(dest, "footage"));
    writeFileSync(join(dest, "images", "old.png"), "old");
    writeFileSync(join(dest, "logo.svg"), "old");
    writeFileSync(join(dest, "dna.json"), "old");
    writeFileSync(join(dest, "brief.json"), "theirs");
    writeFileSync(join(dest, "footage", "talk.mp4"), "theirs");
    const made = readingFolder(dest);
    writeFileSync(join(made, "images", "new.png"), "new");
    writeFileSync(join(made, "logo.png"), "new");
    writeFileSync(join(made, "dna.json"), "new");
    // Until it is taken, the last one is whole.
    expect(readFileSync(join(dest, "dna.json"), "utf8")).toBe("old");
    takeReading(made, dest);
    expect(readdirSync(join(dest, "images"))).toEqual(["new.png"]);
    expect(readFileSync(join(dest, "dna.json"), "utf8")).toBe("new");
    expect(existsSync(join(dest, "logo.svg"))).toBe(false);
    expect(readFileSync(join(dest, "brief.json"), "utf8")).toBe("theirs");
    expect(readFileSync(join(dest, "footage", "talk.mp4"), "utf8")).toBe("theirs");
  });
});

describe("what a page may have wrong", () => {
  const words =
    "A page with enough words in it to be what the person meant, said in one long line of text that goes on for a while.";
  const page = {
    asked: "https://acme.com",
    landed: "https://www.acme.com/",
    password: false,
    words,
  };

  it("says nothing of a page that opened where it was asked for", () => {
    expect(doubts(page)).toEqual([]);
  });

  it("tells of a login, another address and a page with nothing on it", () => {
    expect(
      doubts({ ...page, landed: "https://acme.com/login?next=/", password: true, words: "" }),
    ).toEqual([
      expect.stringContaining("https://acme.com/login"),
      expect.stringContaining("password"),
      expect.stringContaining("no words"),
    ]);
  });

  it("leaves out an address written wrong instead of stopping", () => {
    expect(addressOf("http://[bad", "https://acme.com")).toBeNull();
    expect(addressOf("/a.woff2", "https://acme.com/css/x.css")).toBe("https://acme.com/a.woff2");
  });
});

describe("a face split by script", () => {
  it("is known by the letters it has", () => {
    const range = "U+0301, U+0400-045F, U+4??";
    expect(covered(range, [0x61])).toBe(0);
    expect(covered(range, [0x0430, 0x0431, 0x61])).toBe(2);
    expect(covered("U+26", [0x26])).toBe(1);
  });
});

describe("without the network", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("goes on without our own pages' face", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    const said: string[] = [];
    await ensurePageFaces(folder(), (l) => said.push(l));
    expect(said.join()).toContain("fetch failed");
  });
});

describe("the browser on disk", () => {
  it("counts only once its download was whole", () => {
    const at = folder();
    expect(browserIn(join(at, "none"))).toBe(false);
    mkdirSync(join(at, "144.0", "mac-arm64"), { recursive: true });
    expect(browserIn(at)).toBe(false);
    writeFileSync(join(at, "144.0", "VERSION"), "144.0");
    expect(browserIn(at)).toBe(true);
  });
});
