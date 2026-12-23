// Serves the repo for the workspace demo. Video needs ranges to be scrubbed, which is all this adds.
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = normalize(fileURLToPath(new URL("..", import.meta.url)));
const port = Number(process.env.PORT ?? 4180);
/** All the demo is made of: nothing else in the repo is served. */
const open = ["design/", "apps/docs/public/films/", "apps/studio/public/fonts/"];
const types = {
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4",
  ".woff2": "font/woff2",
};

createServer((req, res) => {
  const { pathname } = new URL(req.url ?? "/", "http://localhost");
  if (pathname === "/") {
    res.writeHead(302, { location: "/design/workspace/index.html" }).end();
    return;
  }
  let file;
  try {
    file = normalize(join(root, decodeURIComponent(pathname)));
  } catch {
    res.writeHead(400).end();
    return;
  }
  const inside = file.startsWith(root) ? file.slice(root.length).split(sep).join("/") : "";
  const stat = statSync(file, { throwIfNoEntry: false });
  if (!open.some((dir) => inside.startsWith(dir)) || !stat?.isFile()) {
    res.writeHead(404).end();
    return;
  }
  const head = {
    "content-type": types[extname(file)] ?? "application/octet-stream",
    "accept-ranges": "bytes",
    "cache-control": "no-store",
  };
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
  if (!range) {
    res.writeHead(200, { ...head, "content-length": stat.size });
    createReadStream(file).pipe(res);
    return;
  }
  const start = Number(range[1]);
  const end = Math.min(range[2] ? Number(range[2]) : stat.size - 1, stat.size - 1);
  if (start > end) {
    res.writeHead(416, { "content-range": `bytes */${stat.size}` }).end();
    return;
  }
  res.writeHead(206, {
    ...head,
    "content-range": `bytes ${start}-${end}/${stat.size}`,
    "content-length": end - start + 1,
  });
  createReadStream(file, { start, end }).pipe(res);
}).listen(port, "127.0.0.1", () => {
  console.log(`http://localhost:${port}`);
});
