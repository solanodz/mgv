import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

/**
 * Approvals and brand confirmations carry a seal: an HMAC made with a key kept outside the work
 * folder, in the person's own config. A record written by hand, without the key, doesn't count.
 *
 * This stops an agent whose file access is limited to the project. It can't stop a process
 * running as the same user with access to the whole home folder: nothing on one machine can.
 */
export const sealKeyFile = () => {
  const asked = process.env.MGV_SEAL_KEY ?? process.env.GOOD_TASTE_SEAL_KEY;
  if (asked) return asked;
  const file = join(homedir(), ".config", "mgv", "seal.key");
  // mgv was good-taste-videos: a key made then still seals, so what was approved stays approved.
  const before = join(homedir(), ".config", "good-taste-videos", "seal.key");
  return !existsSync(file) && existsSync(before) ? before : file;
};

function key(): Buffer {
  const file = sealKeyFile();
  if (!existsSync(file)) {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    writeFileSync(file, randomBytes(32).toString("hex"), { mode: 0o600 });
    chmodSync(file, 0o600);
  }
  return Buffer.from(readFileSync(file, "utf8").trim(), "hex");
}

/** The seal of a statement, such as `approve:promo:<hash>`. */
export const seal = (statement: string) =>
  createHmac("sha256", key()).update(statement).digest("hex");

/** Whether `mark` is the seal of `statement`. */
export function sealed(statement: string, mark: unknown): boolean {
  if (typeof mark !== "string" || !/^[0-9a-f]{64}$/.test(mark)) return false;
  return timingSafeEqual(Buffer.from(seal(statement), "hex"), Buffer.from(mark, "hex"));
}
