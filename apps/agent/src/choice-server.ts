// The person chooses on the page, and the agent hears it: a small server on this computer only
// (127.0.0.1) serves each proposal page and takes the choice the person sends from it. The page
// lives under a random token, so another site in their browser can't post a choice for them.
//
// The person works in one tab. An open page stays connected: it hears what the agent is doing, and
// when it is their turn on another page (or on a newer one here) the same tab goes there. A new tab
// is opened only when none is left.
import { randomBytes } from "node:crypto";
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { writeWhole } from "./files.ts";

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
  /**
   * It is the person's turn on the page at this address: the tab they have goes to it. False when
   * they have none open, for it to be opened.
   */
  show: (address: string) => Promise<boolean>;
  /** What the agent does now, said on the page they have open. */
  tell: (doing: Doing) => void;
  /** Stops serving. */
  close: () => Promise<void>;
};

export type Doing = {
  /** The page the agent waits on the person for; null when it works. */
  waitsOn?: string | null;
  /** After "Your agent": "is writing the brief". */
  text?: string;
  /** How that goes: "Rendering the draft, 40%". */
  detail?: string;
  /** A tool is running now; between two, the agent thinks. */
  running?: boolean;
  /** Nothing is left to do: the film is made. */
  done?: boolean;
};

type Served = { key: string; dir: string };
/** An open tab: the page it is on, and which version of it. */
type Tab = { token: string; at: number; res: ServerResponse };

/** What a page may ask for while it is open. */
const ASKED = new Set(["draft", "steps", "chosen"]);
/** After this long with nothing from the agent, what was sent may not be heard by itself. */
const RECENT = 2 * 60_000;
/** How long a tab from before the agent was started again has to come back. */
const COMES_BACK = 2500;
/** The pages remembered for the next start: the ones a tab may still be on. */
const KEPT = 40;

/**
 * Starts nothing until the first page is served. `receive` records what the person sent from the
 * page served under a key, and says what was wrong with it, which the page shows them. `fromPage`
 * is whether a browser says it comes from the page itself, as every browser does.
 */
export function choicePages(
  receive: (key: string, body: unknown, fromPage: boolean) => Received,
  /** Makes a file a page asks for that isn't there yet, under "parts/"; false when it can't be. */
  make?: (key: string, file: string, out: string) => Promise<boolean>,
  /** The page another one links to by a name, served now; null when there is none. */
  go?: (key: string, file: string) => Promise<string | null>,
  /**
   * What a page asks for while it is open: which draft is the last one ("draft"), the steps it can
   * lead to ("steps"), and what the person had sent from it ("chosen").
   */
  last?: (key: string, what: string) => unknown,
  /**
   * Where the address is kept, so that a tab left open works again when the agent is started
   * again. Without it every start has an address of its own.
   */
  kept?: string,
  /** A file a page may play that isn't in its folder: where it is, or null when there is none. */
  beside?: (key: string, file: string) => string | null,
): ChoicePages {
  let server: Server | null = null;
  let port = 0;
  const byToken = new Map<string, Served>();
  const tokenOf = new Map<string, string>();
  const tabs = new Set<Tab>();
  /** The version of each page that was answered: a tab that is reloaded still says so. */
  const answered = new Map<string, number>();
  let now: Doing = {};
  let since = performance.now();
  let heard = -1e9;
  let started = 0;
  /** This server has the address that is kept: another agent working at once has its own. */
  let owner = false;

  const versionOf = (token: string) => {
    try {
      return Math.floor(statSync(join(byToken.get(token)?.dir ?? "", "index.html")).mtimeMs / 1000);
    } catch {
      return 0;
    }
  };
  const tokenIn = (address: string) => new URL(address).pathname.split("/")[1] ?? "";
  const send = (tab: Tab, event: string, data: unknown) => {
    tab.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  const stateFor = (tab: Tab) => ({
    waits: Boolean(now.waitsOn),
    here: now.waitsOn ? tokenIn(now.waitsOn) === tab.token : false,
    // Where they are waited for, when it isn't here: they went back to a page from before.
    further: now.waitsOn && tokenIn(now.waitsOn) !== tab.token ? now.waitsOn : null,
    answered: answered.get(tab.token) === tab.at,
    text: now.text ?? "",
    detail: now.detail ?? "",
    running: now.running === true,
    done: now.done === true,
    // How long it has been doing this, and how long since it was last heard of.
    ago: performance.now() - since,
    quiet: now.running ? 0 : performance.now() - heard,
  });
  const listening = () =>
    Boolean(now.waitsOn) || now.running === true || performance.now() - heard < RECENT;

  type Kept = { port: number; pages: Record<string, Served> };
  const remembered = (): Kept | null => {
    if (!kept) return null;
    try {
      const k = JSON.parse(readFileSync(kept, "utf8")) as Kept;
      return Number.isInteger(k.port) && k.port > 1023 && k.port < 65536 ? k : null;
    } catch {
      return null;
    }
  };
  const remember = () => {
    if (!kept || !owner) return;
    try {
      const pages = Object.fromEntries([...byToken].slice(-KEPT));
      writeWhole(kept, JSON.stringify({ port, pages }));
    } catch {
      // Only the next start misses it.
    }
  };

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
      const r = receive(served.key, body, origin !== undefined);
      if (!r.ok) {
        json(res, 422, r);
        return;
      }
      answered.set(token, versionOf(token));
      // Whether the agent goes on by itself, or is to be told in the chat.
      json(res, 200, { ok: true, heard: listening() });
      return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      end(res, 405, "Only GET.");
      return;
    }
    if (file === "live") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-store",
        Connection: "keep-alive",
      });
      const tab: Tab = { token, at: Number(url.searchParams.get("at")) || 0, res };
      res.write("retry: 1000\n\n");
      // An open page never keeps the agent's process alive.
      res.socket?.unref();
      tabs.add(tab);
      res.on("close", () => {
        tabs.delete(tab);
      });
      send(tab, "state", stateFor(tab));
      return;
    }
    if (last && ASKED.has(file)) {
      json(res, 200, last(served.key, file));
      return;
    }
    const outside = beside?.(served.key, file);
    if (outside && existsSync(outside)) {
      sendFile(req, res, outside);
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
        // Going to another step is going there, not looking at something from here.
        if (/^[0-9a-f]{32}$/.test(back) && !file.startsWith("step-"))
          to.searchParams.set("back", back);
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

  const listen = (on: number) =>
    new Promise<void>((done, fail) => {
      const s = createServer((req, res) => {
        handle(req, res).catch(() => {
          end(res, 500, "Something went wrong.");
        });
      });
      s.once("error", fail);
      s.listen(on, "127.0.0.1", () => {
        const a = s.address();
        port = typeof a === "object" && a ? a.port : 0;
        // The agent's process ends when its client goes: the server never keeps it alive.
        s.unref();
        server = s;
        started = performance.now();
        done();
      });
    });

  let starting: Promise<void> | null = null;
  const start = () =>
    (starting ??= (async () => {
      const before = remembered();
      if (before) {
        try {
          await listen(before.port);
          owner = true;
          for (const [token, page] of Object.entries(before.pages)) {
            if (!/^[0-9a-f]{32}$/.test(token) || byToken.has(token)) continue;
            byToken.set(token, { key: page.key, dir: page.dir });
            tokenOf.set(page.key, token);
          }
          return;
        } catch {
          // Another agent is working at that address, or something else took it.
        }
      }
      await listen(0);
      owner = !before;
    })());

  /** The tab they used last. One from before this start has a moment to come back. */
  const tabNow = async () => {
    while (tabs.size === 0 && owner && remembered() && performance.now() - started < COMES_BACK)
      await new Promise((done) => setTimeout(done, 100));
    return [...tabs].at(-1);
  };

  return {
    async serve(key, dir) {
      if (!server) await start();
      const token = tokenOf.get(key) ?? randomBytes(16).toString("hex");
      tokenOf.set(key, token);
      // The one served last is the last one forgotten.
      byToken.delete(token);
      byToken.set(token, { key, dir });
      remember();
      return `http://127.0.0.1:${String(port)}/${token}/`;
    },
    async show(address) {
      const tab = await tabNow();
      if (!tab) return false;
      const token = tokenIn(address);
      const at = versionOf(token);
      answered.delete(token);
      if (tab.token === token && tab.at === at) send(tab, "state", stateFor(tab));
      else send(tab, "show", { url: address });
      return true;
    },
    tell(told) {
      // Nothing new to say keeps what was said last.
      const doing = told.text || told.waitsOn ? told : { ...told, text: now.text ?? "" };
      // A tab left open from before hears of it, though no page was served since.
      if (!server && remembered()) void start().catch(() => undefined);
      if (doing.text !== now.text || Boolean(doing.waitsOn) !== Boolean(now.waitsOn))
        since = performance.now();
      heard = performance.now();
      now = doing;
      for (const tab of tabs) send(tab, "state", stateFor(tab));
    },
    close: () =>
      new Promise<void>((done) => {
        for (const tab of tabs) tab.res.end();
        starting = null;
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
  const head = {
    "Content-Type": type,
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-store",
    // A page tells which version of it is open by this.
    "Last-Modified": statSync(path).mtime.toUTCString(),
  };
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
