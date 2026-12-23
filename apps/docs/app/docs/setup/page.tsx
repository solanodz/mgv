import type { Metadata } from "next";
import { Doc } from "../_parts/doc";
import { ask } from "../../_landing/ask";
import { Block, C, List, Note, P, To } from "../_parts/ui";

export const metadata: Metadata = {
  title: "Set up",
  description: "Install the browser it renders with, add it to your agent, and ask for a film.",
};

export default function Setup() {
  return (
    <Doc
      href="/docs/setup"
      title="Set up"
      lead="Install the browser it renders with, add the tool to your agent, and give it a URL. You need Node 22.6 or later."
      parts={[
        {
          id: "browser",
          title: "Install the browser",
          body: (
            <>
              <P>
                Once, from a terminal. It downloads about 140 MB, which takes longer than an agent
                waits for a tool, so the agent can&apos;t do it for you.
              </P>
              <Block label="terminal" lang="sh" copy>
                {"npx -y cutside setup"}
              </Block>
            </>
          ),
        },
        {
          id: "agent",
          title: "Add it to your agent",
          body: (
            <>
              <P>It runs as an MCP server, so any agent that takes one can use it.</P>
              <Block label="Claude Code" lang="sh" copy>
                {"claude mcp add cutside -- npx -y cutside"}
              </Block>
              <Block
                label="Claude Desktop: claude_desktop_config.json · Cursor: .cursor/mcp.json"
                lang="json"
                copy
              >
                {`{
  "mcpServers": {
    "cutside": {
      "command": "npx",
      "args": ["-y", "cutside"]
    }
  }
}`}
              </Block>
              <Block label="VS Code: .vscode/mcp.json" lang="json" copy>
                {`{
  "servers": {
    "cutside": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "cutside"]
    }
  }
}`}
              </Block>
              <Block label="Codex: ~/.codex/config.toml" lang="toml" copy>
                {`[mcp_servers.cutside]
command = "npx"
args = ["-y", "cutside"]
tool_timeout_sec = 900`}
              </Block>
              <P>
                Codex needs the longer timeout: reading a page takes a few minutes, more than it
                waits for a tool by default. The long tools say how they are getting on every few
                seconds, and an agent that listens for that keeps waiting by itself. If yours gives
                up on a call, look for its tool timeout. A call it gives up on stops.
              </P>
            </>
          ),
        },
        {
          id: "ask",
          title: "Ask for a film",
          body: (
            <>
              <Block label="To your agent" copy>
                {`${ask.before}your-site.com${ask.after}`}
              </Block>
              <P>
                It asks you three things first. Say them in the same message if you already know:
              </P>
              <List
                items={[
                  "How long it should be. Around 30 seconds is a good start.",
                  "The format: 16:9 unless you say otherwise.",
                  "Whether you have a music track. Without one, the film has sound effects only.",
                ]}
              />
              <P>
                Reading the page takes a few minutes. The sketches and the draft take about a minute
                each, or more. Then it is <To href="/docs">your turn to pick</To>.
              </P>
            </>
          ),
        },
        {
          id: "localhost",
          title: "A site on localhost",
          body: (
            <>
              <P>
                Only public pages are read. To use a site you are still building, allow local
                addresses in the server&apos;s settings.
              </P>
              <Block label="In the server's entry of your MCP config" lang="json" copy>
                {`"env": { "CUTSIDE_ALLOW_LOCAL": "1" }`}
              </Block>
              <Note>
                Films are rendered with Remotion, which has its own license: free for individuals
                and small teams, paid for some companies. See{" "}
                <a
                  href="https://www.remotion.dev/license"
                  className="underline decoration-border-strong underline-offset-4"
                >
                  remotion.dev/license
                </a>
                .
              </Note>
              <P>
                Where everything is kept, and the other settings, are in{" "}
                <To href="/docs/files">Files and settings</To>. The tool&apos;s commands:{" "}
                <C>setup</C>, <C>mcp</C> (the default) and <C>approve</C>.
              </P>
            </>
          ),
        },
      ]}
    />
  );
}
