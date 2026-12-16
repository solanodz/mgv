import { userInfo } from "node:os";
import { createInterface } from "node:readline/promises";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { allowBrowserDownload, installBrowser } from "@repo/render";
import { createServer } from "./server.ts";
import { approve, paths, type ToolContext } from "./tools.ts";

const USAGE = `Commands:
  setup                Installs the browser the tool renders with. Run it once, before an agent.
  mcp                  The MCP server, over stdio (the default). Agents run this.
  approve <name>       A person approves a video after watching its Look page, so the final renders.`;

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
export async function main(ctx: ToolContext, args: string[]): Promise<number> {
  const [command = "mcp", name] = args;
  if (command === "mcp") {
    // stdout is the protocol's channel: a stray log line would break it, so logs go to stderr.
    for (const level of ["log", "info", "debug"] as const) console[level] = console.error;
    // A tool call never downloads the browser: it outlasts what clients wait. setup does.
    allowBrowserDownload(false, ctx.command("setup"));
    await createServer(ctx).connect(new StdioServerTransport());
    return 0;
  }
  if (command === "setup") {
    console.log("Installing the browser the tool renders with (about 140 MB, once)…");
    let shown = -1;
    const status = await installBrowser((percent) => {
      const step = Math.floor(percent * 10);
      if (step > shown) {
        shown = step;
        console.log(`${String(step * 10)}%`);
      }
    });
    if (!status.path) {
      console.error("The browser could not be installed.");
      return 1;
    }
    console.log(
      `Ready. Add the tool to your agent and give it a landing page.\nBrowser: ${status.path}`,
    );
    return 0;
  }
  if (command === "approve" && name) {
    console.log(`Sheet: ${paths(ctx, name).dir}`);
    if (!(await personSays(name, "Approve the sheet"))) return 1;
    const r = approve(ctx, name, userInfo().username);
    console[r.ok ? "log" : "error"](r.message);
    return r.ok ? 0 : 1;
  }
  console.error(USAGE);
  return 2;
}
