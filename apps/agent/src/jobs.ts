// The long work a tool does: it says how it goes, stops when the client gives up on it, and is
// done once at a time for each page and each film.
import { AsyncLocalStorage } from "node:async_hooks";
import { PlainError } from "@repo/render";

type Job = {
  signal?: AbortSignal;
  /** Tells the client how it goes. */
  say?: (line: string) => void;
};

const here = new AsyncLocalStorage<Job>();

/** The job this code runs for: its signal, and where its progress goes. Empty outside of one. */
export const job = (): Job => here.getStore() ?? {};

export const runJob = <T>(j: Job, run: () => Promise<T>): Promise<T> => here.run(j, run);

type Running = { kind: string; stop: AbortController; done: Promise<undefined> };
const running = new Map<string, Running[]>();

/**
 * Runs `run` when nothing else is running in the same place (a page's folder, a film's). Asked
 * for the same thing again, the newest call is the one that counts: the one before stops. Something
 * else waits for its turn.
 */
export async function inTurn<T>(place: string, kind: string, run: () => Promise<T>): Promise<T> {
  const { signal, say } = job();
  const before = [...(running.get(place) ?? [])];
  const stop = new AbortController();
  let settle: (v: undefined) => void = () => undefined;
  const done = new Promise<undefined>((r) => {
    settle = r;
  });
  const mine: Running = { kind, stop, done };
  running.set(place, [...before, mine]);
  try {
    for (const r of before)
      if (r.kind === kind)
        r.stop.abort(
          new PlainError("Stopped: the same step was called again, and that call goes on."),
        );
    if (before.some((r) => r.kind !== kind)) say?.("Waiting for the step before to finish");
    const both = signal ? AbortSignal.any([signal, stop.signal]) : stop.signal;
    const given = new Promise<void>((r) => {
      if (both.aborted) r();
      both.addEventListener("abort", () => {
        r();
      });
    });
    await Promise.race([Promise.all(before.map((r) => r.done)), given]);
    if (both.aborted)
      throw both.reason instanceof PlainError
        ? both.reason
        : new PlainError("Stopped before it was done.");
    return await here.run({ ...(say ? { say } : {}), signal: both }, run);
  } finally {
    const left = (running.get(place) ?? []).filter((r) => r !== mine);
    if (left.length) running.set(place, left);
    else running.delete(place);
    settle(undefined);
  }
}
