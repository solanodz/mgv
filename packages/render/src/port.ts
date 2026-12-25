import { connect, createServer } from "node:net";

/**
 * A port for Remotion to serve the bundle on, that nothing else answers on.
 *
 * Remotion checks a port by binding it, and on macOS a bind on 127.0.0.1 succeeds even when another
 * server (a Next dev server on 3001, say) holds the same port on every address. The browser, asking
 * for localhost, then reaches that server instead of the film. So a port here is one nobody answers
 * on, on either loopback, and one Remotion can bind. They come from 3100 to 3999: below the range the
 * system hands out to outgoing connections, so the browser can't take one between this check and
 * Remotion's, and above Remotion's own 3000 to 3100. Each call moves on, so two renders at once never
 * get the same port.
 */
const FROM = 3100;
const TO = 3999;
/** The one Chrome refuses to open in that range, whoever serves it: net::ERR_UNSAFE_PORT. */
const BLOCKED = 3659;
// Two processes rendering at once start in different places.
let next = FROM + (process.pid % (TO - FROM));

const answers = (host: string, port: number) =>
  new Promise<boolean>((resolve) => {
    const socket = connect({ host, port });
    const done = (open: boolean) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(300, () => {
      done(false);
    });
    socket.once("connect", () => {
      done(true);
    });
    socket.once("error", () => {
      done(false);
    });
  });

const binds = (host: string, port: number) =>
  new Promise<boolean>((resolve) => {
    const server = createServer();
    server.unref();
    server.once("error", (error: NodeJS.ErrnoException) => {
      // An address this machine doesn't have can't be taken by anyone either.
      resolve(error.code === "EADDRNOTAVAIL" || error.code === "EAFNOSUPPORT");
    });
    server.listen({ port, host }, () => {
      server.close(() => {
        resolve(true);
      });
    });
  });

export async function freePort(): Promise<number> {
  for (let tries = 0; tries < TO - FROM; tries++) {
    const port = next;
    next = next >= TO ? FROM : next + 1;
    if (port === BLOCKED) continue;
    if ((await answers("127.0.0.1", port)) || (await answers("::1", port))) continue;
    let free = true;
    for (const host of ["::1", "127.0.0.1", "::", "0.0.0.0"]) {
      if (!(await binds(host, port))) {
        free = false;
        break;
      }
    }
    if (free) return port;
  }
  throw new Error(`No port from ${String(FROM)} to ${String(TO)} is free to serve the film on.`);
}

/** What Remotion says of a port someone took between the check and its own server. */
const TAKEN = /port \d+ to be used for the HTTP server, but it is not available|EADDRINUSE/;

/**
 * Serves the film on a free port, and on another when that one was taken meanwhile: two films drawn
 * at once, each in its own process, look for theirs at the same time.
 */
export async function onPort<T>(serve: (port: number) => Promise<T>): Promise<T> {
  for (let tries = 1; ; tries++) {
    const port = await freePort();
    try {
      return await serve(port);
    } catch (e) {
      if (tries === 5 || !(e instanceof Error) || !TAKEN.test(e.message)) throw e;
    }
  }
}
