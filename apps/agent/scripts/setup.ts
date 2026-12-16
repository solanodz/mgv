// Installs the browser films render with, once: node apps/agent/scripts/setup.ts
import { main } from "../src/cli.ts";
import { root, studioContext } from "../src/repo.ts";

// The folder mcp.ts looks from.
process.chdir(root);
process.exitCode = await main(studioContext, ["setup"]);
