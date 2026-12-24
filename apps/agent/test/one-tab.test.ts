// The person works in one tab: what it hears, when it goes to the next page, and when a new one is
// opened after all.
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { choicePages, type ChoicePages } from "../src/choice-server.ts";
import { after, during } from "../src/doing.ts";

let dir: string;
let pages: ChoicePages;
const tabs: AbortController[] = [];
const kept = () => join(dir, ".pages.json");
const start = () => choicePages(() => ({ ok: true }), undefined, undefined, undefined, kept());

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "one-tab-"));
  for (const p of ["story", "sketches"]) {
    mkdirSync(join(dir, p));
    writeFileSync(join(dir, p, "index.html"), `<h1>${p}</h1>`);
  }
  pages = start();
});
afterEach(async () => {
  for (const t of tabs.splice(0)) t.abort();
  await pages.close();
  rmSync(dir, { recursive: true, force: true });
});

/** A browser's tab on a page: what it has heard so far, by event. */
async function open(address: string) {
  const at = Date.parse((await fetch(address)).headers.get("last-modified") ?? "") / 1000;
  const stop = new AbortController();
  tabs.push(stop);
  const res = await fetch(`${address}live?at=${String(at)}`, { signal: stop.signal });
  const heard: { event: string; data: Record<string, unknown> }[] = [];
  void (async () => {
    let text = "";
    try {
      for await (const c of res.body as unknown as AsyncIterable<Uint8Array>) {
        text += new TextDecoder().decode(c);
        const parts = text.split("\n\n");
        text = parts.pop() ?? "";
        for (const p of parts) {
          const [, event, data] = /^event: (\w+)\ndata: (.*)$/s.exec(p) ?? [];
          if (event && data)
            heard.push({ event, data: JSON.parse(data) as Record<string, unknown> });
        }
      }
    } catch {
      // Closed.
    }
  })();
  const until = async (ok: () => boolean) => {
    for (let i = 0; i < 200 && !ok(); i++) await new Promise((r) => setTimeout(r, 10));
    expect(ok()).toBe(true);
  };
  await until(() => heard.length > 0);
  return {
    heard,
    until,
    close: () => {
      stop.abort();
    },
    shows: () => heard.filter((h) => h.event === "show").map((h) => h.data.url),
    state: () => heard.filter((h) => h.event === "state").at(-1)?.data,
  };
}
const answer = async (address: string) =>
  (await (
    await fetch(`${address}choice`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    })
  ).json()) as { ok: boolean; heard: boolean };

describe("the one tab the person works in", () => {
  it("goes to the next page, and one is opened only when there is none", async () => {
    const story = await pages.serve("story:a", join(dir, "story"));
    const sketches = await pages.serve("sketches:a", join(dir, "sketches"));
    expect(await pages.show(story)).toBe(false);
    const tab = await open(story);
    expect(await pages.show(sketches)).toBe(true);
    await tab.until(() => tab.shows().length === 1);
    expect(tab.shows()).toEqual([sketches]);
    tab.close();
    await new Promise((r) => setTimeout(r, 50));
    expect(await pages.show(sketches)).toBe(false);
  });

  it("isn't loaded again on the version it has, and is on a newer one", async () => {
    const story = await pages.serve("story:a", join(dir, "story"));
    const tab = await open(story);
    expect(await pages.show(story)).toBe(true);
    expect(tab.shows()).toEqual([]);
    const later = new Date("2030-01-01T00:00:00Z");
    utimesSync(join(dir, "story", "index.html"), later, later);
    expect(await pages.show(story)).toBe(true);
    await tab.until(() => tab.shows().length === 1);
  });

  it("hears what the agent does, and that what it sent was taken", async () => {
    const story = await pages.serve("story:a", join(dir, "story"));
    const tab = await open(story);
    pages.tell({ waitsOn: story });
    await tab.until(() => tab.state()?.here === true);
    expect(await answer(story)).toEqual({ ok: true, heard: true });
    pages.tell({ text: "is playing the film to check it", detail: "40%", running: true });
    await tab.until(() => tab.state()?.running === true);
    expect(tab.state()).toMatchObject({ text: "is playing the film to check it", detail: "40%" });
    // Reloaded, it still knows it was answered.
    expect((await open(story)).state()).toMatchObject({ answered: true });
  });

  it("is told when no agent is there to hear what it sends", async () => {
    const story = await pages.serve("story:a", join(dir, "story"));
    expect(await answer(story)).toEqual({ ok: true, heard: false });
  });

  it("works again at the same address when the agent is started again", async () => {
    const story = await pages.serve("story:a", join(dir, "story"));
    await pages.close();
    pages = start();
    const sketches = await pages.serve("sketches:a", join(dir, "sketches"));
    expect(new URL(sketches).port).toBe(new URL(story).port);
    // The tab from before comes back by itself, a moment after: it is waited for.
    const shown = pages.show(sketches);
    const tab = await open(story);
    expect(await shown).toBe(true);
    await tab.until(() => tab.shows().length === 1);
  });

  it("leaves another agent working at the same time its own address", async () => {
    const story = await pages.serve("story:a", join(dir, "story"));
    const other = start();
    try {
      const theirs = await other.serve("story:b", join(dir, "sketches"));
      expect(new URL(theirs).port).not.toBe(new URL(story).port);
      expect(await other.show(theirs)).toBe(false);
      expect((await fetch(story)).status).toBe(200);
    } finally {
      await other.close();
    }
  });
});

describe("what the page says of the agent", () => {
  it("follows what each tool returned", () => {
    expect(during("render_stills")).toMatchObject({ running: true });
    expect(during("wait_for_choice")).toBeNull();
    expect(after("wait_for_choice", { step: "angle" }, { chosen: true })?.text).toBe(
      "is writing the brief",
    );
    expect(after("render_stills", {}, { findings: [{}] })?.text).toContain("fixing");
    expect(after("wait_for_notes", {}, { sent: true, notes: [] })).toMatchObject({ done: true });
    expect(after("wait_for_notes", {}, { sent: true, notes: [], approved: true })).toEqual({
      text: "is starting the final video",
    });
    expect(after("render_video", {}, { rendered: true, file: "/x/a.mp4" })).toMatchObject({
      done: true,
      detail: "It is at /x/a.mp4",
    });
  });
});
