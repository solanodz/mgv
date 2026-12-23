// Extracts everything a landing page is made of, and draws it on a board.
//   node scripts/extract.ts <url> <out-dir>   -> out-dir/dna.json, board.png and the files
import { join } from "node:path";
import { board, extract } from "@repo/render";

const [url, out] = process.argv.slice(2);
if (!url || !out) {
  console.error("Usage: node scripts/extract.ts <url> <out-dir>");
  process.exit(2);
}
await extract(url, out, console.log, { finish: board });
console.log(join(out, "board.png"));
