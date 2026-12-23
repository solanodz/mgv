// The person chooses on the page, and the agent hears it: a small server on this computer only
// (127.0.0.1) serves each proposal page and takes the choice the person sends from it. The page
// lives under a random token, so another site in their browser can't post a choice for them.
import { randomBytes } from "node:crypto";
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { extname, join, resolve, sep } from "node:path";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
};

/** A choice is a few ids and a sentence, and notes on a draft a page of text: no more. */
const MAX_BODY = 128 * 1024;

export type Received = { ok: true } | { ok: false; errors: { path: string; message: string }[] };

export type ChoicePages = {
  /**
   * Serves a page's folder under a key (which page, for which extraction: "film:example"): its
   * address. Serving the same key again keeps its address.
   */
  serve: (key: string, dir: string) => Promise<string>;
  /** Stops serving. */
  close: () => Promise<void>;
};

type Served = { key: string; dir: string };

/**
 * Starts nothing until the first page is served. `receive` records what the person sent from the
 * page served under a key, and says what was wrong with it, which the page shows them.
 */
export function choicePages(
  receive: (key: string, body: unknown) => Received,
  /** Makes a file a page asks for that isn't there yet, under "parts/"; false when it can't be. */
  make?: (key: string, file: string, out: string) => Promise<boolean>,
  /** The page another one links to by a name, served now; null when there is none. */
  go?: (key: string, file: string) => Promise<string | null>,
  /** What a page asks for as "draft" while it is open: which draft is the last one. */
  last?: (key: string) => unknown,
): ChoicePages {
  let server: Server | null = null;
  let port = 0;
  const byToken = new Map<string, Served>();
  const tokenOf = new Map<string, string>();

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? "/", `http://127.0.0.1:${String(port)}`);
    const [, token = "", ...rest] = url.pathname.split("/");
    const served = byToken.get(token);
    if (!served) {
      end(res, 404, "Not found.");
      return;
    }
    let file: string;
    try {
      file = decodeURIComponent(rest.join("/")) || "index.html";
    } catch {
      end(res, 400, "That isn't an address.");
      return;
    }

    if (file === "choice") {
      if (req.method !== "POST") {
        end(res, 405, "Send a choice with POST.");
        return;
      }
      // Only the page itself sends one: a JSON body, from this server's own origin.
      const origin = req.headers.origin;
      if (origin !== undefined && origin !== `http://127.0.0.1:${String(port)}`) {
        end(res, 403, "Not from the proposal page.");
        return;
      }
      if (!/^application\/json\b/.test(req.headers["content-type"] ?? "")) {
        end(res, 415, "Send the choice as JSON.");
        return;
      }
      let body: unknown;
      try {
        body = JSON.parse(await readBody(req));
      } catch (e) {
        const long = e instanceof TooLong;
        if (long) res.setHeader("Connection", "close");
        json(res, long ? 413 : 400, {
          ok: false,
          errors: [
            {
              path: "",
              message: long
                ? "That is too long to send at once: shorten your notes, or say the rest in the chat."
                : "That wasn't a choice.",
            },
          ],
        });
        return;
      }
      const r = receive(served.key, body);
      {
        json(res, r.ok ? 200 : 422, r);
        return;
      }
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      end(res, 405, "Only GET.");
      return;
    }
    if (last && file === "draft") {
      json(res, 200, last(served.key));
      return;
    }
    const root = resolve(served.dir);
    const path = resolve(join(root, file));
    if (path !== root && !path.startsWith(root + sep)) {
      end(res, 404, "Not found.");
      return;
    }
    if (make && file.startsWith("parts/") && !existsSync(path)) {
      const made = await make(served.key, file.slice("parts/".length), path).catch(() => false);
      if (!made) {
        end(res, 404, "Not found.");
        return;
      }
    }
    if (go && !existsSync(path)) {
      const address = await go(served.key, file);
      if (address) {
        // It leads back to the page it was asked from, or to the one that page came from.
        const back = url.searchParams.get("back") ?? token;
        const to = new URL(address);
        if (/^[0-9a-f]{32}$/.test(back)) to.searchParams.set("back", back);
        res.writeHead(302, { Location: to.href, "Cache-Control": "no-store" });
        res.end();
        return;
      }
    }
    if (!existsSync(path) || !statSync(path).isFile()) {
      end(res, 404, "Not found.");
      return;
    }
    sendFile(req, res, path);
  };

  const start = () =>
    new Promise<void>((done, fail) => {
      const s = createServer((req, res) => {
        handle(req, res).catch(() => {
          end(res, 500, "Something went wrong.");
        });
      });
      s.once("error", fail);
      s.listen(0, "127.0.0.1", () => {
        const a = s.address();
        port = typeof a === "object" && a ? a.port : 0;
        // The agent's process ends when its client goes: the server never keeps it alive.
        s.unref();
        server = s;
        done();
      });
    });

  return {
    async serve(key, dir) {
      if (!server) await start();
      const token = tokenOf.get(key) ?? randomBytes(16).toString("hex");
      tokenOf.set(key, token);
      byToken.set(token, { key, dir });
      return `http://127.0.0.1:${String(port)}/${token}/`;
    },
    close: () =>
      new Promise<void>((done) => {
        if (!server) {
          done();
          return;
        }
        server.close(() => {
          done();
        });
        server = null;
      }),
  };
}

class TooLong extends Error {}

/** A page of notes at most. What comes after is let go by, so the page still hears the answer. */
function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((done, fail) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        chunks.length = 0;
        fail(new TooLong());
        // Someone who never stops sending isn't the page.
        if (size > MAX_BODY * 64) req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      done(Buffer.concat(chunks).toString("utf8"));
    });
    req.on("error", fail);
  });
}

/** A file, in byte ranges when asked: browsers seek and loop videos that way. */
function sendFile(req: IncomingMessage, res: ServerResponse, path: string) {
  const size = statSync(path).size;
  const type = TYPES[extname(path).toLowerCase()] ?? "application/octet-stream";
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  const head = { "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "no-store" };
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const last = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > last || start >= size) {
      res.writeHead(416, { "Content-Range": `bytes */${String(size)}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      ...head,
      "Content-Range": `bytes ${String(start)}-${String(last)}/${String(size)}`,
      "Content-Length": String(last - start + 1),
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    createReadStream(path, { start, end: last }).pipe(res);
    return;
  }
  res.writeHead(200, { ...head, "Content-Length": String(size) });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  createReadStream(path).pipe(res);
}

function end(res: ServerResponse, status: number, message: string) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(message);
}

function json(res: ServerResponse, status: number, value: unknown) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(value));
}
