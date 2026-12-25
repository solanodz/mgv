import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

it("never gives the port Chrome refuses to open", async () => {
  // The process whose first port would be that one.
  vi.spyOn(process, "pid", "get").mockReturnValue(3659 - 3100);
  const { freePort } = await import("../src/port.js");
  expect(await freePort()).toBeGreaterThan(3659);
});

it("serves on another port when someone took the first meanwhile", async () => {
  const { onPort } = await import("../src/port.js");
  const tried: number[] = [];
  const served = await onPort((port) => {
    tried.push(port);
    return tried.length === 1
      ? Promise.reject(
          new Error(
            `You specified port ${String(port)} to be used for the HTTP server, but it is not available. Choose a different port`,
          ),
        )
      : Promise.resolve(port);
  });
  expect(tried).toHaveLength(2);
  expect(served).toBe(tried[1]);
  expect(served).not.toBe(tried[0]);
});

it("doesn't try again what failed for another reason", async () => {
  const { onPort } = await import("../src/port.js");
  const serve = vi.fn(() => Promise.reject(new Error("The film's code broke.")));
  await expect(onPort(serve)).rejects.toThrow("The film's code broke.");
  expect(serve).toHaveBeenCalledTimes(1);
});
