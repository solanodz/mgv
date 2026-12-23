import { describe, expect, it } from "vitest";
import { inTurn, job, runJob } from "../src/jobs.ts";

/** Work that goes on until it is let finish, or is stopped. */
const work = () => {
  let finish: (v: string) => void = () => undefined;
  const run = () =>
    new Promise<string>((done, fail) => {
      finish = done;
      const { signal } = job();
      signal?.addEventListener("abort", () => {
        fail(signal.reason as Error);
      });
    });
  return {
    run,
    finish: (v: string) => {
      finish(v);
    },
  };
};
const tick = () => new Promise((r) => setTimeout(r, 5));

describe("long steps", () => {
  it("called again, the newest call goes on and the one before stops", async () => {
    const [a, b] = [work(), work()];
    const first = inTurn("film:x", "stills", a.run).catch((e: unknown) => String(e));
    await tick();
    const second = inTurn("film:x", "stills", b.run);
    expect(await first).toContain("called again");
    await tick();
    b.finish("done");
    expect(await second).toBe("done");
  });

  it("wait for another step in the same place, and say so", async () => {
    const [a, b] = [work(), work()];
    const said: string[] = [];
    const first = inTurn("film:y", "stills", a.run);
    await tick();
    let started = false;
    const second = runJob({ say: (l) => said.push(l) }, () =>
      inTurn("film:y", "video", () => {
        started = true;
        return b.run();
      }),
    );
    await tick();
    expect(started).toBe(false);
    expect(said).toEqual([expect.stringContaining("Waiting")]);
    a.finish("a");
    expect(await first).toBe("a");
    await tick();
    b.finish("b");
    expect(await second).toBe("b");
  });

  it("stop when the client gives up, even while they wait", async () => {
    const [a, b] = [work(), work()];
    const client = new AbortController();
    const first = inTurn("film:z", "stills", a.run);
    const second = runJob({ signal: client.signal }, () => inTurn("film:z", "video", b.run)).catch(
      (e: unknown) => String(e),
    );
    await tick();
    client.abort();
    expect(await second).toContain("Stopped");
    a.finish("a");
    expect(await first).toBe("a");
  });

  it("in different places don't wait for each other", async () => {
    const [a, b] = [work(), work()];
    const first = inTurn("film:p", "stills", a.run);
    const second = inTurn("film:q", "stills", b.run);
    await tick();
    b.finish("b");
    expect(await second).toBe("b");
    a.finish("a");
    await first;
  });
});
