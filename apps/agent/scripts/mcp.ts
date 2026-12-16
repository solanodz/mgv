// The MCP server over stdio, in this repo: node apps/agent/scripts/mcp.ts. Not through pnpm, whose
// banner on stdout would break the protocol.
import { main } from "../src/cli.ts";
import { root, studioContext } from "../src/repo.ts";

// Remotion looks for its browser from the working folder: always this repo, wherever it starts.
process.chdir(root);

await main(studioContext, ["mcp"]);
