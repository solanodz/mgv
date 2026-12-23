// The version of the package, in one place: server.json, which the MCP registry reads.
import { readFileSync } from "node:fs";

const server = JSON.parse(
  readFileSync(new URL("../../../server.json", import.meta.url), "utf8"),
) as { version: string };

export const VERSION = server.version;
