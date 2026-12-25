# Cutside

[![CI](https://github.com/solanodz/mgv/actions/workflows/ci.yml/badge.svg)](https://github.com/solanodz/mgv/actions/workflows/ci.yml) [![Cutside MCP server on Glama](https://glama.ai/mcp/servers/solanodz/mgv/badges/score.svg)](https://glama.ai/mcp/servers/solanodz/mgv)

**Motion graphics films made through your agent, from what you have.** Give it a web page, a video to edit, your own footage and pictures, or just the idea. It works out what you want, you pick how it moves, and the final render waits for your approval.

<a href="https://mgv-films.vercel.app/films/mgv.mp4"><img src=".github/assets/mgv.gif" width="720" alt="The opening of Cutside's own film: a wheel of films made from public pages turns under the line Motion graphics from your web page, then the word page comes apart in blue."></a>

[Watch the film](https://mgv-films.vercel.app/films/mgv.mp4) (37 s, made with Cutside from its own landing) · [Site](https://mgv-films.vercel.app) · [Docs](https://mgv-films.vercel.app/docs)

Cutside is an MCP server that keeps you between every frame. It was called mgv before. A film from a page is made from what the page already has: its words, colors, fonts, pictures, videos and components, redrawn to move. An edit keeps your video whole and puts on it what you asked for. It works with Claude Code, Cursor, Codex, VS Code and Claude Desktop.

## Use it with your agent

With Node 22.6 or later, install the browser it renders with (about 140 MB, once) and add it to Claude Code:

```bash
npx -y cutside setup
claude mcp add cutside -- npx -y cutside
```

For Cursor, VS Code, Codex and Claude Desktop, see [the package's README](apps/agent/package/README.md).

Then ask your agent for what you want:

```text
Use Cutside to make a motion graphics film from https://your-site.com
Use Cutside to edit ~/Downloads/talk.mov: captions, and the key words behind me
Use Cutside to make a film for my shop from these six photos
```

When you like the draft, press Make the final video on its page. If you can't approve there or in your agent, do it in a terminal after looking at the draft:

```bash
npx cutside approve <name>
```

### From this repository

With Node 22.18 or later and pnpm 10:

```bash
pnpm install
pnpm build
node apps/agent/scripts/setup.ts   # the browser it renders with, about 140 MB, once
```

[`.mcp.json`](.mcp.json) already sets it up for agents that open this folder. For others, use the full path:

```json
{
  "mcpServers": {
    "cutside": { "command": "node", "args": ["/path/to/this/repo/apps/agent/scripts/mcp.ts"] }
  }
}
```

Here the approval is `pnpm --filter @repo/agent approve <name>`.

## How a film is made

```mermaid
flowchart LR
  A[Web page] --> B[Extract]
  B --> C{You pick the message}
  C --> D{You pick the material}
  D --> E{You pick the story}
  E --> F{You pick how each beat moves}
  F --> G[The agent writes the film]
  G --> H[Checks and draft]
  H -- findings --> G
  H --> I{You approve}
  I --> J[MP4]
```

1. **Extract.** The page is read into its colors, type, pictures, videos and components.
2. **Message.** The agent proposes a few readings of what the film says. You pick one.
3. **Material.** You pick which of the page's pieces the film is made of.
4. **Story.** The agent proposes storyboards, beat by beat. You pick one and change it.
5. **Sketches.** Every beat comes in two or three moving sketches. You pick one of each.
6. **Film.** The agent writes one film in code (React and Remotion) from what you picked.
7. **Draft.** The film is played and measured: text that is cut, unreadable or overlapping, buttons, and pictures, components or fonts that aren't the page's. You compare each draft with the one before, and bring back a scene you liked better.
8. **Render.** Once you approve it, it renders in full quality. Then you can ask for it vertical, square or wide.

You can go back to any of these and change your mind: the page says what stays and what is made again.

## Known limits

- Figures and lines that aren't on the page are pointed out before you approve, but not refused: you may have asked for them. A line that is on screen only for a moment, or a wrong claim made with the page's own words, isn't noticed. Read the draft before you approve it.
- A film is code your agent wrote, and it runs in a browser on your machine with network access. Use it with an agent and pages you trust.
- Taking a video apart (a person from their background) uses the models built into macOS 14 or later. On Windows, Linux and older Macs it uses [MODNet](https://github.com/ZHKKKe/MODNet) and [EdgeTAM](https://github.com/facebookresearch/EdgeTAM) (both Apache 2.0), downloaded once (67 MB): slower, with rougher edges, and objects have to be pointed at. People come out cleaner than things everywhere, and what was behind them is a soft guess.
- Approval stops an agent that works through Cutside's tools. It can't stop a program with full access to your files.

## Repository

```
apps/
  agent/     The MCP server and the npm package
  studio/    The Remotion project everything renders from, and the sound effects
  docs/      The site: landing and docs
packages/
  render/    Reading pages, playing and measuring films, drafts and renders
  video/     The kit films are written with, the frame checks and the video components
  schema/    Schemas for films and components
  core/      Components as pure functions of progress (0 to 1)
  web/       The same components for the web
  tokens/    Design tokens: TypeScript, CSS variables and a Tailwind v4 theme
tooling/     Shared TypeScript and ESLint configs
scenes/      Example scenes
```

## Development

```bash
pnpm check                              # format, lint, types, build and tests
pnpm --filter @repo/agent test:package  # packs Cutside, installs it in an empty folder and makes a draft
```

CI runs both.

## License

[MIT](LICENSE), for the code in this repository. It doesn't cover:

- **The example films** in `apps/docs/public/films`. They were made as demos from each brand's public pages. The brands' names, marks, words and pictures belong to them, and Cutside is not affiliated with or endorsed by them. The same goes for the agents' logos in `apps/docs/public/agents`.
- **The pictures** in `apps/docs/public/acme`, under the [Unsplash License](https://unsplash.com/license), with their backgrounds extended: [chair](https://unsplash.com/photos/9xnnEpX6HAA) by Jake Nackos, [lamp](https://unsplash.com/photos/MSUXmdgq8nc) by ObjectType RAW and [vase](https://unsplash.com/photos/K54IPnU6FAM) by Yordan Stoyanov.
- **The sound effects** in `apps/studio/public/sfx`, from SFX Kit by Wyzowl: [CC0](apps/studio/public/sfx/LICENSE).
- **[Remotion](https://www.remotion.dev)**, which renders the films. It is free for individuals and small teams; some companies need [a license](https://www.remotion.dev/license).
