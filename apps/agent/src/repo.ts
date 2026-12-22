import { spawn } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { compiledCutter, portableCutter } from "@repo/render";
import { createContext } from "./context.ts";

/**
 * In this repo: videos in apps/agent/work, brands in the brand kit, and the studio bundled once
 * per process (the bundler is a dev dependency; the installed package ships a bundle instead).
 */
export const root = fileURLToPath(new URL("../../../", import.meta.url));
const studio = join(root, "apps", "studio");
const work = join(root, "apps", "agent", "work");

function fonts(): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn("pnpm", ["-s", "fonts"], {
      cwd: studio,
      stdio: ["ignore", process.stderr, process.stderr],
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error("Could not prepare the studio's fonts."));
    });
  });
}

export const studioContext = createContext({
  workDir: work,
  // "pnpm setup" is a command of pnpm's own, so the browser's setup is run directly.
  command: (args) =>
    args === "setup"
      ? `node ${join(root, "apps", "agent", "scripts", "setup.ts")}`
      : `pnpm --filter @repo/agent ${args}`,
  brandsDir: join(root, "packages", "tokens", "brands"),
  cutter: async (log) =>
    (await compiledCutter(
      join(root, "packages", "render", "native", "cutout.swift"),
      join(work, ".bin"),
    )) ?? portableCutter(join(work, ".models"), log),
  async bundle() {
    await fonts();
    const { bundle } = await import("@remotion/bundler");
    return bundle({
      entryPoint: join(studio, "src", "index.ts"),
      outDir: join(work, ".bundle"),
      enableCaching: false,
    });
  },
});
