import { execFileSync, type ExecFileSyncOptions } from "node:child_process";

/**
 * Runs npm or pnpm. On Windows they are .cmd files, which only a shell starts, and a shell takes
 * each argument between quotes to keep a path with spaces in one piece.
 */
export function runTool(tool: "npm" | "pnpm", args: string[], options: ExecFileSyncOptions): void {
  if (process.platform === "win32")
    execFileSync([tool, ...args.map((a) => `"${a}"`)].join(" "), { ...options, shell: true });
  else execFileSync(tool, args, options);
}
