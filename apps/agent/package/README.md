# Cutside

Motion graphics films made through your agent, from what you have: your web page, a video to edit,
your own footage and pictures, or just the idea. What the film says that neither you nor your page
said is pointed out; rules check every film; and nothing renders until you approve it.

## Set it up

Needs Node 22.6 or later. First, once, install the browser the tool renders with (about 140 MB;
an agent's tool call can't wait for it):

```sh
npx -y cutside setup
```

Then add it to your agent as an MCP server.

**Claude Code**: run `claude mcp add cutside -- npx -y cutside`, or put this in
`.mcp.json`. **Claude Desktop** (`claude_desktop_config.json`) and **Cursor** (`.cursor/mcp.json`)
take the same:

```json
{ "mcpServers": { "cutside": { "command": "npx", "args": ["-y", "cutside"] } } }
```

**VS Code** (`.vscode/mcp.json`):

```json
{
  "servers": {
    "cutside": { "type": "stdio", "command": "npx", "args": ["-y", "cutside"] }
  }
}
```

**Codex** (`~/.codex/config.toml`). Reading a page takes a few minutes, longer than Codex waits for
a tool by default:

```toml
[mcp_servers.cutside]
command = "npx"
args = ["-y", "cutside"]
tool_timeout_sec = 900
```

Then tell your agent:

> Use Cutside to make a motion graphics film from https://your-site.com. Before you start, ask me how
> long it should be, in which format, and if I have music. Show me the options at each step and wait
> for me to pick. Render the final only when I say so.

It works the same without a page. Say what you want, and give the full path of what you have:

> Use Cutside to edit /Users/me/talk.mov: captions, and the key words behind me.

> Use Cutside to make a film for my shop from these photos: …

Reading a page takes a few minutes; the sketches and the draft, about a minute each or more.

## Your part

The agent does the work and you make the decisions, all in one tab of your browser. Pick, press Send,
and it goes straight back to your agent. The page says what the agent is doing meanwhile, and goes to
what comes next by itself once it is ready for you. You can also just answer in the chat.

An edit of your video goes straight to its story, and with no page, everything you gave goes in.

1. **What it says.** Two or three readings, each in one sentence. Pick one, or rewrite it.
2. **What it's made of.** Everything your page has that a film can show: its components, videos and
   pictures. Nothing you leave out goes in.
3. **Its story.** Two storyboards, beat by beat. Pick one, then move, remove or rewrite its beats.
4. **How each beat moves.** Every beat sketched in two or three ways, and the ways it could end, all
   playing. Pick one in each row and say what you would change.

Then the agent writes the film as code from the sketches you picked. The film is played and measured
every few frames, and what breaks a rule (words cut, ink that doesn't read, material that isn't your
page's) goes back to the agent to fix. Once it is clean, the draft comes up in the same tab. Ask for
changes as often as you like; each one is a new draft.

The final video, in full quality, renders only when you ask for it, and one step there is yours:
approving it. Press Make the final video on the draft's page: it shows how the render goes, and plays
the video once it is made. Or ask in the chat, and your agent asks you to approve in its own window.
If it can't ask, run it yourself in a terminal, after looking:

```sh
npx cutside approve <name>   # after watching the draft on its Look page
```

It asks you to type the name back. If the film changes after your yes, you are asked again.

## Where things live

- `~/.cutside` (or `CUTSIDE_HOME`): videos, page extractions and the render bundle.
- `~/.config/cutside/seal.key` (or `CUTSIDE_SEAL_KEY`): the key your approvals are
  sealed with. An approval written by hand, without it, doesn't count.

Only public http(s) pages are read. To read your own site on localhost while you build it, add
`"env": { "CUTSIDE_ALLOW_LOCAL": "1" }` to the server in your MCP config.

## Rendering and Remotion

Films are rendered with [Remotion](https://www.remotion.dev), which this package installs as a
dependency. Remotion has its own license: it is free for individuals and small teams, and some
companies need a company license. Check [remotion.dev/license](https://www.remotion.dev/license)
for whether that applies to you.

## License

[MIT](LICENSE.md). It covers Cutside's own code. Remotion and the other packages keep their licenses, and
a page's words, pictures and marks stay their owner's: make films of pages you have the right to use.
