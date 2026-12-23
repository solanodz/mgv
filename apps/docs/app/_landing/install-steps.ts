import { ask } from "./ask";

const setup = "npx -y cutside setup";

/** One thing to copy: where it goes and what it says. */
export type Step = {
  kind: "command" | "config" | "request";
  where: string;
  copy: string;
  text: string;
  /** What is always the same around the address, when it is in the text. */
  around?: [before: string, after: string];
};

const config = {
  Codex: {
    where: "In ~/.codex/config.toml",
    text: `[mcp_servers.cutside]
command = "npx"
args = ["-y", "cutside"]
tool_timeout_sec = 900`,
  },
  Cursor: {
    where: "In .cursor/mcp.json",
    text: `{
  "mcpServers": {
    "cutside": {
      "command": "npx",
      "args": ["-y", "cutside"]
    }
  }
}`,
  },
};

/** What it takes with each agent, the same as in the docs (app/docs/setup). */
export function stepsFor(agent: string, site: string): Step[] {
  if (agent === "Claude Code") {
    const before = `${setup} &&\nclaude mcp add cutside -- npx -y cutside &&\nclaude '${ask.before}`;
    const after = `${ask.after}'`;
    return [
      {
        kind: "command",
        where: "In a terminal, once",
        copy: "Copy for Claude Code",
        text: `${before}${site}${after}`,
        around: [before, after],
      },
    ];
  }
  return [
    { kind: "command", where: "In a terminal, once", copy: "Copy the command", text: setup },
    {
      kind: "config",
      copy: "Copy the config",
      ...(agent === "Codex" ? config.Codex : config.Cursor),
    },
    {
      kind: "request",
      where: `To ${agent}`,
      copy: "Copy the request",
      text: `${ask.before}${site}${ask.after}`,
      around: [ask.before, ask.after],
    },
  ];
}
