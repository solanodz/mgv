import type { Metadata } from "next";
import { Doc } from "../_parts/doc";
import { Block, C, Defs, Note, P } from "../_parts/ui";

export const metadata: Metadata = {
  title: "Packages and apps",
  description: "The monorepo behind mgv, and how to run each part of it.",
};

export default function Repo() {
  return (
    <Doc
      href="/docs/repo"
      title="Packages and apps"
      lead="For working on the tool itself. It is a pnpm and Turborepo monorepo: packages hold the logic, apps run it. Node 22.18 or later."
      parts={[
        {
          id: "apps",
          title: "Apps",
          body: (
            <Defs
              items={[
                [
                  "apps/agent",
                  <>
                    The MCP server and the commands for people. <C>src/server.ts</C> declares the
                    tools, <C>src/craft.ts</C> is the guide to writing a film, and{" "}
                    <C>src/code.ts</C> compiles one. Its work is kept in <C>work/</C>.{" "}
                    <C>scripts/pack.ts</C> builds the <C>mgv</C> package.
                  </>,
                ],
                [
                  "apps/studio",
                  <>
                    The Remotion project everything renders from. <C>Code</C> plays films written as
                    code and <C>Film</C> the ones written as JSON. Its <C>public/</C> holds the
                    fonts and the sound effects.
                  </>,
                ],
                ["apps/docs", "This site: the landing, the examples and these docs, in Next.js."],
              ]}
            />
          ),
        },
        {
          id: "packages",
          title: "Packages",
          body: (
            <Defs
              items={[
                [
                  "@repo/render",
                  <>
                    The Node side. Reading a page (<C>extract.ts</C>), playing and measuring a film
                    (<C>code-play.ts</C>), the pages you pick on, the Look page and the final
                    render.
                  </>,
                ],
                [
                  "@repo/video",
                  <>
                    What runs inside a frame: the host of a film written as code (<C>code.tsx</C>),{" "}
                    <C>mgv:kit</C> (<C>code-kit.tsx</C>), the measuring (<C>code-inspect.ts</C>),
                    and the renderer of JSON films.
                  </>,
                ],
                [
                  "@repo/schema",
                  "The catalogue of sounds, and the schema and checks of JSON films.",
                ],
                [
                  "@repo/tokens",
                  "Our own colors, type and spacing, as CSS variables and a Tailwind theme.",
                ],
                [
                  "@repo/core",
                  "Visual components driven by a progress from 0 to 1, so a frame always draws the same.",
                ],
                ["@repo/web", "Adapters that play those components on a web page."],
              ]}
            />
          ),
        },
        {
          id: "run",
          title: "Running it",
          body: (
            <>
              <Block label="From the root of the repo" lang="sh" copy>{`pnpm install

# This site, at localhost:3000
pnpm --filter @repo/docs dev

# The MCP server, the way an agent runs it
node apps/agent/scripts/mcp.ts

# Approve a film, after watching it
pnpm --filter @repo/agent approve <name>

# Remotion's studio
pnpm --filter @repo/studio studio

# Build the installable package
pnpm --filter @repo/agent package

# Install that package somewhere clean and make sketches and a draft with it
pnpm --filter @repo/agent test:package

# Format, lint, types, build and tests, for everything
pnpm check`}</Block>
              <P>
                In this repo, <C>.mcp.json</C> already registers the server. Agents run it with node
                and not through pnpm, which prints a line to the channel the protocol uses.
              </P>
              <Note>
                The first render of a session takes longer: the studio is bundled once, then reused.
              </Note>
            </>
          ),
        },
      ]}
    />
  );
}
