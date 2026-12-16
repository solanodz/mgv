// Reads a reference page, or takes a screenshot of a local one (see @repo/render's reader).
//   node scripts/reference.ts read <url> <out-dir>      -> out-dir/reference.json, screenshots, logo
//   node scripts/reference.ts shot <file.html> <out.png> -> a screenshot of a local page
import { readPage, screenshot } from "@repo/render";

const [mode, input, out] = process.argv.slice(2);
if ((mode !== "read" && mode !== "shot") || !input || !out) {
  console.error(
    "Usage: node scripts/reference.ts read <url> <out-dir> | shot <file.html> <out.png>",
  );
  process.exit(2);
}
if (mode === "shot") {
  await screenshot(input, out);
  console.log(out);
} else {
  console.log(await readPage(input, out));
}
