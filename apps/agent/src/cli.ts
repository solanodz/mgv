import { existsSync } from "node:fs";
import { userInfo } from "node:os";
import { createInterface } from "node:readline/promises";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { allowBrowserDownload, installBrowser } from "@repo/render";
import { createServer } from "./server.ts";
import { setupScreen, type Installed } from "./setup-screen.ts";
import { approve, paths, VIDEO_NAME, type ToolContext } from "./tools.ts";

const USAGE = `Commands:
  setup                Installs the browser the tool renders with. Run it once, before an agent.
  mcp                  The MCP server, over stdio (the default). Agents run this.
  approve <name>       A person approves a video after watching its Look page, so the final renders.

  --help               This.
  --version            The version installed.`;

/** What only prints something: it needs no folder, no browser and no agent. */
export function said(args: string[], installed?: Installed): string | null {
  const [first] = args;
  if (first === "--help" || first === "-h" || first === "help") return USAGE;
  if (first === "--version" || first === "-v") return installed?.version ?? "from the repository";
  return null;
}

/**
 * A gate is a person at a terminal: it refuses to run without one, and asks them to type the
 * name back, so a script or an agent piping into it can't pass it.
 */
async function personSays(name: string, what: string): Promise<boolean> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error(
      "This command is for a person at a terminal. Run it yourself in one, after looking.",
    );
    return false;
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const typed = await rl.question(`Type "${name}" to ${what.toLowerCase()}: `);
  rl.close();
  if (typed.trim() === name) return true;
  console.error("That isn't the name: nothing was approved.");
  return false;
}

/**
 * The commands: the server for agents, and the two gates for people. Agents have no tool that
 * approves or confirms; the gates are commands a person runs after looking.
 */
export async function main(
  ctx: ToolContext,
  args: string[],
  installed?: Installed,
): Promise<number> {
  const [command = "mcp", name] = args;
  const says = said(args, installed);
  if (says !== null) {
    console.log(says);
    return 0;
  }
  if (command === "mcp") {
    // stdout is the protocol's channel: a stray log line would break it, so logs go to stderr.
    for (const level of ["log", "info", "debug"] as const) console[level] = console.error;
    // A tool call never downloads the browser: it outlasts what clients wait. setup does.
    allowBrowserDownload(false, ctx.command("setup"));
    const server = createServer(ctx);
    await server.connect(new StdioServerTransport());
    // The agent is gone when its end of the pipe is: what was running stops, and so does this.
    let leaving = false;
    const leave = () => {
      if (leaving) return;
      leaving = true;
      setTimeout(() => process.exit(0), 3000);
      void server.close();
    };
    process.stdin.once("end", leave).once("close", leave);
    return 0;
  }
  if (command === "setup") {
    const screen = setupScreen(process.stdout, installed);
    try {
      const status = await installBrowser(screen.progress);
      if (!status.path) throw new Error("No browser was found after installing it.");
      await screen.done(status.path);
      return 0;
    } catch (e) {
      screen.fail(e instanceof Error ? e.message : String(e));
      return 1;
    }
  }
  if (command === "approve" && name) {
    // Said before asking for anything: what can't be approved isn't worth typing its name.
    const wrong = !VIDEO_NAME.test(name)
      ? `"${name}" isn't a film's name: they are lowercase letters, digits and dashes.`
      : !existsSync(paths(ctx, name).storyboard)
        ? `There is no film "${name}" in ${ctx.workDir}.`
        : null;
    if (wrong) {
      console.error(wrong);
      return 1;
    }
    console.log(`Sheet: ${paths(ctx, name).dir}`);
    if (!(await personSays(name, "Approve the sheet"))) return 1;
    const r = approve(ctx, name, userInfo().username);
    console[r.ok ? "log" : "error"](r.message);
    return r.ok ? 0 : 1;
  }
  console.error(USAGE);
  return 2;
}
