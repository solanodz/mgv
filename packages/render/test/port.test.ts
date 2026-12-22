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
