// Drives the MCP server over stdio as an agent would, up to the gate it cannot pass: it writes
// the promo storyboard, renders its contact sheet and asks whether it can render. It never
// approves and never renders the video.  pnpm --filter @repo/agent smoke
import { readFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const story = JSON.parse(
  readFileSync(new URL("../../../scenes/promo.storyboard.json", import.meta.url), "utf8"),
) as {
  beats: Record<string, unknown>[];
};
// The figure needs its source to export.
story.beats = story.beats.map((b) =>
  b.recipe === "figure" ? { ...b, source: "The component registry, December 2026" } : b,
);

const client = new Client({ name: "smoke", version: "0" });
await client.connect(
  new StdioClientTransport({
    command: "node",
    args: [new URL("./mcp.ts", import.meta.url).pathname],
  }),
);
const call = async (name: string, args: Record<string, unknown> = {}) => {
  const r = await client.callTool({ name, arguments: args });
  const [first] = r.content as { text: string }[];
  return JSON.parse(first?.text ?? "null") as Record<string, unknown>;
};

const recipes = (await call("list_recipes")) as unknown as { recipe: string }[];
console.log(`list_recipes: ${recipes.map((r) => r.recipe).join(", ")}`);
const written = await call("write_storyboard", { name: "smoke-promo", storyboard: story });
console.log(
  `write_storyboard: ${String(written.seconds)} s, ${String((written.findings as unknown[]).length)} finding(s). ${String(written.next)}`,
);
const stills = await call("render_stills", { name: "smoke-promo" });
console.log(
  `render_stills: ${String((stills.stills as unknown[]).length)} stills, ${String((stills.findings as unknown[]).length)} finding(s), sheet ${String(stills.sheet)}`,
);
const video = await call("render_video", { name: "smoke-promo", check: true });
console.log(`render_video (check): ${JSON.stringify(video.blockers)}`);
await client.close();
