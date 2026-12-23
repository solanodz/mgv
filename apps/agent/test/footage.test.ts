import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { brandModule } from "../src/code.ts";
import { readDna } from "../src/film.ts";
import { layersIn } from "../src/footage.ts";
import { materialOf } from "../src/material.ts";
import { addVideo, separateVideo, type ToolContext } from "../src/tools.ts";

function setup() {
  const workDir = mkdtempSync(join(tmpdir(), "cutside-footage-"));
  const ref = join(workDir, ".references", "acme");
  mkdirSync(ref, { recursive: true });
  writeFileSync(
    join(ref, "dna.json"),
    JSON.stringify({
      url: "https://acme.test",
      media: { images: [], svgs: [], videos: [] },
      fonts: [],
      components: [],
    }),
  );
  const talk = join(workDir, "My Talk (1).MOV");
  writeFileSync(talk, "a video");
  const ctx = {
    workDir,
    publicDir: () => Promise.resolve(join(workDir, "public")),
    takeVideo: (_: string, to: string, poster: string) => {
      writeFileSync(to, "");
      writeFileSync(poster, "");
      return Promise.resolve({ width: 1080, height: 1920, seconds: 4, sound: true, hdr: false });
    },
    cutVideo: ({ outDir }: { outDir: string }) => {
      mkdirSync(outDir, { recursive: true });
      for (const f of ["back.mp4", "person-1.webm"]) writeFileSync(join(outDir, f), "");
      return Promise.resolve({
        width: 1080,
        height: 1920,
        seconds: 4,
        back: "back.mp4",
        subjects: [
          {
            id: "person-1",
            kind: "person",
            file: "person-1.webm",
            reach: [0, 0.5, 0.7, 0.5],
            onScreen: 1,
          },
        ],
      });
    },
    renderCodeStrip: ({ out }: { out: string }) => Promise.resolve(out),
  } as unknown as ToolContext;
  return { ref, talk, ctx };
}

describe("a video the person gives", () => {
  it("joins the material, once however often it is given", async () => {
    const { ref, talk, ctx } = setup();
    const added = await addVideo(ctx, "acme", talk, "Ana explains it");
    expect(added).toMatchObject({ added: true, sound: true });
    await addVideo(ctx, "acme", talk, "Ana explains it");
    const items = materialOf(readDna(ref));
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "video", label: "Your video: Ana explains it" });
    expect(items[0]?.id).toMatch(/^footage\/my-talk-1-[0-9a-f]{8}\.mp4$/);
  });

  it("is a video file, by its full path", async () => {
    const { ref, ctx } = setup();
    expect(await addVideo(ctx, "acme", "talk.mp4")).toHaveProperty("error");
    expect(await addVideo(ctx, "acme", join(ref, "dna.json"))).toHaveProperty("error");
    expect(await addVideo(ctx, "acme", join(ref, "list.m3u8"))).toHaveProperty("error");
    expect(await addVideo(ctx, "acme", join(ref, "gone.mp4"))).toHaveProperty("error");
  });
});

describe("a video taken apart", () => {
  it("gives the film its layers by the video's file", async () => {
    const { ref, talk, ctx } = setup();
    const { src = "" } = (await addVideo(ctx, "acme", talk)) as { src?: string };
    const r = await separateVideo(ctx, "acme", src);
    expect(r).toMatchObject({ separated: true, subjects: [{ id: "person-1", kind: "person" }] });
    expect(layersIn(ref)).toHaveLength(1);
    const brand = brandModule(ref, "acme");
    expect(brand).toContain("export const layers");
    expect(brand).toContain("person-1.webm");
  });

  it("only takes a video of the material, and says so when nothing stands out", async () => {
    const { talk, ctx } = setup();
    expect(await separateVideo(ctx, "acme", "videos/other.mp4")).toHaveProperty("error");
    const { src = "" } = (await addVideo(ctx, "acme", talk)) as { src?: string };
    const none = { ...ctx, cutVideo: () => Promise.resolve(null) } as ToolContext;
    expect(await separateVideo(none, "acme", src)).toMatchObject({ separated: false });
  });
});
