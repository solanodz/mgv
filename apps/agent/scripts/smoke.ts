// Drives the MCP server over stdio as an agent would, without a browser: it lists the tools, asks
// for the guide, and meets the first gates.  pnpm --filter @repo/agent smoke
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import {
  getDefaultEnvironment,
  StdioClientTransport,
} from "@modelcontextprotocol/sdk/client/stdio.js";

const client = new Client({ name: "smoke", version: "0" });
await client.connect(
  new StdioClientTransport({
    command: "node",
    args: [new URL("./mcp.ts", import.meta.url).pathname],
    env: { ...getDefaultEnvironment(), CUTSIDE_HOME: mkdtempSync(join(tmpdir(), "smoke-")) },
  }),
);
const call = async (name: string, args: Record<string, unknown> = {}) => {
  const r = await client.callTool({ name, arguments: args });
  const [first] = r.content as { text: string }[];
  return first?.text ?? "";
};

const { tools } = await client.listTools();
console.log(`${String(tools.length)} tools: ${tools.map((t) => t.name).join(", ")}`);
const craft = await call("get_film_craft");
console.log(`get_film_craft: ${String(craft.length)} characters`);
for (const [name, args] of [
  ["get_reference", { reference: "smoke-nothing" }],
  ["propose_story", { reference: "smoke-nothing", stories: [] }],
  ["render_video", { name: "smoke-nothing", check: true }],
] as const)
  console.log(`${name}: ${await call(name, args)}`);
await client.close();
if (!tools.length || craft.length < 1000)
  throw new Error("The server isn't answering as it should.");
