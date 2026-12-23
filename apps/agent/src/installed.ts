// The installed command: npx cutside [setup | mcp | approve <name> | --help | --version]
// Everything a person makes lives in one folder, CUTSIDE_HOME or ~/.cutside:
// videos/, brands/ and the render bundle, copied there from the package once per version.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { portableCutter, shippedCutter } from "@repo/render";
import { main, said } from "./cli.ts";
import { bundleCopy, createContext } from "./context.ts";

declare const PACKAGE_VERSION: string;

// Cutside was mgv, and good-taste-videos before: whoever used it then keeps their folder, and their
// films in it.
const own = join(homedir(), ".cutside");
const before = [".mgv", ".good-taste-videos"].map((folder) => join(homedir(), folder));
const home =
  process.env.CUTSIDE_HOME ??
  process.env.MGV_HOME ??
  process.env.GOOD_TASTE_VIDEOS_HOME ??
  [own, ...before].find((folder) => existsSync(folder)) ??
  own;
// Remotion keeps its browser next to the nearest package.json up from the working folder. An
// agent starts this from anywhere (the person's own project), so the tool works from its own
// folder: setup and every later run find the same browser, and nothing lands in the project.
const args = process.argv.slice(2);
const installed = { version: PACKAGE_VERSION, package: "cutside" };
if (said(args, installed) === null)
  try {
    const browserHome = join(home, "browser");
    mkdirSync(browserHome, { recursive: true });
    writeFileSync(join(browserHome, "package.json"), '{ "private": true }\n');
    process.chdir(browserHome);
  } catch (e) {
    console.error(
      `Cutside keeps your films in ${home}, and that folder can't be written: ${e instanceof Error ? e.message : String(e)}\nGive yourself write access to it, or set CUTSIDE_HOME to a folder that is yours.`,
    );
    process.exit(1);
  }
const ctx = createContext({
  workDir: join(home, "videos"),
  brandsDir: join(home, "brands"),
  command: (args) => `npx cutside ${args}`,
  filmsOnly: true,
  cutter: async (log) =>
    shippedCutter(
      fileURLToPath(new URL("./cutout-macos", import.meta.url)),
      join(home, "bin", PACKAGE_VERSION),
    ) ?? portableCutter(join(home, "models"), log),
  bundle: bundleCopy(
    fileURLToPath(new URL("./render", import.meta.url)),
    join(home, "render", PACKAGE_VERSION),
  ),
});
const code = await main(ctx, args, installed);
if (args[0] && args[0] !== "mcp") process.exit(code);
