/** The address in the giant line: what may go in it, how wide it is set, and what is off about it. */

export const EXAMPLE = "your-site.com";
/** Far past any address a person types; it only keeps a wrong paste from filling the page. */
const LONGEST = 200;

/** Only what an address is made of: it goes inside quotes in a command people run. */
export const clean = (typed: string) =>
  typed
    .replace(/^\s*https?:\/\//i, "")
    .replace(/[^\p{L}\p{N}.\-_/:~%?=&#+@]/gu, "")
    .slice(0, LONGEST);

/** How far each letter advances in the display face, in em, without kerning. */
const advances: [number, string][] = [
  [0.24, "."],
  [0.25, "ijl"],
  [0.29, "I:"],
  [0.33, "-"],
  [0.38, "ftJ"],
  [0.4, "/"],
  [0.43, "r"],
  [0.5, "z_?"],
  [0.53, "sc"],
  [0.57, "#eF0123456789~=+"],
  [0.59, "kvxyLaoZE"],
  [0.63, "hTbdpqgnuS"],
  [0.67, "PYBKX&"],
  [0.72, "CRAVDUG"],
  [0.77, "HOQN"],
  [0.89, "w%"],
  [0.98, "M@mW"],
];
const advance = new Map(advances.flatMap(([w, all]) => Array.from(all, (l) => [l, w] as const)));

/** The space taken from between letters, in em. */
export const TRACKING = -0.04;

/** How wide a line is, in em, with a little left over for the caret. */
export const widthOf = (letters: string[]) =>
  letters.reduce((sum, l) => sum + (advance.get(l) ?? 0.75) + TRACKING, 0.16);

export type Trouble = "local" | "unfinished" | null;

/** What would keep Cutside from reading the address, as far as its spelling can tell. */
export function troubleWith(site: string): Trouble {
  if (site === "") return null;
  const host = (site.split(/[/?#]/)[0] ?? "").replace(/^.*@/, "").replace(/:\d*$/, "");
  if (
    /^(localhost|.+\.local(host)?|127\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)$/i.test(
      host,
    )
  )
    return "local";
  return /^([\p{L}\p{N}-]+\.)+[\p{L}\p{N}-]{2,}$/u.test(host) ? null : "unfinished";
}
