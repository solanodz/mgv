// A person runs this after looking: pnpm --filter @repo/agent confirm-brand <name>. Agents have no tool for it.
import { main } from "../src/cli.ts";
import { studioContext } from "../src/repo.ts";

process.exitCode = await main(studioContext, ["confirm-brand", ...process.argv.slice(2)]);
