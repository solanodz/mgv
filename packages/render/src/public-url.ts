import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import type { HTTPRequest, Page } from "puppeteer-core";

/**
 * Extraction only visits the public web. A page an agent names could otherwise be a local file
 * (file://), the machine itself, the local network or a cloud's metadata address, and what it
 * holds would come back to the agent as the page's text.
 *
 * A person working on their own site can allow local addresses for this process by setting
 * CUTSIDE_ALLOW_LOCAL=1 in the server's environment (their MCP config, not the agent).
 */
export const allowLocal = () =>
  // MGV_ALLOW_LOCAL and GOOD_TASTE_ALLOW_LOCAL are its names from before the tool was Cutside.
  (process.env.CUTSIDE_ALLOW_LOCAL ??
    process.env.MGV_ALLOW_LOCAL ??
    process.env.GOOD_TASTE_ALLOW_LOCAL) === "1";

const v4 = (ip: string) => ip.split(".").map(Number) as [number, number, number, number];

/** Whether an IP is anything but a public unicast address. */
export function isPrivateIp(ip: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped?.[1]) return isPrivateIp(mapped[1]);
  if (isIP(ip) === 4) {
    const [a, b] = v4(ip);
    return (
      a === 0 || // this network
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
      (a === 169 && b === 254) || // link-local, cloud metadata
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) || // benchmarking
      a >= 224 // multicast, reserved, broadcast
    );
  }
  if (isIP(ip) === 6) {
    const s = ip.toLowerCase();
    return (
      s === "::" ||
      s === "::1" ||
      s.startsWith("fc") ||
      s.startsWith("fd") || // unique local
      /^fe[89ab]/.test(s) || // link-local
      s.startsWith("ff") // multicast
    );
  }
  return true;
}

/** A host's addresses, looked up once per process: a page asks for the same hosts many times. */
const resolved = new Map<string, Promise<string[] | null>>();
function resolve(host: string): Promise<string[] | null> {
  let r = resolved.get(host);
  if (!r) {
    r = lookup(host, { all: true }).then(
      (a) => a.map((x) => x.address),
      () => null,
    );
    resolved.set(host, r);
  }
  return r;
}

/** Why a URL may not be visited, or null when it may. Resolves the host to check where it points. */
export async function refusePublicUrl(raw: string): Promise<string | null> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return `"${raw}" is not a URL.`;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:")
    return `Only http(s) pages can be read, not ${url.protocol}`;
  if (allowLocal()) return null;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local"))
    return `${url.host} is a local address. Only public pages can be read.`;
  const ips = isIP(host) ? [host] : await resolve(host);
  if (!ips || ips.length === 0) return `${url.host} could not be found.`;
  if (ips.some(isPrivateIp))
    return `${url.host} points to a private or local address. Only public pages can be read.`;
  return null;
}

/** Throws when a URL may not be visited. */
export async function assertPublicUrl(raw: string): Promise<void> {
  const why = await refusePublicUrl(raw);
  if (why) throw new Error(why);
}

/**
 * fetch, following redirects by hand so every hop is checked. Resolves to null when any hop is
 * refused, the way a failed download is null.
 */
export async function publicFetch(raw: string, init: RequestInit = {}): Promise<Response | null> {
  let url = raw;
  for (let hop = 0; hop < 6; hop++) {
    if (await refusePublicUrl(url)) return null;
    // A server that never answers can't hold an extraction: each request has 30 seconds.
    const res = await fetch(url, {
      ...init,
      redirect: "manual",
      signal: init.signal ?? AbortSignal.timeout(30_000),
    });
    const next = res.headers.get("location");
    if (res.status < 300 || res.status >= 400 || !next) return res;
    url = new URL(next, url).href;
  }
  return null;
}

/**
 * Lets a page load only from the public web: every request it makes, its own and its scripts',
 * is checked before it leaves. data: and blob: stay inside the page.
 */
export async function guardPage(page: Page): Promise<void> {
  await page.setRequestInterception(true);
  page.on("request", (req: HTTPRequest) => {
    const u = req.url();
    if (u.startsWith("data:") || u.startsWith("blob:")) {
      void req.continue();
      return;
    }
    void refusePublicUrl(u).then(
      (why) => (why ? req.abort("blockedbyclient") : req.continue()),
      () => req.abort("blockedbyclient"),
    );
  });
}
